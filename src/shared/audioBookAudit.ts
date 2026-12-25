import type {
  AudioBook,
  AudioBookChapter,
  DiscourseMetadataOverride,
  LocalizedText,
  SayadawProfile,
} from "../types/archive";
import { extractGoogleDriveFileId } from "./audioCors";
import type { LanguageKey } from "./catalog";

/** Book and chapter ids: they form `/books/<id>`, so only slug characters are allowed. */
export const BOOK_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_BOOK_ID_LENGTH = 120;

const LANG_KEYS: LanguageKey[] = ["burm", "eng", "viet"];

interface AudioBookAuditInput {
  books: unknown;
  discourseMeta: Record<string, DiscourseMetadataOverride>;
  sayadaws: Array<Pick<SayadawProfile, "id" | "name">>;
}

const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

const hasText = (text: LocalizedText | undefined): boolean =>
  Boolean(text?.vi?.trim() || text?.en?.trim());

const isValidId = (id: unknown): id is string =>
  typeof id === "string" &&
  id.length <= MAX_BOOK_ID_LENGTH &&
  BOOK_ID_PATTERN.test(id);

const sameName = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

function parseHttpUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim());
    return /^https?:$/.test(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

/** Same file, whatever the protocol or #fragment. */
const urlKey = (url: URL): string => `${url.host}${url.pathname}${url.search}`;

export function isGoogleDriveUrl(raw: string, url: URL): boolean {
  return (
    /^(drive|docs)\.google\.com$|^drive\.usercontent\.google\.com$/i.test(url.hostname) ||
    extractGoogleDriveFileId(raw) !== null
  );
}

/**
 * The language a file declares through this repository's `..._burm|_eng|_viet.<ext>` naming rule.
 * Any other name says nothing, and is never guessed at.
 */
function declaredFileLanguage(url: URL): LanguageKey | null {
  const match = url.pathname.match(/_(burm|eng|viet)\.[a-z0-9]+$/i);
  return match ? (match[1].toLowerCase() as LanguageKey) : null;
}

/** Why a talk does not belong to the teacher the book names, or null when it does. */
function describeTeacherMismatch(
  talkId: string,
  meta: DiscourseMetadataOverride,
  teacher: Pick<SayadawProfile, "id" | "name">
): string | null {
  if (meta.sayadawId && meta.sayadawId !== teacher.id) return meta.sayadawId;
  // Same fallback as the catalog: the middle part of the id names the teacher.
  const name =
    meta.sayadaw?.trim() ||
    (meta.sayadawId ? "" : talkId.split("::")[1]?.trim() || "Unknown");
  return name && !sameName(name, teacher.name) ? name : null;
}

/**
 * Problems in `archive.json` → `audioBooks` that would break a listening book (ADR-022).
 * A talk that is listed but not recorded yet is NOT a problem: the site shows it as such.
 */
export function findAudioBookProblems({
  books,
  discourseMeta,
  sayadaws,
}: AudioBookAuditInput): string[] {
  const problems: string[] = [];
  if (books === undefined) return problems;
  if (!Array.isArray(books)) return ["audioBooks must be a list"];

  const slotsByUrl = new Map<string, string[]>();
  for (const [id, meta] of Object.entries(discourseMeta)) {
    for (const lang of LANG_KEYS) {
      const url = parseHttpUrl(meta?.externalAudioUrls?.[lang] ?? "");
      if (!url) continue;
      const key = urlKey(url);
      slotsByUrl.set(key, [...(slotsByUrl.get(key) ?? []), `${id}:${lang}`]);
    }
  }

  const checkTalkAudio = (where: string, talkId: string) => {
    for (const lang of LANG_KEYS) {
      const raw = discourseMeta[talkId].externalAudioUrls?.[lang]?.trim();
      if (!raw) continue;
      const slot = `${talkId}:${lang}`;
      const url = parseHttpUrl(raw);
      if (!url) {
        problems.push(`${where}: "${slot}" has an invalid audio URL "${raw}"`);
        continue;
      }
      if (isGoogleDriveUrl(raw, url)) {
        problems.push(
          `${where}: "${slot}" is a Google Drive link, which cannot play on to the next talk`
        );
      }
      const declared = declaredFileLanguage(url);
      if (declared && declared !== lang) {
        problems.push(`${where}: "${slot}" points to a file named as "${declared}"`);
      }
      const others = (slotsByUrl.get(urlKey(url)) ?? []).filter((s) => s !== slot);
      if (others.length > 0) {
        problems.push(
          `${where}: "${slot}" has the same audio URL as "${others.join('", "')}"`
        );
      }
    }
  };

  const bookIds = new Set<string>();
  for (const rawBook of books) {
    const book = (rawBook ?? {}) as Partial<AudioBook>;
    const bookWhere = `audioBooks "${book.id}"`;
    if (!isValidId(book.id)) {
      problems.push(`${bookWhere}: invalid book id (use a-z, 0-9 and single hyphens)`);
    } else if (bookIds.has(book.id)) {
      problems.push(`${bookWhere}: duplicate book id`);
    } else {
      bookIds.add(book.id);
    }
    if (!hasText(book.title)) problems.push(`${bookWhere}: missing title (vi or en)`);

    const teacher = sayadaws.find((s) => s.id === book.sayadawId);
    if (book.sayadawId !== undefined && !teacher) {
      problems.push(`${bookWhere}: unknown sayadawId "${book.sayadawId}"`);
    }

    const chapters = asArray(book.chapters);
    if (chapters.length === 0) problems.push(`${bookWhere}: has no chapters`);
    const chapterIds = new Set<string>();
    const talkIds = new Set<string>();
    for (const rawChapter of chapters) {
      const chapter = (rawChapter ?? {}) as Partial<AudioBookChapter>;
      const where = `${bookWhere} / "${chapter.id}"`;
      if (!isValidId(chapter.id)) {
        problems.push(`${where}: invalid chapter id (use a-z, 0-9 and single hyphens)`);
      } else if (chapterIds.has(chapter.id)) {
        problems.push(`${where}: duplicate chapter id`);
      } else {
        chapterIds.add(chapter.id);
      }
      if (chapter.label !== undefined && !hasText(chapter.label)) {
        problems.push(`${where}: empty label (vi or en)`);
      }
      if (!hasText(chapter.title) && !hasText(chapter.label)) {
        problems.push(`${where}: missing title (vi or en)`);
      }

      const recordIds = asArray(chapter.recordIds);
      if (recordIds.length === 0) problems.push(`${where}: lists no talks`);
      for (const talkId of recordIds) {
        if (typeof talkId !== "string" || !Object.hasOwn(discourseMeta, talkId)) {
          problems.push(`${where}: unknown talk "${talkId}"`);
          continue;
        }
        if (talkIds.has(talkId)) {
          problems.push(`${where}: talk "${talkId}" is listed twice in this book`);
          continue;
        }
        talkIds.add(talkId);
        const otherTeacher =
          teacher && describeTeacherMismatch(talkId, discourseMeta[talkId], teacher);
        if (otherTeacher) {
          problems.push(
            `${where}: talk "${talkId}" belongs to "${otherTeacher}", not "${teacher?.name}"`
          );
        }
        checkTalkAudio(where, talkId);
      }
    }
  }
  return problems;
}
