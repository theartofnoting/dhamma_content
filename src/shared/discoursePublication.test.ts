import assert from "node:assert/strict";
import test from "node:test";
import policy from "../data/discourse-publication.json";
import {
  buildCatalogFromEntries, findDiscourseByUrlParam, isDiscoursePublic,
  isPublicDiscourseAsset, isDiscourseMetaPublic, materializeDiscoursesWithMeta,
  publicDiscourseMeta, isApprovedTextOnlyLanguage, type DiscourseRecord, type RawAssetEntry,
} from "./catalog.ts";
import { buildAutoPlayQueue } from "../utils/audioQueue.ts";
import { matchesDiscourseBaseFilters } from "../utils/archiveFilters.ts";
import { fetchSingleText } from "../services/catalogClient.ts";

const held = "MyayZin::Sayadaw Kelasa::20260817-sayadaw-kelasa-02";
const pending = "MyayZin::Sayadaw Kelasa::20260803-sayadaw-kelasa";
const legacy = "MyayZin::Sayadaw Kelasa::20260802-sayadaw-kelasa";
const clean = "MyayZin::Sayadaw U Panna Dipa::20260922-sayadaw-u-panna-dipa";
const base = "public/assets/discourses/";
const heldPath = base + "text/MyayZin/Sayadaw_Kelasa/17_08_26_Sayadaw_Kelasa_02_burm.txt";
const entry = (path: string): RawAssetEntry => ({ path, source: "local", url: "/" + path.slice(7) });
const fakeAudio = { externalAudioUrls: { burm: "https://example.test/synthetic.mp3" } };
test("denies unclassified, misspelled, pending and private IDs; preserves legacy other lineages", () => {
  for (const id of [held, pending, "MyayZin::Teacher::future", "Myay Zin::Teacher::future", "Myay Zin Tradition::Teacher::future"]) {
    assert.equal(isDiscoursePublic(id), false);
  }
  assert.equal(isDiscoursePublic("Another::Teacher::001"), true);
  assert.equal(isDiscoursePublic(legacy), true);
  assert.equal(isDiscoursePublic("Another::Teacher::future", "MyayZin"), false);
});
test("raw asset scan blocks held duplicates, local audio, malformed names and unknown Myay Zin files", () => {
  const forbidden = [
    heldPath,
    base + "audio/MyayZin/Sayadaw_Kelasa/17_08_26_Sayadaw_Kelasa_02_burm.m4a",
    base + "text/MyayZin/Sayadaw_Kelasa/03_08_26_Sayadaw_Kelasa_burm.txt",
    base + "text/MyayZin/Sayadaw_Kelasa/04_08_26_Sayadaw_Kelasa_burm.txt",
    base + "text/MyayZin/Sayadaw_Kelasa/malformed.txt",
  ];
  assert.ok(forbidden.every((p) => !isPublicDiscourseAsset(p)));
  const visible = base + "text/MyayZin/Sayadaw_Kelasa/02_08_26_Sayadaw_Kelasa_burm.txt";
  const records = buildCatalogFromEntries([...forbidden,visible].map(entry),"test").teachers.flatMap((g)=>g.discourses);
  assert.deepEqual(records.map((r)=>r.id), [legacy]);
});
test("metadata-only withheld records cannot return with external audio, even from stale input", () => {
  const metadata = { [held]: fakeAudio, [pending]: fakeAudio, [legacy]: fakeAudio };
  assert.deepEqual(Object.keys(publicDiscourseMeta(metadata)), [legacy]);
  assert.deepEqual(materializeDiscoursesWithMeta([], metadata).map((r)=>r.id), [legacy]);
});
test("approved release is bound to verified URL and path, not simply a record ID", () => {
  assert.equal(isDiscourseMetaPublic(clean, fakeAudio), false);
  assert.equal(isDiscourseMetaPublic(clean, undefined), false);
  assert.equal(materializeDiscoursesWithMeta([], { [clean]: fakeAudio }).length, 0);
  const reviewedPath = base + "text/MyayZin/Sayadaw_U_Panna_Dipa/22_09_26_Sayadaw_U_Panna_Dipa_burm.txt";
  const release = { assetBlobs: { [reviewedPath]: "synthetic-test-blob" },
    externalAudioUrls: { burm: "https://example.test/reviewed-teaching.m4a" } };
  const hypothetical = { ...policy, records: { ...policy.records, [clean]: "public_teaching" },
    approvedReleases: { [clean]: release } };
  assert.equal(isDiscourseMetaPublic(clean, { externalAudioUrls: release.externalAudioUrls }, hypothetical), true);
  assert.equal(isDiscourseMetaPublic(clean, fakeAudio, hypothetical), false);
  assert.equal(isPublicDiscourseAsset(reviewedPath, hypothetical), true);
  assert.equal(isPublicDiscourseAsset(reviewedPath), false);
  assert.equal(isPublicDiscourseAsset(base + "audio/MyayZin/Sayadaw_U_Panna_Dipa/22_09_26_Sayadaw_U_Panna_Dipa_burm.m4a", hypothetical), false);
});
test("stale records cannot appear via direct URL, search, autoplay or transcript API fallback", async () => {
  const [good] = materializeDiscoursesWithMeta([], { [legacy]: fakeAudio });
  const bad: DiscourseRecord = { ...good, id: held, urlSlug: "myayzin/20260817-sayadaw-kelasa-02" };
  assert.equal(findDiscourseByUrlParam([bad], bad.urlSlug), null);
  assert.equal(findDiscourseByUrlParam([bad], encodeURIComponent(held)), null);
  assert.equal(matchesDiscourseBaseFilters(bad, undefined, {
    query: "", selectedLineage: "all", selectedSayadaw: "all", selectedTopic: "all",
  }), false);
  assert.deepEqual(buildAutoPlayQueue({ records: [good, bad], startRecordId: held, preferredLang: "burm" }).queue.map((r)=>r.record.id), []);
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw Error("Unexpected network call"); };
  try {
    assert.equal(await fetchSingleText({ path: heldPath, url: "/" + heldPath.slice(7), filename: "held.txt", source: "local" }), "");
    assert.equal(calls,0);
  } finally { globalThis.fetch = originalFetch; }
});

// A reviewed language-specific absence must not weaken the legacy audio requirement.
test("approved text-only language requires an exact release, path and no unreviewed audio",()=>{
  const textPath=base+"text/MyayZin/Sayadaw_U_Panna_Dipa/22_09_26_Sayadaw_U_Panna_Dipa_burm.txt";
  const release={assetBlobs:{[textPath]:"synthetic-text-blob"},externalAudioUrls:{eng:"https://example.test/verified-eng.mp3"}};
  const hypothetical={...policy,records:{...policy.records,[clean]:"public_teaching"},approvedReleases:{[clean]:release}};
  const meta={transcriptLanguages:["burm" as const],externalAudioUrls:release.externalAudioUrls};
  assert.equal(isApprovedTextOnlyLanguage(clean,"burm",meta,textPath,hypothetical),true);
  assert.equal(isApprovedTextOnlyLanguage(clean,"burm",meta,textPath,policy),false);
  assert.equal(isApprovedTextOnlyLanguage(clean,"burm",meta,textPath+".old",hypothetical),false);
  assert.equal(isApprovedTextOnlyLanguage(clean,"burm",{...meta,externalAudioUrls:{...meta.externalAudioUrls,burm:"https://example.test/raw.m4a"}},textPath,hypothetical),false);
  assert.equal(isApprovedTextOnlyLanguage(clean,"eng",meta,textPath,hypothetical),false);
});
