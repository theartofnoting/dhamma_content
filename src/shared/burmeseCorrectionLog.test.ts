import test from "node:test";
import assert from "node:assert/strict";
import type { BurmeseRevisionRecord } from "../services/proofreadStore";
import type { BurmeseLivePatchRecord } from "./burmeseProofread";
import {
  buildBurmeseCorrectionEntries,
  buildCombinedBurmeseCorrectionEntries,
  buildGeminiBurmeseCorrectionGuideMarkdown,
  consolidateRevisionsForBatchPr,
  extractMinimalPhraseChange,
  extractRecurringMistakePatterns,
  mergeBurmeseCorrectionsJsonl,
  parseBurmeseCorrectionsJsonl,
} from "./burmeseCorrectionLog";

function makeRevision(
  overrides: Partial<BurmeseRevisionRecord>
): BurmeseRevisionRecord {
  return {
    id: "rev_1",
    collection: "discourses",
    itemId: "d1",
    urlSlug: "aung-thu-kha-tradition/3-001",
    itemTitle: "001. Ovada Katha",
    targetFilePath:
      "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_burm.txt",
    originalText:
      "ခေါင်းစဉ်\n\n[00:00] ဝိပသနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။\n\n[00:45] သတိပဌာန် တရားတော်။",
    proposedText:
      "ခေါင်းစဉ်\n\n[00:00] ဝိပဿနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။\n\n[00:45] သတိပဋ္ဌာန် တရားတော်။",
    changedSegmentCount: 2,
    proofreaderNote: "Fixed Pali spelling for Vipassana and Satipatthana",
    authorUid: "uid_editor_sample",
    authorEmail: "editor@example.com",
    authorName: "Sayadaw",
    status: "pending",
    prUrl: "",
    prBranch: "",
    prNumber: 0,
    reviewerNote: "",
    createdAtMs: 1733800000000,
    updatedAtMs: 1733800000000,
    ...overrides,
  };
}

test("extractMinimalPhraseChange isolates Burmese/Pali spelling corrections cleanly", () => {
  const pair = extractMinimalPhraseChange(
    "ယနေ့ ဝိပသနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။",
    "ယနေ့ ဝိပဿနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။"
  );
  assert.ok(pair);
  assert.equal(pair.misheard, "ဝိပသနာ");
  assert.equal(pair.corrected, "ဝိပဿနာ");
});

test("buildBurmeseCorrectionEntries + mergeBurmeseCorrectionsJsonl strips PII and deduplicates history", () => {
  const rev1 = makeRevision({ id: "rev_1" });
  const rev2 = makeRevision({
    id: "rev_2",
    urlSlug: "aung-thu-kha-tradition/3-002",
    itemTitle: "002. Ovada Katha",
    targetFilePath:
      "public/assets/discourses/text/Aung Thu Kha/002_Ovada_Katha_22.9.2024_burm.txt",
    originalText: "ခေါင်းစဉ်\n\n[01:10] ဝိပသနာ တရား။",
    proposedText: "ခေါင်းစဉ်\n\n[01:10] ဝိပဿနာ တရား။",
    changedSegmentCount: 1,
  });
  const rejected = makeRevision({ id: "rev_rej", status: "rejected" });

  const entries = buildBurmeseCorrectionEntries([rev1, rev2, rejected]);
  assert.equal(entries.length, 3);

  const patterns = extractRecurringMistakePatterns(entries);
  assert.equal(patterns[0].misheard, "ဝိပသနာ");
  assert.equal(patterns[0].corrected, "ဝိပဿနာ");
  assert.equal(patterns[0].count, 2);

  const jsonl = mergeBurmeseCorrectionsJsonl(null, entries);
  assert.ok(!jsonl.includes("editor@example.com"), "JSONL must never contain author email PII");
  assert.ok(!jsonl.includes("uid_editor_sample"), "JSONL must never contain author UID PII");

  const mergedAgain = mergeBurmeseCorrectionsJsonl(jsonl, entries);
  assert.equal(mergedAgain.trim().split("\n").length, 3);

  const parsedBack = parseBurmeseCorrectionsJsonl(mergedAgain);
  assert.equal(parsedBack.length, 3);

  const md = buildGeminiBurmeseCorrectionGuideMarkdown(parsedBack, "2026-12-15");
  assert.ok(md.includes("| ဝိပသနာ | ဝိပဿနာ | `spelling` | 2 |"));
  assert.ok(md.includes("Wrong (AI draft)"));
  assert.ok(md.includes("Correct (Verified)"));
});

test("buildCombinedBurmeseCorrectionEntries merges live highlight patches with errorType and context", () => {
  const livePatch: BurmeseLivePatchRecord = {
    id: "patch_abc",
    collection: "discourses",
    itemId: "d5",
    urlSlug: "aung-thu-kha-tradition/3-005",
    itemTitle: "005. Ovada Katha",
    targetFilePath:
      "public/assets/discourses/text/Aung Thu Kha/005_Ovada_Katha_25.9.2024_burm.txt",
    segmentIndex: 3,
    timestamp: "00:50",
    wrongText: "သင်္ခါယ",
    rightText: "သင်္ခါရ",
    contextSnippet: "ဝယဓမ္မာ သင်္ခါရာ အပ္ပမာဒေန သမ္ပာဒေထ။",
    errorType: "homophone",
    note: "Burmese spoken ရ sounds like ယ",
    active: true,
    createdAtMs: 1733800000000,
    updatedAtMs: 1733800000000,
  };

  const combined = buildCombinedBurmeseCorrectionEntries([], [livePatch]);
  assert.equal(combined.length, 1);
  assert.equal(combined[0].errorType, "homophone");
  assert.equal(combined[0].phraseChange?.misheard, "သင်္ခါယ");
  assert.equal(combined[0].phraseChange?.corrected, "သင်္ခါရ");

  const md = buildGeminiBurmeseCorrectionGuideMarkdown(combined, "2026-12-15");
  assert.ok(md.includes("| သင်္ခါယ | သင်္ခါရ | `homophone` | 1 |"));
  assert.ok(md.includes("Context:"));
  assert.ok(md.includes("## 2. Mandatory Burmese → English & Vietnamese Translation Rules"));
  assert.ok(md.includes("## 3. Mandatory Pāli & Burmese Pronunciation Rules (Flashcards & TTS)"));
});

test("consolidateRevisionsForBatchPr merges multiple edits to the same file using newest proposed text", () => {
  const older = makeRevision({
    id: "rev_old",
    proposedText: "ခေါင်းစဉ်\n\n[00:00] First pass edit",
    changedSegmentCount: 1,
    createdAtMs: 1000,
  });
  const newer = makeRevision({
    id: "rev_new",
    proposedText: "ခေါင်းစဉ်\n\n[00:00] Final pass edit",
    changedSegmentCount: 3,
    createdAtMs: 2000,
    authorName: "Yogi A",
  });
  const otherFile = makeRevision({
    id: "rev_other",
    targetFilePath:
      "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_burm.txt",
    urlSlug: "aung-thu-kha-tradition/001",
    itemTitle: "001. Aloke Pay Tayar",
    createdAtMs: 1500,
  });

  const batch = consolidateRevisionsForBatchPr([newer, older, otherFile]);
  assert.equal(batch.length, 2);
  const firstFile = batch.find((b) => b.revisionIds.includes("rev_new"));
  assert.ok(firstFile);
  assert.equal(firstFile.proposedText, "ခေါင်းစဉ်\n\n[00:00] Final pass edit");
  assert.deepEqual(firstFile.revisionIds, ["rev_old", "rev_new"]);
  assert.equal(firstFile.totalChangedSegments, 4);
  assert.deepEqual(firstFile.authors, ["Sayadaw", "Yogi A"]);
});

test("consolidateRevisionsForBatchPr keeps every editor's changes and refuses to pick a winner", () => {
  const originalText = "[00:00] က\n\n[00:10] ခ";
  const first = makeRevision({ id: "a", authorUid: "u1", originalText, proposedText: "[00:00] ကာ\n\n[00:10] ခ", createdAtMs: 1 });
  const second = makeRevision({ id: "b", authorUid: "u2", originalText, proposedText: "[00:00] က\n\n[00:10] ခါ", createdAtMs: 2 });
  assert.equal(
    consolidateRevisionsForBatchPr([first, second])[0].proposedText,
    "[00:00] ကာ\n\n[00:10] ခါ"
  );
  const clash = makeRevision({ id: "c", authorUid: "u3", originalText, proposedText: "[00:00] ကိ\n\n[00:10] ခ", createdAtMs: 3 });
  assert.throws(() => consolidateRevisionsForBatchPr([first, second, clash]), /line 1/);
});


test("polarity reference survives JSONL and is never a correction pattern or verified few-shot", () => {
  const ref = {"date":"2027-01-02","collection":"discourses","urlSlug":"","itemTitle":"Generic Burmese polarity reference","targetFilePath":"","kind":"segment","timestamp":null,"before":"မြဲတယ်","after":"မမြဲဘူး","phraseChange":null,"errorType":"missing_phrase","referenceOnly":true,"note":"REFERENCE ONLY — polarity contrast, not a substitution. မြဲတယ် (affirmative): stable/permanent or lasts; VI: bền vững/thường tồn depending on context. မမြဲဘူး (negation မ…ဘူး): impermanent/not permanent or does not last; VI: vô thường/không bền lâu depending on context. ASR may omit initial မ; inspect both polarity markers, surrounding grammar and independently scoped audio evidence. If unclear, mark UNCERTAIN; do not add/delete negation or automatically replace either valid form. Local machine corroboration is not human acoustic verification."};
  const entries = parseBurmeseCorrectionsJsonl(JSON.stringify(ref) + "\n");
  assert.equal(entries.length, 1);
  assert.equal(entries[0].referenceOnly, true);
  assert.equal(entries[0].phraseChange, null);
  assert.deepEqual(extractRecurringMistakePatterns(entries), []);
  const saved = mergeBurmeseCorrectionsJsonl(null, entries);
  assert.equal(parseBurmeseCorrectionsJsonl(saved)[0].referenceOnly, true);
  assert.equal(JSON.parse(saved.trim()).phraseChange, null);
  const md = buildGeminiBurmeseCorrectionGuideMarkdown(entries, "2027-01-02");
  assert.ok(md.includes("Context-sensitive lexical references (not substitutions)"));
  assert.ok(md.includes("မြဲတယ်") && md.includes("မမြဲဘူး"));
  assert.ok(md.includes("UNCERTAIN") && md.includes("do not add/delete negation"));
  assert.ok(!md.includes("Wrong (AI draft)") && !md.includes("Correct (Verified)"));
  assert.ok(md.includes("Total verified corrections captured: **0**"));
});
