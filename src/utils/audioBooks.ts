import { isDiscoursePublic, type DiscourseRecord, type LanguageKey } from "../shared/catalog";
import type {
  AudioBook,
  BookAttribution,
  DiscourseMetadataOverride,
  LocalizedText,
} from "../types/archive";
import type { AudioQueueItem } from "./audioQueue";

/** One line of a chapter. `record` is null while the talk has no audio or text on the site. */
export interface BookTalk {
  id: string;
  number: string;
  title: LocalizedText;
  record: DiscourseRecord | null;
}

export interface ResolvedChapter {
  id: string;
  title: LocalizedText;
  /** Replaces "Chapter N", e.g. for a foreword. */
  label?: LocalizedText;
  /** Position among the numbered chapters of the source; null when `label` is used. */
  number: number | null;
  /** Every talk of the source, recorded or not. */
  talks: BookTalk[];
  /** The talks that exist on the site. */
  records: DiscourseRecord[];
}

export interface ResolvedBook {
  id: string;
  title: LocalizedText;
  description?: LocalizedText;
  sayadawId?: string;
  attribution?: BookAttribution;
  chapters: ResolvedChapter[];
}

/** What the listener asked to hear: one chapter, or the whole book when `chapterId` is null. */
export interface BookScope {
  book: ResolvedBook;
  chapterId: string | null;
  lang: LanguageKey;
}

export const LANG_ORDER: LanguageKey[] = ["viet", "eng", "burm"];

/**
 * Joins books with the loaded talks. DECISION (ADR-022): nothing listed in the source is dropped.
 * A talk without audio stays visible, and a chapter keeps its number whatever is recorded.
 */
export function resolveAudioBooks(
  books: AudioBook[] | undefined,
  records: DiscourseRecord[],
  discourseMeta: Record<string, DiscourseMetadataOverride> = {}
): ResolvedBook[] {
  const byId = new Map(records.map((r) => [r.id, r]));
  return (books ?? []).map((book) => {
    let chapterCount = 0;
    return {
      ...book,
      chapters: book.chapters.map((chapter) => {
        const talks = chapter.recordIds.filter((id) => isDiscoursePublic(id, discourseMeta[id]?.lineage)).map((id): BookTalk => {
          const record = byId.get(id) ?? null;
          const meta = discourseMeta[id];
          const number =
            record?.number ?? meta?.number ?? id.split("::").at(-1) ?? "";
          const title = meta?.title ?? record?.customTitle ?? {};
          return {
            id,
            number,
            title: Object.values(title).some(Boolean)
              ? title
              : { en: meta?.slugTitle || number },
            record,
          };
        });
        return {
          id: chapter.id,
          title: chapter.title,
          label: chapter.label,
          number: chapter.label ? null : ++chapterCount,
          talks,
          records: talks.flatMap((talk) => talk.record ?? []),
        };
      }),
    };
  });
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
