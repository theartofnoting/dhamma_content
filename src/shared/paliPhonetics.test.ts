import assert from "node:assert/strict";
import test from "node:test";
import { PALI_GLOSSARY } from "../data/paliGlossary.ts";
import {
  formatPaliViForBrowserSpeech,
  formatVietnameseForSpeech,
  paliIastToSinhala,
} from "./paliPhonetics.ts";

test("paliIastToSinhala accurately maps Theravāda Pāli terms with proper long ē/ō vs short e/o", () => {
  assert.equal(paliIastToSinhala("Satipaṭṭhāna"), "සතිපට්ඨාන");
  assert.equal(paliIastToSinhala("Vipassanā"), "විපස්සනා");
  assert.equal(paliIastToSinhala("Ovāda Kathā"), "ඕවාද කථා");
  assert.equal(paliIastToSinhala("Bhavaṅga-citta"), "භවංග චිත්ත");
  assert.equal(paliIastToSinhala("Saṃsāra"), "සංසාර");
  assert.equal(paliIastToSinhala("Papañca"), "පපඤ්ච");
  assert.equal(paliIastToSinhala("Upādānakkhandha"), "උපාදානක්ඛන්ධ");
  assert.equal(paliIastToSinhala("Uccheda-diṭṭhi"), "උච්ඡේද දිට්ඨි");
  assert.equal(paliIastToSinhala("Mettā"), "මෙත්තා");
  assert.equal(paliIastToSinhala("Upekkhā"), "උපෙක්ඛා");
  assert.equal(paliIastToSinhala("Lobha · Dosa · Moha"), "ලෝභ, දෝස, මෝහ");
});

test("paliIastToSinhala converts all 145 glossary terms into pure Sinhala script without leftover Latin", () => {
  for (const term of PALI_GLOSSARY) {
    const sinhala = paliIastToSinhala(term.pali);
    assert.ok(sinhala.length > 0, `Empty Sinhala conversion for ${term.id}`);
    assert.ok(
      !/[A-Za-zāīūṅñṭḍṇḷṃṁ]/.test(sinhala),
      `Leftover Latin character in ${term.id}: "${term.pali}" -> "${sinhala}"`
    );
  }
});

test("formatVietnameseForSpeech strips parenthesized Pāli and normalizes slashes cleanly", () => {
  assert.equal(
    formatVietnameseForSpeech("Tâm Hữu Phần / Tâm Hộ Kiếp (Bhavaṅga-citta)"),
    "Tâm Hữu Phần, Tâm Hộ Kiếp"
  );
  assert.equal(
    formatVietnameseForSpeech("Tội Ba-la-di (Pārājika)"),
    "Tội Ba-la-di"
  );
  assert.equal(formatVietnameseForSpeech("Tứ Niệm Xứ"), "Tứ Niệm Xứ");

  for (const term of PALI_GLOSSARY) {
    const spoken = formatVietnameseForSpeech(term.vietnameseTerm);
    assert.ok(spoken.length > 0, `Empty Vietnamese spoken text for ${term.id}`);
    assert.ok(
      !/[āīūṅñṭḍṇḷṃṁ]/i.test(spoken),
      `Pāli diacritic leaked into Vietnamese speech for ${term.id}: "${spoken}"`
    );
  }
});

test("formatPaliViForBrowserSpeech expands hyphens and middots into natural spoken syllables", () => {
  assert.equal(
    formatPaliViForBrowserSpeech("Sa-ti-pat-tha-na"),
    "Sa ti pat tha na"
  );
  assert.equal(
    formatPaliViForBrowserSpeech("Lô-ba · Đô-sa · Mô-ha"),
    "Lô ba, Đô sa, Mô ha"
  );
});
