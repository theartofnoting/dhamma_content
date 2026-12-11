import test from "node:test";
import assert from "node:assert/strict";
import {
  buildProofreadBranchName,
  computeEditableDocumentDiffs,
  computeRawTranscriptDiffs,
  isBootstrapProofreaderEmail,
  isOwnerEmail,
  isValidBurmeseTranscriptPath,
  normalizeEmailKey,
  parseBurmeseEditableDocument,
  serializeBurmeseEditableDocument,
} from "./burmeseProofread";

test("normalizeEmailKey matches Firestore Rules regex replacement deterministically", () => {
  assert.equal(normalizeEmailKey("Sayadaw.U.Nanda@gmail.com"), "sayadaw_u_nanda_gmail_com");
  assert.equal(normalizeEmailKey("Final.enlightenment@gmail.com"), "final_enlightenment_gmail_com");
  assert.equal(normalizeEmailKey("  theartofnoting@gmail.com "), "theartofnoting_gmail_com");
  assert.equal(isOwnerEmail("TheArtOfNoting@Gmail.com"), true);
  assert.equal(isOwnerEmail("other@gmail.com"), false);
  assert.equal(isBootstrapProofreaderEmail("Final.enlightenment@gmail.com"), true);
  assert.equal(isBootstrapProofreaderEmail("random@gmail.com"), false);
});

test("isValidBurmeseTranscriptPath strictly allows only discourse & practice *_burm.txt files", () => {
  assert.equal(
    isValidBurmeseTranscriptPath(
      "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_burm.txt"
    ),
    true
  );
  assert.equal(
    isValidBurmeseTranscriptPath(
      "public/assets/practice/Ang_Thu_Kha/001_Aloke_Pay_Tayar_4.3.2025_burm.txt"
    ),
    true
  );

  // Blocked paths (non-Burmese, traversal, audio, archive.json)
  assert.equal(
    isValidBurmeseTranscriptPath(
      "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_viet.txt"
    ),
    false
  );
  assert.equal(
    isValidBurmeseTranscriptPath("public/content/archive.json"),
    false
  );
  assert.equal(
    isValidBurmeseTranscriptPath(
      "public/assets/discourses/text/../../index_burm.txt"
    ),
    false
  );
  assert.equal(
    isValidBurmeseTranscriptPath(
      "public/assets/discourses/audio/Aung Thu Kha/3_burmese/001_burm.txt"
    ),
    false
  );
});

test("parseBurmeseEditableDocument + serializeBurmeseEditableDocument preserves timestamps and computes exact diffs", () => {
  const sample = `<!-- 001_Aloke_Pay_Tayar_4.3.2025_burm.txt -->
အမှတ်စဉ် ၀၀၁။ အလုပ်ပေးတရားတော်။

[00:00] နမော တဿ ဘဂဝတော အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ။

[00:45] ယနေ့ ဝိပဿနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။`;

  const doc = parseBurmeseEditableDocument(sample);
  assert.equal(doc.leadingComment, "<!-- 001_Aloke_Pay_Tayar_4.3.2025_burm.txt -->");
  assert.equal(doc.title, "အမှတ်စဉ် ၀၀၁။ အလုပ်ပေးတရားတော်။");
  assert.equal(doc.segments.length, 2);
  assert.equal(doc.segments[0].timestamp, "00:00");
  assert.equal(doc.segments[1].seconds, 45);
  assert.equal(computeEditableDocumentDiffs(doc).length, 0);

  // Edit segment 2
  const editedDoc = {
    ...doc,
    segments: doc.segments.map((s, idx) =>
      idx === 1 ? { ...s, text: "ယနေ့ ဝိပဿနာ ရှုမှတ်နည်း အကျဉ်းကို ဟောကြားပါမည်။" } : s
    ),
  };

  const diffs = computeEditableDocumentDiffs(editedDoc);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].timestamp, "00:45");

  const serialized = serializeBurmeseEditableDocument(editedDoc);
  assert.ok(serialized.includes("[00:00] နမော တဿ"));
  assert.ok(serialized.includes("[00:45] ယနေ့ ဝိပဿနာ ရှုမှတ်နည်း အကျဉ်းကို ဟောကြားပါမည်။"));

  const rawDiffs = computeRawTranscriptDiffs(sample, serialized);
  assert.equal(rawDiffs.length, 1);
  assert.equal(rawDiffs[0].label, "[00:45]");
});

test("buildProofreadBranchName creates clean safe GitHub branch names", () => {
  const branch = buildProofreadBranchName(
    "aung-thu-kha-tradition/3-001",
    Date.UTC(2026, 11, 10, 14, 30, 5)
  );
  assert.equal(branch, "proofread/burmese-aung-thu-kha-tradition-3-001-20261210143005");
});
