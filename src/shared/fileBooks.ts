import type { AudioBook, LocalizedText, SayadawProfile } from "../types/archive";
import { BOOK_ID_PATTERN, isGoogleDriveUrl } from "./audioBookAudit";
import {
  encodeAssetPath,
  type AudioAssetRef,
  type DiscourseRecord,
  type LanguageKey,
  type RawAssetEntry,
  type TextAssetRef,
} from "./catalog";

/**
 * Books kept as plain files (ADR-023). Adding a folder adds a book; no code or archive.json edit.
 *
 *   public/assets/books/<book>/book.json
 *   public/assets/books/<book>/audio.json                                  (optional)
 *   public/assets/books/<book>/chapters/<NN>-<chapter>/<NNN>-<track>_<lang>.txt|mp3|m4a
 *   public/assets/books/<book>/chapters/<NN>-<chapter>/<NNN>-<track>[_<NN>].jpg|jpeg|png|webp   (optional)
 */
export const BOOKS_ROOT = "public/assets/books/";

/** A book as published in `assets-manifest.json`: its contents page and its tracks. */
export interface FileBook {
  book: AudioBook;
  records: DiscourseRecord[];
}

export interface FileBookScan {
  books: FileBook[];
  /** Why a book cannot be published. A book with any problem is left out of `books`. */
  problems: string[];
}

interface FileBooksInput {
  /** Every file of the site; anything outside `public/assets/books/` is ignored. */
  entries: RawAssetEntry[];
  readFile: (repoPath: string) => Uint8Array;
  sayadaws?: Array<Pick<SayadawProfile, "id">>;
  /** Ids already used by `archive.json` → `audioBooks`. */
  reservedIds?: string[];
}

interface TrackFile {
  chapterOrder: string;
  chapterSlug: string;
  trackOrder: string;
  trackSlug: string;
  lang: LanguageKey;
  ext: "txt" | "mp3" | "m4a";
}

interface Track {
  order: string;
  slug: string;
  titles: Partial<Record<LanguageKey, string>>;
  textFiles: DiscourseRecord["textFiles"];
  audioFiles: DiscourseRecord["audioFiles"];
  images: Array<{ order: string; ref: TextAssetRef }>;
}

interface Chapter {
  order: string;
  slug: string;
  tracks: Map<string, Track>;
}

const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const TRACK_PATH = new RegExp(
  `^(\\d{2})-(${SLUG})/(\\d{3})-(${SLUG})_(viet|eng|burm)\\.(txt|mp3|m4a)$`
);
/** Pictures belong to every language of a track; `_01`, `_02`… order several. */
const IMAGE_PATH = new RegExp(
  `^(\\d{2}-${SLUG})/(\\d{3}-${SLUG})(?:_(\\d{2}))?\\.(?:jpg|jpeg|png|webp)$`
);
const BOOK_KEYS = [
  "title",
  "author",
  "rights",
  "showRights",
  "chapters",
  "description",
  "translator",
  "originalTitle",
  "source",
  "sayadawId",
];
const MAX_TITLE_LENGTH = 200;
const LOCALE_KEYS = ["vi", "en", "my"] as const;

/** First line is the title; the rest is the text exactly as written. */
export function splitBookText(raw: string): { title: string; body: string } {
  const text = raw.replace(/^\uFEFF/, "");
  const end = text.search(/\r?\n/);
  return end < 0
    ? { title: text.trim(), body: "" }
    : {
        title: text.slice(0, end).trim(),
        body: text.slice(end).replace(/^(?:[ \t]*\r?\n)+/, "").trimEnd(),
      };
}

function parseTrackPath(path: string): TrackFile | null {
  const m = TRACK_PATH.exec(path);
  return (
    m && {
      chapterOrder: m[1],
      chapterSlug: m[2],
      trackOrder: m[3],
      trackSlug: m[4],
      lang: m[5] as LanguageKey,
      ext: m[6] as TrackFile["ext"],
    }
  );
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

/** `{ "vi": "…" }` with at least one of vi/en, and nothing but vi/en/my. */
const isLocalizedText = (value: unknown): value is LocalizedText =>
  isObject(value) &&
  (isText(value.vi) || isText(value.en)) &&
  Object.entries(value).every(
    ([key, text]) =>
      LOCALE_KEYS.some((locale) => locale === key) && isText(text)
  );

/** Numbers must run 0,1,2… or 1,2,3… so a file that was never uploaded is noticed. */
function findNumberProblems(
  what: string,
  items: Array<{ order: string; slug: string }>,
  firstAllowed: number[]
): string[] {
  const problems: string[] = [];
  const byOrder = new Map<string, string>();
  const slugs = new Set<string>();
  for (const { order, slug } of items) {
    const other = byOrder.get(order);
    if (other !== undefined) {
      problems.push(`two ${what} are numbered ${order}: "${other}" and "${slug}"`);
    }
    byOrder.set(order, slug);
    if (slugs.has(slug)) problems.push(`two ${what} are named "${slug}"`);
    slugs.add(slug);
  }
  const numbers = [...new Set(items.map((i) => Number(i.order)))].sort((a, b) => a - b);
  if (numbers.length > 0 && !firstAllowed.includes(numbers[0])) {
    problems.push(`${what} must start at ${firstAllowed.join(" or ")}, not ${numbers[0]}`);
  }
  numbers.forEach((n, i) => {
    if (i > 0 && n !== numbers[i - 1] + 1) {
      problems.push(`${what} jump from ${numbers[i - 1]} to ${n}`);
    }
  });
  return problems;
}

/** Reads one book folder. `files` is keyed by the path inside the folder. */
function readBook(
  id: string,
  files: Map<string, RawAssetEntry>,
  { readFile, sayadaws, reservedIds = [] }: FileBooksInput
): { fileBook: FileBook | null; problems: string[] } {
  const problems: string[] = [];
  const decode = (path: string): string | null => {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(
        readFile(files.get(path)!.path)
      );
    } catch {
      problems.push(`${path}: is not valid UTF-8 text`);
      return null;
    }
  };
  const readJson = (path: string): Record<string, unknown> | null => {
    const text = decode(path);
    if (text === null) return null;
    try {
      const value: unknown = JSON.parse(text);
      if (isObject(value)) return value;
    } catch {
      // Reported below.
    }
    problems.push(`${path}: is not a valid JSON object`);
    return null;
  };

  if (!BOOK_ID_PATTERN.test(id)) {
    problems.push("folder name may only use a-z, 0-9 and single hyphens");
  }
  if (reservedIds.includes(id)) {
    problems.push("this id is already used by a book in archive.json");
  }

  // 1. Tracks, from file names only.
  const chapters = new Map<string, Chapter>();
  const seenTexts = new Map<string, string>();
  const findTrack = (file: TrackFile, create: boolean): Track | undefined => {
    const chapterKey = `${file.chapterOrder}-${file.chapterSlug}`;
    const trackKey = `${file.trackOrder}-${file.trackSlug}`;
    let chapter = chapters.get(chapterKey);
    if (!chapter && create) {
      chapter = { order: file.chapterOrder, slug: file.chapterSlug, tracks: new Map() };
      chapters.set(chapterKey, chapter);
    }
    let track = chapter?.tracks.get(trackKey);
    if (!track && create) {
      track = {
        order: file.trackOrder,
        slug: file.trackSlug,
        titles: {},
        textFiles: {},
        audioFiles: {},
        images: [],
      };
      chapter?.tracks.set(trackKey, track);
    }
    return track;
  };
  const addAudio = (where: string, file: TrackFile, audio: AudioAssetRef) => {
    // Audio joins a track only through the exact name of its text, never by resemblance.
    const track = findTrack(file, false);
    if (!track) {
      problems.push(`${where}: no text file has the same chapter, number and name`);
    } else if (track.audioFiles[file.lang]) {
      problems.push(`${where}: this track already has "${file.lang}" audio`);
    } else {
      track.audioFiles[file.lang] = audio;
    }
  };

  const audioFiles: Array<[string, TrackFile]> = [];
  const imageFiles: Array<[string, RegExpExecArray]> = [];
  for (const path of [...files.keys()].sort()) {
    if (path === "book.json" || path === "audio.json") continue;
    const image = path.startsWith("chapters/")
      ? IMAGE_PATH.exec(path.slice("chapters/".length))
      : null;
    if (image) {
      imageFiles.push([path, image]);
      continue;
    }
    const file = path.startsWith("chapters/")
      ? parseTrackPath(path.slice("chapters/".length))
      : null;
    if (!file) {
      problems.push(
        `${path}: unexpected name (use chapters/<NN>-<chapter>/<NNN>-<track>_viet|_eng|_burm.txt|.mp3|.m4a, or <NNN>-<track>[_<NN>].jpg|.png|.webp)`
      );
      continue;
    }
    if (file.ext !== "txt") {
      audioFiles.push([path, file]);
      continue;
    }
    const track = findTrack(file, true)!;
    const entry = files.get(path)!;
    track.textFiles[file.lang] = {
      path: entry.path,
      url: entry.url,
      filename: path.split("/").at(-1)!,
      source: entry.source,
    };
    const text = decode(path);
    if (text === null) continue;
    if (text.includes("\uFFFD")) {
      problems.push(`${path}: contains broken characters (\uFFFD)`);
    }
    const { title, body } = splitBookText(text);
    if (!title) problems.push(`${path}: the first line must be the title`);
    if (title.length > MAX_TITLE_LENGTH) {
      problems.push(`${path}: the title is longer than ${MAX_TITLE_LENGTH} characters`);
    }
    if (!body) problems.push(`${path}: has no text after the title`);
    track.titles[file.lang] = title;
    const twin = seenTexts.get(text);
    if (twin) problems.push(`${path}: has exactly the same text as ${twin}`);
    else seenTexts.set(text, path);
  }

  for (const [path, file] of audioFiles) {
    const entry = files.get(path)!;
    if (entry.size === 0) problems.push(`${path}: is empty`);
    addAudio(path, file, {
      path: entry.path,
      url: entry.url,
      filename: path.split("/").at(-1)!,
      size: entry.size ?? 0,
      source: entry.source,
    });
  }

  for (const [path, [, chapterKey, trackKey, order = ""]] of imageFiles) {
    const entry = files.get(path)!;
    const track = chapters.get(chapterKey)?.tracks.get(trackKey);
    if (entry.size === 0) problems.push(`${path}: is empty`);
    if (!track) {
      problems.push(`${path}: no text file has the same chapter, number and name`);
    } else if (track.images.some((image) => image.order === order)) {
      problems.push(`${path}: this track already has a picture with the same number`);
    } else {
      track.images.push({
        order,
        ref: {
          path: entry.path,
          url: entry.url,
          filename: path.split("/").at(-1)!,
          source: entry.source,
        },
      });
    }
  }

  // 2. Audio hosted elsewhere: the same relative names under one base address ("baseUrl" +
  // "files"), or one full address per name ("links") when the host names its files differently.
  const audioList = files.has("audio.json") ? readJson("audio.json") : null;
  if (audioList) {
    const remote: Array<[unknown, string]> = [];
    const checkAddress = (value: unknown, label: string, folder: boolean): string => {
      const address = isText(value) ? value.trim() : "";
      const url = URL.canParse(address) ? new URL(address) : null;
      if (
        !url ||
        url.protocol !== "https:" ||
        url.search ||
        url.hash ||
        url.pathname.endsWith("/") !== folder
      ) {
        problems.push(
          `audio.json: ${label} must be an https:// address ${folder ? 'ending with "/"' : "of one file"}`
        );
      } else if (isGoogleDriveUrl(address, url)) {
        problems.push("audio.json: Google Drive cannot play on to the next track");
      }
      return address;
    };
    if (audioList.links === undefined || audioList.baseUrl !== undefined || audioList.files !== undefined) {
      const baseUrl = checkAddress(audioList.baseUrl, '"baseUrl"', true);
      if (!Array.isArray(audioList.files) || audioList.files.length === 0) {
        problems.push('audio.json: "files" must list at least one audio file');
      } else {
        for (const name of audioList.files) {
          remote.push([name, typeof name === "string" ? `${baseUrl}${encodeAssetPath(name)}` : ""]);
        }
      }
    }
    if (audioList.links !== undefined) {
      const links = audioList.links;
      if (!links || typeof links !== "object" || Array.isArray(links) || Object.keys(links).length === 0) {
        problems.push('audio.json: "links" must map at least one audio name to its address');
      } else {
        for (const [name, address] of Object.entries(links)) {
          remote.push([name, checkAddress(address, `the address of "${name}"`, false)]);
        }
      }
    }
    for (const key of Object.keys(audioList)) {
      if (key !== "baseUrl" && key !== "files" && key !== "links") {
        problems.push(`audio.json: unknown key "${key}"`);
      }
    }
    for (const [name, url] of remote) {
      const file = typeof name === "string" ? parseTrackPath(name) : null;
      if (!file || file.ext === "txt") {
        problems.push(
          `audio.json: unexpected name "${name}" (use <NN>-<chapter>/<NNN>-<track>_viet|_eng|_burm.mp3|.m4a)`
        );
        continue;
      }
      addAudio(`audio.json "${name}"`, file, {
        path: "",
        url,
        filename: (name as string).split("/").at(-1)!,
        size: 0,
        source: "github",
      });
    }
  }

  // 3. Order, from the numbers in the names.
  const byOrder = (a: { order: string }, b: { order: string }) =>
    a.order.localeCompare(b.order);
  const orderedChapters = [...chapters.values()].sort(byOrder);
  if (orderedChapters.length === 0) problems.push("has no chapters");
  problems.push(...findNumberProblems("chapters", orderedChapters, [0, 1]));
  for (const chapter of orderedChapters) {
    for (const problem of findNumberProblems("tracks", [...chapter.tracks.values()], [1])) {
      problems.push(`chapters/${chapter.order}-${chapter.slug}: ${problem}`);
    }
  }

  // 4. What file names cannot say: titles with accents, attribution and rights.
  if (!files.has("book.json")) {
    problems.push("book.json is missing");
    return { fileBook: null, problems };
  }
  const meta = readJson("book.json");
  if (!meta) return { fileBook: null, problems };
  for (const key of Object.keys(meta)) {
    if (!BOOK_KEYS.includes(key)) problems.push(`book.json: unknown key "${key}"`);
  }
  for (const key of ["title", "rights"]) {
    if (!isLocalizedText(meta[key])) {
      problems.push(`book.json: "${key}" is required, e.g. { "vi": "…" }`);
    }
  }
  if (meta.showRights !== undefined && typeof meta.showRights !== "boolean") {
    problems.push('book.json: "showRights" must be boolean');
  }
  if (!isText(meta.author)) problems.push('book.json: "author" is required');
  if (meta.description !== undefined && !isLocalizedText(meta.description)) {
    problems.push('book.json: "description" must look like { "vi": "…" }');
  }
  for (const key of ["translator", "originalTitle", "source", "sayadawId"]) {
    if (meta[key] !== undefined && !isText(meta[key])) {
      problems.push(`book.json: "${key}" must be text`);
    }
  }
  if (
    sayadaws &&
    isText(meta.sayadawId) &&
    !sayadaws.some((s) => s.id === meta.sayadawId)
  ) {
    problems.push(`book.json: unknown sayadawId "${meta.sayadawId}"`);
  }
  const labels = isObject(meta.chapters) ? meta.chapters : {};
  if (!isObject(meta.chapters)) {
    problems.push('book.json: "chapters" must give every chapter a title');
  }
  for (const slug of Object.keys(labels)) {
    if (!orderedChapters.some((c) => c.slug === slug)) {
      problems.push(`book.json: chapter "${slug}" has no folder`);
    }
  }
  const chapterMeta = (slug: string): { title?: LocalizedText; label?: LocalizedText } =>
    Object.hasOwn(labels, slug) && isObject(labels[slug]) ? labels[slug] : {};
  for (const { slug } of orderedChapters) {
    const { title, label, ...rest } = chapterMeta(slug);
    if (
      (title === undefined && label === undefined) ||
      (title !== undefined && !isLocalizedText(title)) ||
      (label !== undefined && !isLocalizedText(label)) ||
      Object.keys(rest).length > 0
    ) {
      problems.push(
        `book.json: chapter "${slug}" needs { "title": { "vi": "…" } }, or "label" for an unnumbered part`
      );
    }
  }
  if (problems.length > 0) return { fileBook: null, problems };

  // Ids use names, not numbers, so inserting a track never moves a listener's saved place.
  const author = (meta.author as string).trim();
  const records = orderedChapters.flatMap((chapter) =>
    [...chapter.tracks.values()].sort(byOrder).map((track): DiscourseRecord => {
      const urlSlug = `${id}/${chapter.slug}/${track.slug}`;
      const { viet, eng, burm } = track.titles;
      return {
        id: `books::${urlSlug}`,
        collection: "books",
        urlSlug,
        lineage: "",
        sayadaw: author,
        teacher: author,
        number: track.order,
        baseFilename: `${track.order}-${track.slug}`,
        slugTitle: viet ?? eng ?? burm ?? track.slug,
        customTitle: {
          ...(viet && { vi: viet }),
          ...(eng && { en: eng }),
          ...(burm && { my: burm }),
        },
        dateRaw: "",
        dateDisplayEng: "",
        dateDisplayViet: "",
        dateDisplayMy: "",
        keywords: [],
        textFiles: track.textFiles,
        audioFiles: track.audioFiles,
        ...(track.images.length > 0 && {
          images: track.images.sort(byOrder).map(({ ref }) => ref),
        }),
      };
    })
  );
  const optionalText = (key: string) =>
    isText(meta[key]) ? { [key]: meta[key].trim() } : {};
  return {
    problems,
    fileBook: {
      book: {
        id,
        title: meta.title as LocalizedText,
        ...(meta.description ? { description: meta.description as LocalizedText } : {}),
        ...optionalText("sayadawId"),
        attribution: {
          author,
          rights: meta.rights as LocalizedText,
          ...(typeof meta.showRights === "boolean" ? { showRights: meta.showRights } : {}),
          ...optionalText("translator"),
          ...optionalText("originalTitle"),
          ...optionalText("source"),
        },
        chapters: orderedChapters.map(({ slug }) => {
          const { label, title } = chapterMeta(slug);
          const prefix = `books::${id}/${slug}/`;
          return {
            id: slug,
            ...(label ? { label } : {}),
            title: title ?? {},
            recordIds: records.map((r) => r.id).filter((r) => r.startsWith(prefix)),
          };
        }),
      },
      records,
    },
  };
}

/** Finds every book under `public/assets/books/`, sorted by folder name. */
export function scanFileBooks(input: FileBooksInput): FileBookScan {
  const problems: string[] = [];
  const folders = new Map<string, Map<string, RawAssetEntry>>();
  for (const entry of input.entries) {
    if (!entry.path.startsWith(BOOKS_ROOT)) continue;
    const path = entry.path.slice(BOOKS_ROOT.length);
    const name = path.split("/").at(-1)!;
    if (name.startsWith(".") || name.toLowerCase() === "readme.md") continue;
    const slash = path.indexOf("/");
    if (slash < 0) {
      problems.push(`${entry.path}: must be inside a book folder`);
      continue;
    }
    const id = path.slice(0, slash);
    const files = folders.get(id) ?? new Map<string, RawAssetEntry>();
    files.set(path.slice(slash + 1), entry);
    folders.set(id, files);
  }
  const books: FileBook[] = [];
  for (const id of [...folders.keys()].sort()) {
    const result = readBook(id, folders.get(id)!, input);
    problems.push(...result.problems.map((p) => `${BOOKS_ROOT}${id}: ${p}`));
    if (result.fileBook && result.problems.length === 0) books.push(result.fileBook);
  }
  return { books, problems };
}
