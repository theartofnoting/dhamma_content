import type { DiscourseRecord, LanguageKey } from "../shared/catalog";
import type { AudioBook, LocalizedText } from "../types/archive";
import type { AudioQueueItem } from "./audioQueue";

export interface ResolvedChapter {
  id: string;
  title: LocalizedText;
  records: DiscourseRecord[];
}

export interface ResolvedBook {
  id: string;
  title: LocalizedText;
  description?: LocalizedText;
  sayadawId?: string;
  chapters: ResolvedChapter[];
}

/** What the listener asked to hear: one chapter, or the whole book when `chapterId` is null. */
export interface BookScope {
  book: ResolvedBook;
  chapterId: string | null;
  lang: LanguageKey;
}

const LANG_ORDER: LanguageKey[] = ["viet", "eng", "burm"];

/** Joins books with the loaded talks. Unknown talks, empty chapters and empty books are left out. */
export function resolveAudioBooks(
  books: AudioBook[] | undefined,
  records: DiscourseRecord[]
): ResolvedBook[] {
  const byId = new Map(records.map((r) => [r.id, r]));
  return (books ?? [])
    .map((book) => ({
      ...book,
      chapters: book.chapters
        .map((chapter) => ({
          id: chapter.id,
          title: chapter.title,
          records: chapter.recordIds.flatMap((id) => byId.get(id) ?? []),
        }))
        .filter((chapter) => chapter.records.length > 0),
    }))
    .filter((book) => book.chapters.length > 0);
}

/**
 * DECISION (ADR-022): a book queue holds one language only. A talk without that language is skipped,
 * never replaced by another language, and the queue never reaches past the chosen chapter or book.
 */
export function buildBookQueue({
  book,
  chapterId,
  lang,
}: BookScope): AudioQueueItem[] {
  return book.chapters
    .filter((chapter) => chapterId === null || chapter.id === chapterId)
    .flatMap((chapter) => chapter.records)
    .filter((record) => record.audioFiles[lang])
    .map((record) => ({ record, lang }));
}

export function getBookLanguages(book: ResolvedBook): LanguageKey[] {
  return LANG_ORDER.filter((lang) =>
    book.chapters.some((c) => c.records.some((r) => r.audioFiles[lang]))
  );
}

/** The next chapter that has audio in the language being heard; null for a whole-book scope. */
export function getNextChapter(scope: BookScope): ResolvedChapter | null {
  const index = scope.book.chapters.findIndex((c) => c.id === scope.chapterId);
  if (index < 0) return null;
  return (
    scope.book.chapters
      .slice(index + 1)
      .find((c) => c.records.some((r) => r.audioFiles[scope.lang])) ?? null
  );
}
