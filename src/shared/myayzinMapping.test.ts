import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { buildCatalogFromEntries, materializeDiscoursesWithMeta, parseDatedTeacherAsset, type DiscourseMetaLike, type RawAssetEntry } from "./catalog.ts";

const root = path.resolve(import.meta.dirname, "../..");
const lineage = "MyayZin";
const textRoot = path.join(root, "public/assets/discourses/text", lineage);
const archive = JSON.parse(fs.readFileSync(path.join(root, "public/content/archive.json"), "utf8")) as {
  discourseMeta: Record<string, DiscourseMetaLike>;
};

test("Myay Zin original recording URLs match the complete date, teacher and optional clip identifier", () => {
  const meta = Object.entries(archive.discourseMeta).filter(([id]) => id.startsWith(lineage + "::"));
  assert(meta.length > 0);
  const urls = new Set<string>();
  for (const [id, record] of meta) {
    const input = record.externalAudioUrls?.burm;
    assert(input);
    const url = new URL(input);
    assert.equal(url.origin, "https://archive.org");
    assert(url.pathname.startsWith("/download/theartofnoting-myay-zin/"));
    const name = decodeURIComponent(url.pathname.split("/").at(-1)!);
    const dmy = name.match(/^(\d{2})-(\d{2})-(\d{4}) (.+?)(?: (\d{2}))?\.m4a$/);
    const iso = dmy ? null : name.match(/^(\d{4})-(\d{2})-(\d{2})_(.+?)_Dhamma_Talk\.m4a$/);
    assert(dmy || iso, name);
    const [dd, mm, yyyy, teacher, part] = dmy
      ? dmy.slice(1)
      : [iso![3], iso![2], iso![1], iso![4].replaceAll("_", " "), undefined];
    const teacherFolder = teacher.replaceAll(" ", "_");
    const stem = [dd, mm, yyyy.slice(-2), teacherFolder, part].filter(Boolean).join("_");
    const expected = parseDatedTeacherAsset(lineage, teacherFolder, stem);
    assert(expected);
    assert.equal(id, `${lineage}::${expected.sayadaw}::${expected.number}`);
    assert.equal(record.number, expected.number);
    assert.equal(record.dateRaw, expected.dateRaw);
    assert.deepEqual(record.transcriptLanguages, ["burm"]);
    assert(!record.externalAudioUrls?.eng && !record.externalAudioUrls?.viet);
    assert(!urls.has(input), "Duplicate recording URL " + input);
    urls.add(input);
  }
  const entries: RawAssetEntry[] = [];
  for (const teacher of fs.readdirSync(textRoot,{withFileTypes:true}).filter(d=>d.isDirectory())) {
    for (const name of fs.readdirSync(path.join(textRoot,teacher.name)).filter(n=>n.endsWith("_burm.txt"))) {
      const rel = `public/assets/discourses/text/${lineage}/${teacher.name}/${name}`;
      entries.push({path:rel,url:"/"+rel.slice(7),source:"local"});
    }
  }
  assert(entries.length > 0);
  const discovered = buildCatalogFromEntries(entries, "test").teachers.flatMap(g=>g.discourses);
  assert.equal(discovered.length,entries.length,"No transcript can be skipped or merged with a different talk");
  const results = materializeDiscoursesWithMeta(discovered,Object.fromEntries(meta));
  assert.equal(results.length,meta.length);
  assert.equal(new Set(results.map(d=>d.urlSlug)).size,meta.length);
  for (const d of discovered) {
    const found=results.find(r=>r.id===d.id);
    assert(found?.textFiles.burm && found.audioFiles.burm?.url === archive.discourseMeta[d.id]?.externalAudioUrls?.burm);
    assert.equal(found.textFiles.burm.path,d.textFiles.burm?.path);
  }
});
