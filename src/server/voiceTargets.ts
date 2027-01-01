import fs from "node:fs";
import path from "node:path";
import type { ChirpTargetLang } from "./cloudChirpTts";

const TALK_SERIES = "Aung Thu Kha";
const TALK_NUMBER = /^(\d+)\.(\d+)$/;
const BOOK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface VoiceTextBase {
  lang: ChirpTargetLang;
  textPath: string;
  audioPath: string;
  /** Name on Archive.org. For a book it is `<chapter>/<lesson>_<lang>.mp3`, as in `audio.json`. */
  remoteName: string;
}
export type VoiceText =
  | (VoiceTextBase & { kind: "talk"; recordId: string })
  | (VoiceTextBase & { kind: "book"; bookId: string });

interface BookAudioList {
  baseUrl?: string;
  files?: string[];
  links?: Record<string, string>;
}

const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, "utf8")) as T;

/**
 * Texts of one talk (`1.030`), one book (`purity-of-heart`) or `all-books` that have no audio anywhere:
 * not in the repository, not in `archive.json`, not in the book's `audio.json`.
 */
export function findTextsWithoutVoice(root: string, target: string, langs: ChirpTargetLang[]): VoiceText[] {
  const talk = target.match(TALK_NUMBER);
  if (talk) return findTalkTexts(root, target, talk[1], talk[2], langs);
  if (target === "all-books") {
    // The book with the least left comes first, so that whole books appear on the site sooner.
    return fs
      .readdirSync(path.join(root, "public", "assets", "books"))
      .filter((id) => fs.existsSync(path.join(root, "public", "assets", "books", id, "chapters")))
      .map((id) => findBookTexts(root, id, langs))
      .map((texts) => ({ texts, bytes: texts.reduce((sum, t) => sum + fs.statSync(t.textPath).size, 0) }))
      .sort((a, b) => a.bytes - b.bytes)
      .flatMap(({ texts }) => texts);
  }
  if (BOOK_ID.test(target)) return findBookTexts(root, target, langs);
  throw new Error(`"${target}" is neither a talk number such as 1.030 nor a book id such as purity-of-heart.`);
}

function findTalkTexts(root: string, number: string, series: string, talk: string, langs: ChirpTargetLang[]): VoiceText[] {
  const discourses = path.join(root, "public", "assets", "discourses");
  const textDir = path.join(discourses, "text", TALK_SERIES);
  const recordId = `${TALK_SERIES}::${TALK_SERIES}::${number}`;
  const archive = readJson<{ discourseMeta?: Record<string, { externalAudioUrls?: Record<string, string> }> }>(
    path.join(root, "public", "content", "archive.json"),
  );
  const statePath = path.join(root, "training", "drive_pipeline_state.json");
  if (series === "1" && fs.existsSync(statePath)) {
    const state = readJson<{ talks: Record<string, { audioSourceIdentityReview?: string }> }>(statePath);
    if (state.talks[talk]?.audioSourceIdentityReview) {
      throw new Error(`Talk ${number}: its original recording is still being confirmed (audioSourceIdentityReview).`);
    }
  }

  const found: VoiceText[] = [];
  for (const lang of langs) {
    const names = fs.readdirSync(textDir).filter((f) => f.startsWith(`${number}_`) && f.endsWith(`_${lang}.txt`));
    if (names.length !== 1) throw new Error(`Talk ${number}: expected one ${lang} text, found ${names.length}.`);
    const audioDir = path.join(discourses, "audio", TALK_SERIES, `${series}_${lang}`);
    // Series 3 audio was named without the series: 001_…, not 3.001_….
    const local = (fs.existsSync(audioDir) ? fs.readdirSync(audioDir) : []).some(
      (f) => /\.(mp3|wav)$/i.test(f) && (f.startsWith(`${number}_`) || f.startsWith(`${talk}_`)),
    );
    if (local || archive.discourseMeta?.[recordId]?.externalAudioUrls?.[lang]?.trim()) continue;
    const remoteName = names[0].replace(/\.txt$/, ".mp3");
    found.push({
      kind: "talk",
      lang,
      recordId,
      textPath: path.join(textDir, names[0]),
      audioPath: path.join(audioDir, remoteName),
      remoteName,
    });
  }
  return found;
}

function findBookTexts(root: string, bookId: string, langs: ChirpTargetLang[]): VoiceText[] {
  const bookDir = path.join(root, "public", "assets", "books", bookId);
  const chaptersDir = path.join(bookDir, "chapters");
  if (!fs.existsSync(chaptersDir)) throw new Error(`There is no book "${bookId}" in public/assets/books.`);
  const listPath = path.join(bookDir, "audio.json");
  const list: BookAudioList = fs.existsSync(listPath) ? readJson(listPath) : {};
  const hosted = new Set([...(list.files ?? []), ...Object.keys(list.links ?? {})]);

  const found: VoiceText[] = [];
  for (const chapter of fs.readdirSync(chaptersDir).sort()) {
    const files = fs.readdirSync(path.join(chaptersDir, chapter)).sort();
    for (const lang of langs) {
      for (const file of files.filter((f) => f.endsWith(`_${lang}.txt`))) {
        const base = `${chapter}/${file.slice(0, -4)}`;
        const exists = [`${base}.mp3`, `${base}.m4a`].some(
          (name) => hosted.has(name) || fs.existsSync(path.join(chaptersDir, name)),
        );
        if (exists) continue;
        found.push({
          kind: "book",
          lang,
          bookId,
          textPath: path.join(chaptersDir, chapter, file),
          audioPath: path.join(chaptersDir, `${base}.mp3`),
          remoteName: `${base}.mp3`,
        });
      }
    }
  }
  return found;
}

/** Adds one uploaded lesson to the book's `audio.json`, keeping links to recordings elsewhere. */
export function addHostedBookAudio(bookDir: string, baseUrl: string, name: string): void {
  const listPath = path.join(bookDir, "audio.json");
  const list: BookAudioList = fs.existsSync(listPath) ? readJson(listPath) : {};
  if (list.baseUrl && list.baseUrl !== baseUrl) {
    throw new Error(`${listPath} already uses ${list.baseUrl}, not ${baseUrl}.`);
  }
  const files = [...new Set([...(list.files ?? []), name])].sort();
  const next: BookAudioList = { baseUrl, files, ...(list.links ? { links: list.links } : {}) };
  fs.writeFileSync(`${listPath}.tmp`, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  fs.renameSync(`${listPath}.tmp`, listPath);
}
