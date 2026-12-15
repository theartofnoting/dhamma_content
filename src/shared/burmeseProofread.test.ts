import test from "node:test";
import assert from "node:assert/strict";
import {
  applyBurmeseLivePatches,
  buildProofreadBranchName,
  computeEditableDocumentDiffs,
  computeRawTranscriptDiffs,
  extractContextSnippet,
  isBootstrapProofreaderEmail,
  isOwnerEmail,
  isValidBurmeseTranscriptPath,
  normalizeEmailKey,
  parseBurmeseEditableDocument,
  serializeBurmeseEditableDocument,
  sha256Hex,
  type BurmeseLivePatchRecord,
} from "./burmeseProofread";

test("normalizeEmailKey and SHA-256 identity checks work without hardcoded plaintext emails", () => {
  assert.equal(
    normalizeEmailKey("Sayadaw.U.Nanda@example.com"),
    "sayadaw_u_nanda_example_com"
  );
  assert.equal(
    normalizeEmailKey("  Editor.One@Example.com "),
    "editor_one_example_com"
  );
  // Standard FIPS 180-4 SHA-256 vector check
  assert.equal(
    sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  );
  // Unknown accounts are strictly rejected
  assert.equal(isOwnerEmail("other@example.com"), false);
  assert.equal(isOwnerEmail(""), false);
  assert.equal(isBootstrapProofreaderEmail("random@example.com"), false);
  assert.equal(isBootstrapProofreaderEmail(null), false);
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

test("applyBurmeseLivePatches overlays active Sayadaw highlight fixes live and ignores inactive patches", () => {
  const raw = `ဝိပသနာ ခေါင်းစဉ်

[00:00] ယနေ့ ဝိပသနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။

[00:45] သတိပဌာန် တရားတော်ကို ပွားများပါ။`;

  const patches: BurmeseLivePatchRecord[] = [
    {
      id: "patch_1",
      collection: "discourses",
      itemId: "d1",
      urlSlug: "aung-thu-kha-tradition/3-001",
      itemTitle: "001",
      targetFilePath:
        "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_burm.txt",
      segmentIndex: -1,
      timestamp: "",
      wrongText: "ဝိပသနာ",
      rightText: "ဝိပဿနာ",
      contextSnippet: "ဝိပသနာ ခေါင်းစဉ်",
      errorType: "pali_loanword",
      note: "",
      active: true,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: "patch_2",
      collection: "discourses",
      itemId: "d1",
      urlSlug: "aung-thu-kha-tradition/3-001",
      itemTitle: "001",
      targetFilePath:
        "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_burm.txt",
      segmentIndex: 0,
      timestamp: "00:00",
      wrongText: "ဝိပသနာ",
      rightText: "ဝိပဿနာ",
      contextSnippet: extractContextSnippet(
        "ယနေ့ ဝိပသနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။",
        "ဝိပသနာ"
      ),
      errorType: "pali_loanword",
      note: "",
      active: true,
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
    {
      id: "patch_3_inactive",
      collection: "discourses",
      itemId: "d1",
      urlSlug: "aung-thu-kha-tradition/3-001",
      itemTitle: "001",
      targetFilePath:
        "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_burm.txt",
      segmentIndex: 1,
      timestamp: "00:45",
      wrongText: "သတိပဌာန်",
      rightText: "သတိပဋ္ဌာန်",
      contextSnippet: "",
      errorType: "pali_loanword",
      note: "",
      active: false,
      createdAtMs: 3000,
      updatedAtMs: 3000,
    },
  ];

  const patched = applyBurmeseLivePatches(raw, patches);
  assert.ok(patched.includes("ဝိပဿနာ ခေါင်းစဉ်"));
  assert.ok(patched.includes("[00:00] ယနေ့ ဝိပဿနာ ရှုမှတ်နည်းကို ဟောကြားပါမည်။"));
  // Inactive patch must NOT be applied
  assert.ok(patched.includes("[00:45] သတိပဌာန် တရားတော်ကို ပွားများပါ။"));
});

test("buildProofreadBranchName creates clean safe GitHub branch names", () => {
  const branch = buildProofreadBranchName(
    "aung-thu-kha-tradition/3-001",
    Date.UTC(2026, 11, 10, 14, 30, 5)
  );
  assert.equal(branch, "proofread/burmese-aung-thu-kha-tradition-3-001-20261210143005");
});
