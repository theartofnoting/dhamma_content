export type LiveTargetLanguage = "th" | "vi" | "en" | "my";

export interface LiveLanguageOption {
  code: LiveTargetLanguage;
  nativeLabel: string;
  englishLabel: string;
  bcp47Speech: string;
}

export const DEFAULT_LIVE_SESSION_ID = "current";
export const DEFAULT_LIVE_TARGET_LANGUAGE: LiveTargetLanguage = "th";
export const DEFAULT_WEEKLY_YOUTUBE_URL =
  "https://www.youtube.com/live/nzmBThhhyUE?si=izy7M6zyIUbwj5TQ";

export const LIVE_TARGET_LANGUAGES: readonly LiveLanguageOption[] = [
  {
    code: "th",
    nativeLabel: "ภาษาไทย",
    englishLabel: "Thai",
    bcp47Speech: "th-TH",
  },
  {
    code: "vi",
    nativeLabel: "Tiếng Việt",
    englishLabel: "Vietnamese",
    bcp47Speech: "vi-VN",
  },
  {
    code: "en",
    nativeLabel: "English",
    englishLabel: "English",
    bcp47Speech: "en-US",
  },
  {
    code: "my",
    nativeLabel: "မြန်မာ",
    englishLabel: "Burmese",
    bcp47Speech: "my-MM",
  },
] as const;

export function isLiveTargetLanguage(value: string): value is LiveTargetLanguage {
  return value === "th" || value === "vi" || value === "en" || value === "my";
}

export function getLiveLanguageOption(
  code: LiveTargetLanguage
): LiveLanguageOption {
  return (
    LIVE_TARGET_LANGUAGES.find((item) => item.code === code) ??
    LIVE_TARGET_LANGUAGES[0]
  );
}

const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extracts a safe 11-character YouTube video ID from standard YouTube Live,
 * watch, share (`youtu.be`), or embed URLs (or a bare 11-character ID).
 * Rejects non-YouTube hosts and unsafe protocols.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_ID_PATTERN.test(id) ? id : null;
  }

  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    const watchId = parsed.searchParams.get("v");
    if (watchId && YOUTUBE_ID_PATTERN.test(watchId)) {
      return watchId;
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (
      parts.length >= 2 &&
      (parts[0] === "live" || parts[0] === "embed" || parts[0] === "shorts")
    ) {
      const candidate = parts[1];
      return YOUTUBE_ID_PATTERN.test(candidate) ? candidate : null;
    }
  }

  return null;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  if (!YOUTUBE_ID_PATTERN.test(videoId)) return "";
  return `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`;
}

/**
 * Concise Theravada Vipassana glossary guidance passed to `gemini-4-live-translate`
 * (brief translation-only guidance as recommended by Gemini Live Translate).
 */
export function buildDhammaTranslationGuidance(
  targetLang: LiveTargetLanguage
): string {
  switch (targetLang) {
    case "th":
      return (
        "Translate Theravāda Vipassanā Dhamma talks respectfully into natural Thai (ภาษาไทย). " +
        "Use authentic Thai Buddhist Dhamma terms: สติปัฏฐาน (Satipaṭṭhāna), วิปัสสนา (Vipassanā), " +
        "นาม-รูป (Nāma-Rūpa), อนิจจัง ทุกขัง อนัตตา, สติ-สัมปชัญญะ, สมาธิ, ปัญญา, นิวรณ์, พระอาจารย์/ซายาดอว์ (Sayadaw), ผู้ปฏิบัติธรรม (yogi)."
      );
    case "vi":
      return (
        "Translate Theravāda Vipassanā Dhamma talks respectfully into natural Vietnamese Buddhist terminology: " +
        "Tứ Niệm Xứ (Satipaṭṭhāna), Thiền Minh Sát / Vipassanā, Danh-Sắc (Nāma-Rūpa), Vô thường, Khổ, Vô ngã, Chánh niệm, Tỉnh giác, Định, Tuệ, Thiền sư / Ngài Sayadaw, thiền sinh."
      );
    case "en":
      return (
        "Translate Theravāda Vipassanā Dhamma talks clearly into dignified English, preserving Pāli terms " +
        "(Satipaṭṭhāna, Vipassanā, Nāma-Rūpa, Anicca, Dukkha, Anattā, Sati, Samādhi, Paññā, Sayadaw)."
      );
    case "my":
      return "Translate respectfully into standard Burmese (Myanmar Unicode) Theravāda Vipassanā Dhamma terminology.";
  }
}

/**
 * Merges an incoming streaming transcript chunk from Gemini Live API into the
 * current in-progress utterance buffer, avoiding duplicate overlaps and preserving
 * Thai/Burmese no-space script ergonomics.
 */
export function mergeStreamingTranscriptChunk(
  current: string,
  incoming: string,
  targetLang: LiveTargetLanguage = "th"
): string {
  const next = incoming;
  if (!next) return current;
  if (!current) return next.trimStart();

  // If the server resent a full cumulative prefix, prefer the longer cumulative string
  if (next.startsWith(current)) {
    return next;
  }

  // Thai and Burmese generally don't use spaces between every word; avoid inserting artificial spaces
  if (targetLang === "th" || targetLang === "my") {
    return `${current}${next}`;
  }

  const needsSpace =
    !/\s$/.test(current) &&
    !/^\s/.test(next) &&
    !/^[.,!?;:)\]}"'”’။၊]/.test(next);
  return needsSpace ? `${current} ${next}` : `${current}${next}`;
}

export interface LiveCaptionExportItem {
  seq: number;
  sourceText: string;
  translatedText: string;
  createdAtMs: number;
}

export function formatLiveTranscriptExport(
  sessionTitle: string,
  targetLang: LiveTargetLanguage,
  captions: LiveCaptionExportItem[]
): string {
  const lang = getLiveLanguageOption(targetLang);
  const lines: string[] = [
    `${sessionTitle || "Live Dhamma Talk"}`,
    `Target Language: ${lang.nativeLabel} (${lang.englishLabel})`,
    `Segments: ${captions.length}`,
    "",
  ];

  for (const cap of captions) {
    const timeLabel = cap.createdAtMs
      ? new Date(cap.createdAtMs).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      : `#${cap.seq}`;
    lines.push(`[${timeLabel}] ${cap.translatedText.trim()}`);
    if (cap.sourceText.trim()) {
      lines.push(`  (${cap.sourceText.trim()})`);
    }
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

export function buildLiveEmbedSnippet(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const src = `${cleanOrigin}/live?embed=1`;
  return `<iframe src="${src}" width="100%" height="760" style="border:0;border-radius:12px;" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="Vipassana Bhavana Live Translation"></iframe>`;
}
