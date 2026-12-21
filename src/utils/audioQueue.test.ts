import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DiscourseRecord, LanguageKey } from "../shared/catalog.ts";
import { buildAutoPlayQueue, getNextQueueIndex } from "./audioQueue.ts";

function makeRecord(
  id: string,
  number: string,
  audioLangs: LanguageKey[]
): DiscourseRecord {
  const audioFiles: DiscourseRecord["audioFiles"] = {};
  for (const lang of audioLangs) {
    audioFiles[lang] = {
      path: "",
      url: `https://example.com/${number}_${lang}.mp3`,
      filename: `${number}_${lang}.mp3`,
      size: 1000,
      source: "github",
    };
  }
  return {
    id,
    collection: "discourses",
    urlSlug: `thai-forest/${number}`,
    lineage: "Thai Forest",
    sayadaw: "Luang Por Pramote",
    teacher: "Luang Por Pramote",
    number,
    baseFilename: `${number}_Talk`,
    slugTitle: `Talk ${number}`,
    dateRaw: "",
    dateDisplayEng: "",
    dateDisplayViet: "",
    dateDisplayMy: "",
    keywords: [],
    textFiles: {},
    audioFiles,
  };
}

describe("audioQueue auto-play helpers", () => {
  it("queues all tracks matching the chosen language in order and locates startIndex", () => {
    const records = [
      makeRecord("d1", "001", ["viet", "burm"]),
      makeRecord("d2", "002", ["burm"]),
      makeRecord("d3", "003", ["viet"]),
      makeRecord("d4", "004", ["viet", "eng"]),
    ];

    const { queue, startIndex } = buildAutoPlayQueue({
      records,
      startRecordId: "d3",
      preferredLang: "viet",
    });

    assert.deepEqual(
      queue.map((q) => `${q.record.id}:${q.lang}`),
      ["d1:viet", "d3:viet", "d4:viet"]
    );
    assert.equal(startIndex, 1);
  });

  it("falls back to best available language when fewer than 2 tracks share preferredLang", () => {
    const records = [
      makeRecord("d1", "001", ["eng"]),
      makeRecord("d2", "002", ["viet"]),
      makeRecord("d3", "003", ["burm"]),
    ];

    const { queue, startIndex } = buildAutoPlayQueue({
      records,
      startRecordId: "d1",
      preferredLang: "eng",
    });

    assert.deepEqual(
      queue.map((q) => `${q.record.id}:${q.lang}`),
      ["d1:eng", "d2:viet", "d3:burm"]
    );
    assert.equal(startIndex, 0);
  });

  it("computes next/previous indices with and without loop", () => {
    assert.equal(getNextQueueIndex(0, 3, 1, false), 1);
    assert.equal(getNextQueueIndex(2, 3, 1, false), -1);
    assert.equal(getNextQueueIndex(2, 3, 1, true), 0);
    assert.equal(getNextQueueIndex(0, 3, -1, false), -1);
    assert.equal(getNextQueueIndex(0, 3, -1, true), 2);
    assert.equal(getNextQueueIndex(0, 1, 1, true), -1);
  });
});
