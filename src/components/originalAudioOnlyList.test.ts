import assert from "node:assert/strict";
import test from "node:test";
import {createElement, type ReactElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {DiscourseRow} from "./DiscourseRow";
import {UI_DICTIONARY} from "../data/i18n";
import {DISCOURSES_COPY} from "../data/discoursesCopy";
import {materializeDiscoursesWithMeta} from "../shared/catalog";

test("a mixed original list row opens the actual reader, without false no-audio label or language-queue play",()=>{
 const dict=UI_DICTIONARY.vi,copy=DISCOURSES_COPY.vi;
 const id="Example::Teacher::20261111-teacher-01";
 const [discourse]=materializeDiscoursesWithMeta([],{[id]:{
  transcriptAlignment:"independent",transcriptLanguages:[],readingCoverage:"original-audio-only",
  originalRecording:{url:"https://example.org/raw.m4a",languages:["eng","viet"]},
  number:"20261111-teacher-01",lineage:"Example",sayadaw:"Teacher"
 }});
 let opened=0,played=0;
 const props={dict,copy,discourse,title:"Pháp thoại",excerpt:null,facts:[],canPlay:false,isActive:false,isPlaying:false,isHeard:false,hasNote:false,isFavorite:false,onPlay:()=>played++,onOpen:()=>opened++,onShare:async()=>"copied" as const};
 const html=renderToStaticMarkup(createElement(DiscourseRow,props));
 assert.ok(html.includes(dict.originalRecordingOpen));
 assert.ok(html.includes(dict.originalRecording));
 assert.ok(!html.includes(copy.noAudio));
 const row=DiscourseRow(props) as ReactElement<{children:ReactElement<{disabled?:boolean;onClick:()=>void}>[]}>;
 const play=row.props.children[0];
 assert.equal(play.props.disabled,false);
 play.props.onClick();
 assert.deepEqual([opened,played],[1,0]);
});
