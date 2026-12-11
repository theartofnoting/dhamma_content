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
export function parseTranscript(rawText: string): ParsedTranscript {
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

    if (
      !headerTitle &&
      segments.length === 0 &&
      /^#+\s*[^\n]+\.(txt|md|srt|vtt)$/i.test(line)
    ) {
      continue;
    }

    if (!headerTitle && segments.length === 0) {
      headerTitle = line
        .replace(/^#+\s*/, "")
        .replace(/^Title\s*(?:\([^)]+\))?\s*:\s*/i, "")
        .trim();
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
  raw: Partial<Record<LanguageKey, string>>
): LoadedTranscripts {
  const burmParsed = parseTranscript(raw.burm ?? "");
  const engParsed = parseTranscript(raw.eng ?? "");
  const vietParsed = parseTranscript(raw.viet ?? "");

  const titles: Partial<Record<LanguageKey, string>> = {};
  if (burmParsed.headerTitle) titles.burm = burmParsed.headerTitle;
  if (engParsed.headerTitle) titles.eng = engParsed.headerTitle;
  if (vietParsed.headerTitle) titles.viet = vietParsed.headerTitle;

  const previews: Partial<Record<LanguageKey, string>> = {};
  if (burmParsed.segments[0]?.text) previews.burm = burmParsed.segments[0].text;
  if (engParsed.segments[0]?.text) previews.eng = engParsed.segments[0].text;
  if (vietParsed.segments[0]?.text) previews.viet = vietParsed.segments[0].text;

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

// Compatibility types and helpers retained for the archive's legacy admin,
// code-block, and TTS views. The public catalog uses the shared catalog types
// above, while these helpers remain isolated to those optional views.
export type LanguageTrack = "burm" | "eng" | "viet";
export type TtsModelId =
  | "gemini-3.8-flash-lite-tts"
  | "gemini-3.8-flash-tts";
export type VoiceName = "Charon" | "Kore" | "Zephyr" | "Fenrir" | "Puck";

export interface HostedAudioInfo {
  url: string;
  filename: string;
  size: number;
}

export interface DiscoveredSeriesItem {
  id: string;
  number: string;
  baseFilename: string;
  dateRaw: string;
  sttFiles: {
    burm?: string;
    eng?: string;
    viet?: string;
  };
  hostedAudio: {
    burm?: HostedAudioInfo;
    eng?: HostedAudioInfo;
    viet?: HostedAudioInfo;
  };
  docxUrl?: string;
}

export interface LoadedLecture {
  id: string;
  number: string;
  baseFilename: string;
  dateDisplay: string;
  dateDisplayViet: string;
  titleBurm: string;
  titleEng: string;
  titleViet: string;
  summaryEng: string;
  summaryViet: string;
  keyTerms: string[];
  burmText: string;
  engText: string;
  vietText: string;
  hostedAudio: {
    burm?: HostedAudioInfo;
    eng?: HostedAudioInfo;
    viet?: HostedAudioInfo;
  };
  docxUrl?: string;
  isCustom?: boolean;
}

export interface VoiceOption {
  name: VoiceName;
  label: string;
  character: string;
}

export interface StylePreset {
  id: string;
  label: string;
  prompt: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { name: "Charon", label: "Charon", character: "Measured, resonant monastic calm" },
  { name: "Kore", label: "Kore", character: "Clear, poised editorial clarity" },
  { name: "Zephyr", label: "Zephyr", character: "Gentle, unhurried contemplative tone" },
  { name: "Fenrir", label: "Fenrir", character: "Deep, grounded elder cadence" },
  { name: "Puck", label: "Puck", character: "Warm, approachable instructional voice" },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "dhamma-discourse",
    label: "Serene Discourse",
    prompt:
      "Calm, unhurried, compassionate monastic Dhamma discourse with clear Pali pronunciation and peaceful pauses between teachings.",
  },
  {
    id: "clear-study",
    label: "Clear Study",
    prompt: "Clear, articulate instructional narration with crisp pronunciation and steady, even pacing.",
  },
  {
    id: "meditative",
    label: "Quiet Reflection",
    prompt:
      "Soft, unhurried meditative reading with gentle warmth, unforced cadence, and serene stillness.",
  },
];

export interface EditorialMetadata {
  dateDisplay: string;
  dateDisplayViet: string;
  titleEng: string;
  titleViet: string;
  titleBurm: string;
  summaryEng: string;
  summaryViet: string;
  keyTerms: string[];
}

export const EDITORIAL_METADATA: Record<string, EditorialMetadata> = {};

export function parseDateRaw(dateRaw: string): { eng: string; viet: string } {
  const match = dateRaw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!match) {
    return { eng: dateRaw || "Undated", viet: dateRaw || "Không rõ ngày" };
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return {
    eng: `${months[month - 1] ?? "Month"} ${day}, ${year}`,
    viet: `${day} tháng ${month}, ${year}`,
  };
}

export function parseTranscriptSegments(rawText: string): ParsedTranscript {
  return parseTranscript(rawText);
}

export function countWords(text: string): number {
  const normalized = text.trim();
  return normalized ? normalized.split(/\s+/).length : 0;
}

export function formatExactBlocks(
  lecture: LoadedLecture,
  languages: LanguageTrack[]
): string {
  const label: Record<LanguageTrack, string> = {
    burm: "BURMESE",
    eng: "ENGLISH",
    viet: "VIETNAMESE",
  };
  return languages
    .map((language) => {
      const text =
        language === "burm"
          ? lecture.burmText
          : language === "eng"
            ? lecture.engText
            : lecture.vietText;
      return `=== ${label[language]} ===\n${text.trim()}`;
    })
    .join("\n\n");
}
