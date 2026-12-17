import assert from "node:assert/strict";
import test from "node:test";
import {
  auditWavChunk,
  buildPaliTermTtsSpec,
  buildStyleDirective,
  chunkParagraphsForTts,
  prepareTranscriptForTts,
  trimAndFadePcm,
} from "./geminiTts.ts";

function makeSyntheticToneWav(durationSec: number, sampleRate = 24000, amp = 8000): Buffer {
  const numSamples = Math.floor(durationSec * sampleRate);
  const pcm = Buffer.alloc(numSamples * 2);
  for (let i = 0; i < numSamples; i += 1) {
    const val = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * amp);
    pcm.writeInt16LE(val, i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

test("prepareTranscriptForTts strips cross-language title lines, Speaker prefixes, and upgrades Pāli diacritics", () => {
  const sampleEng = [
    "Title (English): Number 007. Ovada Katha. November 20, 2025.",
    "Title (Vietnamese): Số 007. Lời huấn thị Ovada Katha.",
    "",
    '[04:30] Speaker 1 In His final admonition (Pacchima Ovada), the Buddha cautioned: "Vayadhamma sankhara appamadena sampadetha"—strive on.',
    "[28:30] Speaker 1 Sadhu! Sadhu! Sadhu!",
  ].join("\n");

  const paras = prepareTranscriptForTts(sampleEng, "eng");
  assert.equal(paras.length, 3);
  assert.equal(paras[0], "Number 007. Ovāda Kathā. November 20, 2025.");
  assert.ok(!paras.some((p) => p.includes("Số 007")));
  assert.ok(!paras[1].includes("Speaker 1"));
  assert.ok(paras[1].includes("Pacchima Ovāda"));
  assert.ok(paras[1].includes("Vayadhammā saṅkhārā appamādena sampādetha"));
  assert.equal(paras[2], "Sādhu... Sādhu... Sādhu.");

  const folder1Sample = [
    "1.008. Homage to the Blessed One (Namo Tassa)",
    "[00:00] Namo tassa bhagavato arahato sammāsambuddhassa.",
    "[00:47] Respect to rūpa-nāma and khandha.",
  ].join("\n");
  const f1Paras = prepareTranscriptForTts(folder1Sample, "eng");
  assert.equal(f1Paras.length, 3);
  assert.ok(!f1Paras[1].includes("[00:00]"));
  assert.ok(!f1Paras[2].includes("[00:47]"));
  assert.ok(buildStyleDirective(f1Paras[1], "eng").includes("sam-mah-sam-bud-dhas-sa"));
});

test("buildStyleDirective injects Pāli phonetic hints matched to chunk terms in EN and VI", () => {
  const enStyle = buildStyleDirective(
    "When performing dāna, cetanā, muñca, and suta-paññā are vital.",
    "eng"
  );
  assert.ok(enStyle.includes("che-ta-nah"));
  assert.ok(enStyle.includes("mun-cha"));
  assert.ok(enStyle.includes("pan-nyah"));

  const viStyle = buildStyleDirective(
    "Thiếu sự Tinh tấn kiên trì (viriya), Tàm (hiri), và vòng luân hồi Saṃsāra.",
    "viet"
  );
  assert.ok(viStyle.includes("vi-ri-ya"));
  assert.ok(viStyle.includes("hi-ri"));
  assert.ok(viStyle.includes("Săm-sa-ra"));
  assert.ok(viStyle.includes("không đọc thành 'd/z'"));

  const samsaraEnStyle = buildStyleDirective(
    "Escaping the cycle of Saṃsāra through vipassanā.",
    "eng"
  );
  assert.ok(samsaraEnStyle.includes("sum-SAA-rah"));

  const preceptEnStyle = buildStyleDirective(
    'Buddhaṃ dhammañca saṅghañca vippasannena cetasā. Uccāsayana-mahāsayana veramaṇī sikkhāpadaṃ samādiyāmi. Tisaraṇena saha aṭṭhaṅga-samannāgataṃ.',
    "eng"
  );
  assert.ok(preceptEnStyle.includes("bood-dhum dhum-mun-cha"));
  assert.ok(preceptEnStyle.includes("oot-chah-sa-ya-na"));
  assert.ok(preceptEnStyle.includes("veh-ra-ma-nee"));
  assert.ok(preceptEnStyle.includes("sa-mah-di-yah-mi"));
  assert.ok(preceptEnStyle.includes("ut-thung-ga"));

  const folder4ViStyle = buildStyleDirective(
    "Tâm hộ kiếp Bhavaṅga-citta và Ngũ thủ uẩn Upādānakkhandha cùng Tứ Đại Thiên Vương Catulokapāla.",
    "viet"
  );
  assert.ok(folder4ViStyle.includes("ba văng ga"));
  assert.ok(folder4ViStyle.includes("u pa đa nắc khăn đa"));
  assert.ok(folder4ViStyle.includes("Bhavaṅga-citta"));

  const folder4EnStyle = buildStyleDirective(
    "When Bhavaṅga-citta gives way to Vīthi-citta, Upādānakkhandha and Papañca arise.",
    "eng"
  );
  assert.ok(folder4EnStyle.includes("bhah-VUNG-gah"));
  assert.ok(folder4EnStyle.includes("VEE-thee"));
  assert.ok(folder4EnStyle.includes("pah-PUN-chah"));
});

test("chunkParagraphsForTts packs paragraphs cleanly under maxChars without splitting paragraphs", () => {
  const chunks = chunkParagraphsForTts(
    ["Paragraph one.", "Paragraph two.", "Paragraph three is longer than twenty chars."],
    35
  );
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0], "Paragraph one.\n\nParagraph two.");
});

test("trimAndFadePcm and auditWavChunk accept valid speech WAV and reject silent WAV", () => {
  const validWav = makeSyntheticToneWav(2.0);
  const trimmed = trimAndFadePcm(validWav);
  assert.equal(trimmed.sampleRate, 24000);
  assert.ok(trimmed.pcm.length > 0);
  const passAudit = auditWavChunk(validWav, "Short test sentence.");
  assert.equal(passAudit.passed, true);

  const silentWav = makeSyntheticToneWav(2.0, 24000, 0);
  const failAudit = auditWavChunk(silentWav, "Short test sentence.");
  assert.equal(failAudit.passed, false);
});

test("buildPaliTermTtsSpec produces tailored prompts for pali, burm, eng, and viet", () => {
  const sample = {
    id: "satipatthana",
    pali: "Satipaṭṭhāna",
    burmese: "သတိပဋ္ဌာန်",
    phoneticEn: "sa-ti-pat-THAH-na",
    phoneticVi: "sa-ti-pát-tha-na",
    phoneticMy: "tha-ti-pa-htan",
    englishTerm: "Four Foundations of Mindfulness",
    vietnameseTerm: "Tứ Niệm Xứ",
  };

  const paliSpec = buildPaliTermTtsSpec(sample, "pali");
  assert.equal(paliSpec.languageCode, "en-US");
  assert.equal(paliSpec.text, "Satipaṭṭhāna.");
  assert.ok(paliSpec.style.includes("sa-ti-pat-THAH-na"));

  const burmSpec = buildPaliTermTtsSpec(sample, "burm");
  assert.equal(burmSpec.languageCode, "my-MM");
  assert.equal(burmSpec.text, "သတိပဋ္ဌာန်။");
  assert.ok(burmSpec.style.includes("tha-ti-pa-htan"));

  const engSpec = buildPaliTermTtsSpec(sample, "eng");
  assert.equal(engSpec.languageCode, "en-US");
  assert.equal(engSpec.text, "Four Foundations of Mindfulness.");

  const vietSpec = buildPaliTermTtsSpec(sample, "viet");
  assert.equal(vietSpec.languageCode, "vi-VN");
  assert.equal(vietSpec.text, "Tứ Niệm Xứ.");
});
