const DIACRITIC_RE = /[\u0300-\u036f]/;

/** Lower-cases and strips Latin diacritics only; Burmese vowel signs are left intact. */
export function foldSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

function normalizeExact(text: string): string {
  return text.normalize("NFC").toLowerCase();
}

/**
 * Builds a matcher for one query. A query typed without diacritics matches text with or without them
 * ("chanh niem" finds "chánh niệm"). A query typed with diacritics stays exact, so "tâm" does not
 * also return every "tám" and "tầm".
 */
export function createTextMatcher(query: string): (text: string) => boolean {
  const trimmed = query.trim();
  if (!trimmed) return () => true;
  const isExact =
    /[đĐ]/.test(trimmed) || DIACRITIC_RE.test(trimmed.normalize("NFD"));
  const normalize = isExact ? normalizeExact : foldSearchText;
  const needle = normalize(trimmed);
  const caches = isExact ? exactCache : foldedCache;
  return (text) => {
    if (!text) return false;
    if (text.length < LONG_TEXT_LENGTH) return normalize(text).includes(needle);
    let haystack = caches.get(text);
    if (haystack === undefined) {
      haystack = normalize(text);
      caches.set(text, haystack);
    }
    return haystack.includes(needle);
  };
}

// Full transcripts are normalized once per session instead of on every keystroke.
const LONG_TEXT_LENGTH = 400;
const exactCache = new Map<string, string>();
const foldedCache = new Map<string, string>();
