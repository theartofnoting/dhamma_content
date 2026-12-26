import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {BookTalkReader,resolveBookReadingLanguage} from "./BookTalkReader";
import {UI_DICTIONARY} from "../data/i18n";
import {scanFileBooks} from "../shared/fileBooks";
import {resolveAudioBooks,getBookLanguages,buildBookQueue} from "../utils/audioBooks";

function textOnlyBook() {
  const root="public/assets/books/reading-language-fixture/";
  const files=new Map<string,string>();
  files.set(root+"book.json",JSON.stringify({title:{vi:"Sách thử"},author:"Fixture",rights:{vi:"Test only"},chapters:{chapter:{title:{vi:"Chương thử"}}}}));
  for(const [n,langs] of [[1,["viet","eng","burm"]],[2,["viet","eng","burm"]],[3,["viet"]]] as const)
    for(const lang of langs) files.set(root+`chapters/01-chapter/00${n}-part-${n}_${lang}.txt`,`${lang} title ${n}\n\n${lang} body ${n}`);
  const scanned=scanFileBooks({entries:[...files].map(([path])=>({path,url:"/"+path,source:"local",size:files.get(path)!.length})),readFile:path=>Buffer.from(files.get(path)!)});
  assert.deepEqual(scanned.problems,[]);
  const [file]=scanned.books;
  return resolveAudioBooks([file.book],file.records)[0];
}

test("preferred reading language stays the preferred language across sections; fallback is local",()=>{
  const book=textOnlyBook(),[first,second,missing]=book.chapters[0].records;
  for(const preferred of ["eng","burm"] as const) {
    const selected=(record:typeof first)=>resolveBookReadingLanguage(Object.keys(record.textFiles) as ("eng"|"viet"|"burm")[],preferred,"vi");
    assert.equal(selected(first),preferred);
    assert.equal(selected(second),preferred);
    assert.equal(selected(missing),"viet");
    assert.equal(selected(second),preferred);
  }
  assert.equal(resolveBookReadingLanguage(["eng","burm"],undefined,"vi"),"eng");
  assert.equal(resolveBookReadingLanguage(["viet","eng"],undefined,"vi"),"viet");
  assert.equal(resolveBookReadingLanguage(["viet","eng"],"burm","en"),"eng");
  assert.equal(resolveBookReadingLanguage([],undefined,"vi"),undefined);
  assert.deepEqual(getBookLanguages(book),[]);
  assert.deepEqual(buildBookQueue({book,chapterId:null,lang:"eng"}),[]);
});

test("controlled book reader uses chosen language in title and selector despite Vietnamese UI or missing section language",()=>{
  const book=textOnlyBook(),[first,second,missing]=book.chapters[0].records;
  const noop=()=>{};
  for(const [preferred,htmlLang] of [["eng","en"],["burm","my"]] as const) {
    for(const record of [first,second,missing,second]) {
      const lang=record===missing?"viet":preferred;
      const selectedHTML=record===missing?"vi":htmlLang;
      const html=renderToStaticMarkup(createElement(BookTalkReader,{dict:UI_DICTIONARY.vi,locale:"vi",book,record,preferredReadingLanguage:preferred,onChooseReadingLanguage:noop,activeAudioId:null,isAudioPlaying:false,onLoadText:async()=>"",onOpenRecord:noop,onPressPlay:noop}));
      assert.match(html,new RegExp(`<h1 lang="${selectedHTML}"[^>]*>${lang} title ${record.number === "001" ? 1 : record.number === "002" ? 2 : 3}</h1>`));
      assert.match(html,/disabled=""/);
      assert.doesNotMatch(html,/<audio\b/);
      if(record!==missing) assert.match(html,new RegExp(`aria-pressed="true"[^>]*>${preferred==="eng"?UI_DICTIONARY.vi.langEng:UI_DICTIONARY.vi.langBurm}</button>`));
    }
  }
});
