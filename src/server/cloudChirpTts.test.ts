import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  breakOverlongSentences,
  evaluateChirpChunkDuration,
  expandVietnameseAbbreviationsForTts,
  extractEnglishPaliPronunciations,
  extractPcmFromWav,
  findExistingExternalAudioInArchiveJson,
  isNeural2OrWavenetVoice,
  paliToIpa,
  paliWordToNeural2Ipa,
  prepareEnglishTextForChirp,
  prepareVietnameseSsmlForNeural2,
  prepareVietnameseTextForChirp,
  renderVietnameseNeural2SsmlChunk,
  resolveDiscourseRecordIdFromAudioPath,
  sanitizeEllipsesForChirp,
  splitIntoParagraphChunks,
  wrapPcmAsWav,
} from "./cloudChirpTts.ts";

test("paliToIpa produces authentic Theravada Pali IPA (c=tʃ, stops t/d/p without θ/ð/f)", () => {
  assert.equal(paliToIpa("citta"), "tʃɪt.tʌ");
  assert.equal(paliToIpa("Dhamma"), "dʌm.mʌ");
  assert.equal(paliToIpa("Nibbāna"), "nɪb.bɑː.nʌ");
  assert.equal(paliToIpa("bhavaṅga"), "bʌ.vʌŋ.ɡʌ");
  assert.equal(paliToIpa("paṭhavī"), "pʌ.tʌ.viː");
  // Compound hyphenated Pāli term
  assert.equal(paliToIpa("bhavaṅga-citta"), "bʌ.vʌŋ.ɡʌ tʃɪt.tʌ");
  // Rule-based diacritic term not in curated override
  const veth = paliToIpa("Vetaraṇī");
  assert.ok(veth.includes("t") && veth.includes("ɹ") && veth.includes("iː"), `unexpected IPA: ${veth}`);
  // Aspirated ph must be p (never English f)
  const phala = paliToIpa("Vehapphalā");
  assert.ok(phala.includes("pp") && !phala.includes("f"), `unexpected IPA: ${phala}`);
});

test("prepareVietnameseTextForChirp maps diacritic, hyphenated, and ASCII Pali terms cleanly", () => {
  const sample =
    "4.004. [00:12] Tâm hữu phần (bhavaṅga-citta) nương vào hadaya-vatthu trong trạng thái hôn mê (coma) — giống như tâm sở (cetasika) và tâm tử (cuti-citta), hay tiếng Miến gọi là ma-thi-seit.";
  const prepared = prepareVietnameseTextForChirp(sample);

  assert.ok(!prepared.includes("[00:12]"), "timestamps must be stripped");
  assert.ok(!prepared.startsWith("4.004."), "leading catalog number must be stripped");
  assert.ok(!/\bcoma\b/i.test(prepared), "redundant English (coma) gloss should be removed");
  assert.ok(prepared.includes("ba văng ga chít ta"), `expected bhavaṅga-citta reading, got: ${prepared}`);
  assert.ok(prepared.includes("ha đa ya vát thu"), `expected hadaya-vatthu reading, got: ${prepared}`);
  assert.ok(prepared.includes("chê ta si ca"), `expected cetasika reading, got: ${prepared}`);
  assert.ok(prepared.includes("chu ti chít ta"), `expected cuti-citta reading, got: ${prepared}`);
  assert.ok(prepared.includes("ma thi xết"), `expected ma-thi-seit reading, got: ${prepared}`);
  // Must NOT corrupt ordinary Vietnamese words
  assert.ok(prepared.includes("Tâm hữu phần"), "ordinary Vietnamese prose must stay intact");
});

test("prepareVietnameseTextForChirp preserves every parenthetical Pali gloss and lowercases mid-sentence initials", () => {
  const sample =
    "[00:00] Luân hồi (saṃsāra) và Giáo pháp (Sāsana). Bố thí (dāna), trì giới (sīla) và thiền chỉ (samatha).";
  const prepared = prepareVietnameseTextForChirp(sample);

  assert.ok(prepared.includes(", săm sa ra,"), `expected lowercased saṃsāra gloss, got: ${prepared}`);
  assert.ok(prepared.includes(", sa sa na."), `expected lowercased Sāsana gloss, got: ${prepared}`);
  assert.ok(prepared.includes(", đa na,"), `expected dāna gloss, got: ${prepared}`);
  assert.ok(prepared.includes(", si la,"), `expected lowercased sīla gloss, got: ${prepared}`);
  assert.ok(prepared.includes(", sa ma tha."), `expected lowercased samatha gloss, got: ${prepared}`);
});

test("prepareVietnameseSsmlForNeural2 wraps every Pali R-word in colon-free IPA <phoneme> tags without touching Vietnamese words", () => {
  assert.equal(isNeural2OrWavenetVoice("vi-VN-Neural2-D"), true);
  assert.equal(isNeural2OrWavenetVoice("vi-VN-Chirp3-HD-Charon"), false);

  assert.deepEqual(paliWordToNeural2Ipa("arahato"), { asciiLabel: "arahato", ipa: "arahato" });
  assert.deepEqual(paliWordToNeural2Ipa("Arahant"), { asciiLabel: "arahan", ipa: "arahan" });
  for (const form of ["Arahants", "Arahanta", "Arahantā", "Arahat"]) {
    const prepared = prepareVietnameseSsmlForNeural2(`Ngài là ${form} rồi.`);
    const { ssml } = renderVietnameseNeural2SsmlChunk(prepared.tokenizedText, prepared.placeholders);
    assert.ok(ssml.includes('<phoneme alphabet="ipa" ph="arahan">arahan</phoneme>'), `${form}: ${ssml}`);
  }
  assert.deepEqual(paliWordToNeural2Ipa("saṃsāra"), { asciiLabel: "samsara", ipa: "samsara" });
  assert.deepEqual(paliWordToNeural2Ipa("rūpa"), { asciiLabel: "rupa", ipa: "rupa" });

  const sample =
    "[00:00] Luân hồi (saṃsāra), bậc Ứng Cúng (arahato), sắc pháp (rūpa), xúc trần (phoṭṭhabba-ārammaṇa), cakkhudvāra, và Sabbarasaṃ dhammaraso. Rồi người ta làm bố thí (dāna).";
  const prep = prepareVietnameseSsmlForNeural2(sample);
  const renderedChirp = renderVietnameseNeural2SsmlChunk(prep.tokenizedText, prep.placeholders);
  const renderedNeural2 = renderVietnameseNeural2SsmlChunk(prep.tokenizedText, prep.placeholders, {
    insertBreak: true,
  });

  assert.ok(renderedChirp.ssml.startsWith("<speak>") && renderedChirp.ssml.endsWith("</speak>"));
  assert.ok(!renderedChirp.ssml.includes("<break"), "Chirp 3: HD SSML must never include <break> tags");
  assert.ok(renderedNeural2.ssml.includes('<break time="110ms"/>'), "Neural2 SSML supports <break>");
  assert.ok(renderedChirp.ssml.includes('<phoneme alphabet="ipa" ph="samsara">samsara</phoneme>'), renderedChirp.ssml);
  assert.ok(renderedChirp.ssml.includes('<phoneme alphabet="ipa" ph="arahato">arahato</phoneme>'), renderedChirp.ssml);
  assert.ok(renderedChirp.ssml.includes('<phoneme alphabet="ipa" ph="rupa">rupa</phoneme>'), renderedChirp.ssml);
  assert.ok(renderedChirp.ssml.includes('<phoneme alphabet="ipa" ph="arammana">arammana</phoneme>'), renderedChirp.ssml);
  assert.ok(renderedChirp.ssml.includes('chắc khu đờ <phoneme alphabet="ipa" ph="vara">vara</phoneme>'), renderedChirp.ssml);
  assert.ok(renderedChirp.ssml.includes('sắp ba <phoneme alphabet="ipa" ph="rasam">rasam</phoneme>'), renderedChirp.ssml);
  assert.ok(renderedChirp.ssml.includes('đăm ma <phoneme alphabet="ipa" ph="raso">raso</phoneme>'), renderedChirp.ssml);
  // Non-R Pāli gloss stays pure Vietnamese phonetic & ordinary Vietnamese 'Rồi' stays untouched
  assert.ok(renderedChirp.ssml.includes(", đa na."), renderedChirp.ssml);
  assert.ok(renderedChirp.ssml.includes("Rồi người ta"), renderedChirp.ssml);
  // Zero length colons inside <phoneme> (which cause skips)
  assert.ok(!renderedChirp.ssml.includes("ː"), renderedChirp.ssml);
});

test("prepareEnglishTextForChirp extracts Pali IPA pronunciations and strips timestamps", () => {
  const sample =
    "4.001. [01:05] Today we study vītikkama-kilesa, pariyuṭṭhāna-kilesa, cetasika, and Nibbāna in Theravāda Vipassanā.";
  const { text, pronunciations } = prepareEnglishTextForChirp(sample);

  assert.ok(!text.includes("[01:05]"));
  assert.ok(!text.startsWith("4.001."));
  const phrases = new Set(pronunciations.map((p) => p.phrase.toLowerCase()));
  assert.ok(phrases.has("vītikkama"), "Pali component vītikkama should be extracted");
  assert.ok(phrases.has("kilesa"), "Pali component kilesa should be extracted");
  assert.ok(phrases.has("cetasika"), "ASCII Pali term should be extracted");
  assert.ok(phrases.has("nibbāna"), "diacritic Pali term should be extracted");
  assert.ok(phrases.has("vipassanā"), "Vipassanā should be extracted");
  for (const p of pronunciations) {
    assert.equal(p.phoneticEncoding, "PHONETIC_ENCODING_IPA");
    assert.ok(p.pronunciation.length > 0);
  }
});

test("extractEnglishPaliPronunciations splits English-prefix hyphenated compounds like first-jhāna", () => {
  const entries = extractEnglishPaliPronunciations(
    "The first-jhāna Brahmā planes and Avīci Hell."
  );
  const phrases = new Set(entries.map((e) => e.phrase.toLowerCase()));
  assert.ok(!phrases.has("first-jhāna"), "should not register English prefix in IPA phrase");
  assert.ok(phrases.has("jhāna"), "should register Pāli jhāna");
  assert.ok(phrases.has("brahmā"));
  assert.ok(phrases.has("avīci"));
});

test("splitIntoParagraphChunks preserves paragraph breaks and respects UTF-8 byte budget", () => {
  const p1 = "First sentence of paragraph one. Second sentence of paragraph one.";
  const p2 = "Paragraph two has a calm storytelling pause after paragraph one.";
  const chunks = splitIntoParagraphChunks(`${p1}\n\n${p2}`, 60);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].isParagraphEnd, false);
  assert.equal(chunks[1].isParagraphEnd, true);
  assert.equal(chunks[2].isParagraphEnd, true);
  for (const c of chunks) {
    assert.ok(Buffer.byteLength(c.text, "utf8") <= 90);
  }
});

test("wrapPcmAsWav and extractPcmFromWav round-trip raw PCM cleanly", () => {
  const pcm = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]);
  const wav = wrapPcmAsWav(pcm, 24000, 1, 16);
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  const extracted = extractPcmFromWav(wav);
  assert.deepEqual(extracted, pcm);
});

test("mandatory pre-flight guard detects existing archive.json externalAudioUrls", () => {
  assert.equal(
    resolveDiscourseRecordIdFromAudioPath(
      "public/assets/discourses/audio/Aung Thu Kha/2_viet/2.010_Naya_Katha_21.5.2026_viet.mp3"
    ),
    "Aung Thu Kha::Aung Thu Kha::2.010"
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "chirp-preflight-"));
  const archiveJson = path.join(tmpDir, "archive.json");
  fs.writeFileSync(
    archiveJson,
    JSON.stringify({
      discourseMeta: {
        "Aung Thu Kha::Aung Thu Kha::2.010": {
          externalAudioUrls: {
            viet: "https://archive.org/download/vipassana-bhavana-discourses/2.010_Naya_Katha_21.5.2026_viet.mp3",
          },
        },
      },
    }),
    "utf8"
  );
  try {
    assert.equal(
      findExistingExternalAudioInArchiveJson({
        archiveJsonPath: archiveJson,
        repoRelAudioPath:
          "public/assets/discourses/audio/Aung Thu Kha/2_viet/2.010_Naya_Katha_21.5.2026_viet.mp3",
        lang: "viet",
      }),
      "https://archive.org/download/vipassana-bhavana-discourses/2.010_Naya_Katha_21.5.2026_viet.mp3"
    );
    assert.equal(
      findExistingExternalAudioInArchiveJson({
        archiveJsonPath: archiveJson,
        repoRelAudioPath:
          "public/assets/discourses/audio/Aung Thu Kha/2_eng/2.010_Naya_Katha_21.5.2026_eng.mp3",
        lang: "eng",
      }),
      null
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("breakOverlongSentences splits long semicolon/comma sentences safely under Chirp 3: HD byte ceiling", () => {
  const longSentence =
    "Tóm lại mười sáu ý nghĩa của Tứ Diệu Đế: Khổ Đế gồm bốn nghĩa luôn bức bách hành hạ chúng sanh, luôn bị các duyên tạo tác biến hoại, luôn thiêu đốt phiền não, và luôn biến đổi vô thường; Tập Đế gồm bốn nghĩa thu gom nhân khổ, làm nguyên nhân sanh khởi, trói buộc luân hồi, và gây chướng ngại giải thoát; Diệt Đế gồm bốn nghĩa xuất ly vòng sanh tử, viễn ly mọi phiền não, vô vi bất sanh bất diệt, và bất tử an lạc tuyệt đối; Đạo Đế gồm bốn nghĩa dẫn đường ra khỏi khổ, là nhân chân chánh, thấy rõ thực tướng, và làm chủ đạo quả.";
  assert.ok(Buffer.byteLength(longSentence, "utf8") > 600);
  const broken = breakOverlongSentences(longSentence, 420);
  const parts = broken.split(/(?<=[.!?…])\s+/);
  assert.ok(parts.length >= 2);
  for (const part of parts) {
    assert.ok(
      Buffer.byteLength(part, "utf8") <= 420,
      `Expected sentence <= 420 bytes, got ${Buffer.byteLength(part, "utf8")}: ${part}`
    );
  }
});

test("sanitizeEllipsesForChirp eliminates all leading, trailing, continuation, and mid-sentence ellipses (ADR-018)", () => {
  const input = [
    "[02:55] nếu là ánh sáng thì chỉ còn ánh sáng ấy, và...",
    "[03:01] ...khi tâm an trú vững chắc tại đó, ấy gọi là an chỉ định.",
    "[04:20] ...thì còn có bốn bậc thiền vô sắc.",
    "[05:50] sơ thiền... à, xin lỗi, thiền chỉ.",
    "[07:10] Tướng vô thường là trạng thái không bền vững…",
  ].join("\n\n");

  const viPrepared = prepareVietnameseTextForChirp(input);
  assert.ok(!/\.{2,}|…/.test(viPrepared), `Found leftover ellipsis in VI: ${viPrepared}`);
  assert.ok(
    viPrepared.includes("ánh sáng ấy, và khi tâm an trú vững chắc tại đó"),
    `Expected seamless join across continuation ellipsis, got: ${viPrepared}`
  );
  assert.ok(
    viPrepared.includes("thì còn có bốn bậc thiền vô sắc."),
    `Expected clean leading-ellipsis removal, got: ${viPrepared}`
  );
  assert.ok(
    viPrepared.includes("sơ thiền, à, xin lỗi, thiền chỉ."),
    `Expected mid-sentence ellipsis -> comma, got: ${viPrepared}`
  );
  assert.ok(
    viPrepared.includes("không bền vững."),
    `Expected trailing Unicode ellipsis -> period, got: ${viPrepared}`
  );

  // Also verify English pipeline strips all ellipses cleanly
  const enInput =
    "Only light remains, and...\n\n...when the mind settles firmly there, it is appanā.\n\n...and four formless jhānas…";
  const { text: enPrepared } = prepareEnglishTextForChirp(enInput);
  assert.ok(!/\.{2,}|…/.test(enPrepared), `Found leftover ellipsis in EN: ${enPrepared}`);
  assert.ok(enPrepared.includes("and when the mind settles firmly there"));

  // Direct helper edge case: opening quote followed by ellipsis
  const quoted = sanitizeEllipsesForChirp('"...khi tâm lắng xuống..."');
  assert.ok(!/\.{2,}|…/.test(quoted), `Quoted ellipsis remained: ${quoted}`);
});

test("evaluateChirpChunkDuration flags hallucination babbling loops and truncated chunks (ADR-018)", () => {
  const bytesPerSec = 24000 * 2; // 24 kHz mono 16-bit PCM

  // Normal chunk: 420 chars taking ~29s at rate 0.93 -> ok
  const okCheck = evaluateChirpChunkDuration({
    charCount: 420,
    pcmByteLength: 29 * bytesPerSec,
    speakingRate: 0.93,
  });
  assert.equal(okCheck.isAnomalous, false);
  assert.equal(okCheck.reason, "ok");

  // Hallucination loop (like 2.005_viet chunk 10: 423 chars taking 52s with +23s gibberish) -> flagged
  const longCheck = evaluateChirpChunkDuration({
    charCount: 423,
    pcmByteLength: 52 * bytesPerSec,
    speakingRate: 0.93,
  });
  assert.equal(longCheck.isAnomalous, true);
  assert.equal(longCheck.reason, "too_long_hallucination");

  // Truncated/silent chunk: 300 chars taking only 2s -> flagged
  const shortCheck = evaluateChirpChunkDuration({
    charCount: 300,
    pcmByteLength: 2 * bytesPerSec,
    speakingRate: 0.93,
  });
  assert.equal(shortCheck.isAnomalous, true);
  assert.equal(shortCheck.reason, "too_short_truncated");
});

test("prepareVietnameseSsmlForNeural2 and prepareEnglishTextForChirp strip Myay Zin paragraph, speaker, and editorial tags", () => {
  const viSample =
    "[P001] [Speaker 1] [Bản lược dịch] Đặt tâm nơi ấn tướng (nimitta). [Lược một chuyện riêng] [Đoạn không rõ]\n[P002] [Speaker 1 / Speaker 2 - mixed] Dạ được thưa Ngài. [Tụng kinh và hồi hướng công đức] Sādhu.";
  const viPrep = prepareVietnameseSsmlForNeural2(viSample);
  assert.ok(!/\[P001\]|\[Speaker|Bản lược dịch|Lược một|không rõ|Tụng kinh/i.test(viPrep.plainText), viPrep.plainText);
  assert.ok(viPrep.plainText.includes("Đặt tâm nơi ấn tướng"), viPrep.plainText);

  const enSample =
    "[P001] [Speaker 1] [Abridged translation] Pass the sign (nimitta) through. [Personal aside omitted] [Passage unclear]\n[P002] [Speaker 2] [Chanting and sharing of merit] Sādhu.";
  const enPrep = prepareEnglishTextForChirp(enSample);
  assert.ok(!/\[P001\]|\[Speaker|Abridged translation|omitted|unclear|Chanting/i.test(enPrep.text), enPrep.text);
  assert.ok(enPrep.text.includes("Pass the sign (nimitta) through."), enPrep.text);
});

test("Vietnamese TTS expands v.v. / v.v... / v. v. into vân vân across all punctuation contexts", () => {
  const sample = [
    "như bị rắn cắn, bị xe đụng, v.v., gọi là chết đứt đoạn.",
    "đau đớn nơi mắt, tai, mũi, lưỡi, thân, tâm, v.v. Người ta có thể chết vì bệnh tim, bệnh thận, v.v.",
    "như nóng, lạnh v.v... làm cho sắc pháp biến đổi.",
    "như áo, thanh gươm, chiếc nhẫn, v.v.—được tôn trí bên trong.",
    "...v.v., liền kinh hãi.",
    "như obhāsa, pīti v. v. xuất hiện.",
  ].join("\n");

  const direct = expandVietnameseAbbreviationsForTts(sample);
  assert.ok(!/\bv\s*\.\s*v/i.test(direct), `Leftover v.v. in direct: ${direct}`);
  assert.ok(direct.includes("bị xe đụng, vân vân, gọi là"), direct);
  assert.ok(direct.includes("thân, tâm, vân vân. Người ta"), direct);
  assert.ok(direct.includes("bệnh thận, vân vân."), direct);
  assert.ok(direct.includes("nóng, lạnh vân vân làm cho"), direct);
  assert.ok(direct.includes("chiếc nhẫn, vân vân—được"), direct);
  assert.ok(direct.includes("vân vân, liền kinh hãi."), direct);
  assert.ok(direct.includes("pīti vân vân xuất hiện."), direct);

  const neural = prepareVietnameseSsmlForNeural2(sample);
  assert.ok(!/\bv\s*\.\s*v/i.test(neural.plainText), `Leftover v.v. in Neural2: ${neural.plainText}`);
  assert.ok(neural.plainText.includes("thân, tâm, vân vân. Người ta"), neural.plainText);

  const chirp = prepareVietnameseTextForChirp(sample);
  assert.ok(!/\bv\s*\.\s*v/i.test(chirp), `Leftover v.v. in Chirp: ${chirp}`);
  assert.ok(chirp.includes("bị xe đụng, vân vân, gọi là"), chirp);
});


