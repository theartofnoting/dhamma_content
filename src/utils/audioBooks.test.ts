import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { DiscourseRecord, LanguageKey } from "../shared/catalog.ts";
import type { ArchiveStoreData } from "../types/archive.ts";
import { validateAndSanitizeArchivePayload } from "../shared/validation.ts";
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
  it("keeps the book's order and drops unknown talks and empty chapters", () => {
    assert.deepEqual(
      book.chapters.map((c) => [c.id, c.records.map((r) => r.id)]),
      [
        ["one", ["a", "b"]],
        ["burmese-only", ["c"]],
        ["last", ["d", "e"]],
      ]
    );
    assert.deepEqual(getBookLanguages(book), ["viet", "burm"]);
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
  });
});
