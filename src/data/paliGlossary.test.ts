import assert from "node:assert/strict";
import test from "node:test";
import {
  extractPaliTermsFromText,
  getPaliTermById,
  PALI_GLOSSARY,
  tokenizeTextWithPali,
} from "./paliGlossary";
import { formatPhoneticForBrowserSpeech } from "../utils/paliSpeech";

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

test("all glossary terms provide clean 4-language pronunciation fields and id lookup", () => {
  const nonLatinLeakRegex = /[\u0600-\u06FF\u0E00-\u0E7F\u1000-\u109F\u0400-\u04FF]/;

  for (const term of PALI_GLOSSARY) {
    assert.ok(term.pali.trim().length > 0, `Missing pali for ${term.id}`);
    assert.ok(term.burmese.trim().length > 0, `Missing burmese for ${term.id}`);
    assert.ok(term.phoneticEn.trim().length > 0, `Missing phoneticEn for ${term.id}`);
    assert.ok(term.phoneticVi.trim().length > 0, `Missing phoneticVi for ${term.id}`);
    assert.ok(term.phoneticMy.trim().length > 0, `Missing phoneticMy for ${term.id}`);
    assert.ok(term.englishTerm.trim().length > 0, `Missing englishTerm for ${term.id}`);
    assert.ok(term.vietnameseTerm.trim().length > 0, `Missing vietnameseTerm for ${term.id}`);

    // Pronunciation hygiene: zero Arabic/Persian/Thai/Myanmar/Cyrillic script leaks
    assert.ok(
      !nonLatinLeakRegex.test(term.phoneticEn),
      `Non-Latin script leak in phoneticEn for ${term.id}: ${term.phoneticEn}`
    );
    assert.ok(
      !nonLatinLeakRegex.test(term.phoneticMy),
      `Non-Latin script leak in phoneticMy for ${term.id}: ${term.phoneticMy}`
    );
    assert.ok(
      !nonLatinLeakRegex.test(term.phoneticVi),
      `Non-Latin script leak in phoneticVi for ${term.id}: ${term.phoneticVi}`
    );
    assert.equal(getPaliTermById(term.id)?.id, term.id);
  }

  const samsara = getPaliTermById("samsara");
  assert.ok(samsara, "Expected samsara term in glossary");
  assert.equal(samsara.phoneticEn, "sum-SAA-rah");
  assert.equal(samsara.phoneticVi, "Săm-sa-ra");
  assert.equal(samsara.phoneticMy, "thun-dha-ya");

  // Browser Web Speech fallback avoids English spelling traps (e.g. "than" -> "thun", "sahng" -> "sum")
  assert.equal(formatPhoneticForBrowserSpeech("sum-SAA-rah", "pali"), "sum sah rah");
  assert.equal(formatPhoneticForBrowserSpeech("thun-dha-ya", "burm"), "thun dha ya");
  assert.equal(formatPhoneticForBrowserSpeech("than-tha-ya", "burm"), "thun tha ya");

  assert.equal(getPaliTermById("does-not-exist"), undefined);
});
