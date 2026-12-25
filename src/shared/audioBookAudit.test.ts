import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type {
  ArchiveStoreData,
  AudioBook,
  DiscourseMetadataOverride,
} from "../types/archive.ts";
import { findAudioBookProblems } from "./audioBookAudit.ts";

// TEST ONLY data: not the contents of any real book.
const file = (name: string) => `https://archive.org/download/test-only/${name}`;

function fixture() {
  const talk = (n: string, urls = {}): DiscourseMetadataOverride => ({
    number: n,
    title: { vi: `Bài ${n}` },
    sayadaw: "Teacher A",
    externalAudioUrls: urls,
  });
  const book: AudioBook = {
    id: "test-only",
    title: { vi: "TEST ONLY" },
    sayadawId: "teacher-a",
    chapters: [
      { id: "intro", label: { vi: "Lời tựa" }, title: {}, recordIds: ["L::A::0"] },
      { id: "one", title: { vi: "Trùng tên" }, recordIds: ["L::A::1", "L::A::2"] },
      { id: "two", title: { vi: "Trùng tên" }, recordIds: ["L::A::3"] },
    ],
  };
  const discourseMeta: Record<string, DiscourseMetadataOverride> = {
    "L::A::0": { number: "0", title: { vi: "Chưa thu" }, sayadaw: "Teacher A" },
    "L::A::1": talk("1", { viet: file("1_viet.mp3"), eng: file("1_eng.mp3") }),
    "L::A::2": talk("2", { viet: file("2_viet.mp3") }),
    "L::A::3": talk("3", { viet: file("3_viet.mp3") }),
    "L::B::1": { ...talk("1", { viet: file("b.mp3") }), sayadaw: "Teacher B" },
  };
  const sayadaws = [
    { id: "teacher-a", name: "Teacher A" },
    { id: "teacher-b", name: "Teacher B" },
  ];
  return { book, books: [book] as unknown, discourseMeta, sayadaws };
}
type Fixture = ReturnType<typeof fixture>;

const problemsAfter = (change: (f: Fixture) => void) => {
  const f = fixture();
  change(f);
  return findAudioBookProblems(f);
};
const setAudio = (f: Fixture, id: string, lang: "eng" | "viet", url: string) => {
  f.discourseMeta[id].externalAudioUrls![lang] = url;
};

const INVALID: Array<[string, RegExp, (f: Fixture) => void]> = [
  ["bad book id", /invalid book id/, (f) => (f.book.id = "Divine Light")],
  ["bad chapter id", /invalid chapter id/, (f) => (f.book.chapters[1].id = "Part 1")],
  ["repeated book id", /duplicate book id/, (f) => (f.books = [f.book, f.book])],
  ["repeated chapter id", /duplicate chapter id/, (f) => (f.book.chapters[2].id = "one")],
  ["missing book title", /missing title/, (f) => (f.book.title = {})],
  ["blank chapter title", /missing title/, (f) => (f.book.chapters[1].title = { vi: " " })],
  ["empty label", /empty label/, (f) => (f.book.chapters[1].label = {})],
  ["no chapters", /has no chapters/, (f) => (f.book.chapters = [])],
  [
    "chapters missing",
    /has no chapters/,
    (f) => delete (f.book as Partial<AudioBook>).chapters,
  ],
  ["empty chapter", /lists no talks/, (f) => (f.book.chapters[1].recordIds = [])],
  ["unknown talk", /unknown talk/, (f) => f.book.chapters[1].recordIds.push("L::A::9")],
  [
    "talk repeated across chapters",
    /listed twice/,
    (f) => f.book.chapters[2].recordIds.push("L::A::1"),
  ],
  ["unknown teacher", /unknown sayadawId/, (f) => (f.book.sayadawId = "nobody")],
  [
    "talk of another teacher, by name",
    /belongs to "Teacher B"/,
    (f) => f.book.chapters[1].recordIds.push("L::B::1"),
  ],
  [
    "talk of another teacher, by id",
    /belongs to "teacher-b"/,
    (f) => (f.discourseMeta["L::A::1"].sayadawId = "teacher-b"),
  ],
  [
    "same URL for two talks",
    /same audio URL/,
    (f) => setAudio(f, "L::A::2", "viet", file("1_viet.mp3")),
  ],
  [
    "same URL for two languages",
    /same audio URL/,
    (f) => setAudio(f, "L::A::2", "eng", file("2_viet.mp3")),
  ],
  [
    "file named as another language",
    /named as "viet"/,
    (f) => setAudio(f, "L::A::2", "eng", file("other_viet.mp3")),
  ],
  [
    "Google Drive link",
    /Google Drive/,
    (f) =>
      setAudio(f, "L::A::2", "viet", "https://drive.google.com/file/d/1TestOnlyTestOnly/view"),
  ],
  ["invalid URL", /invalid audio URL/, (f) => setAudio(f, "L::A::2", "viet", "2_viet.mp3")],
];

describe("listening book audit", () => {
  it("accepts a valid book, with talks not recorded yet and chapters of the same title", () => {
    assert.deepEqual(problemsAfter(() => {}), []);
  });

  for (const [name, expected, change] of INVALID) {
    it(`rejects: ${name}`, () => {
      const problems = problemsAfter(change);
      assert.ok(problems.length > 0);
      assert.match(problems.join("\n"), expected);
    });
  }

  it("does not guess a language from an unclear file name", () => {
    const problems = problemsAfter((f) =>
      setAudio(f, "L::A::2", "eng", file("vietnamese%20talk%202.mp3"))
    );
    assert.deepEqual(problems, []);
  });

  it("checks teachers only when the book names one", () => {
    const problems = problemsAfter((f) => {
      delete f.book.sayadawId;
      f.book.chapters[1].recordIds.push("L::B::1");
    });
    assert.deepEqual(problems, []);
  });

  it("passes the published books", () => {
    const archive = JSON.parse(
      readFileSync("public/content/archive.json", "utf8")
    ) as ArchiveStoreData;
    assert.ok(archive.audioBooks?.length);
    assert.deepEqual(
      findAudioBookProblems({
        books: archive.audioBooks,
        discourseMeta: archive.discourseMeta ?? {},
        sayadaws: archive.sayadaws,
      }),
      []
    );
  });
});
