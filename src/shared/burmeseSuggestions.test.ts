import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { parseBurmeseDraftSegments, replaceSegmentBodies } from "./burmeseEditingPortal";
import {
  adoptImported,
  applyEdit,
  buildAcceptedJsonl,
  buildContext,
  buildRuns,
  diffParagraph,
  findSamePhrase,
  getAcceptedText,
  getAcceptedTextByIndex,
  indexSuggestions,
  judgeEdit,
  looksLikeZawgyi,
  normalizeRange,
  recoverLegacySuggestions,
  sanitizeSuggestion,
  splitClusters,
  type SuggestionStatus,
  type TextSuggestion,
} from "./burmeseSuggestions";

const RAW = [
  "[P001] [Speaker 1] လက်မိုးအထက် လက်မိုးအထက် နှုတ်ကင်းရာသည် ငါးဖြာအကျိုး",
  "[P002] [Speaker 2] ဆင်းရဲငယ်ကို သည်းခံလေ နှုတ်ကင်းရာသည်",
].join("\n\n");
const segs = parseBurmeseDraftSegments(RAW);

let clock = 0;
function sug(
  segmentIndex: number,
  start: number,
  wrongText: string,
  rightText: string,
  extra: Partial<TextSuggestion> = {}
): TextSuggestion {
  const text = segs[segmentIndex].text;
  assert.equal(text.slice(start, start + wrongText.length), wrongText);
  clock += 1;
  return {
    id: `s${clock}`,
    segmentIndex,
    anchorTag: segs[segmentIndex].paragraphTag!,
    start,
    wrongText,
    rightText,
    ...buildContext(text, start, start + wrongText.length),
    comment: "",
    errorType: "spelling",
    audioSeconds: -1,
    authorUid: "a",
    authorName: "A",
    status: "pending" as SuggestionStatus,
    supporterUids: [],
    resolvedById: "",
    createdAtMs: clock,
    updatedAtMs: clock,
    ...extra,
  };
}
const mineA = (s: TextSuggestion) => s.authorUid === "a";
const mineB = (s: TextSuggestion) => s.authorUid === "b";
const T0 = segs[0].text;
const WRONG = "နှုတ်ကင်းရာသည်";
const AT = T0.indexOf(WRONG);

test("the second occurrence of a repeated phrase stays the second occurrence", () => {
  const second = T0.indexOf("လက်မိုးအထက်", 1);
  const s = sug(0, second, "လက်မိုးအထက်", "လက်အုပ်မိုး", { status: "accepted" });
  const index = indexSuggestions(segs, [s]);
  assert.equal(index.located.get(s.id)?.start, second);
  assert.ok(getAcceptedText(segs[0], index).startsWith("လက်မိုးအထက် လက်အုပ်မိုး"));
});

test("overlap verdicts: new, duplicate, own, alternative", () => {
  const first = sug(0, AT, WRONG, "လွတ်ကင်းရာသည်");
  const index = indexSuggestions(segs, [first]);
  const same = { segmentIndex: 0, start: AT, wrongText: WRONG, rightText: "လွတ်ကင်းရာသည်" };
  assert.equal(judgeEdit(segs, index, same, mineB).kind, "duplicate");
  // Narrower highlight, same resulting sentence.
  assert.equal(
    judgeEdit(segs, index, { ...same, wrongText: "နှုတ်", rightText: "လွတ်" }, mineB).kind,
    "duplicate"
  );
  assert.equal(judgeEdit(segs, index, { ...same, rightText: "ကင်း" }, mineB).kind, "alternative");
  assert.equal(judgeEdit(segs, index, { ...same, rightText: "ကင်း" }, mineA).kind, "own");
  assert.equal(judgeEdit(segs, index, { ...same, rightText: "ကင်း" }, mineA, first.id).kind, "new");
  assert.equal(
    judgeEdit(segs, index, { segmentIndex: 1, start: 0, wrongText: "ဆင်းရဲ", rightText: "က" }, mineB).kind,
    "new"
  );
});

test("withdrawn and rejected suggestions free the passage", () => {
  for (const status of ["withdrawn", "rejected"] as const) {
    const index = indexSuggestions(segs, [sug(0, AT, WRONG, "လွတ်ကင်းရာသည်", { status })]);
    assert.equal(
      judgeEdit(segs, index, { segmentIndex: 0, start: AT, wrongText: WRONG, rightText: "က" }, mineB).kind,
      "new"
    );
    assert.equal(buildRuns(T0, index.bySegment.get(0) ?? []).length, 1);
  }
});

test("overlapping suggestions render as one spot; touching neighbours stay separate", () => {
  const a = sug(0, AT, WRONG, "က");
  const b = sug(0, AT + 4, WRONG.slice(4) + " ငါး", "ခ");
  const c = sug(0, b.start + b.wrongText.length, "ဖြာ", "ဂ");
  const runs = buildRuns(T0, indexSuggestions(segs, [c, b, a]).bySegment.get(0) ?? []);
  const changes = runs.filter((r) => r.kind === "change");
  assert.deepEqual(changes.map((r) => r.items.length), [2, 1]);
  assert.equal(runs.map((r) => r.text).join(""), T0);
});

test("a suggestion follows its phrase after the transcript changed, or becomes stale", () => {
  const s = sug(0, AT, WRONG, "လွတ်ကင်းရာသည်");
  const shifted = parseBurmeseDraftSegments(RAW.replace("လက်မိုးအထက် လက်မိုးအထက်", "လက်မိုးအထက်"));
  const loc = indexSuggestions(shifted, [s]).located.get(s.id);
  assert.equal(shifted[0].text.slice(loc!.start, loc!.end), WRONG);

  const fixed = parseBurmeseDraftSegments(RAW.replace(WRONG, "လွတ်ကင်းရာသည်"));
  assert.deepEqual(indexSuggestions(fixed, [s]).stale.map((x) => x.id), [s.id]);
  // The same words elsewhere in the paragraph are NOT accepted as the same place.
  const other = parseBurmeseDraftSegments("[P001] အခြားစာကြောင်း " + WRONG + " ဖြစ်သည်");
  assert.equal(indexSuggestions(other, [s]).stale.length, 1);
});

test("typing in a paragraph produces small separate edits with exact source offsets", () => {
  const none = indexSuggestions(segs, []);
  assert.deepEqual(diffParagraph(segs[0], none, T0), []);
  const edited = T0.replace("လက်မိုး", "လက်").replace("နှုတ်", "လွတ်");
  const edits = diffParagraph(segs[0], none, edited);
  assert.equal(edits.length, 2);
  let out = T0;
  for (const e of [...edits].reverse()) {
    assert.equal(T0.slice(e.start, e.start + e.wrongText.length), e.wrongText);
    out = applyEdit(out, e);
  }
  assert.equal(out, edited);

  const insertion = diffParagraph(segs[1], none, segs[1].text + " ဘုရား");
  assert.equal(insertion.length, 1);
  assert.ok(insertion[0].wrongText.length > 0);
  assert.equal(applyEdit(segs[1].text, insertion[0]), segs[1].text + " ဘုရား");
});

test("paragraph edits map back to the source around accepted fixes", () => {
  const accepted = sug(0, 0, "လက်မိုးအထက် လက်မိုးအထက်", "လက်မိုးအထက်", { status: "accepted" });
  const index = indexSuggestions(segs, [accepted]);
  const shown = getAcceptedText(segs[0], index);
  const [after] = diffParagraph(segs[0], index, shown.replace("နှုတ်", "လွတ်"));
  assert.equal(T0.slice(after.start, after.start + after.wrongText.length), after.wrongText);
  assert.equal(applyEdit(T0, after), T0.replace("နှုတ်", "လွတ်"));

  // Changing an already corrected phrase targets the whole original phrase.
  const [again] = diffParagraph(segs[0], index, shown.replace("မိုး", "မြင့်"));
  assert.equal(again.start, 0);
  assert.equal(again.wrongText, accepted.wrongText);
  assert.equal(judgeEdit(segs, index, again, mineB).kind, "alternative");
});

test("random paragraph edits always reproduce what was typed", () => {
  let seed = 7;
  const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const none = indexSuggestions(segs, []);
  for (let round = 0; round < 300; round++) {
    const seg = segs[rand(2)];
    const clusters = splitClusters(seg.text);
    for (let k = 0; k <= rand(4); k++) {
      const at = rand(clusters.length);
      if (rand(2)) clusters.splice(at, 1 + rand(3));
      else clusters.splice(at, 0, ["က", "ဘု", "သည်"][rand(3)]);
    }
    const typed = clusters.join("").trim();
    let out = seg.text;
    for (const e of diffParagraph(seg, none, typed).reverse()) out = applyEdit(out, e);
    assert.equal(out, typed);
  }
});

test("selections never cut a Burmese syllable and drop surrounding spaces", () => {
  const text = "က ကျောင်း ဗုဒ္ဓ";
  assert.deepEqual(normalizeRange(text, 3, 5), { start: 2, end: 6 });
  assert.equal(normalizeRange(text, 1, 2), null);
  assert.ok(splitClusters("ဗုဒ္ဓ").includes("ဒ္ဓ"));
  assert.ok(looksLikeZawgyi("ေက်ာင္း\u1064"));
  assert.ok(!looksLikeZawgyi(RAW));
});

test("the same mistake elsewhere is offered only where nobody is working", () => {
  const edit = { segmentIndex: 0, start: AT, wrongText: WRONG, rightText: "လွတ်ကင်းရာသည်" };
  assert.deepEqual(findSamePhrase(segs, indexSuggestions(segs, []), edit).map((e) => e.segmentIndex), [1]);
  const taken = sug(1, segs[1].text.indexOf(WRONG), WRONG, "က");
  assert.equal(findSamePhrase(segs, indexSuggestions(segs, [taken]), edit).length, 0);
});

test("legacy browser-only suggestions are recovered without demo data", () => {
  const legacy = {
    suggestions: [
      { id: "demo-sug-1", source: "yogi", segmentIndex: 0, wrongText: WRONG, rightText: "က" },
      { id: "sug-1", source: "yogi", segmentIndex: 0, wrongText: WRONG, rightText: "က", author: "Yogi Demo", status: "accepted", createdAt: "2026-12-23T00:00:00Z" },
      { id: "sug-2", source: "auto_repeat", segmentIndex: 0, wrongText: WRONG, rightText: "က" },
      { id: "sug-3", source: "yogi", segmentIndex: 9, wrongText: WRONG, rightText: "က" },
      null,
    ],
  };
  const out = recoverLegacySuggestions(segs, legacy);
  assert.deepEqual(out.map((s) => [s.id, s.status, s.authorName, s.start]), [["sug-1", "pending", "Yogi", AT]]);
  assert.deepEqual(recoverLegacySuggestions(segs, null), []);
});

test("untrusted records are cleaned or refused", () => {
  assert.equal(sanitizeSuggestion({ id: "../x", wrongText: "a", rightText: "b" }), null);
  assert.equal(sanitizeSuggestion({ id: "x", wrongText: 5 }), null);
  const s = sanitizeSuggestion({ id: "x", wrongText: "a", rightText: "b", segmentIndex: 0, start: 0, status: "hack", errorType: 1, supporterUids: [1, "u"] });
  assert.equal(s?.status, "pending");
  assert.deepEqual(s?.supporterUids, ["u"]);
});

test("accepted training lines carry no names", () => {
  const line = buildAcceptedJsonl(
    [sug(0, AT, WRONG, "က", { status: "accepted", authorName: "Secret" }), sug(1, 0, "ဆင်း", "က")],
    { urlSlug: "x", itemTitle: "y", targetFilePath: "z" }
  );
  assert.equal(line.split("\n").length, 1);
  assert.ok(!line.includes("Secret"));
});

test("every real Burmese transcript round-trips byte for byte", () => {
  const root = path.resolve("public/assets");
  const files = (fs.readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith("_burm.txt"));
  assert.ok(files.length > 10);
  for (const file of files) {
    const raw = fs.readFileSync(path.join(root, file), "utf8");
    const parsed = parseBurmeseDraftSegments(raw);
    const seg = parsed[0];
    const lines = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");
    for (const s of parsed) assert.ok(lines[s.lineIndex].startsWith(s.text, s.bodyStart), `${file} ${s.id}`);
    assert.equal(splitClusters(seg.text).join(""), seg.text);
    const changed = replaceSegmentBodies(raw, parsed, new Map([[seg.index, "X"]]));
    assert.equal(replaceSegmentBodies(changed, parseBurmeseDraftSegments(changed), new Map([[0, seg.text]])), raw, file);
    assert.equal(getAcceptedTextByIndex(parsed, indexSuggestions(parsed, [])).size, 0);
  }
});

test("a signed-in import becomes unsent drafts once, keeping id and name", () => {
  const file = (id: string, status: SuggestionStatus) =>
    sanitizeSuggestion({
      id, status, segmentIndex: 0, start: 0, wrongText: "a", rightText: "b",
      authorUid: "device", authorName: "U Kelasa", supporterUids: ["x"],
    }) as TextSuggestion;
  const out = adoptImported(
    [file("new", "pending"), file("sent", "pending"), file("gone", "withdrawn")],
    new Set(["sent"])
  );
  assert.deepEqual(out.map((s) => s.id), ["new"]);
  assert.equal(out[0].authorUid, "");
  assert.equal(out[0].authorName, "U Kelasa");
  assert.deepEqual(out[0].supporterUids, []);
});
