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

export function hasDiacritics(query: string): boolean {
  return /[đĐ]/.test(query) || DIACRITIC_RE.test(query.normalize("NFD"));
}

/**
 * Matches a text that holds every word of the query, in any order. Each must begin a word of the text,
 * so "con" does not match "second". Burmese is written without spaces and matches anywhere.
 */
export function createWordsMatcher(query: string): (text: string) => boolean {
  const words = query.trim().split(/\s+/).filter(Boolean);
  const matchers = words.map((word) => {
    const normalize = hasDiacritics(word) ? normalizeExact : foldSearchText;
    const needle = normalize(word);
    if (/[\u1000-\u109f]/.test(word)) {
      return (text: string) => normalize(text).includes(needle);
    }
    return (text: string) =>
      normalize(text)
        .split(/[^\p{L}\p{M}\p{N}.]+/u)
        .some((part) => part.startsWith(needle));
  });
  return (text) => matchers.every((matches) => matches(text));
}

/** Where a query occurs in a text, under the same rules as `createTextMatcher`. */
export function findTextMatch(
  text: string,
  query: string
): { start: number; end: number } | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const normalize = hasDiacritics(trimmed) ? normalizeExact : foldSearchText;
  const needle = normalize(trimmed);
  if (!normalize(text).includes(needle)) return null;
  let haystack = "";
  // For every normalized character, the place in `text` it came from.
  const origin: number[] = [];
  let offset = 0;
  for (const char of text) {
    const normalized = normalize(char);
    for (let i = 0; i < normalized.length; i++) origin.push(offset);
    haystack += normalized;
    offset += char.length;
  }
  const at = haystack.indexOf(needle);
  if (at < 0) return null;
  return { start: origin[at], end: origin[at + needle.length] ?? text.length };
}

/**
 * Builds a matcher for one query. A query typed without diacritics matches text with or without them
 * ("chanh niem" finds "chánh niệm"). A query typed with diacritics stays exact, so "tâm" does not
 * also return every "tám" and "tầm".
 */
export function createTextMatcher(query: string): (text: string) => boolean {
  const trimmed = query.trim();
  if (!trimmed) return () => true;
  const isExact = hasDiacritics(trimmed);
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
