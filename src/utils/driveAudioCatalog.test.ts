import test from "node:test";
import assert from "node:assert/strict";
import type { DiscourseRecord } from "../shared/catalog";
import type { ResolvedBook } from "./audioBooks";
import {
  collectWebsiteAudioBackupItems,
  DRIVE_BACKUP_ROOT_FOLDER,
  escapeDriveQueryLiteral,
  isAllowedAudioBackupSourceUrl,
  isSafePublicDownloadUrl,
  sanitizeDriveSegment,
} from "./driveAudioCatalog";

function makeRecord(overrides: Partial<DiscourseRecord> = {}): DiscourseRecord {
  return {
    id: "books::demo::01-intro::001",
    collection: "books",
    lineage: "Myay Zin",
    sayadaw: "Sayadaw U Pannadipa",
    teacher: "Sayadaw U Pannadipa",
    number: "001",
    baseFilename: "001-intro",
    urlSlug: "demo/01-intro/001",
    slugTitle: "Intro",
    dateRaw: "",
    dateDisplayEng: "",
    dateDisplayViet: "",
    dateDisplayMy: "",
    keywords: [],
    textFiles: {},
    audioFiles: {},
    ...overrides,
  };
}

test("DRIVE_BACKUP_ROOT_FOLDER matches requested Drive folder name", () => {
  assert.equal(DRIVE_BACKUP_ROOT_FOLDER, "The Art of Noting Audio");
});

test("escapeDriveQueryLiteral escapes backslashes and single quotes", () => {
  assert.equal(
    escapeDriveQueryLiteral("Sayadaw's \\Dhamma' Talk"),
    "Sayadaw\\'s \\\\Dhamma\\' Talk"
  );
});

test("sanitizeDriveSegment strips path traversal and control characters", () => {
  assert.equal(sanitizeDriveSegment("../secret/path\n"), ".. - secret - path");
  assert.equal(sanitizeDriveSegment(".."), "Audio");
  assert.equal(sanitizeDriveSegment("   "), "Audio");
});

test("isAllowedAudioBackupSourceUrl allows only trusted audio sources", () => {
  assert.equal(
    isAllowedAudioBackupSourceUrl(
      "https://archive.org/download/theartofnoting-test/01/001_viet.mp3"
    ),
    true
  );
  assert.equal(
    isAllowedAudioBackupSourceUrl(
      "https://dn710107.ca.archive.org/0/items/foo/001.mp3"
    ),
    true
  );
  assert.equal(
    isAllowedAudioBackupSourceUrl(
      "https://raw.githubusercontent.com/theartofnoting/dhamma_content/main/public/assets/discourses/audio/a.mp3"
    ),
    true
  );
  assert.equal(
    isAllowedAudioBackupSourceUrl("/assets/discourses/audio/test.mp3"),
    true
  );
  assert.equal(
    isAllowedAudioBackupSourceUrl("/api/drive-audio?id=abc1234567890"),
    true
  );

  assert.equal(isAllowedAudioBackupSourceUrl("javascript:alert(1)"), false);
  assert.equal(isAllowedAudioBackupSourceUrl("data:audio/mp3;base64,AA=="), false);
  assert.equal(isAllowedAudioBackupSourceUrl("http://archive.org/download/x.mp3"), false);
  assert.equal(isAllowedAudioBackupSourceUrl("https://evil.example.com/a.mp3"), false);
  assert.equal(isAllowedAudioBackupSourceUrl("//evil.example.com/a.mp3"), false);
});

test("isSafePublicDownloadUrl blocks unsafe URL schemes", () => {
  assert.equal(isSafePublicDownloadUrl("https://archive.org/download/a/b.mp3"), true);
  assert.equal(isSafePublicDownloadUrl("/assets/discourses/audio/a.mp3"), true);
  assert.equal(isSafePublicDownloadUrl("javascript:alert(1)"), false);
  assert.equal(isSafePublicDownloadUrl("data:text/html,hi"), false);
  assert.equal(isSafePublicDownloadUrl("//evil.com/a.mp3"), false);
});

test("collectWebsiteAudioBackupItems collects books, discourses, and practice guides cleanly", () => {
  const bookRecord = makeRecord({
    audioFiles: {
      viet: {
        path: "01-intro/001-intro_viet.mp3",
        url: "https://archive.org/download/theartofnoting-demo/01-intro/001-intro_viet.mp3",
        filename: "001-intro_viet.mp3",
        size: 1024,
        source: "local",
      },
      eng: {
        path: "01-intro/001-intro_eng.mp3",
        url: "https://archive.org/download/theartofnoting-demo/01-intro/001-intro_eng.mp3",
        filename: "001-intro_eng.mp3",
        size: 1024,
        source: "local",
      },
    },
  });

  const book: ResolvedBook = {
    id: "demo-book",
    title: { vi: "Sách Thiền Minh Sát", en: "Vipassana Book" },
    chapters: [
      {
        id: "01-intro",
        title: { vi: "Mở đầu" },
        number: 1,
        talks: [
          {
            id: bookRecord.id,
            number: "001",
            title: { vi: "Mở đầu" },
            record: bookRecord,
          },
        ],
        records: [bookRecord],
      },
    ],
  };

  const discourse = makeRecord({
    id: "discourses::aung-thu-kha::001",
    collection: "discourses",
    lineage: "Aung Thu Kha",
    sayadaw: "Sayadaw Aung Thu Kha",
    audioFiles: {
      viet: {
        path: "public/assets/discourses/audio/Aung Thu Kha/1_viet/1.001_viet.mp3",
        url: "/assets/discourses/audio/Aung%20Thu%20Kha/1_viet/1.001_viet.mp3",
        filename: "1.001_viet.mp3",
        size: 2048,
        source: "local",
      },
    },
  });

  const practice = makeRecord({
    id: "practice::mahasi::001",
    collection: "practice",
    lineage: "Mahasi",
    sayadaw: "Mahasi Sayadaw",
    audioFiles: {
      eng: {
        path: "public/assets/practice/audio/001_eng.mp3",
        url: "/assets/practice/audio/001_eng.mp3",
        filename: "001_eng.mp3",
        size: 2048,
        source: "local",
      },
    },
  });

  const result = collectWebsiteAudioBackupItems({
    books: [book],
    discourses: [discourse],
    practiceGuides: [practice],
  });

  assert.equal(result.items.length, 4);
  assert.equal(result.groups.length, 3);
  assert.deepEqual(result.items[0].folderSegments, [
    "Books",
    "Sách Thiền Minh Sát",
    "01-intro",
  ]);
  assert.equal(result.items[0].fileName, "001-intro_viet.mp3");
  assert.deepEqual(result.items[2].folderSegments, [
    "Discourses",
    "Aung Thu Kha",
    "Sayadaw Aung Thu Kha",
    "viet",
  ]);
  assert.deepEqual(result.items[3].folderSegments, [
    "Practice Guides",
    "Mahasi",
    "Mahasi Sayadaw",
    "eng",
  ]);
});
