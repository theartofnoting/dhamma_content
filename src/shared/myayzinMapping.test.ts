import publicationPolicy from "../data/discourse-publication.json";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { resolveCollectionSort, sortDiscourses, parseDateRawTimestamp } from "../utils/archiveFilters";
import type { LineageProfile } from "../types/archive";
import { buildLoadedTranscripts, parseTranscript } from "../data/lectures.ts";
import {
  buildCatalogFromEntries,
  formatDiscourseNumberLabel,
  isDatedTeacherNumber,
  materializeDiscoursesWithMeta,
  parseDatedTeacherAsset,
  type DiscourseMetaLike,
  type RawAssetEntry,
} from "./catalog.ts";

const root = path.resolve(import.meta.dirname, "../..");
const lineage = "MyayZin";
const textRoot = path.join(root, "public/assets/discourses/text", lineage);
const archive = JSON.parse(
  fs.readFileSync(path.join(root, "public/content/archive.json"), "utf8")
) as {
  discourseMeta: Record<string, DiscourseMetaLike>;
  lineages: LineageProfile[];
};

test("Myay Zin original recording URLs, concise titles, and local drafts map 1-to-1", () => {
  const meta = Object.entries(archive.discourseMeta).filter(([id]) =>
    id.startsWith(`${lineage}::`)
  );
  const expectedPublic = Object.entries(publicationPolicy.records).filter(([id, state]) => id.startsWith(lineage + "::") && ["public_teaching", "legacy_unreviewed"].includes(state));
  assert.deepEqual(meta.map(([id]) => id).sort(), expectedPublic.map(([id]) => id).sort());
  const urls = new Set<string>();
  for (const [id, record] of meta) {
    const policies=publicationPolicy as {records:Record<string,string>,approvedReleases:Record<string,{assetBlobs:Record<string,string>,externalAudioUrls:Record<string,string>}>};
    if (policies.records[id]==="public_teaching") {
      const release=policies.approvedReleases[id]; assert.ok(release,id);
      assert.deepEqual(record.externalAudioUrls,release.externalAudioUrls);
      const languages:string[]=[];
      for(const [relative,blob] of Object.entries(release.assetBlobs)){
        const match=relative.match(/^public\/assets\/discourses\/text\/MyayZin\/([^/]+)\/(.+)_(burm|eng|viet)\.txt$/); assert.ok(match,relative);
        const expected=parseDatedTeacherAsset(lineage,match[1],match[2]); assert.ok(expected);
        assert.equal(id,`${lineage}::${expected.sayadaw}::${expected.number}`);
        assert.equal(record.number,expected.number); assert.equal(record.dateRaw,expected.dateRaw);
        const bytes=fs.readFileSync(path.join(root,relative));
        assert.equal(createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex"),blob);
        languages.push(match[3]);
      }
      assert.deepEqual([...record.transcriptLanguages??[]].sort(),languages.sort());
      assert.ok(record.title?.vi && record.title?.en && record.title?.my);
      for(const audio of Object.values(release.externalAudioUrls)){
        const url=new URL(audio); assert.equal(url.origin,"https://archive.org");
        assert.ok(url.pathname.startsWith("/download/theartofnoting-myay-zin/"));
        assert.ok(!urls.has(audio),`Duplicate audio URL ${audio}`); urls.add(audio);
      }
      continue;
    }
    const input = record.externalAudioUrls?.burm;
    assert(input, `Missing externalAudioUrls.burm on ${id}`);
    const url = new URL(input);
    assert.equal(url.origin, "https://archive.org");
    assert.ok(url.pathname.startsWith("/download/theartofnoting-myay-zin/"));
    const name = decodeURIComponent(url.pathname.split("/").at(-1)!);
    const dmy = name.match(
      /^(\d{2})-(\d{2})-(\d{4}) (.+?)(?: (\d{2}))?\.m4a$/
    );
    const iso = dmy
      ? null
      : name.match(/^(\d{4})-(\d{2})-(\d{2})_(.+?)_Dhamma_Talk\.m4a$/);
    const clean = name.match(/^(\d{2})_(\d{2})_(\d{2})_(.+?)_Teaching_Only_burm\.m4a$/);
    assert.ok(dmy || iso || clean, name);
    const [dd, mm, yyyy, teacher, part] = dmy
      ? dmy.slice(1)
      : iso ? [iso[3], iso[2], iso[1], iso[4].replaceAll("_", " "), undefined]
      : [clean![1], clean![2], "20" + clean![3], clean![4].replaceAll("_", " "), undefined];
    const teacherFolder = teacher.replaceAll(" ", "_");
    const stem = [dd, mm, yyyy.slice(-2), teacherFolder, part]
      .filter(Boolean)
      .join("_");
    const expected = parseDatedTeacherAsset(lineage, teacherFolder, stem);
    assert.ok(expected);
    assert.equal(id, `${lineage}::${expected.sayadaw}::${expected.number}`);
    assert.equal(record.number, expected.number);
    assert.equal(record.dateRaw, expected.dateRaw);
    const languagesOnDisk = ["burm", "eng", "viet"].filter((lang) =>
      fs.existsSync(path.join(textRoot, teacherFolder, `${stem}_${lang}.txt`))
    );
    assert.ok(languagesOnDisk.includes("burm"), id);
    assert.deepEqual(record.transcriptLanguages, languagesOnDisk);
    assert.ok(record.title?.vi && record.title?.en && record.title?.my);
    for (const lang of ["eng", "viet"] as const) {
      const dubUrl = record.externalAudioUrls?.[lang];
      assert.ok(dubUrl, `Missing externalAudioUrls.${lang} on ${id}`);
      const parsedDub = new URL(dubUrl);
      assert.equal(parsedDub.origin, "https://archive.org");
      assert.ok(
        parsedDub.pathname.startsWith("/download/theartofnoting-myay-zin/"),
        `Unexpected archive item for ${lang} on ${id}: ${dubUrl}`
      );
      assert.ok(!urls.has(dubUrl), `Duplicate audio URL ${dubUrl}`);
      urls.add(dubUrl);
    }
    assert.ok(!urls.has(input), `Duplicate recording URL ${input}`);
    urls.add(input);
  }

  const entries: RawAssetEntry[] = [];
  for (const teacher of fs
    .readdirSync(textRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())) {
    for (const name of fs
      .readdirSync(path.join(textRoot, teacher.name))
      .filter((n) => n.endsWith("_burm.txt"))) {
      const rel = `public/assets/discourses/text/${lineage}/${teacher.name}/${name}`;
      entries.push({ path: rel, url: `/${rel.slice(7)}`, source: "local" });
    }
  }
  // The transcript set grows as native-review drafts are added; validate identity, not a stale count.
  assert.ok(entries.length > 0, "Expected at least one Burmese transcript");
  assert.ok(entries.length <= meta.length, "More transcripts than original recordings");
  const discovered = buildCatalogFromEntries(entries, "test").teachers.flatMap(
    (g) => g.discourses
  );
  assert.equal(discovered.length, entries.length);
  assert.equal(new Set(discovered.map((d) => d.id)).size, entries.length);
  const results = materializeDiscoursesWithMeta(
    discovered,
    Object.fromEntries(meta)
  );
  assert.equal(results.length, meta.length);
  const lineageName = results[0].lineage;
  const recommended = resolveCollectionSort("recommended", archive.lineages, results, {
    selectedLineage: lineageName, selectedSayadaw: "all", selectedTopic: "all", query: "",
  });
  assert.equal(recommended, "date-asc");
  const chronological = sortDiscourses(results, recommended);
  const dates = chronological.map(d => parseDateRawTimestamp(d.dateRaw));
  assert.ok(dates.every(d => d !== null));
  assert.deepEqual(dates, [...dates].sort((a,b) => a! - b!));
  for (const locale of ["vi", "en"] as const) {
    const titles = results.map(r => r.customTitle?.[locale]);
    assert.ok(titles.every(t => t && !/^Myay Zin \(/.test(t)));
    assert.equal(new Set(titles).size, results.length);
  }
  const sameDayParts = chronological.filter(d => d.dateRaw === "17.8.2026").map(d => d.number);
  assert.deepEqual(sameDayParts, [...sameDayParts].sort((a,b) => a.localeCompare(b, undefined, {numeric:true})));

  assert.equal(new Set(results.map((d) => d.urlSlug)).size, meta.length);
  for (const d of discovered) {
    const found = results.find((r) => r.id === d.id);
    assert.ok(
      found?.textFiles.burm &&
        found.audioFiles.burm?.url ===
          archive.discourseMeta[d.id]?.externalAudioUrls?.burm
    );
    assert.equal(found.textFiles.burm.path, d.textFiles.burm?.path);
  }
});

test("formatDiscourseNumberLabel condenses dated teacher slugs without altering regular numbers", () => {
  assert.equal(isDatedTeacherNumber("20260802-sayadaw-kelasa"), true);
  assert.equal(isDatedTeacherNumber("20260817-sayadaw-kelasa-01"), true);
  assert.equal(isDatedTeacherNumber("3.001"), false);
  assert.equal(isDatedTeacherNumber("020"), false);

  assert.equal(formatDiscourseNumberLabel("20260802-sayadaw-kelasa"), "02.08.26");
  assert.equal(
    formatDiscourseNumberLabel("20260817-sayadaw-kelasa-01"),
    "17.08.26 · 01"
  );
  assert.equal(formatDiscourseNumberLabel("3.001"), "3.001");
  assert.equal(formatDiscourseNumberLabel("020"), "020");
});

test("parseTranscript preserves [P001] [Speaker ...] and [uncertain] paragraphs without consuming first line as title", () => {
  const sample = [
    "[P001] [Speaker 1 / Speaker 2 - mixed] တစ်မျိုး မင်္ဂ လက်မိုးအထက်",
    "[P008] [uncertain] ကြီးသောချမ်းသာ",
  ].join("\n\n");
  const parsed = parseTranscript(sample);
  assert.equal(parsed.headerTitle, null);
  assert.equal(parsed.segments.length, 2);
  assert.equal(parsed.segments[0].speaker, "Speaker 1 / Speaker 2 - mixed");
  assert.equal(parsed.segments[1].speaker, "uncertain");
  assert.ok(parsed.segments[0].text.startsWith("[P001] "));
  assert.ok(parsed.segments.every((s) => s.timestamp === null && s.seconds === null));

  const loaded = buildLoadedTranscripts({ burm: sample });
  assert.equal(loaded.rows.length, 2);
  assert.ok(loaded.rows.every((r) => r.burm && !r.eng && !r.viet));
});
