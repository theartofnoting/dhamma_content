import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDhammaTranslationGuidance,
  buildLiveEmbedSnippet,
  buildYouTubeEmbedUrl,
  DEFAULT_LIVE_TARGET_LANGUAGE,
  DEFAULT_WEEKLY_YOUTUBE_URL,
  extractYouTubeVideoId,
  formatLiveTranscriptExport,
  mergeStreamingTranscriptChunk,
} from "./liveTranslation.ts";

test("extractYouTubeVideoId parses YouTube Live, watch, youtu.be, embed, and raw IDs cleanly", () => {
  assert.equal(
    extractYouTubeVideoId(DEFAULT_WEEKLY_YOUTUBE_URL),
    "nzmBThhhyUE"
  );
  assert.equal(
    extractYouTubeVideoId("https://youtu.be/nzmBThhhyUE?t=45"),
    "nzmBThhhyUE"
  );
  assert.equal(
    extractYouTubeVideoId("https://www.youtube.com/watch?v=nzmBThhhyUE&list=123"),
    "nzmBThhhyUE"
  );
  assert.equal(
    extractYouTubeVideoId("https://www.youtube.com/embed/nzmBThhhyUE"),
    "nzmBThhhyUE"
  );
  assert.equal(extractYouTubeVideoId("nzmBThhhyUE"), "nzmBThhhyUE");
});

test("extractYouTubeVideoId rejects non-YouTube domains and unsafe protocols", () => {
  assert.equal(extractYouTubeVideoId("javascript:alert(1)"), null);
  assert.equal(extractYouTubeVideoId("https://evil.com/live/nzmBThhhyUE"), null);
  assert.equal(extractYouTubeVideoId("https://www.youtube.com/live/short"), null);
  assert.equal(extractYouTubeVideoId(""), null);
});

test("default target language is Thai with Buddhist Dhamma glossary guidance", () => {
  assert.equal(DEFAULT_LIVE_TARGET_LANGUAGE, "th");
  const guidance = buildDhammaTranslationGuidance("th");
  assert.ok(guidance.includes("ภาษาไทย"));
  assert.ok(guidance.includes("สติปัฏฐาน"));
  assert.ok(guidance.includes("วิปัสสนา"));
});

test("mergeStreamingTranscriptChunk preserves Thai script without stray spaces and avoids duplicate cumulative prefixes", () => {
  assert.equal(
    mergeStreamingTranscriptChunk("ขอให้ผู้ปฏิบัติ", "มีสติรู้ตัว", "th"),
    "ขอให้ผู้ปฏิบัติมีสติรู้ตัว"
  );
  assert.equal(
    mergeStreamingTranscriptChunk("ขอให้ผู้ปฏิบัติ", "ขอให้ผู้ปฏิบัติมีสติ", "th"),
    "ขอให้ผู้ปฏิบัติมีสติ"
  );
  assert.equal(
    mergeStreamingTranscriptChunk("Mindfulness of", "breathing", "en"),
    "Mindfulness of breathing"
  );
});

test("buildYouTubeEmbedUrl, formatLiveTranscriptExport, and buildLiveEmbedSnippet format cleanly", () => {
  assert.equal(
    buildYouTubeEmbedUrl("nzmBThhhyUE"),
    "https://www.youtube.com/embed/nzmBThhhyUE?rel=0&modestbranding=1"
  );
  const txt = formatLiveTranscriptExport("Weekly Dhamma Talk", "th", [
    {
      seq: 1,
      sourceText: "သတိထားပြီး ရှုမှတ်ပါ။",
      translatedText: "ขอให้มีสติกำหนดรู้ในปัจจุบัน",
      createdAtMs: 1700000000000,
    },
  ]);
  assert.ok(txt.includes("ภาษาไทย"));
  assert.ok(txt.includes("ขอให้มีสติกำหนดรู้ในปัจจุบัน"));
  assert.ok(txt.includes("သတိထားပြီး ရှုမှတ်ပါ။"));

  const iframe = buildLiveEmbedSnippet("https://theartofnoting.com/");
  assert.ok(iframe.includes('src="https://theartofnoting.com/live?embed=1"'));
});
