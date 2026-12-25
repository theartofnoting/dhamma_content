import assert from "node:assert/strict";
import test from "node:test";
import { LISTENING_TOPICS } from "../data/listeningTopics";
import { buildLoadedTranscripts, type DiscourseRecord } from "../data/lectures";
import { matchesDiscourseBaseFilters } from "./archiveFilters";
import {
  findExcerpt,
  matchTopics,
  pickPlayAllStart,
  rankByMatch,
  sortForTopic,
} from "./discourseList";

const audio = { path: "", url: "x", filename: "x.mp3", source: "local" as const, size: 0 };

function talk(id: string, extra: Partial<DiscourseRecord> = {}): DiscourseRecord {
  return {
    id,
    collection: "discourses",
    urlSlug: id,
    lineage: "L",
    sayadaw: "S",
    teacher: "S",
    number: id,
    baseFilename: id,
    slugTitle: id,
    dateRaw: "",
    dateDisplayEng: "",
    dateDisplayViet: "",
    dateDisplayMy: "",
    keywords: [],
    textFiles: {},
    audioFiles: {},
    ...extra,
  };
}

test("a topic starts with talks the visitor can hear, then those mainly about it", () => {
  const records = [
    talk("burmese", { topics: ["tho-dau"], audioFiles: { burm: audio } }),
    talk("aside", { topics: ["vo-nga", "tho-dau"], audioFiles: { viet: audio } }),
    talk("main", { topics: ["tho-dau"], audioFiles: { viet: audio } }),
  ];
  assert.deepEqual(
    sortForTopic(records, "tho-dau", "viet").map((d) => d.id),
    ["main", "aside", "burmese"]
  );
});

test("search puts titles before summaries before passing mentions", () => {
  const records = [
    talk("mention"),
    talk("summary", { summary: { vi: "Cách quán cơn đau" } }),
    talk("title", { customTitle: { vi: "Cơn đau khi ngồi" } }),
  ];
  assert.deepEqual(
    rankByMatch(records, "cơn đau", {}).map((d) => d.id),
    ["title", "summary", "mention"]
  );
});

test("search words may be spread over title and summary", () => {
  const record = talk("a", {
    customTitle: { vi: "Quán Thọ" },
    summary: { vi: "Khi ngồi bị đau, đừng né tránh." },
  });
  const all = { selectedLineage: "all", selectedSayadaw: "all", selectedTopic: "all" };
  assert.equal(matchesDiscourseBaseFilters(record, undefined, { ...all, query: "quan tho dau" }), true);
  assert.equal(matchesDiscourseBaseFilters(record, undefined, { ...all, query: "quan tho gian" }), false);
});

test("a need typed with or without diacritics finds its topic", () => {
  const ids = (q: string) => matchTopics(LISTENING_TOPICS, q).map((t) => t.id);
  assert.deepEqual(ids("đau"), ["tho-dau"]);
  assert.ok(ids("con dau").includes("tho-dau"));
  assert.ok(ids("vô ngã").includes("vo-nga"));
  assert.deepEqual(ids("x"), []);
});

test("an excerpt shows the searched passage in the visitor's language", () => {
  const tr = buildLoadedTranscripts({
    viet: `Tựa\n[00:01] Lời mở đầu.\n[00:05] ${"chữ ".repeat(30)}ghi nhận cơn đau ở gối ${"nữa ".repeat(60)}`,
  });
  const excerpt = findExcerpt(tr, "con dau", ["viet"]);
  assert.equal(excerpt?.match, "cơn đau");
  assert.ok(excerpt!.before.startsWith("… ") && excerpt!.after.endsWith(" …"));
  assert.equal(findExcerpt(tr, "niết bàn", ["viet"]), null);
});

test("play all prefers the visitor's language and never swaps a chosen one", () => {
  const records = [
    talk("my", { audioFiles: { burm: audio } }),
    talk("vi", { audioFiles: { viet: audio } }),
  ];
  assert.equal(pickPlayAllStart(records, null, "viet")?.record.id, "vi");
  assert.equal(pickPlayAllStart(records.slice(0, 1), null, "viet")?.lang, "burm");
  assert.equal(pickPlayAllStart(records.slice(0, 1), "eng", "viet"), null);
});
