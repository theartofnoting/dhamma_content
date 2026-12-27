import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {UI_DICTIONARY} from "../data/i18n";
import {BilingualReader} from "./BilingualReader";
import {buildCatalogFromEntries,materializeDiscoursesWithMeta,isDiscourseMetaPublic,isOriginalRecordingPublic,findIndexedTextOnlyAudioProblems,findDiscourseByUrlParam,type DiscourseMetaLike} from "../shared/catalog";
import {parseOriginalRecording, declaredIndependentTranscriptLanguages,resolveTranscriptAuditPolicy} from "../shared/transcriptPolicy";
import {validateAndSanitizeArchivePayload} from "../shared/validation";
import {computeAvailabilityCounts,matchesAvailabilityFilter} from "../utils/archiveFilters";
import fs from "node:fs";
const id="Example::Teacher::20261111-teacher-01";
const originalRecording={url:"https://example.org/original.m4a",languages:["eng","viet"] as ("eng"|"viet")[]};
const meta={transcriptAlignment:"independent" as const,transcriptLanguages:[],readingCoverage:"original-audio-only" as const,originalRecording,number:"20261111-teacher-01",lineage:"Example",sayadaw:"Teacher",title:{vi:"Pháp thoại",en:"Dhamma talk"}};
const emptyArchive={version:1,updatedAt:"2026-12-27T00:00:00Z",lineages:[],sayadaws:[],discourseMeta:{},practiceMeta:{},tips:[],visualGuides:[],events:[],formTabs:[]};
test("generic audio-only original preserves mixed language identity; actual reader shows player with no fictitious transcript or language-specific audio",()=>{
 assert.deepEqual(parseOriginalRecording(originalRecording,"independent",[],"original-audio-only"),originalRecording);
 assert.deepEqual(declaredIndependentTranscriptLanguages(meta),[]);
 assert.deepEqual(resolveTranscriptAuditPolicy(meta,[]).problems,[]);
 const validation=validateAndSanitizeArchivePayload({...emptyArchive,discourseMeta:{[id]:meta}});
 assert.ok(validation.valid);
 const [record]=materializeDiscoursesWithMeta([],{[id]:meta});
 assert.equal(record.id,id);
 assert.deepEqual(record.originalRecording,originalRecording);
 assert.equal(record.readingCoverage,"original-audio-only");
 assert.equal(record.transcriptAlignment,"independent");
 assert.deepEqual(record.audioFiles,{});assert.deepEqual(record.textFiles,{});
 assert.equal(findDiscourseByUrlParam([record],record.urlSlug)?.id,id);
 assert.deepEqual(computeAvailabilityCounts([record]),{all:1,viet:0,eng:0,burm:0,audio:1});
 assert.equal(matchesAvailabilityFilter(record,"audio"),true);
 for(const lang of ["viet","eng","burm"] as const)assert.equal(matchesAvailabilityFilter(record,lang),false);
 const dict=UI_DICTIONARY.vi,noop=()=>{};
 const html=renderToStaticMarkup(createElement(BilingualReader,{dict,locale:"vi",allDiscourses:[record],discourse:record,transcriptCache:{},transcripts:undefined,isLoadingTranscript:false,readingMode:"parallel",selectedSingleLang:"viet",parallelLangs:["viet","eng"],onSelectSingleLanguage:noop,onSelectParallelMode:noop,onToggleParallelColumn:noop,onBackToIndex:noop,onSelectDiscourse:noop,onPlayAudio:noop,onSeekAudio:noop,activeAudioId:null,isAudioPlaying:false}));
 assert.ok(html.includes(dict.originalRecordingOpen));
 assert.ok(html.includes(originalRecording.url));
 assert.ok(html.includes(dict.originalRecordingNote));
 assert.ok(html.includes(dict.transcriptComingSoon));
 assert.match(html,/<audio\b/);
 assert.ok(!html.includes(`aria-label="${dict.playAudio}:`));
});
test("original-audio-only denies malformed/unsafe or contradictory data, governed lineage and practice paths",()=>{
 for(const bad of [
   {...meta,transcriptLanguages:["viet"]},
   {...meta,transcriptLanguages:undefined},
   {...meta,transcriptAlignment:undefined},
   {...meta,externalAudioUrls:{viet:originalRecording.url}},
   {...meta,externalAudioUrls:{unknown:originalRecording.url}},
   {...meta,originalRecording:{...originalRecording,url:"http://example.org/a"}},
   {...meta,originalRecording:{...originalRecording,languages:["viet"]}},
   {...meta,originalRecording:undefined},
 ]){
   assert.equal(isDiscourseMetaPublic(id,bad as never),false);
   assert.equal(validateAndSanitizeArchivePayload({...emptyArchive,discourseMeta:{[id]:bad}}).valid,false);
   assert.equal(materializeDiscoursesWithMeta([],{[id]:bad as never}).length,0);
 }
 assert.equal(isOriginalRecordingPublic("MyayZin::Teacher::001",meta),false);
 assert.equal(isOriginalRecordingPublic("practice::Example::Teacher::001",meta),false);
});
test("an audio-only metadata record must not accidentally publish discovered local text or audio",()=>{
 const paths=["public/assets/discourses/text/Example/Teacher/11_11_26_Teacher_01_viet.txt","public/assets/discourses/audio/Example/Teacher/11_11_26_Teacher_01_viet.mp3"];
 for(const path of paths){
   const [discovered]=buildCatalogFromEntries([{path,url:"/"+path,source:"local"}],"example/repo").teachers.flatMap(t=>t.discourses);
   assert.ok(discovered.id);
   assert.deepEqual(materializeDiscoursesWithMeta([discovered],{[discovered.id]:meta}),[]);
   assert.equal(findIndexedTextOnlyAudioProblems([discovered],{[discovered.id]:meta}).length,1);
 }
});
test("19 approved Parami originals preserve exact real transcript assets and exclude one held recording",()=>{
 const root="public/assets/discourses/text/Mogok/Sayadaw Parami";
 const entries=fs.readdirSync(root).filter(f=>f.endsWith(".txt")).map(f=>({path:root+"/"+f,url:"/"+root+"/"+f,source:"local" as const}));
 const archive=JSON.parse(fs.readFileSync("public/content/archive.json","utf8"));
 const parami=Object.fromEntries(Object.entries(archive.discourseMeta).filter(([key])=>key.startsWith("Mogok::Sayadaw Parami::"))) as Record<string,DiscourseMetaLike>;
 const held="Mogok::Sayadaw Parami::20261114-sayadaw-parami-01";
 assert.equal(Object.keys(parami).length,19);
 assert.equal(parami[held],undefined);
 const validation=validateAndSanitizeArchivePayload({...emptyArchive,discourseMeta:parami});
 assert.equal(validation.valid,true);
 const discovered=buildCatalogFromEntries(entries,"example/repo").teachers.flatMap(t=>t.discourses);
 assert.ok(!discovered.some(r=>r.id===held));
 const byId=new Map(discovered.map(r=>[r.id,r]));
 assert.equal(byId.size,discovered.length);
 const expectedTextIds:string[]=[];
 const desiredLanguages=new Map<string,string[]>();
 for(const [id,recordMeta] of Object.entries(parami)){
  assert.equal(isDiscourseMetaPublic(id,recordMeta),true);
  assert.ok(recordMeta.originalRecording);
  const declared=declaredIndependentTranscriptLanguages(recordMeta);
  assert.ok(declared);
  const expected=[...declared].sort();
  desiredLanguages.set(id,expected);
  if(expected.length>0)expectedTextIds.push(id);
  const present=Object.keys(byId.get(id)?.textFiles ?? {}).sort();
  assert.deepEqual(present,expected,id);
  assert.equal(recordMeta.readingCoverage==="original-audio-only",expected.length===0,id);
 }
 assert.deepEqual([...byId.keys()].sort(),expectedTextIds.sort());
 const result=materializeDiscoursesWithMeta(discovered,parami);
 assert.deepEqual(result.map(r=>r.id).sort(),Object.keys(parami).sort());
 assert.equal(result.length,19);
 assert.ok(!result.some(r=>r.id===held));
 assert.equal(result.filter(r=>r.originalRecording).length,19);
 assert.equal(new Set(result.map(r=>r.originalRecording?.url)).size,19);
 for(const r of result){
  assert.deepEqual(Object.keys(r.textFiles).sort(),desiredLanguages.get(r.id),r.id);
  assert.deepEqual(r.originalRecording,parami[r.id].originalRecording,r.id);
  assert.equal(r.readingCoverage,parami[r.id].readingCoverage,r.id);
  assert.equal(findDiscourseByUrlParam(result,r.urlSlug)?.id,r.id);
  assert.equal(matchesAvailabilityFilter(r,"audio"),true);
  assert.equal(Object.keys(r.audioFiles).length,0);
 }
});
