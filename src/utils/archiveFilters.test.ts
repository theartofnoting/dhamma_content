import assert from "node:assert/strict";
import test from "node:test";
import type { DiscourseRecord } from "../data/lectures";
import {
  computeAvailabilityCounts,
  extractFilterableTopics,
  matchesAvailabilityFilter,
  matchesDiscourseBaseFilters,
} from "./archiveFilters";

function makeDiscourse(overrides: Partial<DiscourseRecord> = {}): DiscourseRecord {
  return {
    id: overrides.id ?? "Aung Thu Kha::Aung Thu Kha::001",
    collection: overrides.collection ?? "discourses",
    urlSlug: overrides.urlSlug ?? "aung-thu-kha/3-001",
    lineage: overrides.lineage ?? "Aung Thu Kha Tradition",
    sayadaw: overrides.sayadaw ?? "Ven. Thantitharra",
    teacher: overrides.teacher ?? "Aung Thu Kha Tradition",
    number: overrides.number ?? "3.001",
    slugTitle: overrides.slugTitle ?? "Ovada Katha",
    baseFilename: "001_Ovada_Katha_21.9.2024",
    dateRaw: overrides.dateRaw ?? "21.9.2024",
    dateDisplayEng: "21 September 2024",
    dateDisplayViet: "21 tháng 9 năm 2024",
    dateDisplayMy: "21.9.2024",
    keywords: overrides.keywords ?? [],
    textFiles: overrides.textFiles ?? {
      viet: {
        filename: "001_viet.txt",
        url: "/assets/discourses/text/001_viet.txt",
        path: "public/assets/discourses/text/001_viet.txt",
        source: "local",
      },
      eng: {
        filename: "001_eng.txt",
        url: "/assets/discourses/text/001_eng.txt",
        path: "public/assets/discourses/text/001_eng.txt",
        source: "local",
      },
    },
    audioFiles: overrides.audioFiles ?? {},
  };
}

test("extractFilterableTopics never scrapes slugTitle (e.g. Ovada Katha) when keywords are empty", () => {
  const list = [
    makeDiscourse({ id: "1", slugTitle: "Ovada Katha", keywords: [] }),
    makeDiscourse({ id: "2", slugTitle: "Ovādakathā", keywords: [] }),
    makeDiscourse({ id: "3", slugTitle: "Ovada Katha", keywords: [] }),
  ];

  assert.deepEqual(extractFilterableTopics(list), []);
});

test("extractFilterableTopics omits trivial 100%-matching keywords and keeps genuine differentiating topics", () => {
  const list = [
    makeDiscourse({ id: "1", keywords: ["Vipassana", "Anapanasati"] }),
    makeDiscourse({ id: "2", keywords: ["Vipassana", "Vedana"] }),
    makeDiscourse({ id: "3", keywords: ["Vipassana", "Anapanasati"] }),
  ];

  assert.deepEqual(extractFilterableTopics(list), [
    { topic: "Anapanasati", count: 2 },
    { topic: "Vedana", count: 1 },
  ]);
});

test("computeAvailabilityCounts and matchesAvailabilityFilter compute exact live counts", () => {
  const list = [
    makeDiscourse({
      id: "1",
      textFiles: {
        viet: {
          filename: "1v.txt",
          url: "/1v.txt",
          path: "public/1v.txt",
          source: "local",
        },
        eng: {
          filename: "1e.txt",
          url: "/1e.txt",
          path: "public/1e.txt",
          source: "local",
        },
      },
      audioFiles: {
        viet: {
          filename: "1v.wav",
          url: "/1v.wav",
          path: "public/1v.wav",
          size: 100,
          source: "local",
        },
      },
    }),
    makeDiscourse({
      id: "2",
      textFiles: {
        viet: {
          filename: "2v.txt",
          url: "/2v.txt",
          path: "public/2v.txt",
          source: "local",
        },
        burm: {
          filename: "2b.txt",
          url: "/2b.txt",
          path: "public/2b.txt",
          source: "local",
        },
      },
      audioFiles: {},
    }),
  ];

  assert.deepEqual(computeAvailabilityCounts(list), {
    all: 2,
    viet: 2,
    eng: 1,
    burm: 1,
    audio: 1,
  });

  assert.equal(matchesAvailabilityFilter(list[0], "audio"), true);
  assert.equal(matchesAvailabilityFilter(list[1], "audio"), false);
  assert.equal(
    matchesDiscourseBaseFilters(list[0], undefined, {
      query: "3.001",
      selectedLineage: "Aung Thu Kha Tradition",
      selectedSayadaw: "Ven. Thantitharra",
      selectedTopic: "all",
    }),
    true
  );
});
