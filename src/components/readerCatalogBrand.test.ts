import assert from "node:assert/strict";
import test from "node:test";
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import { UI_DICTIONARY } from "../data/i18n";
import { BrandLockup } from "./BrandMark";
import { Footer } from "./Footer";
import { ReaderCatalogLinks } from "./ReaderCatalogLinks";
import { buildCatalogFromEntries, materializeDiscoursesWithMeta, resolveTeacherBySlug } from "../shared/catalog";
import { parseListSearch, buildDiscourseCatalogPath } from "../utils/listRoute";
import { matchesDiscourseBaseFilters } from "../utils/archiveFilters";

function anchors(node: ReactNode): ReactElement<any>[] {
  if (Array.isArray(node)) return node.flatMap(anchors);
  if (!isValidElement(node)) return [];
  const el=node as ReactElement<any>;
  return el.type==="a" ? [el] : anchors(el.props.children);
}

test("header shows the name on one line and footer the full official lockup in all three locales, with no slogan",()=>{
  for(const locale of ["vi","en","my"] as const) {
    const dict=UI_DICTIONARY[locale];
    const top=renderToStaticMarkup(createElement(BrandLockup,{locale,brandTitle:dict.brand,variant:"topbar"}));
    assert.match(top,/<svg[^>]+aria-hidden="true"/);
    assert.equal((top.match(/The Art of Noting/g)||[]).length,1);
    assert.doesNotMatch(top,/Vipassanā Bhāvanā/);
    const html=renderToStaticMarkup(createElement(Footer,{locale,dict,onGoHome:()=>{}}));
    assert.match(html,/<svg[^>]+aria-hidden="true"/);
    assert.match(html,/flex flex-col items-center text-center/);
    assert.ok(html.indexOf("The Art of Noting")<html.indexOf("Vipassanā Bhāvanā"));
    assert.equal((html.match(/The Art of Noting/g)||[]).length,1);
    assert.equal((html.match(/Vipassanā Bhāvanā/g)||[]).length,1);
    assert.doesNotMatch(html,/Nghệ thuật Ghi nhận Chánh niệm|Theravāda Vipassanā Sanctuary|ထေရဝါဒ ဝိပဿနာ/);
  }
});

test("reader labels are accessible real links with SPA activation and modifier-key fallback",()=>{
  const calls: string[][]=[];
  const props={lineage:"Mogok Tradition",sayadaw:"Ven. Parami",displaySayadaw:"Ven. Parami",onBrowse:(...args:string[])=>calls.push(args)};
  const links=anchors(ReaderCatalogLinks(props));
  assert.equal(links.length,2);
  const [teacher,lineage]=links;
  assert.equal(teacher.props.children,"Ven. Parami");
  assert.equal(teacher.props.href,"/teacher/ven-parami");
  assert.equal(lineage.props.children,"Mogok Tradition");
  assert.equal(parseListSearch(new URL(lineage.props.href,"https://example.org").search).lineage,"Mogok Tradition");
  let prevented=0;
  const event={button:0,preventDefault:()=>{prevented++}};
  teacher.props.onClick(event);
  lineage.props.onClick(event);
  lineage.props.onClick({...event,ctrlKey:true});
  lineage.props.onClick({...event,button:1});
  assert.deepEqual(calls,[["Mogok Tradition","Ven. Parami"],["Mogok Tradition","all"]]);
  assert.equal(prevented,2);
  assert.equal(anchors(ReaderCatalogLinks({...props,onBrowse:undefined})).length,0);
  assert.equal(anchors(ReaderCatalogLinks({...props,sayadaw:"Unknown",displaySayadaw:"Unknown teacher"})).length,1);
  assert.equal(anchors(ReaderCatalogLinks({...props,lineage:"Ven. Parami"})).length,1);
  assert.equal(buildDiscourseCatalogPath("Thai Forest"),"/discourses?lineage=Thai+Forest");
  assert.equal(buildDiscourseCatalogPath("Thai Forest","Luang Por Pramote"),"/teacher/luang-por-pramote");
});

test("reader link returns exact current Mogok and Parami filters for actual preflight catalog",()=>{
  const root="public/assets/discourses/text/Mogok/Sayadaw Parami";
  const entries=fs.readdirSync(root).filter(f=>f.endsWith(".txt")).map(f=>({path:root+"/"+f,url:"/"+root+"/"+f,source:"local" as const}));
  const archive=JSON.parse(fs.readFileSync("public/content/archive.json","utf8"));
  const catalog=buildCatalogFromEntries(entries,"example/repo");
  const list=materializeDiscoursesWithMeta(catalog.teachers.flatMap(t=>t.discourses),archive.discourseMeta);
  const selectedLineage=parseListSearch(new URL(buildDiscourseCatalogPath("Mogok Tradition"),"https://example.org").search).lineage;
  const lineage=list.filter(d=>matchesDiscourseBaseFilters(d,undefined,{query:"",selectedLineage,selectedSayadaw:"all",selectedTopic:"all"}));
  assert.ok(lineage.length>=1);
  assert.deepEqual(lineage.map(d=>d.id).sort(),list.filter(d=>d.lineage==="Mogok Tradition").map(d=>d.id).sort());
  const slug=buildDiscourseCatalogPath("Mogok Tradition","Ven. Parami").split("/").at(-1)!;
  const teacher=resolveTeacherBySlug(slug,archive.sayadaws,archive.lineages,list);
  assert.equal(teacher?.lineageName,"Mogok Tradition");assert.equal(teacher?.sayadawName,"Ven. Parami");
  const filtered=list.filter(d=>matchesDiscourseBaseFilters(d,undefined,{query:"",selectedLineage:teacher!.lineageName,selectedSayadaw:teacher!.sayadawName,selectedTopic:"all"}));
  assert.ok(filtered.length>=1);
  assert.deepEqual(filtered.map(d=>d.id).sort(),lineage.filter(d=>d.sayadaw==="Ven. Parami").map(d=>d.id).sort());
});
