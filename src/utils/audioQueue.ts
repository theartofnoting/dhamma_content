import type { DiscourseRecord, LanguageKey } from "../shared/catalog";

export interface AudioQueueItem {
  record: DiscourseRecord;
  lang: LanguageKey;
}

const AUTOPLAY_STORAGE_KEY = "vb_autoplay_enabled";
const DEFAULT_LANG_FALLBACK_ORDER: LanguageKey[] = ["viet", "eng", "burm"];

export function loadAutoPlayPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(AUTOPLAY_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== "false";
  } catch {
    return true;
  }
}

export function saveAutoPlayPreference(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // ignore private-mode quota errors
  }
}

export function pickPlayableLanguage(
  record: DiscourseRecord,
  preferredLang: LanguageKey
): LanguageKey | null {
  if (record.audioFiles[preferredLang]) return preferredLang;
  for (const lang of DEFAULT_LANG_FALLBACK_ORDER) {
    if (record.audioFiles[lang]) return lang;
  }
  return null;
}

/**
 * Builds an ordered auto-play queue starting from `startRecordId`.
 *
 * When `matchLanguageOnly` is true (default), tracks in the same language as
 * `preferredLang` are queued so continuous listening stays in one language.
 * If fewer than 2 tracks share `preferredLang`, it gracefully falls back to
 * including all playable tracks in `records` with best-available audio.
 */
export function buildAutoPlayQueue(params: {
  records: DiscourseRecord[];
  startRecordId: string;
  preferredLang: LanguageKey;
  matchLanguageOnly?: boolean;
}): { queue: AudioQueueItem[]; startIndex: number } {
  const {
    records,
    startRecordId,
    preferredLang,
    matchLanguageOnly = true,
  } = params;

  const sameLangQueue: AudioQueueItem[] = [];
  for (const record of records) {
    if (record.audioFiles[preferredLang]) {
      sameLangQueue.push({ record, lang: preferredLang });
    }
  }

  let queue: AudioQueueItem[];
  if (matchLanguageOnly && sameLangQueue.length >= 2) {
    queue = sameLangQueue;
  } else {
    queue = [];
    for (const record of records) {
      const lang =
        record.id === startRecordId && record.audioFiles[preferredLang]
          ? preferredLang
          : pickPlayableLanguage(record, preferredLang);
      if (lang) {
        queue.push({ record, lang });
      }
    }
  }

  const startIndex = queue.findIndex((item) => item.record.id === startRecordId);
  if (startIndex >= 0) {
    return { queue, startIndex };
  }

  const startRecord = records.find((r) => r.id === startRecordId);
  if (startRecord) {
    const lang = pickPlayableLanguage(startRecord, preferredLang);
    if (lang) {
      return { queue: [{ record: startRecord, lang }], startIndex: 0 };
    }
  }

  return { queue: [], startIndex: -1 };
}

/**
 * Resolves the next/previous index in a queue, honoring loop mode cleanly.
 * Returns -1 when playback should stop at the boundary.
 */
export function getNextQueueIndex(
  currentIndex: number,
  total: number,
  delta: -1 | 1,
  isLoopEnabled: boolean
): number {
  if (total <= 1 || currentIndex < 0 || currentIndex >= total) return -1;
  const candidate = currentIndex + delta;
  if (candidate >= total) {
    return isLoopEnabled ? 0 : -1;
  }
  if (candidate < 0) {
    return isLoopEnabled ? total - 1 : -1;
  }
  return candidate;
}
