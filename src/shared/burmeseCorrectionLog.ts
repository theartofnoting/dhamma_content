import type { BurmeseRevisionRecord } from "../services/proofreadStore";
import {
  computeRawTranscriptDiffs,
  type BurmeseErrorType,
  type BurmeseLivePatchRecord,
} from "./burmeseProofread";

export const GEMINI_CORRECTIONS_JSONL_PATH =
  "training/burmese_corrections.jsonl";
export const GEMINI_CORRECTIONS_GUIDE_PATH =
  "training/gemini_burmese_correction_guide.md";

export interface PhraseReplacement {
  misheard: string;
  corrected: string;
}

/**
 * DECISION (ADR-010): AI-ready, strictly PII-free Burmese ASR correction record.
 * Captures atomic `{ misheard -> corrected }` pairs together with surrounding
 * `contextSnippet` and `errorType` so Gemini transcription/post-editing prompts
 * avoid homophone over-correction and prioritize recurring Pāli/Myanmar ASR errors.
 */
export interface BurmeseCorrectionEntry {
  id: string;
  date: string;
  collection: "discourses" | "practice";
  urlSlug: string;
  itemTitle: string;
  targetFilePath: string;
  kind: "title" | "segment";
  timestamp: string | null;
  before: string;
  after: string;
  phraseChange: PhraseReplacement | null;
  contextSnippet?: string;
  errorType?: BurmeseErrorType;
  note: string;
  status: "live" | "pending" | "pr_created" | "rejected";
}

export interface RecurringMistakePattern {
  misheard: string;
  corrected: string;
  errorType: BurmeseErrorType;
  count: number;
  sampleTimestamp: string | null;
  sampleItemTitle: string;
  sampleContext: string;
}

export interface BatchedBurmeseFileUpdate {
  targetFilePath: string;
  proposedText: string;
  urlSlug: string;
  itemTitle: string;
  revisionIds: string[];
  totalChangedSegments: number;
  authors: string[];
  notes: string[];
}

const BOUNDARY_CHARS = new Set([
  " ",
  "\t",
  "\n",
  "\r",
  "။",
  "၊",
  ",",
  ".",
  ";",
  ":",
  "?",
  "!",
  "(",
  ")",
  "“",
  "”",
  '"',
  "'",
]);

/**
 * Extracts the minimal differing Burmese/Pali phrase span between an original
 * AI-transcribed string and the Sayadaw-corrected string, expanding slightly
 * to clean word/punctuation boundaries so Gemini sees clean phrase pairs.
 */
export function extractMinimalPhraseChange(
  beforeRaw: string,
  afterRaw: string
): PhraseReplacement | null {
  const before = beforeRaw.trim();
  const after = afterRaw.trim();
  if (!before || !after || before === after) return null;

  const beforeChars = Array.from(before);
  const afterChars = Array.from(after);

  let prefix = 0;
  const minLen = Math.min(beforeChars.length, afterChars.length);
  while (prefix < minLen && beforeChars[prefix] === afterChars[prefix]) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    beforeChars[beforeChars.length - 1 - suffix] ===
      afterChars[afterChars.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  let startB = prefix;
  let startA = prefix;
  let expandLeft = 0;
  while (
    startB > 0 &&
    startA > 0 &&
    expandLeft < 16 &&
    !BOUNDARY_CHARS.has(beforeChars[startB - 1])
  ) {
    startB -= 1;
    startA -= 1;
    expandLeft += 1;
  }

  let endB = beforeChars.length - suffix;
  let endA = afterChars.length - suffix;
  let expandRight = 0;
  while (
    endB < beforeChars.length &&
    endA < afterChars.length &&
    expandRight < 16 &&
    !BOUNDARY_CHARS.has(beforeChars[endB])
  ) {
    endB += 1;
    endA += 1;
    expandRight += 1;
  }

  const misheard = beforeChars.slice(startB, endB).join("").trim();
  const corrected = afterChars.slice(startA, endA).join("").trim();

  if (!misheard || !corrected || misheard === corrected) return null;
  if (misheard.length > 140 || corrected.length > 140) return null;

  return { misheard, corrected };
}

/**
 * Converts instant highlight-to-fix `BurmeseLivePatchRecord` items into
 * high-precision AI correction entries (exact atomic word/phrase pair + context + category).
 */
export function buildBurmeseCorrectionEntriesFromLivePatches(
  patches: readonly BurmeseLivePatchRecord[],
  options?: { activeOnly?: boolean }
): BurmeseCorrectionEntry[] {
  const activeOnly = options?.activeOnly ?? true;
  const entries: BurmeseCorrectionEntry[] = [];
  const seenKeys = new Set<string>();

  for (const patch of patches) {
    if (activeOnly && !patch.active) continue;
    const before = patch.wrongText.trim();
    const after = patch.rightText.trim();
    if (!before || !after || before === after) continue;

    const dedupeKey = `${patch.targetFilePath}::${patch.timestamp}::${before}=>${after}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const isoDate = patch.createdAtMs
      ? new Date(patch.createdAtMs).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    entries.push({
      id: patch.id,
      date: isoDate,
      collection: patch.collection,
      urlSlug: patch.urlSlug,
      itemTitle: patch.itemTitle,
      targetFilePath: patch.targetFilePath,
      kind: patch.segmentIndex === -1 ? "title" : "segment",
      timestamp: patch.timestamp.trim() || null,
      before,
      after,
      phraseChange: { misheard: before, corrected: after },
      contextSnippet: patch.contextSnippet.trim() || undefined,
      errorType: patch.errorType,
      note: patch.note.trim(),
      status: "live",
    });
  }

  return entries;
}

/**
 * Extracts PII-free Burmese correction pairs from legacy Firestore revisions
 * (excluding rejected proposals by default).
 */
export function buildBurmeseCorrectionEntries(
  revisions: BurmeseRevisionRecord[],
  options?: { includePending?: boolean }
): BurmeseCorrectionEntry[] {
  const includePending = options?.includePending ?? true;
  const entries: BurmeseCorrectionEntry[] = [];
  const seenKeys = new Set<string>();

  for (const rev of revisions) {
    if (rev.status === "rejected") continue;
    if (!includePending && rev.status !== "pr_created") continue;

    const diffs = computeRawTranscriptDiffs(rev.originalText, rev.proposedText);
    const isoDate = rev.createdAtMs
      ? new Date(rev.createdAtMs).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    diffs.forEach((diff, idx) => {
      const before = diff.before.trim();
      const after = diff.after.trim();
      if (!before || !after || before === after) return;

      const dedupeKey = `${rev.targetFilePath}::${diff.label}::${before}=>${after}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      entries.push({
        id: `${rev.id}_${idx}`,
        date: isoDate,
        collection: rev.collection,
        urlSlug: rev.urlSlug,
        itemTitle: rev.itemTitle,
        targetFilePath: rev.targetFilePath,
        kind: diff.kind,
        timestamp: diff.timestamp,
        before,
        after,
        phraseChange: extractMinimalPhraseChange(before, after),
        contextSnippet: before.slice(0, 240),
        errorType: "spelling",
        note: rev.proofreaderNote.trim(),
        status: rev.status,
      });
    });
  }

  return entries;
}

/**
 * Combines live highlight patches and legacy revision diffs into one deduplicated,
 * PII-free list (prioritizing higher-precision highlight patches first).
 */
export function buildCombinedBurmeseCorrectionEntries(
  revisions: BurmeseRevisionRecord[],
  livePatches: readonly BurmeseLivePatchRecord[] = []
): BurmeseCorrectionEntry[] {
  const fromPatches = buildBurmeseCorrectionEntriesFromLivePatches(livePatches);
  const fromRevisions = buildBurmeseCorrectionEntries(revisions, {
    includePending: true,
  });

  const combined: BurmeseCorrectionEntry[] = [];
  const seen = new Set<string>();
  for (const entry of [...fromPatches, ...fromRevisions]) {
    const pairKey = entry.phraseChange
      ? `${entry.targetFilePath}::${entry.timestamp ?? ""}::${entry.phraseChange.misheard}=>${entry.phraseChange.corrected}`
      : `${entry.targetFilePath}::${entry.timestamp ?? ""}::${entry.before}=>${entry.after}`;
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);
    combined.push(entry);
  }
  return combined;
}

/**
 * Aggregates repeated Burmese / Pali misheard phrases sorted by frequency
 * so Gemini prioritizes the highest-impact recurring errors first.
 */
export function extractRecurringMistakePatterns(
  entries: BurmeseCorrectionEntry[]
): RecurringMistakePattern[] {
  const map = new Map<string, RecurringMistakePattern>();

  for (const entry of entries) {
    const pair = entry.phraseChange;
    if (!pair) continue;
    const key = `${pair.misheard}=>${pair.corrected}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (!existing.sampleContext && entry.contextSnippet) {
        existing.sampleContext = entry.contextSnippet;
      }
    } else {
      map.set(key, {
        misheard: pair.misheard,
        corrected: pair.corrected,
        errorType: entry.errorType ?? "spelling",
        count: 1,
        sampleTimestamp: entry.timestamp,
        sampleItemTitle: entry.itemTitle,
        sampleContext: entry.contextSnippet ?? "",
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.misheard.localeCompare(b.misheard)
  );
}

/**
 * Merges newly extracted correction entries with any existing JSONL file in GitHub,
 * preserving full historical corrections without duplicate rows and ZERO PII.
 */
export function mergeBurmeseCorrectionsJsonl(
  existingJsonl: string | null,
  newEntries: BurmeseCorrectionEntry[]
): string {
  const lines: string[] = [];
  const seen = new Set<string>();

  if (existingJsonl && existingJsonl.trim()) {
    for (const rawLine of existingJsonl.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed) as Partial<BurmeseCorrectionEntry>;
        const key = `${parsed.targetFilePath ?? ""}::${parsed.timestamp ?? ""}::${(parsed.before ?? "").trim()}=>${(parsed.after ?? "").trim()}`;
        if (!seen.has(key)) {
          seen.add(key);
          lines.push(JSON.stringify(parsed));
        }
      } catch {
        // Skip malformed lines safely
      }
    }
  }

  for (const entry of newEntries) {
    const key = `${entry.targetFilePath}::${entry.timestamp ?? ""}::${entry.before}=>${entry.after}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // Explicitly omit any PII (no emails, no UIDs, no display names)
    lines.push(
      JSON.stringify({
        date: entry.date,
        collection: entry.collection,
        urlSlug: entry.urlSlug,
        itemTitle: entry.itemTitle,
        targetFilePath: entry.targetFilePath,
        kind: entry.kind,
        timestamp: entry.timestamp,
        before: entry.before,
        after: entry.after,
        phraseChange: entry.phraseChange,
        errorType: entry.errorType ?? "spelling",
        ...(entry.contextSnippet ? { contextSnippet: entry.contextSnippet } : {}),
        ...(entry.note ? { note: entry.note } : {}),
      })
    );
  }

  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}

/**
 * Parses a JSONL correction dataset back into BurmeseCorrectionEntry objects
 * so the Markdown guide reflects the complete cumulative history.
 */
export function parseBurmeseCorrectionsJsonl(
  jsonl: string
): BurmeseCorrectionEntry[] {
  const out: BurmeseCorrectionEntry[] = [];
  let idx = 0;
  for (const rawLine of jsonl.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed) as Partial<BurmeseCorrectionEntry>;
      if (typeof obj.before !== "string" || typeof obj.after !== "string") {
        continue;
      }
      out.push({
        id: obj.id || `hist_${idx}`,
        date: typeof obj.date === "string" ? obj.date : "",
        collection: obj.collection === "practice" ? "practice" : "discourses",
        urlSlug: typeof obj.urlSlug === "string" ? obj.urlSlug : "",
        itemTitle: typeof obj.itemTitle === "string" ? obj.itemTitle : "",
        targetFilePath:
          typeof obj.targetFilePath === "string" ? obj.targetFilePath : "",
        kind: obj.kind === "title" ? "title" : "segment",
        timestamp: typeof obj.timestamp === "string" ? obj.timestamp : null,
        before: obj.before,
        after: obj.after,
        phraseChange:
          obj.phraseChange &&
          typeof obj.phraseChange.misheard === "string" &&
          typeof obj.phraseChange.corrected === "string"
            ? obj.phraseChange
            : extractMinimalPhraseChange(obj.before, obj.after),
        contextSnippet:
          typeof obj.contextSnippet === "string"
            ? obj.contextSnippet
            : undefined,
        errorType:
          obj.errorType === "pali_loanword" ||
          obj.errorType === "homophone" ||
          obj.errorType === "spelling" ||
          obj.errorType === "punctuation" ||
          obj.errorType === "missing_phrase"
            ? obj.errorType
            : "spelling",
        note: typeof obj.note === "string" ? obj.note : "",
        status: "pr_created",
      });
      idx += 1;
    } catch {
      // ignore malformed line
    }
  }
  return out;
}

/**
 * Generates a ready-to-feed Markdown prompt & few-shot correction guide for Gemini
 * audio transcription models (injected automatically into `scripts/process-drive-discourses.ts`).
 */
export function buildGeminiBurmeseCorrectionGuideMarkdown(
  entries: BurmeseCorrectionEntry[],
  updatedDate: string = new Date().toISOString().slice(0, 10)
): string {
  const patterns = extractRecurringMistakePatterns(entries);
  const topPatterns = patterns.slice(0, 100);
  const recentExamples = entries.slice(-40).reverse();

  const lines: string[] = [
    `# Gemini Burmese Dhamma Transcription Correction Guide`,
    ``,
    `> Auto-generated from Sayadaw highlight-to-fix proofreading edits (zero PII). Last updated: ${updatedDate}.`,
    `> Total verified corrections captured: **${entries.length}** (${patterns.length} unique phrase/spelling fixes).`,
    ``,
    `## Instructions for Gemini Transcription Model`,
    `When transcribing Theravāda Vipassanā Dhamma audio in Burmese (Myanmar Unicode):`,
    `1. Strictly preserve Myanmar Unicode spelling, stacked Pāli consonants (e.g., ဿ, ဋ္ဌ, ဗ္ဗ, ဏ္ဍ, န္တ, က္ခ), and Dhamma terminology.`,
    `2. Avoid every recurring AI transcription error listed in the **Glossary of Common Mistakes** below, verifying surrounding context for homophones.`,
    `3. Follow Myanmar punctuation (\`။\`, \`၊\`) and spoken phrasing shown in the **Sayadaw-Verified Examples**.`,
    `4. Keep every \`[MM:SS]\` timestamp intact at the start of each segment.`,
    ``,
  ];

  if (topPatterns.length > 0) {
    lines.push(
      `## 1. Glossary of Common Burmese / Pāli Mistakes (Avoid → Use)`,
      ``,
      `| Avoid (AI Misheard / Misspelled) | Use Instead (Sayadaw Verified) | Category | Occurrences |`,
      `|---|---|---|---:|`
    );
    for (const p of topPatterns) {
      const avoid = p.misheard.replace(/\|/g, "\\|").replace(/\n/g, " ");
      const use = p.corrected.replace(/\|/g, "\\|").replace(/\n/g, " ");
      lines.push(`| ${avoid} | ${use} | \`${p.errorType}\` | ${p.count} |`);
    }
    lines.push(``);
  }

  if (recentExamples.length > 0) {
    lines.push(
      `## 2. Few-Shot Contextual Corrections (Recent Verified Examples)`,
      ``
    );
    recentExamples.forEach((ex, i) => {
      const loc = ex.timestamp ? ` [${ex.timestamp}]` : "";
      const tag = ex.errorType ? ` · \`${ex.errorType}\`` : "";
      lines.push(
        `### Example ${i + 1} — ${ex.itemTitle || ex.urlSlug}${loc}${tag}`
      );
      lines.push(`- **Wrong (AI draft):** ${ex.before.replace(/\n/g, " ")}`);
      lines.push(`- **Correct (Verified):** ${ex.after.replace(/\n/g, " ")}`);
      if (ex.contextSnippet && ex.contextSnippet !== ex.before) {
        lines.push(
          `- **Context:** ${ex.contextSnippet.replace(/\n/g, " ")}`
        );
      }
      if (ex.note) {
        lines.push(`- **Editor note:** ${ex.note.replace(/\n/g, " ")}`);
      }
      lines.push(``);
    });
  } else {
    lines.push(
      `_No Burmese corrections captured yet. Corrections will populate here automatically as Sayadaw submits highlight fixes._`,
      ``
    );
  }

  return `${lines.join("\n")}\n`;
}

/**
 * Consolidates multiple selected pending revisions into ONE deduplicated file list
 * per `targetFilePath` (using the newest submission per file) so a single GitHub PR
 * can publish an entire proofreading session in ONE build instead of N builds.
 */
export function consolidateRevisionsForBatchPr(
  revisions: BurmeseRevisionRecord[]
): BatchedBurmeseFileUpdate[] {
  const sorted = [...revisions].sort((a, b) => a.createdAtMs - b.createdAtMs);
  const byFile = new Map<string, BatchedBurmeseFileUpdate>();

  for (const rev of sorted) {
    const existing = byFile.get(rev.targetFilePath);
    if (!existing) {
      byFile.set(rev.targetFilePath, {
        targetFilePath: rev.targetFilePath,
        proposedText: rev.proposedText,
        urlSlug: rev.urlSlug,
        itemTitle: rev.itemTitle,
        revisionIds: [rev.id],
        totalChangedSegments: rev.changedSegmentCount,
        authors: rev.authorName ? [rev.authorName] : [],
        notes: rev.proofreaderNote.trim() ? [rev.proofreaderNote.trim()] : [],
      });
    } else {
      existing.proposedText = rev.proposedText;
      existing.revisionIds.push(rev.id);
      existing.totalChangedSegments += rev.changedSegmentCount;
      if (rev.authorName && !existing.authors.includes(rev.authorName)) {
        existing.authors.push(rev.authorName);
      }
      const trimmedNote = rev.proofreaderNote.trim();
      if (trimmedNote && !existing.notes.includes(trimmedNote)) {
        existing.notes.push(trimmedNote);
      }
    }
  }

  return Array.from(byFile.values());
}
