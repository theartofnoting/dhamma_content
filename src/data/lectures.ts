import type { LanguageKey } from "../shared/catalog";

export type {
  AudioAssetRef,
  CatalogResponse,
  DiscourseRecord,
  LanguageKey,
  TeacherCatalog,
  TextAssetRef,
} from "../shared/catalog";

export interface TranscriptSegment {
  timestamp: string | null;
  seconds: number | null;
  speaker: string | null;
  text: string;
}

export interface ParsedTranscript {
  headerTitle: string | null;
  segments: TranscriptSegment[];
}

export interface AlignedRow {
  key: string;
  timestamp: string | null;
  seconds: number | null;
  burm: TranscriptSegment | null;
  eng: TranscriptSegment | null;
  viet: TranscriptSegment | null;
}

export interface LoadedTranscripts {
  raw: Partial<Record<LanguageKey, string>>;
  titles: Partial<Record<LanguageKey, string>>;
  previews: Partial<Record<LanguageKey, string>>;
  rows: AlignedRow[];
}

export function timestampToSeconds(ts: string): number {
  const parts = ts.split(":").map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

/**
 * Parses a UTF-8 transcript file (with or without [mm:ss] Speaker N prefixes)
 * into a clean title and ordered timestamped segments while preserving Pali diacritics.
 */
export function parseTranscript(rawText: string, independent = false): ParsedTranscript {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return { headerTitle: null, segments: [] };

  const lines = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  let headerTitle: string | null = null;
  const segments: TranscriptSegment[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const tsMatch = line.match(
      /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(?:(Speaker\s*\d+)\s*[:\-–]?\s*)?(.*)$/i
    );
    if (tsMatch) {
      const timestamp = tsMatch[1];
      const speaker = tsMatch[2] ? tsMatch[2].trim() : null;
      const body = tsMatch[3].trim();
      if (body.length > 0) {
        segments.push({
          timestamp,
          seconds: timestampToSeconds(timestamp),
          speaker,
          text: body,
        });
      }
      continue;
    }

    // Notebook transcription paragraphs carry a source index ([P001]), not an audio
    // timestamp. Preserve the first paragraph (do not consume it as a title).
    const paragraphMatch = line.match(
      /^\[(P\d{3,})\]\s*(?:\[((?:Speaker[^\]]*|uncertain))\]\s*)?(.*)$/i
    );
    if (paragraphMatch) {
      const [, paragraphId, speaker, body] = paragraphMatch;
      if (body.trim()) {
        segments.push({
          timestamp: null,
          seconds: null,
          speaker: speaker?.trim() ?? null,
          text: `[${paragraphId}] ${body.trim()}`,
        });
      }
      continue;
    }

    if (
      !headerTitle &&
      segments.length === 0 &&
      /^#+\s*[^\n]+\.(txt|md|srt|vtt)$/i.test(line)
    ) {
      continue;
    }

    if (!headerTitle && segments.length === 0 && (!independent || /^Title\s*(?:\([^)]+\))?\s*:/i.test(line))) {
      headerTitle = line
        .replace(/^#+\s*/, "")
        .replace(/^Title\s*(?:\([^)]+\))?\s*:\s*/i, "")
        .trim();
      continue;
    }

    if (segments.length === 0 && /^Title\s*(?:\([^)]+\))?\s*:/i.test(line)) {
      continue;
    }

    if (/^\d+\.\s*(Burmese|English|Vietnamese)/i.test(line)) {
      continue;
    }

    segments.push({
      timestamp: null,
      seconds: null,
      speaker: null,
      text: line,
    });
  }

  return { headerTitle, segments };
}

/**
 * Aligns Burmese, English, and Vietnamese segments side-by-side by [mm:ss] timestamp,
 * falling back cleanly to paragraph index alignment when timestamps are absent.
 */
export function buildLoadedTranscripts(
  raw: Partial<Record<LanguageKey, string>>,
  alignment?: "independent",
): LoadedTranscripts {
  const independent = alignment === "independent";
  const burmParsed = parseTranscript(raw.burm ?? "", independent);
  const engParsed = parseTranscript(raw.eng ?? "", independent);
  const vietParsed = parseTranscript(raw.viet ?? "", independent);

  const titles: Partial<Record<LanguageKey, string>> = {};
  if (burmParsed.headerTitle) titles.burm = burmParsed.headerTitle;
  if (engParsed.headerTitle) titles.eng = engParsed.headerTitle;
  if (vietParsed.headerTitle) titles.viet = vietParsed.headerTitle;

  const previews: Partial<Record<LanguageKey, string>> = {};
  if (burmParsed.segments[0]?.text) previews.burm = burmParsed.segments[0].text;
  if (engParsed.segments[0]?.text) previews.eng = engParsed.segments[0].text;
  if (vietParsed.segments[0]?.text) previews.viet = vietParsed.segments[0].text;

  if (independent) {
    const parsed = { burm: burmParsed, eng: engParsed, viet: vietParsed };
    const rows = (["burm", "eng", "viet"] as const).flatMap((lang) =>
      parsed[lang].segments.map((seg, idx): AlignedRow => ({
        key: `${lang}-${idx}`, timestamp: seg.timestamp, seconds: seg.seconds,
        burm: lang === "burm" ? seg : null,
        eng: lang === "eng" ? seg : null,
        viet: lang === "viet" ? seg : null,
      })),
    );
    return { raw, titles, previews, rows };
  }

  const hasTimestamps =
    burmParsed.segments.some((s) => s.timestamp) ||
    engParsed.segments.some((s) => s.timestamp) ||
    vietParsed.segments.some((s) => s.timestamp);

  if (!hasTimestamps) {
    const maxLen = Math.max(
      burmParsed.segments.length,
      engParsed.segments.length,
      vietParsed.segments.length
    );
    const rows: AlignedRow[] = Array.from({ length: maxLen }, (_, idx) => ({
      key: `p-${idx}`,
      timestamp: null,
      seconds: null,
      burm: burmParsed.segments[idx] ?? null,
      eng: engParsed.segments[idx] ?? null,
      viet: vietParsed.segments[idx] ?? null,
    }));
    return { raw, titles, previews, rows };
  }

  const indexByTimestamp = (list: TranscriptSegment[]) => {
    const map = new Map<string, TranscriptSegment>();
    const counts = new Map<string, number>();
    const order: string[] = [];

    list.forEach((seg, idx) => {
      const baseKey = seg.timestamp ?? `idx-${idx}`;
      const occ = counts.get(baseKey) ?? 0;
      counts.set(baseKey, occ + 1);
      const uniqueKey = occ === 0 ? baseKey : `${baseKey}#${occ}`;
      map.set(uniqueKey, seg);
      order.push(uniqueKey);
    });

    return { map, order };
  };

  const b = indexByTimestamp(burmParsed.segments);
  const e = indexByTimestamp(engParsed.segments);
  const v = indexByTimestamp(vietParsed.segments);

  const orderedKeys: string[] = [];
  const seen = new Set<string>();
  for (const key of [...e.order, ...v.order, ...b.order]) {
    if (!seen.has(key)) {
      seen.add(key);
      orderedKeys.push(key);
    }
  }

  const rows: AlignedRow[] = orderedKeys.map((key) => {
    const burmSeg = b.map.get(key) ?? null;
    const engSeg = e.map.get(key) ?? null;
    const vietSeg = v.map.get(key) ?? null;
    const ts = engSeg?.timestamp ?? vietSeg?.timestamp ?? burmSeg?.timestamp ?? null;
    const sec = engSeg?.seconds ?? vietSeg?.seconds ?? burmSeg?.seconds ?? null;
    return {
      key,
      timestamp: ts,
      seconds: sec,
      burm: burmSeg,
      eng: engSeg,
      viet: vietSeg,
    };
  });

  rows.sort((a, bRow) => {
    if (a.seconds !== null && bRow.seconds !== null) {
      return a.seconds - bRow.seconds;
    }
    return 0;
  });

  return { raw, titles, previews, rows };
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}
