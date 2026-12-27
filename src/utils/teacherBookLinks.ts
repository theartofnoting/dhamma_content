import type { SiteLocale } from "../data/i18n";
import { pickLocalizedText, type BookResource, type SayadawProfile } from "../types/archive";
import type { ResolvedBook } from "./audioBooks";

export interface TeacherBookLink extends BookResource {
  bookPath?: string;
}

/** Merge the legacy external resources and the live, scanned Books catalog by teacher ID. */
export function getTeacherBookLinks(teacher: SayadawProfile, books: ResolvedBook[], locale: SiteLocale): TeacherBookLink[] {
  const byId = new Map<string, TeacherBookLink>(teacher.books.map(book => [book.id, book]));
  for (const book of books) {
    if (book.sayadawId !== teacher.id || !book.chapters.some(chapter => chapter.records.length > 0)) continue;
    byId.set(book.id, {
      id: book.id,
      title: pickLocalizedText(book.title, locale) || book.id,
      url: `/books/${book.id}`,
      bookPath: book.id,
    });
  }
  return [...byId.values()];
}
