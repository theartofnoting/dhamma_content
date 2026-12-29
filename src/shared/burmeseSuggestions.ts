import type { BurmeseErrorType } from "./burmeseProofread";
import { getSegmentAnchorTag, type DraftSegment } from "./burmeseEditingPortal";

/**
 * Yogi suggestions are always anchored to the SOURCE transcript (segment + offset),
 * never to a locally mutated copy. The accepted text is derived from them, so
 * withdrawing, reopening or accepting can never corrupt another yogi's work.
 */
export type SuggestionStatus = "pending" | "accepted" | "rejected" | "withdrawn";
export type EditingErrorCategory = BurmeseErrorType | "asr_repetition";

export const EDITING_ERROR_CATEGORIES: readonly EditingErrorCategory[] = [
  "spelling",
  "homophone",
  "pali_loanword",
  "asr_repetition",
  "missing_phrase",
  "punctuation",
];

export const MAX_WRONG_LENGTH = 400;
export const MAX_RIGHT_LENGTH = 600;
export const MAX_COMMENT_LENGTH = 500;
export const MAX_AUTHOR_LENGTH = 60;
export const MAX_SUPPORTERS = 50;
const CONTEXT_LENGTH = 24;
const MIN_CONTEXT_MATCH = 4;

export interface TextSuggestion {
  id: string;
  segmentIndex: number;
  anchorTag: string;
  start: number;
  wrongText: string;
  /** Empty means "delete this phrase". */
  rightText: string;
  contextBefore: string;
  contextAfter: string;
  comment: string;
  errorType: EditingErrorCategory;
  /** Audio position when the yogi wrote the suggestion; -1 when nothing was playing. */
  audioSeconds: number;
  authorUid: string;
  authorName: string;
  status: SuggestionStatus;
  supporterUids: string[];
  /** Set when a suggestion was closed because an overlapping one was accepted. */
  resolvedById: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TextEdit {
  segmentIndex: number;
  start: number;
  wrongText: string;
  rightText: string;
}

export interface LocatedSuggestion {
  suggestion: TextSuggestion;
  segmentIndex: number;
  start: number;
  end: number;
}

// ---------------------------------------------------------------------------
// Burmese-safe boundaries
// ---------------------------------------------------------------------------
const MARK = "\\u102B-\\u103E\\u1056-\\u1059\\u105E-\\u1060\\u1062-\\u1064\\u1067-\\u106D\\u1071-\\u1074\\u1082-\\u108D\\u108F\\u200B-\\u200D\\u0300-\\u036F";
const CLUSTER_RE = new RegExp(`[\\s\\S](?:\\u1039[\\s\\S]|[${MARK}])*`, "gu");

/** Splits text so a Burmese vowel, medial or stacked consonant never leaves its base. */
export function splitClusters(text: string): string[] {
  return text.match(CLUSTER_RE) ?? [];
}

/** Trims whitespace and grows a selection so it never cuts a Burmese syllable cluster. */
export function normalizeRange(
  text: string,
  start: number,
  end: number
): { start: number; end: number } | null {
  let s = Math.max(0, Math.min(start, end));
  let e = Math.min(text.length, Math.max(start, end));
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  if (s >= e) return null;
  let pos = 0;
  let outStart = s;
  let outEnd = e;
  for (const cluster of splitClusters(text)) {
    const next = pos + cluster.length;
    if (s > pos && s < next) outStart = pos;
    if (e > pos && e < next) outEnd = next;
    pos = next;
    if (pos >= e) break;
  }
  return { start: outStart, end: outEnd };
}

/** Code points used by the legacy Zawgyi font encoding but not by Unicode Burmese. */
export function looksLikeZawgyi(text: string): boolean {
  return /[\u1033\u1034\u105A\u1060-\u1097]/.test(text);
}

// ---------------------------------------------------------------------------
// Anchoring
// ---------------------------------------------------------------------------
export function buildContext(text: string, start: number, end: number) {
  return {
    contextBefore: text.slice(Math.max(0, start - CONTEXT_LENGTH), start),
    contextAfter: text.slice(end, end + CONTEXT_LENGTH),
  };
}

function commonSuffixLength(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}

function commonPrefixLength(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

/**
 * Finds where a suggestion belongs in the current transcript. The transcript may
 * have changed since it was written, so a moved phrase must prove itself through
 * its surrounding text; otherwise null (stale) is returned instead of guessing.
 */
export function locateSuggestion(
  segments: readonly DraftSegment[],
  s: TextSuggestion
): LocatedSuggestion | null {
  const found = (seg: DraftSegment, start: number): LocatedSuggestion => ({
    suggestion: s,
    segmentIndex: seg.index,
    start,
    end: start + s.wrongText.length,
  });
  const score = (text: string, at: number) =>
    commonSuffixLength(text.slice(0, at), s.contextBefore) +
    commonPrefixLength(text.slice(at + s.wrongText.length), s.contextAfter);
  const fullScore = s.contextBefore.length + s.contextAfter.length;
  const needed = Math.min(MIN_CONTEXT_MATCH, fullScore);

  const home = segments[s.segmentIndex];
  if (
    home &&
    home.text.startsWith(s.wrongText, s.start) &&
    score(home.text, s.start) >= needed
  ) {
    return found(home, s.start);
  }

  let best: { seg: DraftSegment; at: number; score: number } | null = null;
  for (const seg of segments) {
    if (getSegmentAnchorTag(seg) !== s.anchorTag) continue;
    let at = seg.text.indexOf(s.wrongText);
    while (at >= 0) {
      const value = score(seg.text, at);
      if (value >= needed && (!best || value > best.score)) best = { seg, at, score: value };
      at = seg.text.indexOf(s.wrongText, at + 1);
    }
  }
  return best ? found(best.seg, best.at) : null;
}

export interface SuggestionIndex {
  bySegment: Map<number, LocatedSuggestion[]>;
  located: Map<string, LocatedSuggestion>;
  /** Pending suggestions whose phrase no longer exists in the transcript. */
  stale: TextSuggestion[];
}

export function indexSuggestions(
  segments: readonly DraftSegment[],
  suggestions: readonly TextSuggestion[]
): SuggestionIndex {
  const bySegment = new Map<number, LocatedSuggestion[]>();
  const located = new Map<string, LocatedSuggestion>();
  const stale: TextSuggestion[] = [];
  const ordered = [...suggestions].sort(
    (a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id)
  );
  for (const s of ordered) {
    const loc = locateSuggestion(segments, s);
    if (!loc) {
      if (s.status === "pending") stale.push(s);
      continue;
    }
    located.set(s.id, loc);
    const list = bySegment.get(loc.segmentIndex) ?? [];
    list.push(loc);
    bySegment.set(loc.segmentIndex, list);
  }
  return { bySegment, located, stale };
}

const isOpen = (l: LocatedSuggestion) =>
  l.suggestion.status === "pending" || l.suggestion.status === "accepted";

export function rangesOverlap(
  a: { start: number; end: number },
  b: { start: number; end: number }
): boolean {
  return a.start < b.end && b.start < a.end;
}

export function applyEdit(text: string, edit: { start: number; wrongText: string; rightText: string }): string {
  return (
    text.slice(0, edit.start) + edit.rightText + text.slice(edit.start + edit.wrongText.length)
  );
}

export function findOverlaps(
  index: SuggestionIndex,
  target: { segmentIndex: number; start: number; end: number },
  excludeId = ""
): LocatedSuggestion[] {
  return (index.bySegment.get(target.segmentIndex) ?? []).filter(
    (l) => l.suggestion.id !== excludeId && isOpen(l) && rangesOverlap(l, target)
  );
}

export type EditVerdict =
  | { kind: "new" }
  /** Same resulting text as an open suggestion, even if the highlighted range differs. */
  | { kind: "duplicate"; existing: LocatedSuggestion }
  | { kind: "own"; existing: LocatedSuggestion }
  | { kind: "alternative"; existing: LocatedSuggestion[] };

/** Decides what sending an edit means given what everyone else already proposed. */
export function judgeEdit(
  segments: readonly DraftSegment[],
  index: SuggestionIndex,
  edit: TextEdit,
  isMine: (s: TextSuggestion) => boolean,
  excludeId = ""
): EditVerdict {
  const overlaps = findOverlaps(
    index,
    { ...edit, end: edit.start + edit.wrongText.length },
    excludeId
  );
  if (overlaps.length === 0) return { kind: "new" };
  const text = segments[edit.segmentIndex]?.text ?? "";
  const outcome = applyEdit(text, edit);
  const duplicate = overlaps.find(
    (l) =>
      applyEdit(text, {
        start: l.start,
        wrongText: l.suggestion.wrongText,
        rightText: l.suggestion.rightText,
      }) === outcome
  );
  if (duplicate) return { kind: "duplicate", existing: duplicate };
  const own = overlaps.find((l) => l.suggestion.status === "pending" && isMine(l.suggestion));
  if (own) return { kind: "own", existing: own };
  return { kind: "alternative", existing: overlaps };
}

// ---------------------------------------------------------------------------
// Accepted text (derived)
// ---------------------------------------------------------------------------
interface AppliedSpan {
  start: number;
  end: number;
  appliedStart: number;
  appliedEnd: number;
}

function applyAccepted(text: string, located: readonly LocatedSuggestion[]) {
  const accepted = located
    .filter((l) => l.suggestion.status === "accepted")
    .sort((a, b) => a.start - b.start);
  let out = "";
  let cursor = 0;
  const spans: AppliedSpan[] = [];
  for (const l of accepted) {
    if (l.start < cursor) continue;
    out += text.slice(cursor, l.start);
    const appliedStart = out.length;
    out += l.suggestion.rightText;
    spans.push({ start: l.start, end: l.end, appliedStart, appliedEnd: out.length });
    cursor = l.end;
  }
  return { text: out + text.slice(cursor), spans };
}

export function getAcceptedText(seg: DraftSegment, index: SuggestionIndex): string {
  return applyAccepted(seg.text, index.bySegment.get(seg.index) ?? []).text;
}

export function getAcceptedTextByIndex(
  segments: readonly DraftSegment[],
  index: SuggestionIndex
): Map<number, string> {
  const out = new Map<number, string>();
  for (const seg of segments) {
    const next = getAcceptedText(seg, index);
    if (next !== seg.text) out.set(seg.index, next);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Whole-paragraph editing: turn free typing into small, separate suggestions
// ---------------------------------------------------------------------------
interface Hunk {
  start: number;
  end: number;
  right: string;
}

function diffHunks(before: string, after: string): Hunk[] {
  const a = splitClusters(before);
  const b = splitClusters(after);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    a[a.length - 1 - tail] === b[b.length - 1 - tail]
  ) {
    tail++;
  }
  const n = a.length - head - tail;
  const m = b.length - head - tail;
  if (n === 0 && m === 0) return [];

  // [aStart, aEnd, bStart, bEnd] in cluster units
  const raw: [number, number, number, number][] = [];
  if (n === 0 || m === 0 || n * m > 4_000_000) {
    raw.push([head, head + n, head, head + m]);
  } else {
    const width = m + 1;
    const lcs = new Uint16Array((n + 1) * width);
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lcs[i * width + j] =
          a[head + i] === b[head + j]
            ? lcs[(i + 1) * width + j + 1] + 1
            : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[head + i] === b[head + j]) {
        i++;
        j++;
        continue;
      }
      const startI = i;
      const startJ = j;
      while (i < n || j < m) {
        if (i < n && j < m && a[head + i] === b[head + j]) break;
        if (j >= m || (i < n && lcs[(i + 1) * width + j] >= lcs[i * width + j + 1])) i++;
        else j++;
      }
      const last = raw[raw.length - 1];
      // One shared syllable between two changes is noise: keep it as a single edit.
      if (last && head + startI - last[1] <= 1) {
        last[1] = head + i;
        last[3] = head + j;
      } else {
        raw.push([head + startI, head + i, head + startJ, head + j]);
      }
    }
  }

  const offsets = [0];
  for (const cluster of a) offsets.push(offsets[offsets.length - 1] + cluster.length);
  return raw.map(([a0, a1, b0, b1]) => {
    // A pure insertion needs a neighbour to hold on to.
    if (a0 === a1 && a.length > 0) {
      if (a0 > 0) {
        a0--;
        b0--;
      } else {
        a1++;
        b1++;
      }
    }
    return { start: offsets[a0], end: offsets[a1], right: b.slice(b0, b1).join("") };
  });
}

/**
 * Compares the paragraph as the yogi saw it (accepted fixes applied) with what they
 * typed, and maps each change back onto the source transcript.
 */
export function diffParagraph(
  seg: DraftSegment,
  index: SuggestionIndex,
  editedText: string
): TextEdit[] {
  const { text: shown, spans } = applyAccepted(seg.text, index.bySegment.get(seg.index) ?? []);
  const edited = editedText.replace(/\s*\n\s*/g, " ").trim();
  const toSource = (pos: number) => {
    let shift = 0;
    for (const sp of spans) {
      if (sp.appliedEnd > pos) break;
      shift = sp.end - sp.appliedEnd;
    }
    return pos + shift;
  };

  const edits: TextEdit[] = [];
  for (const hunk of diffHunks(shown, edited)) {
    let { start, end, right } = hunk;
    let sourceStart = -1;
    let sourceEnd = -1;
    for (const sp of spans) {
      const touches =
        sp.appliedStart === sp.appliedEnd
          ? start < sp.appliedStart && end > sp.appliedStart
          : start < sp.appliedEnd && end > sp.appliedStart;
      if (!touches) continue;
      if (sp.appliedStart <= start) {
        right = shown.slice(sp.appliedStart, start) + right;
        start = sp.appliedStart;
        sourceStart = sp.start;
      }
      if (sp.appliedEnd >= end) {
        right += shown.slice(end, sp.appliedEnd);
        end = sp.appliedEnd;
        sourceEnd = sp.end;
      }
    }
    if (sourceStart < 0) sourceStart = toSource(start);
    if (sourceEnd < 0) sourceEnd = toSource(end);
    const wrongText = seg.text.slice(sourceStart, sourceEnd);
    const rightText = right.normalize("NFC");
    if (!wrongText || wrongText.normalize("NFC") === rightText) continue;
    edits.push({ segmentIndex: seg.index, start: sourceStart, wrongText, rightText });
  }
  return edits;
}

export function isEditTooLong(edit: TextEdit): boolean {
  return edit.wrongText.length > MAX_WRONG_LENGTH || edit.rightText.length > MAX_RIGHT_LENGTH;
}

/** Other places with the same mistake that nobody has touched yet. */
export function findSamePhrase(
  segments: readonly DraftSegment[],
  index: SuggestionIndex,
  edit: TextEdit,
  maxItems = 20
): TextEdit[] {
  const { wrongText, rightText } = edit;
  if (splitClusters(wrongText).length < 3) return [];
  const out: TextEdit[] = [];
  for (const seg of segments) {
    let at = seg.text.indexOf(wrongText);
    while (at >= 0) {
      const end = at + wrongText.length;
      const whole = normalizeRange(seg.text, at, end);
      const isSelf = seg.index === edit.segmentIndex && rangesOverlap({ start: at, end }, { start: edit.start, end: edit.start + wrongText.length });
      if (
        !isSelf &&
        whole?.start === at &&
        whole.end === end &&
        // Already contains the corrected wording (e.g. adding a missing prefix).
        !(rightText && seg.text.startsWith(rightText, at - Math.max(0, rightText.indexOf(wrongText)))) &&
        findOverlaps(index, { segmentIndex: seg.index, start: at, end }).length === 0
      ) {
        out.push({ segmentIndex: seg.index, start: at, wrongText, rightText });
        if (out.length >= maxItems) return out;
      }
      at = seg.text.indexOf(wrongText, end);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
export type InlineRun =
  | { kind: "plain"; start: number; text: string }
  | { kind: "change"; start: number; text: string; items: LocatedSuggestion[] };

/** Groups overlapping open suggestions into one visual spot. */
export function buildRuns(text: string, located: readonly LocatedSuggestion[]): InlineRun[] {
  const open = located.filter(isOpen).sort((a, b) => a.start - b.start || a.end - b.end);
  const runs: InlineRun[] = [];
  let cursor = 0;
  let i = 0;
  while (i < open.length) {
    const start = open[i].start;
    let end = open[i].end;
    const items = [open[i++]];
    while (i < open.length && open[i].start < end) {
      end = Math.max(end, open[i].end);
      items.push(open[i++]);
    }
    if (start > cursor) runs.push({ kind: "plain", start: cursor, text: text.slice(cursor, start) });
    runs.push({ kind: "change", start, text: text.slice(start, end), items });
    cursor = end;
  }
  if (cursor < text.length || runs.length === 0) {
    runs.push({ kind: "plain", start: cursor, text: text.slice(cursor) });
  }
  return runs;
}

/** Accepted corrections in the format of `training/burmese_corrections.jsonl` (no names). */
export function buildAcceptedJsonl(
  suggestions: readonly TextSuggestion[],
  meta: { urlSlug: string; itemTitle: string; targetFilePath: string }
): string {
  return suggestions
    .filter((s) => s.status === "accepted")
    .map((s) =>
      JSON.stringify({
        id: s.id,
        date: new Date(s.updatedAtMs).toISOString().slice(0, 10),
        collection: "discourses",
        ...meta,
        kind: "segment",
        timestamp: s.anchorTag,
        before: s.wrongText,
        after: s.rightText,
        phraseChange: { misheard: s.wrongText, corrected: s.rightText },
        errorType: s.errorType === "asr_repetition" ? "spelling" : s.errorType,
        note: s.comment,
        status: "live",
      })
    )
    .join("\n");
}

// ---------------------------------------------------------------------------
// Untrusted input (browser storage, imported files)
// ---------------------------------------------------------------------------
export function sanitizeSuggestion(raw: unknown): TextSuggestion | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
  const id = str(r.id, 128);
  const wrongText = str(r.wrongText, MAX_WRONG_LENGTH + 1);
  const rightText = str(r.rightText, MAX_RIGHT_LENGTH + 1);
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !wrongText || wrongText === rightText) return null;
  if (wrongText.length > MAX_WRONG_LENGTH || rightText.length > MAX_RIGHT_LENGTH) return null;
  const segmentIndex = Math.trunc(num(r.segmentIndex, -1));
  const start = Math.trunc(num(r.start, -1));
  if (segmentIndex < 0 || start < 0) return null;
  const status = r.status as SuggestionStatus;
  const errorType = r.errorType as EditingErrorCategory;
  return {
    id,
    segmentIndex,
    anchorTag: str(r.anchorTag, 24),
    start,
    wrongText,
    rightText,
    contextBefore: str(r.contextBefore, CONTEXT_LENGTH),
    contextAfter: str(r.contextAfter, CONTEXT_LENGTH),
    comment: str(r.comment, MAX_COMMENT_LENGTH),
    errorType: EDITING_ERROR_CATEGORIES.includes(errorType) ? errorType : "spelling",
    audioSeconds: Math.max(-1, Math.round(num(r.audioSeconds, -1))),
    authorUid: str(r.authorUid, 128),
    authorName: str(r.authorName, MAX_AUTHOR_LENGTH) || "Yogi",
    status: ["pending", "accepted", "rejected", "withdrawn"].includes(status) ? status : "pending",
    supporterUids: Array.isArray(r.supporterUids)
      ? r.supporterUids.filter((u): u is string => typeof u === "string").slice(0, MAX_SUPPORTERS)
      : [],
    resolvedById: str(r.resolvedById, 128),
    createdAtMs: num(r.createdAtMs, 0),
    updatedAtMs: num(r.updatedAtMs, 0),
  };
}

export function sanitizeSuggestionList(raw: unknown): TextSuggestion[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, TextSuggestion>();
  for (const item of raw) {
    const s = sanitizeSuggestion(item);
    if (s) byId.set(s.id, s);
  }
  return [...byId.values()];
}

/**
 * A signed-in yogi opening a suggestion file: its open suggestions become unsent
 * drafts, sent under this account. The id is kept, so opening the same file twice
 * cannot create a second copy; the name the yogi wrote stays.
 */
export function adoptImported(
  incoming: readonly TextSuggestion[],
  knownIds: ReadonlySet<string>
): TextSuggestion[] {
  return incoming
    .filter((s) => s.status === "pending" && !knownIds.has(s.id))
    .map((s) => ({ ...s, authorUid: "", supporterUids: [], resolvedById: "" }));
}

/**
 * The first version of this page only saved to the browser although its button said
 * "send". Recover what yogis wrote so it can really be sent. Demo and automatic
 * entries are skipped, as is anything whose phrase is no longer in the transcript.
 */
export function recoverLegacySuggestions(
  segments: readonly DraftSegment[],
  legacy: unknown
): TextSuggestion[] {
  const list = (legacy as { suggestions?: unknown } | null)?.suggestions;
  if (!Array.isArray(list)) return [];
  const out: TextSuggestion[] = [];
  for (const item of list) {
    const r = item as Record<string, unknown> | null;
    if (!r || typeof r.id !== "string" || r.id.startsWith("demo-")) continue;
    if (r.source !== "yogi" || r.status === "rejected") continue;
    const seg = segments[Number(r.segmentIndex)];
    const wrong = String(r.wrongText ?? "");
    const start = seg && wrong ? seg.text.indexOf(wrong) : -1;
    if (start < 0) continue;
    const s = sanitizeSuggestion({
      ...r,
      ...buildContext(seg.text, start, start + wrong.length),
      id: r.id,
      anchorTag: getSegmentAnchorTag(seg),
      start,
      status: "pending",
      authorUid: "",
      authorName: r.author === "Yogi Demo" ? "Yogi" : r.author,
      createdAtMs: Date.parse(String(r.createdAt)) || 0,
      updatedAtMs: Date.parse(String(r.createdAt)) || 0,
    });
    if (s) out.push(s);
  }
  return out;
}
