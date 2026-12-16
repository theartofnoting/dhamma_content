import assert from "node:assert/strict";
import test from "node:test";
import { buildLoadedTranscripts, parseTranscript } from "../data/lectures.ts";

test("parseTranscript ignores redundant Title(...) lines before body segments", () => {
  const sample = [
    "Title (Vietnamese): Số 012. Lời huấn thị Ovada Katha.",
    "Title (English): Number 012. Ovada Katha.",
    "",
    "[00:00] Speaker 1 Nội dung đoạn một.",
  ].join("\n");

  const parsed = parseTranscript(sample);
  assert.equal(parsed.headerTitle, "Số 012. Lời huấn thị Ovada Katha.");
  assert.equal(parsed.segments.length, 1);
  assert.equal(parsed.segments[0].text, "Nội dung đoạn một.");

  const loaded = buildLoadedTranscripts({ viet: sample });
  assert.equal(loaded.previews.viet, "Nội dung đoạn một.");
});
