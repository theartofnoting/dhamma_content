import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCatalogFromEntries, mergeDiscourseWithMeta } from "../../../src/shared/catalog";
const inventory=JSON.parse(readFileSync(new URL("./source_numbering.json", import.meta.url),"utf8"));
const archive=JSON.parse(readFileSync(new URL("../../../public/content/archive.json", import.meta.url),"utf8"));
const existing = Object.keys(archive.discourseMeta).filter(k=>k.startsWith("Aung Thu Kha::"));
// The inventory must not collide with any already-published legacy record.
const names=new Set<string>(); const keys=new Set<string>();
for (const x of inventory.records){
  const m=x.source_filename.match(/^(?:\((\d+)\)|(\d+)_)(?=.+\.mp3$)/);
  assert.ok(m);
  const n=m[1]||m[2];
  assert.equal(x.source_number,n);
  assert.ok(!existing.includes(x.canonical_id));
  assert.ok(!keys.has(x.canonical_id));
  keys.add(x.canonical_id);names.add(x.source_filename);
  const syntheticEntries = ["burm","eng","viet"].map(lang=>({path:`public/assets/discourses/text/Aung Thu Kha/${x.canonical_stem}_${lang}.txt`,url:`/synthetic/${x.canonical_stem}_${lang}.txt`,source:"local" as const}));
  const recs=buildCatalogFromEntries(syntheticEntries,"numbering-test").teachers.flatMap(t=>t.discourses);
  assert.equal(recs.length,1);
  assert.equal(recs[0].id,x.canonical_id);
  assert.equal(recs[0].number,n);
  assert.equal(Object.keys(recs[0].textFiles).length,3);
  const sampleUrl=`https://example.test/${x.canonical_stem}_burm.mp3`;
  const enriched=mergeDiscourseWithMeta(recs[0],{number:n,externalAudioUrls:{burm:sampleUrl}});
  assert.equal(enriched.audioFiles.burm?.url,sampleUrl);
  assert.equal(enriched.number,n);
  assert.equal(enriched.id,x.canonical_id);
  assert.equal(enriched.urlSlug,`aung-thu-kha/${n}`);
}
assert.equal(names.size,inventory.source_count);
assert.equal(keys.size,inventory.source_count);
console.log(`${inventory.source_count}/${inventory.source_count} source-number parse and unique canonical IDs, zero legacy collisions (${existing.length} preexisting), three-language + audio URL merge, stable routes`);
