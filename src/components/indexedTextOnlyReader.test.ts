import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {UI_DICTIONARY} from "../data/i18n";
import {BilingualReader} from "./BilingualReader";
import {buildCatalogFromEntries,materializeDiscoursesWithMeta} from "../shared/catalog";
import {buildLoadedTranscripts} from "../data/lectures";
import {computeAvailabilityCounts,matchesAvailabilityFilter} from "../utils/archiveFilters";

test("actual reader presents one indexed text-only reading and explicit notice, never a listen control or raw recording",()=>{
  const path="public/assets/discourses/text/Example/Teacher/11_11_26_Teacher_01_viet.txt";
  const catalog=buildCatalogFromEntries([{path,url:"/"+path,source:"local"}],"example/repo");
  const [discovered]=catalog.teachers.flatMap(t=>t.discourses);
  const [record]=materializeDiscoursesWithMeta([discovered],{[discovered.id]:{transcriptAlignment:"independent",transcriptLanguages:["viet"],readingCoverage:"indexed-review-text-only",title:{vi:"Bản đọc thử",en:"Test reading"}}});
  const dict=UI_DICTIONARY.vi;
  const texts=buildLoadedTranscripts({viet:"Đây là bản đọc thử."},"independent");
  const noop=()=>{};
  const html=renderToStaticMarkup(createElement(BilingualReader,{dict,locale:"vi",allDiscourses:[record],discourse:record,transcriptCache:{[record.id]:texts},transcripts:texts,isLoadingTranscript:false,readingMode:"parallel",selectedSingleLang:"viet",parallelLangs:["viet","eng"],onSelectSingleLanguage:noop,onSelectParallelMode:noop,onToggleParallelColumn:noop,onBackToIndex:noop,onSelectDiscourse:noop,onPlayAudio:noop,onSeekAudio:noop,activeAudioId:null,isAudioPlaying:false}));
  assert.ok(html.includes(dict.indexedReadingTextOnlyNotice));
  assert.ok(html.includes("Đây là bản đọc thử."));
  assert.doesNotMatch(html,/<audio\b/);
  assert.ok(!html.includes(dict.originalRecordingOpen));
  assert.ok(!html.includes(`aria-label="${dict.playAudio}:`));
  assert.deepEqual(computeAvailabilityCounts([record]),{all:1,viet:1,eng:0,burm:0,audio:0});
  assert.equal(matchesAvailabilityFilter(record,"audio"),false);
  for(const locale of ["en","my"] as const)assert.ok(UI_DICTIONARY[locale].indexedReadingTextOnlyNotice.length>30);
});
