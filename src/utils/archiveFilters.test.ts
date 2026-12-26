import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { buildCatalogFromEntries, materializeDiscoursesWithMeta } from "../shared/catalog";
import { buildAutoPlayQueue, pickPlayableLanguage } from "./audioQueue";
import type { DiscourseRecord } from "../data/lectures";
import {
  computeAvailabilityCounts,
  countDiscourseRecordings,
  hasAnyRecording,
  extractFilterableTopics,
  matchesAvailabilityFilter,
  matchesDiscourseBaseFilters,
  parseDateRawTimestamp,
  sortDiscourses,
  resolveCollectionSort,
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
    originalRecording: overrides.originalRecording,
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

test("parseDateRawTimestamp parses valid DD.MM.YYYY strings and rejects invalid ones", () => {
  assert.equal(parseDateRawTimestamp("21.9.2024"), Date.UTC(2024, 8, 21));
  assert.equal(parseDateRawTimestamp("01.12.2023"), Date.UTC(2023, 11, 1));
  assert.equal(parseDateRawTimestamp(""), null);
  assert.equal(parseDateRawTimestamp("not-a-date"), null);
  assert.equal(parseDateRawTimestamp("32.13.2024"), null);
});

test("sortDiscourses supports number, date (undated last), and title sorting without mutating input", () => {
  const d1 = makeDiscourse({
    id: "d1",
    number: "1.002",
    dateRaw: "10.03.2024",
    slugTitle: "Chánh niệm hơi thở",
  });
  const d2 = makeDiscourse({
    id: "d2",
    number: "1.010",
    dateRaw: "",
    slugTitle: "An trú hiện tại",
  });
  const d3 = makeDiscourse({
    id: "d3",
    number: "1.001",
    dateRaw: "25.11.2024",
    slugTitle: "Định tĩnh tâm",
  });

  const original = [d1, d2, d3];

  assert.deepEqual(
    sortDiscourses(original, "number-asc").map((d) => d.id),
    ["d3", "d1", "d2"]
  );
  assert.deepEqual(
    sortDiscourses(original, "number-desc").map((d) => d.id),
    ["d2", "d1", "d3"]
  );
  assert.deepEqual(
    sortDiscourses(original, "date-desc").map((d) => d.id),
    ["d3", "d1", "d2"]
  );
  assert.deepEqual(
    sortDiscourses(original, "date-asc").map((d) => d.id),
    ["d1", "d3", "d2"]
  );
  assert.deepEqual(
    sortDiscourses(original, "title-asc", (d) => d.slugTitle, "vi").map(
      (d) => d.id
    ),
    ["d2", "d1", "d3"]
  );
  // Original array must remain unmutated
  assert.deepEqual(
    original.map((d) => d.id),
    ["d1", "d2", "d3"]
  );
});

test("recommended order puts readable talks first and keeps each teacher together", () => {
  const burmOnly = {
    burm: { filename: "b.txt", url: "/b", path: "b", source: "local" as const },
  };
  const make = (id: string, number: string, sayadaw: string, readable = true) =>
    makeDiscourse({ id, number, sayadaw, ...(readable ? {} : { textFiles: burmOnly }) });
  const list = [
    make("p1", "001", "Pramote"),
    make("m1", "1", "Myay Zin", false),
    make("t2", "2.001", "Thantitharra"),
    make("t1", "1.004", "Thantitharra"),
    make("t3", "3.001", "Thantitharra"),
  ];
  assert.deepEqual(
    sortDiscourses(list, "recommended", undefined, "vi").map((d) => d.id),
    ["t1", "t2", "t3", "p1", "m1"]
  );
  assert.equal(sortDiscourses(list, "recommended", undefined, "my")[0].id, "m1");
});

test("search ignores missing diacritics in titles and transcripts", () => {
  const d = makeDiscourse();
  const tr = {
    raw: { viet: "Giữ chánh niệm trên hơi thở" },
    titles: {},
    previews: {},
    rows: [],
  };
  const search = (query: string) =>
    matchesDiscourseBaseFilters(d, tr, {
      query,
      selectedLineage: "all",
      selectedSayadaw: "all",
      selectedTopic: "all",
    });
  assert.equal(search("chanh niem"), true);
  assert.equal(search("chánh niệm"), true);
  assert.equal(search("chành niêm"), false);
});

test("configured collection default sorts chronologically without overriding search, topics, or explicit sorts", () => {
  const lineages = [{ name: "Dated collection", defaultDiscourseSort: "date-asc" as const }, { name: "Other" }];
  const records = [
    makeDiscourse({ id: "late", lineage: "Dated collection", sayadaw: "Teacher A", dateRaw: "23.12.2026", number: "20261223-a" }),
    makeDiscourse({ id: "early-03", lineage: "Dated collection", sayadaw: "Teacher B", dateRaw: "17.8.2026", number: "20260817-b-03" }),
    makeDiscourse({ id: "early-01", lineage: "Dated collection", sayadaw: "Teacher B", dateRaw: "17.8.2026", number: "20260817-b-01" }),
    makeDiscourse({ id: "old", lineage: "Dated collection", sayadaw: "Teacher A", dateRaw: "2.8.2026", number: "20260802-a" }),
  ];
  const filters = { selectedLineage: "Dated collection", selectedSayadaw: "all", selectedTopic: "all", query: "" };
  const resolve = (sort: Parameters<typeof resolveCollectionSort>[0], patch = {}) =>
    resolveCollectionSort(sort, lineages, records, { ...filters, ...patch });
  assert.equal(resolve("recommended"), "date-asc");
  assert.deepEqual(sortDiscourses(records, resolve("recommended")).map(d => d.id), ["old", "early-01", "early-03", "late"]);
  assert.equal(resolve("date-desc"), "date-desc");
  assert.equal(resolve("title-asc"), "title-asc");
  assert.equal(resolve("recommended", { query: "metta" }), "recommended");
  assert.equal(resolve("recommended", { selectedTopic: "sila" }), "recommended");
  assert.equal(resolve("recommended", { selectedLineage: "all", selectedSayadaw: "Teacher A" }), "date-asc");
  assert.equal(resolve("recommended", { selectedLineage: "all" }), "recommended");
  assert.equal(resolve("recommended", { selectedLineage: "Other" }), "recommended");
  assert.equal(resolveCollectionSort("recommended", lineages, [...records, {...records[0], lineage:"Other"}], {...filters, selectedLineage:"all", selectedSayadaw:"Teacher A"}), "recommended");
});

test("mixed original counts once for discovery, not as a language track or a Play All item", () => {
  const originalRecording = { url: "https://example.org/original.m4a", languages: ["eng", "viet"] as ("eng" | "viet")[] };
  const textOnly = makeDiscourse({id:"Example::Teacher::002",textFiles:{},audioFiles:{}});
  const mixed = makeDiscourse({id:"Example::Teacher::003",textFiles:{},audioFiles:{},originalRecording});
  const track = {filename:"viet.m4a",url:"https://example.org/viet.m4a",path:"",size:100,source:"github" as const};
  const separate = makeDiscourse({id:"Example::Teacher::004",textFiles:{},audioFiles:{viet:track}});
  const both = makeDiscourse({id:"Example::Teacher::005",textFiles:{},audioFiles:{viet:track},originalRecording});
  const records=[textOnly,mixed,separate,both];
  assert.deepEqual(records.map(countDiscourseRecordings),[0,1,1,2]);
  assert.deepEqual(records.map(hasAnyRecording),[false,true,true,true]);
  assert.deepEqual(computeAvailabilityCounts(records),{all:4,viet:2,eng:0,burm:0,audio:3});
  assert.deepEqual(records.filter(d=>matchesAvailabilityFilter(d,"audio")).map(d=>d.id),[mixed.id,separate.id,both.id]);
  assert.equal(matchesAvailabilityFilter(mixed,"viet"),false);
  assert.equal(matchesAvailabilityFilter(mixed,"eng"),false);
  assert.equal(matchesAvailabilityFilter(mixed,"burm"),false);
  assert.equal(pickPlayableLanguage(mixed,"viet"),null);
  assert.deepEqual(buildAutoPlayQueue({records:[mixed],startRecordId:mixed.id,preferredLang:"viet"}),{queue:[],startIndex:-1});
  const queue=buildAutoPlayQueue({records,startRecordId:separate.id,preferredLang:"viet"});
  assert.deepEqual(queue.queue.map(item=>item.record.id),[separate.id,both.id]);
  assert.ok(queue.queue.every(item=>item.lang==="viet"));
  assert.deepEqual(mixed.audioFiles,{});
});

test("Mogok Audio filter discovers actual published and staged Parami originals without language badges", () => {
  const root="public/assets/discourses/text/Mogok/Sayadaw Parami";
  const entries=fs.readdirSync(root).filter(f=>f.endsWith(".txt")).map(f=>({path:root+"/"+f,url:"/"+root+"/"+f,source:"local" as const}));
  const archive=JSON.parse(fs.readFileSync("public/content/archive.json","utf8"));
  const expectedIds=Object.entries(archive.discourseMeta).filter(([id, meta])=>id.startsWith("Mogok::Sayadaw Parami::") && Boolean((meta as {originalRecording?:unknown}).originalRecording)).map(([id])=>id).sort();
  const firstId="Mogok::Sayadaw Parami::20261111-sayadaw-parami-01";
  assert.ok(expectedIds.includes(firstId));
  const catalog=buildCatalogFromEntries(entries,"example/repo");
  const list=materializeDiscoursesWithMeta(catalog.teachers.flatMap(t=>t.discourses),archive.discourseMeta);
  const filtered=list.filter(d=>matchesDiscourseBaseFilters(d,undefined,{query:"",selectedLineage:"Mogok Tradition",selectedSayadaw:"Ven. Parami",selectedTopic:"all"}));
  const audio=filtered.filter(d=>matchesAvailabilityFilter(d,"audio"));
  const originals=audio.filter(d=>d.originalRecording);
  assert.deepEqual(originals.map(d=>d.id).sort(),expectedIds);
  assert.equal(computeAvailabilityCounts(filtered).audio,audio.length);
  for(const d of originals) {
    assert.equal(countDiscourseRecordings(d),Object.values(d.audioFiles).filter(Boolean).length+1);
    assert.ok(Object.values(d.audioFiles).every(track=>track?.url!==d.originalRecording?.url));
    if(!Object.values(d.audioFiles).some(Boolean)) assert.equal(pickPlayableLanguage(d,"viet"),null);
    assert.equal(matchesAvailabilityFilter(d,"eng"),Boolean(d.textFiles.eng||d.audioFiles.eng));
    assert.equal(matchesAvailabilityFilter(d,"viet"),Boolean(d.textFiles.viet||d.audioFiles.viet));
    assert.equal(matchesAvailabilityFilter(d,"burm"),Boolean(d.textFiles.burm||d.audioFiles.burm));
  }
});
