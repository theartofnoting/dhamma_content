import assert from "node:assert/strict";
import test from "node:test";
import {
  extractPaliTermsFromText,
  getPaliTermById,
  PALI_GLOSSARY,
  tokenizeTextWithPali,
} from "./paliGlossary";

test("tokenizeTextWithPali matches diacritic, ASCII, and Burmese variants accurately", () => {
  const segments = tokenizeTextWithPali(
    "Practicing Vipassanā through Satipatthana and ဝိပဿနာ leads to Nibbāna."
  );

  const matchedIds = segments
    .filter((s) => s.type === "pali")
    .map((s) => s.term.id);

  assert.deepEqual(matchedIds, [
    "vipassana",
    "satipatthana",
    "vipassana",
    "nibbana",
  ]);
});

test("tokenizeTextWithPali prefers longer compound terms over shorter sub-terms", () => {
  const segments = tokenizeTextWithPali(
    "Uprooting Sakkāya-diṭṭhi and Asmimāna while keeping Ājīvaṭṭhamaka-sīla."
  );

  const matchedIds = segments
    .filter((s) => s.type === "pali")
    .map((s) => s.term.id);

  assert.deepEqual(matchedIds, [
    "sakkaya-ditthi",
    "asmimana",
    "ajivatthamaka-sila",
  ]);
});

test("tokenizeTextWithPali does not match substrings inside regular English words", () => {
  const segments = tokenizeTextWithPali(
    "A resilient and silent manager handled the matter patiently."
  );

  const paliSegments = segments.filter((s) => s.type === "pali");
  assert.equal(paliSegments.length, 0);
});

test("extractPaliTermsFromText deduplicates terms while preserving first-appearance order", () => {
  const terms = extractPaliTermsFromText(
    "Anicca, Dukkha, Anattā. Observing anicca through Yoniso manasikāra and ဟိရိ ဩတ္တပ္ပ."
  );

  assert.deepEqual(
    terms.map((t) => t.id),
    ["anicca", "dukkha", "anatta", "yoniso-manasikara", "hiri", "ottappa"]
  );
  assert.ok(PALI_GLOSSARY.length >= 30);
});

test("all glossary terms provide 4-language pronunciation fields and id lookup", () => {
  for (const term of PALI_GLOSSARY) {
    assert.ok(term.pali.trim().length > 0, `Missing pali for ${term.id}`);
    assert.ok(term.burmese.trim().length > 0, `Missing burmese for ${term.id}`);
    assert.ok(term.phoneticMy.trim().length > 0, `Missing phoneticMy for ${term.id}`);
    assert.ok(term.englishTerm.trim().length > 0, `Missing englishTerm for ${term.id}`);
    assert.ok(term.vietnameseTerm.trim().length > 0, `Missing vietnameseTerm for ${term.id}`);
    assert.equal(getPaliTermById(term.id)?.id, term.id);
  }
  assert.equal(getPaliTermById("does-not-exist"), undefined);
});
