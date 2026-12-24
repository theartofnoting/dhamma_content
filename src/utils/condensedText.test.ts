import assert from "node:assert/strict";
import test from "node:test";
import type { AlignedRow } from "../data/lectures";
import { isCondensedText } from "./condensedText";

function rowsOf(wordsPerRow: number, minutes: number): AlignedRow[] {
  return [0, minutes * 60].map((seconds) => ({
    key: String(seconds),
    timestamp: "x",
    seconds,
    burm: null,
    eng: null,
    viet: {
      timestamp: "x",
      seconds,
      speaker: null,
      text: "từ ".repeat(wordsPerRow),
    },
  }));
}

test("flags a short text of a long talk only", () => {
  assert.equal(isCondensedText(rowsOf(100, 25), "viet"), true);
  assert.equal(isCondensedText(rowsOf(2000, 25), "viet"), false);
  assert.equal(isCondensedText(rowsOf(50, 5), "viet"), false);
  assert.equal(isCondensedText(rowsOf(100, 25), "eng"), false);
  assert.equal(isCondensedText([], "viet"), false);
});
