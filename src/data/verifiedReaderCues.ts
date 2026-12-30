import cueData from "./verifiedReaderCues.json";
import { parseTranscript, type DiscourseRecord, type LanguageKey } from "./lectures";

export interface VerifiedReaderCue {
  ordinal: number;
  paragraphSha256: string;
  cue: number;
  seconds: number;
  firstCueEnd: number;
}
export interface VerifiedReaderCueMap {
  language: LanguageKey;
  textPath: string;
  textBlob: string;
  textSha256: string;
  trimmedTextSha256: string;
  audioPath: string;
  audioBlob: string;
  audioSha256: string;
  duration: number;
  srtSha256: string;
  rows: VerifiedReaderCue[];
}
export const verifiedReaderCueMaps = (cueData.version === 1 ? cueData.maps : []) as VerifiedReaderCueMap[];

const repoPath = (value: string | undefined) => (value ?? "").replace(/^\/?public\//, "").replace(/^\//, "");
async function sha256Text(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Only a pinned, same-language audio and exact text can enable new seek buttons.
 * Existing source-recording timestamps are not modified. Missing or changed data is fail-closed. */
export async function resolveVerifiedReaderCues(
  record: DiscourseRecord, lang: LanguageKey, raw: string | undefined,
): Promise<ReadonlyMap<string, number>> {
  const empty = new Map<string, number>();
  if (!raw || lang === "burm" || !record.audioFiles[lang]?.url || !record.textFiles[lang]?.path) return empty;
  const m = verifiedReaderCueMaps.find(item =>
    item.language === lang &&
    repoPath(item.textPath) === repoPath(record.textFiles[lang]?.path) &&
    repoPath(item.audioPath) === repoPath(record.audioFiles[lang]?.path));
  if (!m || !Number.isFinite(m.duration) || m.duration <= 0) return empty;
  try {
    // Catalog fetch trims surrounding whitespace before exposing raw text. Accept that
    // exact pinned normalization (nothing else), not edited or incomplete paragraphs.
    if (await sha256Text(raw) !== m.textSha256 &&
        await sha256Text(raw.trim()) !== m.trimmedTextSha256) return empty;
    const segments = parseTranscript(raw).segments;
    const occurrences = new Map<string, number>();
    for (const seg of segments) occurrences.set(seg.text, (occurrences.get(seg.text) ?? 0) + 1);
    const result = new Map<string, number>();
    let prevOrdinal = 0, prevTime = -1;
    for (const row of m.rows) {
      const text = segments[row.ordinal - 1]?.text;
      if (!text || row.ordinal <= prevOrdinal || !Number.isInteger(row.ordinal) ||
          !Number.isFinite(row.seconds) || row.seconds < 0 || row.seconds <= prevTime ||
          row.seconds >= m.duration || !Number.isFinite(row.firstCueEnd) ||
          row.firstCueEnd <= row.seconds || row.firstCueEnd > m.duration ||
          await sha256Text(text) !== row.paragraphSha256) return empty;
      prevOrdinal = row.ordinal;
      prevTime = row.seconds;
      // Ambiguous duplicate paragraph text is intentionally not clickable.
      if (occurrences.get(text) === 1) result.set(text, row.seconds);
    }
    return result;
  } catch {
    return empty;
  }
}
