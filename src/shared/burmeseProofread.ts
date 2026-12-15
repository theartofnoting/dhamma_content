import { parseTranscript, type TranscriptSegment } from "../data/lectures";

/**
 * DECISION (ADR-009): Never store plaintext personal/owner/Sayadaw Gmail addresses
 * in public client JS, unit tests, or GitHub source files. We verify bootstrap owner
 * and pre-authorized proofreader identities via SHA-256 hashes of normalized lowercase
 * emails (matching Firestore Rules `hashing.sha256(...)`), keeping every Gmail private.
 */
const DEFAULT_OWNER_ADMIN_EMAIL_SHA256 =
  "4849d6482a89d38324779c234976e7cc905ba2afc5031e744b0308d4db95d76e";

const BOOTSTRAP_PROOFREADER_EMAIL_SHA256: readonly string[] = [
  "d4b6584fec9f5550cfdee748a2cca67455ebb338a55298c41068448ea8e8b4fd",
];

export const BURMESE_FILE_PATH_PATTERN =
  /^public\/assets\/(discourses|practice)\/[a-zA-Z0-9._/\- ]+_burm\.txt$/;

export const MAX_TEXT_LENGTH = 450000;
export const MAX_NOTE_LENGTH = 1000;
export const MAX_DISPLAY_NAME_LENGTH = 120;
export const MAX_PATCH_WRONG_LENGTH = 400;
export const MAX_PATCH_RIGHT_LENGTH = 600;
export const MAX_PATCH_CONTEXT_LENGTH = 400;
export const MAX_PATCH_NOTE_LENGTH = 500;

export type BurmeseErrorType =
  | "pali_loanword"
  | "homophone"
  | "spelling"
  | "punctuation"
  | "missing_phrase";

export const BURMESE_ERROR_TYPES: readonly BurmeseErrorType[] = [
  "spelling",
  "pali_loanword",
  "homophone",
  "punctuation",
  "missing_phrase",
];

export interface BurmeseLivePatchRecord {
  id: string;
  collection: "discourses" | "practice";
  itemId: string;
  urlSlug: string;
  itemTitle: string;
  targetFilePath: string;
  /** -1 targets the Burmese document title; >= 0 targets segment index */
  segmentIndex: number;
  timestamp: string;
  wrongText: string;
  rightText: string;
  contextSnippet: string;
  errorType: BurmeseErrorType;
  note: string;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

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

// ---------------------------------------------------------------------------
// Synchronous FIPS 180-4 SHA-256 (UTF-8 -> lowercase hex) for zero-PII checks
// ---------------------------------------------------------------------------
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(n: number, x: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;

  const view = new DataView(buf.buffer);
  const hiBits = Math.floor(bitLen / 0x100000000);
  const loBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hiBits, false);
  view.setUint32(paddedLen - 4, loBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, "0"))
    .join("");
}

function resolveOwnerEmailHash(): string {
  const envHash =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.VITE_OWNER_ADMIN_EMAIL_SHA256 as string | undefined)
      : undefined;
  const clean = (envHash ?? "").trim().toLowerCase();
  if (/^[a-f0-9]{64}$/.test(clean)) return clean;
  return DEFAULT_OWNER_ADMIN_EMAIL_SHA256;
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
  const clean = (email ?? "").trim().toLowerCase();
  if (!clean) return false;
  return sha256Hex(clean) === resolveOwnerEmailHash();
}

export function isBootstrapProofreaderEmail(
  email: string | null | undefined
): boolean {
  const clean = (email ?? "").trim().toLowerCase();
  if (!clean) return false;
  const digest = sha256Hex(clean);
  return BOOTSTRAP_PROOFREADER_EMAIL_SHA256.includes(digest);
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
 * Extracts a compact Burmese context window surrounding a highlighted phrase
 * (used both for disambiguating duplicate words and for AI ASR training context).
 */
export function extractContextSnippet(
  fullSegmentText: string,
  wrongText: string,
  selectionStart?: number,
  radius = 80
): string {
  const cleanSeg = fullSegmentText.replace(/\s+/g, " ").trim();
  const cleanWrong = wrongText.trim();
  if (!cleanSeg) return "";
  if (!cleanWrong) return cleanSeg.slice(0, MAX_PATCH_CONTEXT_LENGTH);

  let idx =
    typeof selectionStart === "number" && selectionStart >= 0
      ? fullSegmentText.indexOf(cleanWrong, Math.max(0, selectionStart - 4))
      : fullSegmentText.indexOf(cleanWrong);
  if (idx < 0) {
    idx = cleanSeg.indexOf(cleanWrong);
  }
  if (idx < 0) {
    return cleanSeg.slice(0, MAX_PATCH_CONTEXT_LENGTH);
  }

  const start = Math.max(0, idx - radius);
  const end = Math.min(cleanSeg.length, idx + cleanWrong.length + radius);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < cleanSeg.length ? "…" : "";
  return `${prefix}${cleanSeg.slice(start, end).trim()}${suffix}`.slice(
    0,
    MAX_PATCH_CONTEXT_LENGTH
  );
}

/**
 * Replaces the best-matching occurrence of `wrongText` inside `segmentText`,
 * using `contextSnippet` to disambiguate if the same phrase appears twice.
 */
function replacePhraseWithContext(
  segmentText: string,
  wrongText: string,
  rightText: string,
  contextSnippet: string
): string {
  if (!wrongText || wrongText === rightText) return segmentText;
  if (segmentText.trim() === wrongText.trim()) {
    return rightText;
  }

  const firstIdx = segmentText.indexOf(wrongText);
  if (firstIdx < 0) return segmentText;

  const secondIdx = segmentText.indexOf(wrongText, firstIdx + wrongText.length);
  if (secondIdx < 0 || !contextSnippet.trim()) {
    // Only one occurrence (or no context): direct deterministic replacement
    return (
      segmentText.slice(0, firstIdx) +
      rightText +
      segmentText.slice(firstIdx + wrongText.length)
    );
  }

  // Multiple occurrences: pick the one with highest local overlap with contextSnippet
  const cleanCtx = contextSnippet.replace(/^…|…$/g, "").trim();
  let bestIdx = firstIdx;
  let bestScore = -1;
  let cursor = firstIdx;
  while (cursor >= 0) {
    const windowStr = segmentText.slice(
      Math.max(0, cursor - 40),
      Math.min(segmentText.length, cursor + wrongText.length + 40)
    );
    let score = 0;
    if (cleanCtx && windowStr.includes(cleanCtx)) {
      score = cleanCtx.length + 100;
    } else if (cleanCtx) {
      // Score shared 8-char slices around match
      const probe = cleanCtx.slice(0, Math.min(24, cleanCtx.length));
      if (probe && windowStr.includes(probe)) score += probe.length;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = cursor;
    }
    cursor = segmentText.indexOf(wrongText, cursor + wrongText.length);
  }

  return (
    segmentText.slice(0, bestIdx) +
    rightText +
    segmentText.slice(bestIdx + wrongText.length)
  );
}

/**
 * DECISION (ADR-009): Deterministic live overlay of Sayadaw's highlight corrections
 * (`burmese_live_patches`) onto the static GitHub `*_burm.txt` transcript so fixes
 * appear IMMEDIATELY on the public site with zero GitHub PR review required.
 */
export function applyBurmeseLivePatches(
  rawBurmText: string,
  patches: readonly BurmeseLivePatchRecord[]
): string {
  const activePatches = patches
    .filter((p) => p.active && p.wrongText.trim() && p.wrongText !== p.rightText)
    .sort((a, b) => a.createdAtMs - b.createdAtMs);

  if (activePatches.length === 0 || !rawBurmText.trim()) {
    return rawBurmText;
  }

  const doc = parseBurmeseEditableDocument(rawBurmText);
  let mutated = false;

  for (const patch of activePatches) {
    if (patch.segmentIndex === -1) {
      const nextTitle = replacePhraseWithContext(
        doc.title,
        patch.wrongText,
        patch.rightText,
        patch.contextSnippet
      );
      if (nextTitle !== doc.title) {
        doc.title = nextTitle;
        mutated = true;
      }
      continue;
    }

    let targetSeg = doc.segments.find((s) => s.index === patch.segmentIndex);
    if (
      (!targetSeg || !targetSeg.text.includes(patch.wrongText)) &&
      patch.timestamp.trim()
    ) {
      const byTs = doc.segments.find(
        (s) =>
          s.timestamp === patch.timestamp.trim() &&
          s.text.includes(patch.wrongText)
      );
      if (byTs) targetSeg = byTs;
    }
    if (!targetSeg || !targetSeg.text.includes(patch.wrongText)) {
      // Safe fallback: only replace if wrongText is unique across the whole document
      const matches = doc.segments.filter((s) => s.text.includes(patch.wrongText));
      if (matches.length === 1) {
        targetSeg = matches[0];
      }
    }

    if (targetSeg) {
      const nextText = replacePhraseWithContext(
        targetSeg.text,
        patch.wrongText,
        patch.rightText,
        patch.contextSnippet
      );
      if (nextText !== targetSeg.text) {
        targetSeg.text = nextText;
        mutated = true;
      }
    }
  }

  return mutated ? serializeBurmeseEditableDocument(doc) : rawBurmText;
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
