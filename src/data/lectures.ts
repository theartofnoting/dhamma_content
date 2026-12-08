export type LanguageTrack = "burm" | "eng" | "viet";
export type TtsModelId = "gemini-3.8-flash-lite-tts" | "gemini-3.8-flash-tts";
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

export interface TranscriptSegment {
  timestamp: string | null;
  seconds: number | null;
  speaker: string | null;
  text: string;
}

export interface AlignedRow {
  key: string;
  timestamp: string | null;
  seconds: number | null;
  burm: TranscriptSegment | null;
  eng: TranscriptSegment | null;
  viet: TranscriptSegment | null;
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
  {
    name: "Charon",
    label: "Charon",
    character: "Measured, resonant monastic calm",
  },
  {
    name: "Kore",
    label: "Kore",
    character: "Clear, poised editorial clarity",
  },
  {
    name: "Zephyr",
    label: "Zephyr",
    character: "Gentle, unhurried contemplative tone",
  },
  {
    name: "Fenrir",
    label: "Fenrir",
    character: "Deep, grounded elder cadence",
  },
  {
    name: "Puck",
    label: "Puck",
    character: "Warm, approachable instructional voice",
  },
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
    prompt:
      "Clear, articulate instructional narration with crisp pronunciation and steady, even pacing.",
  },
  {
    id: "meditative",
    label: "Quiet Reflection",
    prompt:
      "Soft, unhurried meditative reading with gentle warmth, unforced cadence, and serene stillness.",
  },
];

// Editorial metadata enrichment for known discourses; future discourses (007+) auto-generate cleanly from STT files
export const EDITORIAL_METADATA: Record<
  string,
  {
    dateDisplay: string;
    dateDisplayViet: string;
    titleEng: string;
    titleViet: string;
    titleBurm: string;
    summaryEng: string;
    summaryViet: string;
    keyTerms: string[];
  }
> = {
  "001": {
    dateDisplay: "September 21, 2024",
    dateDisplayViet: "21 tháng 9, 2024",
    titleEng: "Temperaments & Realistic Thinking",
    titleViet: "Các Căn Tính & Tư Duy Thực Tại",
    titleBurm: "(001) ဩဝါဒကထာ — စရိုက်ခြောက်မျိုးနှင့် အမှန်မြင်ဝါဒ",
    summaryEng:
      "Six sense doors, the six personal temperaments (carita), and the Buddha's analytical approach to realistic thinking.",
    summaryViet:
      "Sáu căn môn, sáu loại Tánh (Carita) và phương pháp tư duy phân tích thực tại của Đức Phật.",
    keyTerms: ["Nāma & Rūpa", "Carita", "Sammā-diṭṭhi", "Vibhajjavādin"],
  },
  "002": {
    dateDisplay: "November 27, 2024",
    dateDisplayViet: "27 tháng 11, 2024",
    titleEng: "Observing One's Own Faults",
    titleViet: "Quán Xét Lỗi Của Chính Mình",
    titleBurm: "(002) ဩဝါဒကထာ — မိမိအပြစ်ကိုသာ ရှုမြင်ခြင်း",
    summaryEng:
      "Moving beyond blame through Ven. Ānanda's reflection and the Dhammapada standard of examining one's own deeds.",
    summaryViet:
      "Vượt qua tâm đổ lỗi qua bài học của Tôn giả A-nan-đa và lời dạy Kinh Pháp Cú về việc tự quán xét.",
    keyTerms: ["Iddhipāda", "Āyusaṅkhāra", "Dhammapada"],
  },
  "003": {
    dateDisplay: "April 4, 2025",
    dateDisplayViet: "4 tháng 4, 2025",
    titleEng: "Uprooting Wrong View & Conceit",
    titleViet: "Đoạn Trừ Tà Kiến & Ngã Mạn",
    titleBurm: "(003) ဩဝါဒကထာ — ဒိဋ္ဌိနှင့် မာနပယ်သတ်ခြင်း",
    summaryEng:
      "The 14 unwholesome mental factors, prioritizing the eradication of wrong view (diṭṭhi), and abandoning the conceit 'I am'.",
    summaryViet:
      "14 Sở Hữu Bất Thiện, ưu tiên diệt trừ Thân kiến và hành trình buông bỏ Ngã mạn để đạt an lạc tối thượng.",
    keyTerms: ["Akusala Cetasika", "Sakkāya-diṭṭhi", "Asmi-māna"],
  },
  "004": {
    dateDisplay: "July 20, 2025",
    dateDisplayViet: "20 tháng 7, 2025",
    titleEng: "Guarding Against Subtle Displeasure",
    titleViet: "Cảnh Giác Tâm Bất Hoan Hỷ Vi Tế",
    titleBurm: "(004) ဩဝါဒကထာ — မကြည်ဖြူသောစိတ်ကို စောင့်ရှောက်ခြင်း",
    summaryEng:
      "Recognizing the subtle unwholesome state of non-appreciation, its karmic roots, and keeping the mind clear and composed.",
    summaryViet:
      "Nhận diện trạng thái bất hoan hỷ vi tế, nhân duyên nghiệp báo và cách giữ tâm an tịnh buông xả.",
    keyTerms: ["Moha", "Dosa", "Kamma"],
  },
  "005": {
    dateDisplay: "August 21, 2025",
    dateDisplayViet: "21 tháng 8, 2025",
    titleEng: "Mindful Speech & Harmony",
    titleViet: "Cẩn Ngôn Chánh Niệm & Hòa Hợp",
    titleBurm: "(005) ဩဝါဒကထာ — သတိရှိသော ဝစီကံနှင့် ညီညွတ်ရေး",
    summaryEng:
      "Examining bodily, verbal, and mental deeds, Ven. Rāhula's humility, and safeguarding against divisive speech.",
    summaryViet:
      "Kiểm soát Thân Khẩu Ý, hạnh khiêm hạ của Tôn giả Ra-hu-la và tránh lời ly gián để giữ trọn Chánh Mạng.",
    keyTerms: ["Pisuṇāvācā", "Ājīvaṭṭhamaka Sīla", "Magga Phala"],
  },
  "006": {
    dateDisplay: "September 22, 2025",
    dateDisplayViet: "22 tháng 9, 2025",
    titleEng: "The Marvel of Admonition",
    titleViet: "Thần Diệu Của Lời Huấn Thị",
    titleBurm: "(006) ဩဝါဒကထာ — အနုသာသနီပါဋိဟာရိယ",
    summaryEng:
      "The three marvels of the Dispensation, why instruction is supreme, and cultivating a receptive heart like Ven. Rāhula.",
    summaryViet:
      "Ba loại Thần Diệu, sự cao quý của Giáo hóa thần diệu và hạnh nguyện đón nhận lời dạy bảo của Sa-di Ra-hu-la.",
    keyTerms: ["Ovāda", "Anusāsanī Pāṭihāriya", "Kalyāṇamitta"],
  },
};

export function parseDateRaw(dateRaw: string): { eng: string; viet: string } {
  const m = dateRaw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return { eng: dateRaw || "Undated", viet: dateRaw || "Không rõ ngày" };
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const monthsEng = [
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
  const monthName = monthsEng[month - 1] ?? `Month ${month}`;
  return {
    eng: `${monthName} ${day}, ${year}`,
    viet: `${day} tháng ${month}, ${year}`,
  };
}

export function timestampToSeconds(ts: string): number {
  const parts = ts.split(":").map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

/**
 * Parses a timestamped STT transcript such as:
 *   Title (English): Number 001. Ovada Katha. September 21, 2024.
 *   [00:00] Speaker 1 Today, let us listen...
 *   [03:15] Speaker 1 Whenever encounters happen...
 */
export function parseTranscriptSegments(rawText: string): {
  headerTitle: string | null;
  segments: TranscriptSegment[];
} {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return { headerTitle: null, segments: [] };

  const lines = normalized
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  let headerTitle: string | null = null;
  const segments: TranscriptSegment[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Match [00:00] or [01:02:03] at start of line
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

    // First non-timestamp line is usually the title line
    if (i === 0 && segments.length === 0) {
      headerTitle = line
        .replace(/^Title\s*\([^)]+\)\s*:\s*/i, "")
        .trim();
      continue;
    }

    // Ignore purely structural section headers if present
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
 * Aligns Burmese, English, and Vietnamese transcript segments side-by-side.
 * When timestamp markers ([00:00], [03:15], ...) are present, rows align by timestamp key;
 * otherwise rows fall back cleanly to paragraph index alignment.
 */
export function alignTrilingualSegments(
  burmText: string,
  engText: string,
  vietText: string
): AlignedRow[] {
  const burmParsed = parseTranscriptSegments(burmText).segments;
  const engParsed = parseTranscriptSegments(engText).segments;
  const vietParsed = parseTranscriptSegments(vietText).segments;

  const hasTimestamps =
    burmParsed.some((s) => s.timestamp) ||
    engParsed.some((s) => s.timestamp) ||
    vietParsed.some((s) => s.timestamp);

  if (!hasTimestamps) {
    const maxLen = Math.max(
      burmParsed.length,
      engParsed.length,
      vietParsed.length
    );
    return Array.from({ length: maxLen }, (_, idx) => ({
      key: `p-${idx}`,
      timestamp: null,
      seconds: null,
      burm: burmParsed[idx] ?? null,
      eng: engParsed[idx] ?? null,
      viet: vietParsed[idx] ?? null,
    }));
  }

  // Group by timestamp in chronological order, preserving any duplicate timestamps via occurrence index
  const buildIndexedMap = (list: TranscriptSegment[]) => {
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

  const b = buildIndexedMap(burmParsed);
  const e = buildIndexedMap(engParsed);
  const v = buildIndexedMap(vietParsed);

  const orderedKeys: string[] = [];
  const seen = new Set<string>();
  // Prefer English / Vietnamese / Burmese union order, sorted chronologically by seconds where available
  for (const key of [...e.order, ...v.order, ...b.order]) {
    if (!seen.has(key)) {
      seen.add(key);
      orderedKeys.push(key);
    }
  }

  const rows: AlignedRow[] = orderedKeys.map((key) => {
    const bSeg = b.map.get(key) ?? null;
    const eSeg = e.map.get(key) ?? null;
    const vSeg = v.map.get(key) ?? null;
    const ts = eSeg?.timestamp ?? vSeg?.timestamp ?? bSeg?.timestamp ?? null;
    const sec = eSeg?.seconds ?? vSeg?.seconds ?? bSeg?.seconds ?? null;
    return {
      key,
      timestamp: ts,
      seconds: sec,
      burm: bSeg,
      eng: eSeg,
      viet: vSeg,
    };
  });

  rows.sort((a, bRow) => {
    if (a.seconds !== null && bRow.seconds !== null) {
      return a.seconds - bRow.seconds;
    }
    return 0;
  });

  return rows;
}

/**
 * Strips [mm:ss] Speaker N prefixes when preparing clean spoken prose for Gemini TTS.
 */
export function prepareTextForTts(rawText: string): string {
  const { headerTitle, segments } = parseTranscriptSegments(rawText);
  if (segments.length === 0) return rawText.trim();
  const body = segments.map((s) => s.text).join("\n\n");
  return headerTitle ? `${headerTitle}\n\n${body}` : body;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function formatExactBlocks(
  lecture: LoadedLecture,
  languages: LanguageTrack[]
): string {
  const textByLang: Record<LanguageTrack, string> = {
    burm: lecture.burmText.trim(),
    eng: lecture.engText.trim(),
    viet: lecture.vietText.trim(),
  };
  return languages
    .map(
      (lang) =>
        `\`\`\`${lecture.baseFilename}_${lang}\n${textByLang[lang]}\n\`\`\``
    )
    .join("\n\n");
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}
