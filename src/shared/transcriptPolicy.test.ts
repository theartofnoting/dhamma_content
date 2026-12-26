import assert from "node:assert/strict";
import test from "node:test";
import { resolveTranscriptAuditPolicy } from "./transcriptPolicy.ts";
import { buildCatalogFromEntries, materializeDiscoursesWithMeta } from "./catalog.ts";
import { buildLoadedTranscripts } from "../data/lectures.ts";
import { validateAndSanitizeArchivePayload } from "./validation.ts";

const independent = {transcriptAlignment: "independent", transcriptLanguages: ["eng", "viet"]};

test("explicit bilingual independent streams may be text-only and unequal in length", () => {
  const p = resolveTranscriptAuditPolicy(independent, ["eng", "viet"]);
  assert.deepEqual(p.problems, []);
  assert.deepEqual(p.required, ["eng", "viet"]);
  assert.equal(p.alignAcrossLanguages, false);
  assert.equal(p.singleLanguageRecording, false);
});

test("independent declaration rejects missing, extra, duplicate, invalid, or one-language declarations", () => {
  assert.match(resolveTranscriptAuditPolicy(independent, ["eng"]).problems.join(" "), /missing declared.*viet/);
  assert.match(resolveTranscriptAuditPolicy(independent, ["eng", "viet", "burm"]).problems.join(" "), /undeclared.*burm/);
  for (const transcriptLanguages of [[], ["eng"], ["eng","eng"], ["eng","thai"], "eng,viet"]) {
    assert.ok(resolveTranscriptAuditPolicy({...independent, transcriptLanguages}, ["eng", "viet"]).problems.length > 0);
  }
});

test("legacy three-language and matched monolingual checks are unchanged, no implicit bypass", () => {
  assert.equal(resolveTranscriptAuditPolicy(undefined, ["burm","eng","viet"]).alignAcrossLanguages, true);
  assert.deepEqual(resolveTranscriptAuditPolicy(undefined, ["burm","eng","viet"]).problems, []);
  assert.match(resolveTranscriptAuditPolicy({transcriptLanguages: ["eng","viet"]}, ["eng","viet"]).problems.join(" "), /burm/);
  const mono = {transcriptLanguages: ["burm"], externalAudioUrls: {burm: "https://example.org/recording.m4a"}};
  assert.equal(resolveTranscriptAuditPolicy(mono, ["burm"]).singleLanguageRecording, true);
  assert.deepEqual(resolveTranscriptAuditPolicy(mono, ["burm"]).problems, []);
  assert.ok(resolveTranscriptAuditPolicy({transcriptLanguages: ["burm"]}, ["burm"]).problems.length > 0);
});

test("archive validation preserves explicit independent mode and rejects malformed declarations", () => {
  const base = {lineages: [], sayadaws: [], tips: [], events: [], formTabs: []};
  const validated = validateAndSanitizeArchivePayload({...base, discourseMeta: {talk: independent}});
  assert.equal(validated.valid, true, validated.error);
  assert.deepEqual(validated.archive?.discourseMeta.talk, independent);
  assert.equal(validateAndSanitizeArchivePayload({...base, discourseMeta: {talk: {...independent, transcriptLanguages: ["eng","eng"]}}}).valid,false);
});

test("dated two-language text-only catalog fixture maps to one teacher record with no fake audio", () => {
  const base = "public/assets/discourses/text/Example Tradition/Example Teacher/11_11_26_Example_Teacher_01";
  const catalog = buildCatalogFromEntries(["eng","viet"].map(lang=>({path: `${base}_${lang}.txt`,source: "local" as const,url: `/${base}_${lang}.txt`})), "example/repo");
  const discovered = catalog.teachers.flatMap(t=>t.discourses);
  assert.equal(discovered.length,1);
  const id = "Example Tradition::Example Teacher::20261111-example-teacher-01";
  assert.equal(discovered[0].id,id);
  const [record] = materializeDiscoursesWithMeta(discovered, {[id]: {transcriptAlignment:"independent",transcriptLanguages:["eng","viet"]}});
  assert.equal(record.transcriptAlignment,"independent");
  assert.deepEqual(Object.keys(record.textFiles).sort(),["eng","viet"]);
  assert.deepEqual(record.audioFiles,{});
});

test("independent reader preserves first spoken paragraph and never pairs unmatched utterances", () => {
  const t=buildLoadedTranscripts({eng:"Opening statement.\n\n[03:30] Teacher actual speech.",viet:"Lời khai mạc.\n\n[03:30] Lời dịch.\n\nLời cuối."},"independent");
  assert.equal(t.titles.eng,undefined);
  assert.equal(t.previews.eng,"Opening statement.");
  assert.equal(t.previews.viet,"Lời khai mạc.");
  assert.equal(t.rows.length,5);
  assert.ok(t.rows.every(row=>[row.eng,row.viet,row.burm].filter(Boolean).length===1));
  assert.deepEqual(t.rows.flatMap(row=>row.eng?[row.eng.text]:[]),["Opening statement.","Teacher actual speech."]);
  assert.deepEqual(t.rows.flatMap(row=>row.viet?[row.viet.text]:[]),["Lời khai mạc.","Lời dịch.","Lời cuối."]);
});
