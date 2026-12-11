import { parseTranscript, type TranscriptSegment } from "../data/lectures";

export const OWNER_ADMIN_EMAIL = "theartofnoting@gmail.com";

export const DEFAULT_AUTHORIZED_PROOFREADER_EMAILS: readonly string[] = [
  "final.enlightenment@gmail.com",
];

export const BURMESE_FILE_PATH_PATTERN =
  /^public\/assets\/(discourses|practice)\/[a-zA-Z0-9._/\- ]+_burm\.txt$/;

export const MAX_TEXT_LENGTH = 450000;
export const MAX_NOTE_LENGTH = 1000;
export const MAX_DISPLAY_NAME_LENGTH = 120;

export interface EditableBurmeseSegment {
  id: string;
  index: number;
  timestamp: string | null;
  seconds: number | null;
  speaker: string | null;
  originalText: string;
  text: string;
}

export interface EditableBurmeseDocument {
  /** Preserved leading comment header (e.g. `<!-- 001_..._burm.txt -->`), if present */
  leadingComment: string | null;
  originalTitle: string;
  title: string;
  segments: EditableBurmeseSegment[];
}

export interface BurmeseSegmentDiff {
  kind: "title" | "segment";
  label: string;
  timestamp: string | null;
  before: string;
  after: string;
}

/**
 * Deterministic, Firestore-rule-safe email key matching:
 * `email.lower().replace('[^a-z0-9_\\-]', '_')`
 */
export function normalizeEmailKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .slice(0, 128);
}

export function isValidEmailAddress(email: string): boolean {
  const clean = email.trim().toLowerCase();
  return (
    clean.length >= 5 &&
    clean.length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
  );
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase() === OWNER_ADMIN_EMAIL;
}

export function isBootstrapProofreaderEmail(
  email: string | null | undefined
): boolean {
  const clean = (email ?? "").trim().toLowerCase();
  return DEFAULT_AUTHORIZED_PROOFREADER_EMAILS.includes(clean);
}

/**
 * Strictly validates that a repository file path targets ONLY a Burmese
 * transcript (`*_burm.txt`) inside `public/assets/discourses/` or `public/assets/practice/`.
 */
export function isValidBurmeseTranscriptPath(filePath: string): boolean {
  const clean = (filePath ?? "").trim();
  if (clean.length < 20 || clean.length > 260) return false;
  if (clean.includes("..")) return false;
  if (clean.includes("/audio/") || clean.includes("/visuals/")) return false;
  return BURMESE_FILE_PATH_PATTERN.test(clean);
}

/**
 * Parses a raw Burmese `.txt` file into an editable title + ordered `[MM:SS]` segments
 * while preserving any optional leading HTML comment so timestamps and formatting never break.
 */
export function parseBurmeseEditableDocument(
  rawText: string
): EditableBurmeseDocument {
  const normalized = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  let leadingComment: string | null = null;
  let bodyForParse = normalized;
  const firstNonEmptyIdx = lines.findIndex((l) => l.trim().length > 0);
  if (
    firstNonEmptyIdx >= 0 &&
    /^<!--.*-->$/.test(lines[firstNonEmptyIdx].trim())
  ) {
    leadingComment = lines[firstNonEmptyIdx].trim();
    bodyForParse = [
      ...lines.slice(0, firstNonEmptyIdx),
      ...lines.slice(firstNonEmptyIdx + 1),
    ].join("\n");
  }

  const parsed = parseTranscript(bodyForParse);
  const title = parsed.headerTitle ?? "";
  const segments: EditableBurmeseSegment[] = parsed.segments.map(
    (seg: TranscriptSegment, index: number) => ({
      id: `seg-${index}`,
      index,
      timestamp: seg.timestamp,
      seconds: seg.seconds,
      speaker: seg.speaker,
      originalText: seg.text,
      text: seg.text,
    })
  );

  return {
    leadingComment,
    originalTitle: title,
    title,
    segments,
  };
}

/**
 * Reconstructs a clean UTF-8 Burmese `.txt` file from the edited document,
 * preserving every `[MM:SS]` timestamp and speaker prefix intact.
 */
export function serializeBurmeseEditableDocument(
  doc: EditableBurmeseDocument
): string {
  const blocks: string[] = [];

  if (doc.leadingComment) {
    blocks.push(doc.leadingComment);
  }

  const cleanTitle = doc.title.trim();
  if (cleanTitle) {
    blocks.push(cleanTitle);
  }

  for (const seg of doc.segments) {
    const body = seg.text.trim();
    if (!body) continue;
    const prefixParts: string[] = [];
    if (seg.timestamp) {
      prefixParts.push(`[${seg.timestamp}]`);
    }
    if (seg.speaker) {
      prefixParts.push(`${seg.speaker}:`);
    }
    blocks.push(prefixParts.length > 0 ? `${prefixParts.join(" ")} ${body}` : body);
  }

  return `${blocks.join("\n\n")}\n`;
}

/**
 * Computes exact segment-level diffs between original and edited Burmese documents.
 */
export function computeEditableDocumentDiffs(
  doc: EditableBurmeseDocument
): BurmeseSegmentDiff[] {
  const diffs: BurmeseSegmentDiff[] = [];

  if (doc.title.trim() !== doc.originalTitle.trim()) {
    diffs.push({
      kind: "title",
      label: "Title",
      timestamp: null,
      before: doc.originalTitle.trim(),
      after: doc.title.trim(),
    });
  }

  for (const seg of doc.segments) {
    if (seg.text.trim() !== seg.originalText.trim()) {
      diffs.push({
        kind: "segment",
        label: seg.timestamp ? `[${seg.timestamp}]` : `#${seg.index + 1}`,
        timestamp: seg.timestamp,
        before: seg.originalText.trim(),
        after: seg.text.trim(),
      });
    }
  }

  return diffs;
}

/**
 * Computes clean segment-level diffs between two raw Burmese `.txt` snapshots
 * (used in the Admin review queue before creating a GitHub Pull Request).
 */
export function computeRawTranscriptDiffs(
  originalRaw: string,
  proposedRaw: string
): BurmeseSegmentDiff[] {
  const orig = parseBurmeseEditableDocument(originalRaw);
  const prop = parseBurmeseEditableDocument(proposedRaw);
  const diffs: BurmeseSegmentDiff[] = [];

  if (orig.title.trim() !== prop.title.trim()) {
    diffs.push({
      kind: "title",
      label: "Title",
      timestamp: null,
      before: orig.title.trim(),
      after: prop.title.trim(),
    });
  }

  const maxLen = Math.max(orig.segments.length, prop.segments.length);
  for (let i = 0; i < maxLen; i += 1) {
    const a = orig.segments[i];
    const b = prop.segments[i];
    const before = a?.text.trim() ?? "";
    const after = b?.text.trim() ?? "";
    if (before !== after) {
      const ts = b?.timestamp ?? a?.timestamp ?? null;
      diffs.push({
        kind: "segment",
        label: ts ? `[${ts}]` : `#${i + 1}`,
        timestamp: ts,
        before,
        after,
      });
    }
  }

  return diffs;
}

/**
 * Builds a clean GitHub branch name strictly prefixed with `proofread/burmese-`.
 */
export function buildProofreadBranchName(
  urlSlug: string,
  nowMs: number = Date.now()
): string {
  const safeSlug = urlSlug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const stamp = new Date(nowMs)
    .toISOString()
    .replace(/[-:T.Z]/g, "")
    .slice(0, 14);
  return `proofread/burmese-${safeSlug || "text"}-${stamp}`;
}
