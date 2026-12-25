import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { DiscourseRecord, LanguageKey } from "../shared/catalog.ts";
import type { ArchiveStoreData } from "../types/archive.ts";
import { validateAndSanitizeArchivePayload } from "../shared/validation.ts";
import { BOOKS_COPY, chapterLabel } from "../data/booksCopy.ts";
import {
  buildBookQueue,
  getBookLanguages,
  getNextChapter,
  resolveAudioBooks,
} from "./audioBooks.ts";
import { getNextQueueIndex } from "./audioQueue.ts";

function talk(id: string, langs: LanguageKey[]): DiscourseRecord {
  const audioFiles: DiscourseRecord["audioFiles"] = {};
  for (const lang of langs) {
    audioFiles[lang] = {
      path: "",
      url: `https://example.com/${id}_${lang}.mp3`,
      filename: `${id}_${lang}.mp3`,
      size: 1,
      source: "github",
    };
  }
  return { id, audioFiles } as DiscourseRecord;
}

const [book] = resolveAudioBooks(
  [
    {
      id: "book",
      title: { vi: "Sách" },
      chapters: [
        { id: "one", title: {}, recordIds: ["a", "missing", "b"] },
        { id: "empty", title: {}, recordIds: ["missing"] },
        { id: "burmese-only", title: {}, recordIds: ["c"] },
        { id: "last", title: {}, recordIds: ["d", "e"] },
      ],
    },
  ],
  [
    talk("e", ["viet"]),
    talk("d", ["viet", "burm"]),
    talk("c", ["burm"]),
    talk("b", ["viet"]),
    talk("a", ["viet", "burm"]),
  ]
);
const ids = (chapterId: string | null, lang: LanguageKey) =>
  buildBookQueue({ book, chapterId, lang }).map((q) => `${q.record.id}:${q.lang}`);

describe("audio books", () => {
  it("keeps every listed talk and chapter in order, with or without audio", () => {
    assert.deepEqual(
      book.chapters.map((c) => [c.id, c.number, c.talks.map((t) => [t.id, !!t.record])]),
      [
        ["one", 1, [["a", true], ["missing", false], ["b", true]]],
        ["empty", 2, [["missing", false]]],
        ["burmese-only", 3, [["c", true]]],
        ["last", 4, [["d", true], ["e", true]]],
      ]
    );
    assert.deepEqual(getBookLanguages(book), ["viet", "burm"]);
    assert.deepEqual(ids("empty", "viet"), []);
  });

  it("keeps chapter 2 as chapter 2 when chapter 1 has no audio, and leaves a foreword unnumbered", () => {
    // TEST ONLY data: not the contents of any real book.
    const [fake] = resolveAudioBooks(
      [
        {
          id: "test-only",
          title: { vi: "TEST ONLY" },
          chapters: [
            { id: "intro", label: { vi: "Lời tựa" }, title: {}, recordIds: ["a"] },
            { id: "c1", title: { vi: "Một" }, recordIds: ["L::T::7"] },
            { id: "c2", title: { vi: "Hai" }, recordIds: ["b"] },
          ],
        },
      ],
      [talk("a", ["viet"]), talk("b", ["viet"])],
      { "L::T::7": { number: "7", title: { vi: "Chưa thu" } } }
    );
    assert.deepEqual(
      fake.chapters.map((c) => chapterLabel(BOOKS_COPY.vi, c, "vi")),
      ["Lời tựa", "Chương 1 · Một", "Chương 2 · Hai"]
    );
    assert.deepEqual(fake.chapters[1].talks, [
      { id: "L::T::7", number: "7", title: { vi: "Chưa thu" }, record: null },
    ]);
    const scope = { book: fake, chapterId: "intro", lang: "viet" as const };
    assert.equal(getNextChapter(scope)?.id, "c2");
    assert.deepEqual(
      buildBookQueue({ ...scope, chapterId: null }).map((q) => q.record.id),
      ["a", "b"]
    );
  });

  it("queues one chapter only, so playback stops at its end", () => {
    const queue = ids("one", "viet");
    assert.deepEqual(queue, ["a:viet", "b:viet"]);
    assert.equal(getNextQueueIndex(queue.length - 1, queue.length, 1, false), -1);
  });

  it("queues the whole book in one language and never mixes in another", () => {
    assert.deepEqual(ids(null, "viet"), ["a:viet", "b:viet", "d:viet", "e:viet"]);
    assert.deepEqual(ids(null, "burm"), ["a:burm", "c:burm", "d:burm"]);
    assert.deepEqual(ids("one", "burm"), ["a:burm"]);
    assert.deepEqual(ids("burmese-only", "viet"), []);
  });

  it("offers the next chapter that can be heard in the same language", () => {
    const next = (chapterId: string | null, lang: LanguageKey) =>
      getNextChapter({ book, chapterId, lang })?.id ?? null;
    assert.equal(next("one", "viet"), "last");
    assert.equal(next("one", "burm"), "burmese-only");
    assert.equal(next("last", "viet"), null);
    assert.equal(next(null, "viet"), null);
  });

  it("survives an Admin publish unchanged", () => {
    const archive = JSON.parse(
      readFileSync("public/content/archive.json", "utf8")
    ) as ArchiveStoreData;
    const result = validateAndSanitizeArchivePayload(archive);
    assert.ok(archive.audioBooks?.length);
    assert.deepEqual(result.archive?.audioBooks, archive.audioBooks);

    archive.audioBooks![0].chapters[0].label = { vi: "Lời tựa" };
    assert.deepEqual(
      validateAndSanitizeArchivePayload(archive).archive?.audioBooks,
      archive.audioBooks
    );
  });
});
