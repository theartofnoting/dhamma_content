import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UI_DICTIONARY, type SiteLocale } from "../data/i18n";
import { buildLoadedTranscripts } from "../data/lectures";
import {
  buildCatalogFromEntries, materializeDiscoursesWithMeta, isDiscourseMetaPublic,
  findDiscourseByUrlParam, publicDiscourseMeta, type DiscourseMetaLike, type DiscourseRecord,
} from "../shared/catalog";
import {
  parseIndexedReadingRange, isIndexedReadingRangeValid, resolveTranscriptAuditPolicy,
} from "../shared/transcriptPolicy";
import { validateAndSanitizeArchivePayload } from "../shared/validation";
import { BilingualReader } from "./BilingualReader";

const id = "Example::Teacher::20261111-teacher-01";
const path = "public/assets/discourses/text/Example/Teacher/11_11_26_Teacher_01_viet.txt";
const meta = {
  transcriptAlignment: "independent" as const,
  transcriptLanguages: ["viet"] as ("viet")[],
  readingCoverage: "indexed-review" as const,
  originalRecording: { url: "https://example.org/mixed.m4a", languages: ["eng", "viet"] as ("eng" | "viet")[] },
};
const range = { startSeconds: 192, endSeconds: 3457, durationSeconds: 3566.549333 };
const discovered = buildCatalogFromEntries([{ path, url: "/" + path, source: "local" }], "example/repo")
  .teachers.flatMap(t => t.discourses);
const base = { lineages: [], sayadaws: [], tips: [], events: [], formTabs: [] };
const payload = (value: unknown) => validateAndSanitizeArchivePayload({ ...base, discourseMeta: { [id]: value } });
const materialize = (value: DiscourseMetaLike) => materializeDiscoursesWithMeta(discovered, { [id]: value });
function render(locale: SiteLocale, discourse: DiscourseRecord) {
  const texts = buildLoadedTranscripts({ viet: "Đây là bản đọc thử." }, "independent");
  const noop = () => {};
  return renderToStaticMarkup(createElement(BilingualReader, {
    dict: UI_DICTIONARY[locale], locale, allDiscourses: [discourse], discourse,
    transcriptCache: { [discourse.id]: texts }, transcripts: texts, isLoadingTranscript: false,
    readingMode: "parallel", selectedSingleLang: "viet", parallelLangs: ["viet", "eng"],
    onSelectSingleLanguage: noop, onSelectParallelMode: noop, onToggleParallelColumn: noop,
    onBackToIndex: noop, onSelectDiscourse: noop, onPlayAudio: noop, onSeekAudio: noop,
    activeAudioId: null, isAudioPlaying: false,
  }));
}

test("range is optional, exact numeric bounds are retained through validation and generic catalog", () => {
  assert.deepEqual(parseIndexedReadingRange(range, "indexed-review"), range);
  const full = { startSeconds: 0, endSeconds: 20, durationSeconds: 20 };
  assert.deepEqual(parseIndexedReadingRange(full, "indexed-review"), full);
  assert.equal(isIndexedReadingRangeValid(meta), true);
  const withRange = { ...meta, indexedReadingRange: range };
  const validated = payload(withRange);
  assert.equal(validated.valid, true, validated.error);
  assert.deepEqual(validated.archive?.discourseMeta[id], withRange);
  assert.deepEqual(publicDiscourseMeta({ [id]: withRange }), { [id]: withRange });
  assert.deepEqual(resolveTranscriptAuditPolicy(withRange, ["viet"]).problems, []);
  const [record] = materialize(withRange);
  assert.deepEqual(record.indexedReadingRange, range);
  assert.equal(findDiscourseByUrlParam([record], record.urlSlug)?.id, id);
  assert.deepEqual(record.originalRecording, meta.originalRecording);
  assert.deepEqual(record.audioFiles, {});
  assert.deepEqual(Object.keys(record.textFiles), ["viet"]);
  const [legacy] = materialize(meta);
  assert.equal(Object.hasOwn(legacy, "indexedReadingRange"), false);
  assert.deepEqual(payload(meta).archive?.discourseMeta[id], meta);
  assert.deepEqual(resolveTranscriptAuditPolicy(meta, ["viet"]).problems, []);
});

test("malformed ranges fail validation, public gate, materialization and audit rather than silently hiding disclosure", () => {
  for (const invalid of [
    null, [], {}, "192–3457", { ...range, startSeconds: "192" },
    { ...range, startSeconds: -0.01 }, { ...range, startSeconds: range.endSeconds },
    { ...range, startSeconds: range.endSeconds + 1 }, { ...range, endSeconds: 4000 },
    { ...range, durationSeconds: -1 }, { ...range, durationSeconds: Infinity },
    { ...range, startSeconds: NaN }, { ...range, endSeconds: Infinity },
    { startSeconds: 192, endSeconds: 3457 }, { ...range, extra: "not public metadata" },
  ]) {
    const bad = { ...meta, indexedReadingRange: invalid } as unknown as DiscourseMetaLike;
    assert.equal(parseIndexedReadingRange(invalid, "indexed-review"), null);
    assert.equal(payload(bad).valid, false, JSON.stringify(invalid));
    assert.equal(isDiscourseMetaPublic(id, bad), false);
    assert.deepEqual(materialize(bad), []);
    assert.match(resolveTranscriptAuditPolicy(bad, ["viet"]).problems.join(" "), /Invalid indexed reading range/);
  }
  for (const wrongCoverage of [undefined, "original-audio-only", "unknown"]) {
    const bad = { ...meta, readingCoverage: wrongCoverage, indexedReadingRange: range } as DiscourseMetaLike;
    assert.equal(payload(bad).valid, false);
    assert.equal(isDiscourseMetaPublic(id, bad), false);
  }
  assert.equal(validateAndSanitizeArchivePayload({ ...base, practiceMeta: { ["practice::"+id]: { ...meta, indexedReadingRange: range } } }).valid, false);
  // A fully valid range never bypasses existing governed-lineage or original audio requirements.
  assert.equal(isDiscourseMetaPublic("MyayZin::Teacher::001", { ...meta, indexedReadingRange: range }), false);
  assert.equal(payload({ ...meta, indexedReadingRange: range, originalRecording: undefined }).valid, false);
});

test("actual BilingualReader route displays localized range, missing edges and existing notice without adding transcript words", () => {
  const [record] = materialize({ ...meta, indexedReadingRange: range });
  const [legacy] = materialize(meta);
  const [another] = materialize({ ...meta, indexedReadingRange: { startSeconds: 13, endSeconds: 120, durationSeconds: 145 } });
  for (const locale of ["vi", "en", "my"] as const) {
    const dict = UI_DICTIONARY[locale];
    const rendered = render(locale, record);
    const existing = render(locale, legacy);
    const alternate = render(locale, another);
    assert.match(alternate, /00:13–02:00 \/ 02:25/);
    assert.ok(alternate.includes("00:25"), "different end gap must also derive from the data");
    assert.ok(rendered.includes(dict.indexedReadingNotice));
    assert.ok(existing.includes(dict.indexedReadingNotice));
    assert.match(rendered, /03:12–57:37 \/ 59:27/);
    assert.ok(rendered.includes("01:50"), "rounded missing tail");
    assert.ok(rendered.includes(dict.indexedReadingRangeNotice.split("{start}")[0]));
    assert.ok(!existing.includes(dict.indexedReadingRangeNotice.split("{start}")[0]));
    assert.ok(rendered.includes("Đây là bản đọc thử."));
    assert.match(rendered, /<audio\b/);
    assert.doesNotMatch(rendered, /\{(?:start|end|duration|before|after)\}/);
  }
});

test("text-only indexed reviews may carry source clip bounds but must never gain audio controls", () => {
  const textOnly = { ...meta, originalRecording: undefined, readingCoverage: "indexed-review-text-only" as const, indexedReadingRange: range };
  assert.equal(payload(textOnly).valid, true);
  assert.equal(isDiscourseMetaPublic(id, textOnly), true);
  const [record] = materialize(textOnly);
  assert.deepEqual(record.indexedReadingRange, range);
  const html = render("en", record);
  assert.ok(html.includes(UI_DICTIONARY.en.indexedReadingTextOnlyNotice));
  assert.match(html, /03:12–57:37 \/ 59:27/);
  assert.doesNotMatch(html, /<audio\b/);
});

test("explicit indexed excerpt is carried through validation and catalog and rendered in three locales", () => {
  const excerpt = {...meta, indexedReadingExcerpt: true as const};
  const validated = payload(excerpt);
  assert.equal(validated.valid, true, validated.error);
  assert.deepEqual(validated.archive?.discourseMeta[id], excerpt);
  assert.deepEqual(publicDiscourseMeta({[id]: excerpt}), {[id]: excerpt});
  assert.deepEqual(resolveTranscriptAuditPolicy(excerpt, ["viet"]).problems, []);
  const [record] = materialize(excerpt);
  assert.equal(record.indexedReadingExcerpt, true);
  assert.equal(findDiscourseByUrlParam([record], record.urlSlug)?.id, id);
  const [legacy] = materialize(meta);
  assert.equal(Object.hasOwn(legacy, "indexedReadingExcerpt"), false);
  assert.deepEqual(payload(meta).archive?.discourseMeta[id], meta);
  for (const locale of ["vi", "en", "my"] as const) {
    const dict = UI_DICTIONARY[locale];
    const rendered = render(locale, record);
    assert.ok(rendered.includes(dict.indexedReadingExcerptNotice));
    assert.ok(rendered.includes(dict.indexedReadingNotice));
    assert.ok(rendered.includes("Đây là bản đọc thử."));
    assert.match(rendered, /<audio\b/);
    assert.ok(!render(locale, legacy).includes(dict.indexedReadingExcerptNotice));
  }
});

test("excerpt rejects false, non-booleans and wrong modes fail closed; absence remains legacy", () => {
  for (const invalid of [false, null, 0, 1, "true", {}, []]) {
    const bad = {...meta, indexedReadingExcerpt: invalid} as unknown as DiscourseMetaLike;
    assert.equal(payload(bad).valid, false);
    assert.equal(isDiscourseMetaPublic(id, bad), false);
    assert.deepEqual(materialize(bad), []);
    assert.match(resolveTranscriptAuditPolicy(bad, ["viet"]).problems.join(" "), /Invalid indexed reading excerpt/);
  }
  for (const coverage of [undefined, "original-audio-only", "unknown"]) {
    const bad = {...meta, readingCoverage: coverage, indexedReadingExcerpt: true} as DiscourseMetaLike;
    assert.equal(payload(bad).valid, false);
    assert.equal(isDiscourseMetaPublic(id, bad), false);
    assert.deepEqual(materialize(bad), []);
  }
  const excerpt = {...meta, indexedReadingExcerpt: true as const};
  assert.equal(validateAndSanitizeArchivePayload({...base, practiceMeta: {["practice::"+id]: excerpt}}).valid, false);
  assert.equal(isDiscourseMetaPublic("MyayZin::Teacher::001", excerpt), false);
  assert.equal(payload({...excerpt, originalRecording: undefined}).valid, false);
});

test("text-only excerpt and range both display without gaining audio", () => {
  const textOnly = {...meta, originalRecording: undefined, readingCoverage: "indexed-review-text-only" as const,
    indexedReadingRange: range, indexedReadingExcerpt: true as const};
  assert.equal(payload(textOnly).valid, true);
  assert.equal(isDiscourseMetaPublic(id,textOnly),true);
  const [record] = materialize(textOnly);
  assert.equal(record.indexedReadingExcerpt,true);
  assert.deepEqual(record.indexedReadingRange,range);
  for (const locale of ["vi", "en", "my"] as const) {
    const html=render(locale,record);
    assert.ok(html.includes(UI_DICTIONARY[locale].indexedReadingTextOnlyNotice));
    assert.ok(html.includes(UI_DICTIONARY[locale].indexedReadingExcerptNotice));
    assert.match(html,/03:12–57:37 \/ 59:27/);
    assert.doesNotMatch(html,/<audio\b/);
  }
});
