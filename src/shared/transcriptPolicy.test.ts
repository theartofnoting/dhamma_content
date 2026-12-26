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

test("actual Parami original is distinct from language tracks and survives metadata validation", async () => {
  const {readFileSync} = await import("node:fs");
  const archive = JSON.parse(readFileSync("public/content/archive.json", "utf8"));
  const id = "Mogok::Sayadaw Parami::20261111-sayadaw-parami-01";
  const meta = archive.discourseMeta[id];
  const validated = validateAndSanitizeArchivePayload(archive);
  assert.equal(validated.valid, true, validated.error);
  assert.deepEqual(validated.archive?.discourseMeta[id].originalRecording, meta.originalRecording);
  const base = "public/assets/discourses/text/Mogok/Sayadaw Parami/11_11_26_Sayadaw_Parami_01";
  const catalog = buildCatalogFromEntries(["eng","viet"].map(lang=>({path: `${base}_${lang}.txt`,source: "local" as const,url: `/${base}_${lang}.txt`})), "example/repo");
  const [record] = materializeDiscoursesWithMeta(catalog.teachers.flatMap(t=>t.discourses), {[id]:meta});
  assert.equal(record.urlSlug,"mogok-tradition/20261111-sayadaw-parami-01");
  assert.deepEqual(record.originalRecording, {
    url:"https://archive.org/download/theartofnoting-mogok-sayadaw-parami-2026-11/11_11_26_Sayadaw_Parami_Sang.m4a",
    languages:["eng","viet"]
  });
  assert.deepEqual(record.audioFiles,{});
});

test("original recording rejects unsafe URLs, misdeclared languages, language-track duplication, and privacy bypasses", async () => {
  const {parseOriginalRecording} = await import("./transcriptPolicy.ts");
  const {isDiscourseMetaPublic, isOriginalRecordingPublic, publicDiscourseMeta} = await import("./catalog.ts");
  const rec = {url:"https://example.org/recording.m4a", languages:["eng","viet"] as ("eng"|"viet")[]};
  const meta = {transcriptAlignment:"independent" as const, transcriptLanguages: ["eng","viet"] as ("eng"|"viet")[],originalRecording: rec};
  const id = "Example::Teacher::001";
  assert.equal(isOriginalRecordingPublic(id,meta), true);
  for (const url of ["http://example.org/audio", "javascript:alert(1)", "https://", "https://user:pass@example.org/audio", "https://example.org/a b", "https://example.org\\a"]) {
    assert.equal(parseOriginalRecording({...rec,url}, "independent", ["eng","viet"]),null);
  }
  assert.equal(parseOriginalRecording(rec,undefined,["eng","viet"]),null);
  assert.equal(parseOriginalRecording({...rec,languages:["eng","burm"]},"independent",["eng","viet"]),null);
  assert.equal(isDiscourseMetaPublic(id,{...meta,externalAudioUrls:{eng:rec.url}}), false);
  const policy = {version:1, governedLineages:["Protected"], records:{"Protected::Teacher::001":"legacy_unreviewed","Example::Teacher::002":"public_teaching"},approvedReleases:{"Example::Teacher::002":{assetBlobs:{},externalAudioUrls:{}}}};
  for (const variant of ["Protected::Teacher::001","Protected::Teacher::002","Example::Teacher::002"]) {
    assert.equal(isDiscourseMetaPublic(variant,meta,policy),false);
  }
  assert.equal(isDiscourseMetaPublic(id,{...meta,lineage:"Protected"},policy),false);
  assert.deepEqual(publicDiscourseMeta({"MyayZin::Teacher::001":meta}),{});
  const base={lineages:[],sayadaws:[],tips:[],events:[],formTabs:[]};
  assert.equal(validateAndSanitizeArchivePayload({...base,discourseMeta:{"MyayZin::Teacher::001":meta}}).valid,false);
  assert.equal(validateAndSanitizeArchivePayload({...base,discourseMeta:{[id]:{...meta,originalRecording:{...rec,url:"http://example.org/a"}}}}).valid,false);
});

test("indexed review admits exactly one declared reading language covered by an original bilingual recording", async () => {
  const {parseOriginalRecording} = await import("./transcriptPolicy.ts");
  const {isDiscourseMetaPublic} = await import("./catalog.ts");
  const id = "Example::Teacher::20261111-teacher-01";
  const originalRecording = {url:"https://example.org/original.m4a",languages:["eng","viet"] as ("eng"|"viet")[]};
  const meta = {transcriptAlignment:"independent" as const, transcriptLanguages:["viet"] as ("viet")[],readingCoverage:"indexed-review" as const,originalRecording};
  const data = {lineages:[],sayadaws:[],tips:[],events:[],formTabs:[],discourseMeta:{[id]:meta}};
  const validated = validateAndSanitizeArchivePayload(data);
  assert.equal(validated.valid,true,validated.error);
  assert.deepEqual(validated.archive?.discourseMeta[id],meta);
  assert.equal(isDiscourseMetaPublic(id,meta),true);
  const policy = resolveTranscriptAuditPolicy(meta,["viet"]);
  assert.deepEqual(policy.required,["viet"]);
  assert.deepEqual(policy.problems,[]);
  assert.equal(policy.alignAcrossLanguages,false);
  assert.equal(policy.singleLanguageRecording,false);
  assert.match(resolveTranscriptAuditPolicy(meta,["viet","eng"]).problems.join(" "),/undeclared.*eng/);
  assert.match(resolveTranscriptAuditPolicy(meta,[]).problems.join(" "),/missing declared.*viet/);

  for (const variant of [
    {...meta,readingCoverage:undefined},
    {...meta,readingCoverage:"unknown"},
    {...meta,originalRecording:undefined},
    {...meta,originalRecording:{...originalRecording,url:"http://example.org/a"}},
    {...meta,originalRecording:{...originalRecording,languages:["eng","burm"]}},
    {...meta,transcriptLanguages:["eng","viet"]},
    {...meta,transcriptAlignment:undefined},
    {...meta,externalAudioUrls:{viet:originalRecording.url}},
  ]) {
    assert.equal(validateAndSanitizeArchivePayload({...data,discourseMeta:{[id]:variant}}).valid,false);
    assert.ok(resolveTranscriptAuditPolicy(variant as any,["viet"]).problems.length>0);
  }
  assert.equal(parseOriginalRecording(originalRecording,"independent",["viet"]),null);
  assert.deepEqual(parseOriginalRecording(originalRecording,"independent",["viet"],"indexed-review"),originalRecording);
  assert.equal(isDiscourseMetaPublic("MyayZin::Teacher::001",meta),false);
  assert.equal(validateAndSanitizeArchivePayload({...data,discourseMeta:{"MyayZin::Teacher::001":meta}}).valid,false);
  assert.equal(isDiscourseMetaPublic(id,{...meta,lineage:"MyayZin"}),false);
});

test("indexed reading scanner refuses missing and extra text languages and never fabricates audio tracks", () => {
  const id = "Example::Teacher::20261111-teacher-01";
  const base = "public/assets/discourses/text/Example/Teacher/11_11_26_Teacher_01";
  const originalRecording = {url:"https://example.org/original.m4a",languages:["eng","viet"] as ("eng"|"viet")[]};
  const meta = {transcriptAlignment:"independent" as const, transcriptLanguages:["viet"] as ("viet")[],readingCoverage:"indexed-review" as const,originalRecording};
  function materialize(languages:string[]) {
    const catalog=buildCatalogFromEntries(languages.map(lang=>({path:`${base}_${lang}.txt`,source:"local" as const,url:`/${base}_${lang}.txt`})),"example/repo");
    return materializeDiscoursesWithMeta(catalog.teachers.flatMap(t=>t.discourses),{[id]:meta});
  }
  const [record] = materialize(["viet"]);
  assert.equal(record.id,id);
  assert.deepEqual(Object.keys(record.textFiles),["viet"]);
  assert.deepEqual(record.audioFiles,{});
  assert.deepEqual(record.originalRecording,originalRecording);
  assert.equal(record.readingCoverage,"indexed-review");
  for (const invalid of [[],["viet","eng"],["eng"],["burm"]]) assert.deepEqual(materialize(invalid),[]);
  assert.deepEqual(materializeDiscoursesWithMeta([],{[id]:{...meta,externalAudioUrls:{viet:"https://example.org/vi.m4a"}}}),[]);
});

test("explicit indexed text-only coverage accepts exactly one declared reading without any audio metadata", async () => {
  const {isDiscourseMetaPublic, isIndexedTextOnlyReadingPublic, publicDiscourseMeta} = await import("./catalog.ts");
  const id="Example::Teacher::20261111-teacher-01";
  const meta={transcriptAlignment:"independent" as const,transcriptLanguages:["viet"] as ("viet")[],readingCoverage:"indexed-review-text-only" as const};
  const base={lineages:[],sayadaws:[],tips:[],events:[],formTabs:[]};
  const payload=(value:unknown,key=id)=>validateAndSanitizeArchivePayload({...base,discourseMeta:{[key]:value}});
  const validated=payload(meta);
  assert.equal(validated.valid,true,validated.error);
  assert.deepEqual(validated.archive?.discourseMeta[id],meta);
  assert.equal(isIndexedTextOnlyReadingPublic(id,meta),true);
  assert.equal(isDiscourseMetaPublic(id,meta),true);
  assert.deepEqual(publicDiscourseMeta({[id]:meta}),{[id]:meta});
  assert.deepEqual(resolveTranscriptAuditPolicy(meta,["viet"]),{required:["viet"],alignAcrossLanguages:false,singleLanguageRecording:false,problems:[]});
  assert.match(resolveTranscriptAuditPolicy(meta,["viet","eng"]).problems.join(" "),/undeclared.*eng/);
  assert.match(resolveTranscriptAuditPolicy(meta,[]).problems.join(" "),/missing declared.*viet/);
  for(const lang of ["eng","burm"] as const)assert.deepEqual(resolveTranscriptAuditPolicy({...meta,transcriptLanguages:[lang]},[lang]).problems,[]);
  const originalRecording={url:"https://example.org/raw-private.m4a",languages:["eng","viet"] as ("eng"|"viet")[]};
  for(const invalid of [
    {...meta,transcriptLanguages:["eng","viet"]},
    {...meta,transcriptLanguages:["viet","viet"]},
    {...meta,transcriptLanguages:[]},
    {...meta,transcriptAlignment:undefined},
    {...meta,readingCoverage:undefined},
    {...meta,readingCoverage:"indexed-review"},
    {...meta,originalRecording},
    {...meta,originalRecording:null},
    {...meta,externalAudioUrls:{viet:originalRecording.url}},
    {...meta,externalAudioUrls:{viet:"bad"}},
    {...meta,externalAudioUrls:{unknown:originalRecording.url}},
    {...meta,externalAudioUrls:null},
  ]) {
    assert.equal(payload(invalid).valid,false,JSON.stringify(invalid));
    assert.ok(resolveTranscriptAuditPolicy(invalid as any,["viet"]).problems.length>0);
  }
  assert.equal(payload(meta,"MyayZin::Teacher::001").valid,false);
  assert.equal(payload(meta,"practice::Example::Teacher::001").valid,false);
  assert.equal(payload({...meta,lineage:"MyayZin"}).valid,false);
  const policy={version:1,governedLineages:["Protected"],records:{"Protected::Teacher::001":"legacy_unreviewed","Example::Teacher::002":"public_teaching","Example::Teacher::003":"needs_review"},approvedReleases:{"Example::Teacher::002":{assetBlobs:{},externalAudioUrls:{}}}};
  for(const key of ["Protected::Teacher::001","Protected::Teacher::002","Example::Teacher::002","Example::Teacher::003"])
    assert.equal(isDiscourseMetaPublic(key,meta,policy),false);
});

test("indexed text-only catalog fails closed on wrong languages, absent text, and local or external audio",async()=>{
  const {findIndexedTextOnlyAudioProblems} = await import("./catalog.ts");
  const id="Example::Teacher::20261111-teacher-01";
  const prefix="public/assets/discourses/text/Example/Teacher/11_11_26_Teacher_01";
  const meta={transcriptAlignment:"independent" as const,transcriptLanguages:["viet"] as ("viet")[],readingCoverage:"indexed-review-text-only" as const};
  const discover=(paths:string[])=>buildCatalogFromEntries(paths.map(path=>({path,source:"local" as const,url:"/"+path})),"example/repo").teachers.flatMap(t=>t.discourses);
  const valid=discover([prefix+"_viet.txt"]);
  const [record]=materializeDiscoursesWithMeta(valid,{[id]:meta});
  assert.equal(record.id,id);assert.equal(record.readingCoverage,"indexed-review-text-only");
  assert.deepEqual(Object.keys(record.textFiles),["viet"]);
  assert.equal(record.originalRecording,undefined);assert.deepEqual(record.audioFiles,{});
  assert.deepEqual(findIndexedTextOnlyAudioProblems(valid,{[id]:meta}),[]);
  for(const paths of [[],[prefix+"_eng.txt"],[prefix+"_eng.txt",prefix+"_viet.txt"]])
    assert.deepEqual(materializeDiscoursesWithMeta(discover(paths),{[id]:meta}),[]);
  const localAudio=prefix.replace("/text/","/audio/")+"_viet.mp3";
  const invalid=discover([prefix+"_viet.txt",localAudio]);
  assert.ok(invalid.some(record=>Boolean(record.audioFiles.viet)),JSON.stringify(invalid));
  assert.equal(findIndexedTextOnlyAudioProblems(invalid,{[id]:meta}).length,1);
  assert.deepEqual(materializeDiscoursesWithMeta(invalid,{[id]:meta}),[]);
  assert.deepEqual(materializeDiscoursesWithMeta(valid,{[id]:{...meta,externalAudioUrls:{viet:"https://example.org/private.m4a"}}}),[]);
});
