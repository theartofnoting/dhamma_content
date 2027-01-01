import type { SiteLocale } from "../data/i18n";
import type { BookWarning, LocalizedText } from "../types/archive";
import { BOOK_ID_PATTERN } from "./audioBookAudit";

export const MAX_BOOK_WARNINGS = 200;
export const MAX_WARNING_LENGTH = 2000;
const LOCALES: SiteLocale[] = ["vi", "en", "my"];

/** Keeps usable warnings only: a valid book id, some text, one warning per book. */
export function sanitizeBookWarnings(raw: unknown): BookWarning[] {
  if (!Array.isArray(raw)) return [];
  const byBook = new Map<string, BookWarning>();
  for (const item of raw.slice(0, MAX_BOOK_WARNINGS)) {
    if (!item || typeof item !== "object") continue;
    const { bookId, text } = item as Record<string, unknown>;
    if (typeof bookId !== "string" || !BOOK_ID_PATTERN.test(bookId)) continue;
    if (!text || typeof text !== "object") continue;
    const clean: LocalizedText = {};
    for (const locale of LOCALES) {
      const value = (text as Record<string, unknown>)[locale];
      if (typeof value !== "string") continue;
      const trimmed = value.trim().slice(0, MAX_WARNING_LENGTH);
      if (trimmed) clean[locale] = trimmed;
    }
    if (Object.keys(clean).length > 0) byBook.set(bookId, { bookId, text: clean });
  }
  return [...byBook.values()];
}

/** Changes whenever the wording does, so readers are asked again after an edit. */
export function warningFingerprint(warning: BookWarning): string {
  const source = LOCALES.map((l) => warning.text[l] ?? "").join("\u0000");
  let hash = 5381;
  for (let i = 0; i < source.length; i++) {
    hash = (Math.imul(hash, 33) ^ source.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}
