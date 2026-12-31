import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { buildCatalogFromEntries } from "../shared/catalog.ts";
import { BOOKS_COPY, describeAttribution } from "../data/booksCopy.ts";
import { splitBookText } from "../shared/fileBooks.ts";
import { buildBookQueue, resolveAudioBooks } from "../utils/audioBooks.ts";
import { scanFileBooksOnDisk } from "./fileBooks.ts";

// TEST ONLY data, written to a temporary folder: not the contents of any real book.
type Files = Record<string, string | Uint8Array>;
const META = {
  title: { vi: "Sách thử" },
  author: "Tác giả thử",
  translator: "Người dịch thử",
  rights: { vi: "Chỉ để kiểm thử" },
  chapters: {
    "mo-dau": { label: { vi: "Lời mở đầu" } },
    "chuong-a": { title: { vi: "Trùng tên" } },
    "chuong-b": { title: { vi: "Trùng tên" } },
    "chuong-c": { title: { vi: "Chương C" } },
    "chuong-d": { title: { vi: "Chương D" } },
    "ket-luan": { label: { vi: "Lời kết" } },
  },
};
const text = (title: string) => `${title}\n\nĐoạn một của ${title}.\n\n  Đoạn hai.\n`;
const BASE: Files = {
  "book.json": JSON.stringify(META),
  "chapters/00-mo-dau/001-mo-dau_viet.txt": text("Mở đầu"),
  // Written out of order on purpose: order must come from the names.
  "chapters/02-chuong-b/001-b-mot_viet.txt": text("B một"),
  "chapters/01-chuong-a/010-a-muoi_viet.txt": text("A mười"),
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [
      `chapters/01-chuong-a/00${n}-a-${n}_viet.txt`,
      text(`A ${n}`),
    ])
  ),
  "chapters/03-chuong-c/001-c-mot_viet.txt": text("C một"),
  "chapters/04-chuong-d/001-d-mot_viet.txt": text("D một"),
  "chapters/05-ket-luan/001-ket-luan_viet.txt": text("Kết luận"),
};

const tempDirs: string[] = [];
after(() => tempDirs.forEach((dir) => fs.rmSync(dir, { recursive: true })));

function scan(books: Record<string, Files>, archive = {}) {
  const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), "file-books-"));
  tempDirs.push(publicDir);
  for (const [id, files] of Object.entries(books)) {
    for (const [name, content] of Object.entries(files)) {
      const file = path.join(publicDir, "assets", "books", id, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
  }
  return scanFileBooksOnDisk(publicDir, archive);
}

const A1 = "chapters/01-chuong-a/001-a-1";
const queueIds = (
  { books }: ReturnType<typeof scan>,
  bookId: string,
  chapterId: string | null,
  lang: "viet" | "eng"
) => {
  const book = resolveAudioBooks(
    books.map((b) => b.book),
    books.flatMap((b) => b.records)
  ).find((b) => b.id === bookId)!;
  return buildBookQueue({ book, chapterId, lang }).map((q) => q.record.audioFiles[q.lang]!.url);
};

describe("file books", () => {
  it("finds a text-only book and orders it by its file names", () => {
    const { books, problems } = scan({ "sach-thu": BASE });
    assert.deepEqual(problems, []);
    const [{ book, records }] = books;
    assert.equal(book.attribution?.author, "Tác giả thử");
    const [resolved] = resolveAudioBooks([book], records);
    assert.deepEqual(
      resolved.chapters.map((c) => [c.id, c.number, c.talks.length]),
      [
        ["mo-dau", null, 1],
        ["chuong-a", 1, 10],
        ["chuong-b", 2, 1],
        ["chuong-c", 3, 1],
        ["chuong-d", 4, 1],
        ["ket-luan", null, 1],
      ]
    );
    const chapterA = resolved.chapters[1].talks;
    assert.deepEqual(chapterA.map((t) => t.title.vi).slice(-2), ["A 9", "A mười"]);
    assert.equal(chapterA[0].record?.urlSlug, "sach-thu/chuong-a/a-1");
    assert.deepEqual(queueIds({ books, problems }, "sach-thu", null, "viet"), []);
  });

  it("hides rights only when explicitly configured; retains required rights and other attribution", () => {
    const source = "Source edition", originalTitle = "Original title";
    const { books, problems } = scan({
      "normal-book": { ...BASE, "book.json": JSON.stringify({ ...META, source, originalTitle }) },
      "minimal-attribution": { ...BASE, "book.json": JSON.stringify({
        ...META, translator: undefined, showRights: false, source, originalTitle,
      }) },
    });
    assert.deepEqual(problems, []);
    const normal = books.find(b => b.book.id === "normal-book")!.book.attribution!;
    const minimal = books.find(b => b.book.id === "minimal-attribution")!.book.attribution!;
    for (const locale of ["en", "vi", "my"] as const) {
      const copy = BOOKS_COPY[locale];
      assert.ok(describeAttribution(copy, normal, locale).some(l => l.startsWith(copy.rights + ":")));
      assert.ok(describeAttribution(copy, normal, locale).some(l => l.startsWith(copy.translator + ":")));
      const rendered = describeAttribution(copy, minimal, locale);
      assert.ok(!rendered.some(l => l.startsWith(copy.rights + ":") || l.startsWith(copy.translator + ":")));
      assert.ok(rendered.includes(copy.source + ": " + source));
      assert.ok(rendered.includes(copy.originalTitle + ": " + originalTitle));
      assert.ok(rendered.includes(copy.author + ": " + META.author));
    }
    assert.deepEqual(minimal.rights, META.rights);
  });

  it("keeps ids when tracks are renumbered", () => {
    const moved: Files = { ...BASE, "chapters/02-chuong-b/002-b-mot_viet.txt": text("B một") };
    delete moved["chapters/02-chuong-b/001-b-mot_viet.txt"];
    moved["chapters/02-chuong-b/001-b-moi_viet.txt"] = text("B mới");
    const { books } = scan({ "sach-thu": moved });
    assert.deepEqual(books[0].book.chapters[2].recordIds, [
      "books::sach-thu/chuong-b/b-moi",
      "books::sach-thu/chuong-b/b-mot",
    ]);
  });

  it("joins audio by exact name and language, and never leaves the chapter or book", () => {
    const withAudio: Files = {
      ...BASE,
      [`${A1}_viet.mp3`]: "x",
      [`${A1}_eng.txt`]: text("A one"),
      [`${A1}_eng.m4a`]: "x",
      "chapters/02-chuong-b/001-b-mot_viet.m4a": "x",
      "audio.json": JSON.stringify({
        baseUrl: "https://archive.org/download/test-only/",
        files: ["01-chuong-a/010-a-muoi_viet.mp3"],
      }),
    };
    const result = scan({ "sach-hai": withAudio, "sach-thu": withAudio });
    assert.deepEqual(result.problems, []);
    const local = "/assets/books/sach-thu/chapters";
    assert.deepEqual(queueIds(result, "sach-thu", "chuong-a", "viet"), [
      `${local}/01-chuong-a/001-a-1_viet.mp3`,
      "https://archive.org/download/test-only/01-chuong-a/010-a-muoi_viet.mp3",
    ]);
    assert.deepEqual(queueIds(result, "sach-thu", null, "eng"), [
      `${local}/01-chuong-a/001-a-1_eng.m4a`,
    ]);
    assert.equal(queueIds(result, "sach-thu", null, "viet").length, 3);
  });

  it("plays recordings that keep their own names on another site", () => {
    const url = "https://example.org/Archive/y2005/050518%20Decent%20Education,%20A.mp3";
    const links = { "audio.json": JSON.stringify({ links: { "01-chuong-a/001-a-1_viet.mp3": url } }) };
    const result = scan({ "sach-thu": { ...BASE, ...links } });
    assert.deepEqual(result.problems, []);
    assert.deepEqual(queueIds(result, "sach-thu", null, "viet"), [url]);
  });

  it("leaves out only the book that has a problem", () => {
    const { books, problems } = scan({ "sach-hong": { ...BASE, "x.txt": "x" }, "sach-thu": BASE });
    assert.deepEqual(books.map((b) => b.book.id), ["sach-thu"]);
    assert.match(problems.join(), /sach-hong: x\.txt: unexpected name/);
  });

  it("shows the text exactly as written after the title", () => {
    assert.deepEqual(splitBookText("\uFEFFTựa \r\n\r\n  Thụt đầu dòng\r\n\r\nHết.\n"), {
      title: "Tựa",
      body: "  Thụt đầu dòng\r\n\r\nHết.",
    });
  });

  it("does not turn book files into discourses", () => {
    const catalog = buildCatalogFromEntries(
      [{ path: `public/assets/books/sach-thu/${A1}_viet.txt`, source: "github", url: "" }],
      "test"
    );
    assert.deepEqual(catalog.teachers, []);
  });

  const meta = (change: object) => ({ "book.json": JSON.stringify({ ...META, ...change }) });
  const audioJson = (files: unknown, baseUrl = "https://archive.org/download/test-only/") => ({
    "audio.json": JSON.stringify({ baseUrl, files }),
  });
  const INVALID: Array<[string, RegExp, Files]> = [
    ["missing language suffix", /unexpected name/, { [`${A1}.txt`]: text("X") }],
    ["unknown language suffix", /unexpected name/, { [`${A1}_vi.txt`]: text("X") }],
    ["accents or capitals in a name", /unexpected name/, { "chapters/02-chuong-b/002-Đẹp_viet.txt": text("X") }],
    ["track number without three digits", /unexpected name/, { "chapters/02-chuong-b/02-x_viet.txt": text("X") }],
    ["file outside chapters", /unexpected name/, { "002-x_viet.txt": text("X") }],
    ["unsupported audio type", /unexpected name/, { [`${A1}_viet.wav`]: "x" }],
    ["two tracks with one number", /numbered 001: "b-hai" and "b-mot"/, { "chapters/02-chuong-b/001-b-hai_viet.txt": text("X") }],
    ["two tracks with one name", /two tracks are named "b-mot"/, { "chapters/02-chuong-b/002-b-mot_viet.txt": text("X") }],
    ["two chapters with one number", /two chapters are numbered 02/, { "chapters/02-chuong-x/001-x_viet.txt": text("X") }],
    ["two chapters with one name", /two chapters are named "chuong-b"/, { "chapters/06-chuong-b/001-x_viet.txt": text("X") }],
    ["gap in track numbers", /tracks jump from 1 to 3/, { "chapters/02-chuong-b/003-x_viet.txt": text("X") }],
    ["tracks not starting at 001", /tracks must start at 1/, { ...meta({ chapters: { ...META.chapters, x: { title: { vi: "X" } } } }), "chapters/06-x/002-x_viet.txt": text("X") }],
    ["gap in chapter numbers", /chapters jump from 5 to 7/, { "chapters/07-x/001-x_viet.txt": text("X") }],
    ["empty title line", /first line must be the title/, { [`${A1}_viet.txt`]: "\n\nNội dung" }],
    ["title without text", /no text after the title/, { [`${A1}_viet.txt`]: "Chỉ có tựa\n" }],
    ["text that is not UTF-8", /not valid UTF-8/, { [`${A1}_viet.txt`]: new Uint8Array([0x54, 0x0a, 0xe1, 0x20]) }],
    ["same text for two languages", /exactly the same text/, { [`${A1}_eng.txt`]: text("A 1") }],
    ["audio with a slightly different name", /no text file has the same/, { "chapters/01-chuong-a/001-a-mot_viet.mp3": "x" }],
    ["two audio files for one language", /already has "viet" audio/, { [`${A1}_viet.mp3`]: "x", [`${A1}_viet.m4a`]: "x" }],
    ["committed and external audio at once", /already has "viet" audio/, { [`${A1}_viet.mp3`]: "x", ...audioJson(["01-chuong-a/001-a-1_viet.mp3"]) }],
    ["picture without a track", /001-khac_01\.jpg: no text file has the same/, { "chapters/01-chuong-a/001-khac_01.jpg": "x" }],
    ["two pictures with one number", /picture with the same number/, { [`${A1}_01.jpg`]: "x", [`${A1}_01.png`]: "x" }],
    ["picture with a bad number", /unexpected name/, { [`${A1}_1.jpg`]: "x" }],
    ["empty picture", /is empty/, { [`${A1}.jpg`]: "" }],
    ["empty audio file", /is empty/, { [`${A1}_viet.mp3`]: "" }],
    ["external audio without a track", /no text file has the same/, audioJson(["01-chuong-a/001-khac_viet.mp3"])],
    ["external audio with a bad path", /unexpected name/, audioJson(["../001-a-1_viet.mp3"])],
    ["external audio on Google Drive", /Google Drive/, audioJson(["01-chuong-a/001-a-1_viet.mp3"], "https://drive.google.com/x/")],
    ["external audio without https", /baseUrl/, audioJson(["01-chuong-a/001-a-1_viet.mp3"], "http://archive.org/x/")],
    ["linked audio without a track", /no text file has the same/, { "audio.json": JSON.stringify({ links: { "01-chuong-a/001-khac_viet.mp3": "https://example.org/a.mp3" } }) }],
    ["linked audio without https", /must be an https/, { "audio.json": JSON.stringify({ links: { "01-chuong-a/001-a-1_viet.mp3": "http://example.org/a.mp3" } }) }],
    ["linked audio on Google Drive", /Google Drive/, { "audio.json": JSON.stringify({ links: { "01-chuong-a/001-a-1_viet.mp3": "https://drive.google.com/a" } }) }],
    ["no linked audio", /"links" must map/, { "audio.json": JSON.stringify({ links: {} }) }],
    ["book without title", /"title" is required/, meta({ title: {} })],
    ["book without author", /"author" is required/, meta({ author: " " })],
    ["book without rights", /"rights" is required/, meta({ rights: undefined })],
    ["invalid rights visibility", /"showRights" must be boolean/, meta({ showRights: "false" })],
    ["unknown key", /unknown key "titel"/, meta({ titel: "x" })],
    ["unknown teacher", /unknown sayadawId/, meta({ sayadawId: "nobody" })],
    ["chapter without title", /chapter "chuong-c" needs/, meta({ chapters: { ...META.chapters, "chuong-c": {} } })],
    ["chapter title without folder", /chapter "thua" has no folder/, meta({ chapters: { ...META.chapters, thua: { title: { vi: "X" } } } })],
    ["broken JSON", /not a valid JSON object/, { "book.json": "{" }],
  ];
  for (const [name, expected, files] of INVALID) {
    it(`rejects: ${name}`, () => {
      const { books, problems } = scan({ "sach-thu": { ...BASE, ...files } }, { sayadaws: [] });
      assert.match(problems.join("\n"), expected);
      assert.deepEqual(books, []);
    });
  }

  it("attaches pictures to the track they are named after, in order", () => {
    const { books, problems } = scan({
      "sach-thu": {
        ...BASE,
        [`${A1}_10.webp`]: "x",
        [`${A1}_02.png`]: "x",
        [`${A1}.jpg`]: "x",
        [`${A1}_eng.txt`]: text("A one"),
      },
    });
    assert.deepEqual(problems, []);
    const { records } = books[0];
    const withImages = records.filter((r) => r.images);
    assert.deepEqual(withImages.map((r) => r.id), ["books::sach-thu/chuong-a/a-1"]);
    assert.deepEqual(
      withImages[0].images!.map((image) => image.url),
      [".jpg", "_02.png", "_10.webp"].map((end) => `/assets/books/sach-thu/${A1}${end}`)
    );
  });

  it("rejects bad or used book ids, and a missing book.json", () => {
    const { "book.json": _, ...noMeta } = BASE;
    const { books, problems } = scan(
      { "Sach Thu": BASE, "da-co": BASE, thieu: noMeta },
      { audioBooks: [{ id: "da-co" }] }
    );
    assert.deepEqual(books, []);
    assert.match(problems.join("\n"), /Sach Thu: folder name/);
    assert.match(problems.join("\n"), /da-co: this id is already used/);
    assert.match(problems.join("\n"), /thieu: book\.json is missing/);
  });
});
