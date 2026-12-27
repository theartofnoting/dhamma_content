import { test } from "node:test";
import assert from "node:assert/strict";
import type { SayadawProfile } from "../types/archive";
import type { ResolvedBook } from "./audioBooks";
import type { DiscourseRecord } from "../shared/catalog";
import { getTeacherBookLinks } from "./teacherBookLinks";

const teacher: SayadawProfile = {id:"a",lineageId:"lineage",name:"A",bio:{},books:[]};
const book = (id:string, sayadawId:string, visible=true):ResolvedBook => ({id,sayadawId,title:{vi:"Sách",en:"Book"},chapters:[{id:"1",title:{en:"Chapter"},number:1,talks:[],records:visible ? [{id:"record"} as DiscourseRecord] : []}]});

test("a text-only scanned book counts for the linked teacher and opens its book route", () => {
  assert.deepEqual(getTeacherBookLinks(teacher,[book("one","a"),book("other","b"),book("empty","a",false)],"vi"),[{id:"one",title:"Sách",url:"/books/one",bookPath:"one"}]);
});
test("legacy books remain, same id is counted only once and current locale is honored", () => {
  const t = {...teacher, books:[{id:"one",title:"old",url:"https://example.com/old"},{id:"two",title:"Legacy",url:"https://example.com/book"}]};
  const links=getTeacherBookLinks(t,[book("one","a")],"en");
  assert.equal(links.length,2); assert.equal(links[0].title,"Book"); assert.equal(links[0].bookPath,"one"); assert.equal(links[1].title,"Legacy");
});
