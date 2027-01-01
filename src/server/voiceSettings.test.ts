import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadVoiceSettings, recordWavenetCharacters, voiceFor, wavenetCharactersUsed } from "./voiceSettings";

test("a book may have its own Vietnamese voice", () => {
  const settings = { viet: { default: "Thái Sơn", books: { "my-book": "Thục Đoan" } }, eng: { default: "J", monthlyCharacterLimit: 1 } };
  assert.equal(voiceFor(settings, "viet", "my-book"), "Thục Đoan");
  assert.equal(voiceFor(settings, "viet", "other"), "Thái Sơn");
  assert.equal(voiceFor(settings, "viet"), "Thái Sơn");
  assert.equal(voiceFor(settings, "eng", "my-book"), "J");
});

test("the monthly WaveNet limit stays under Google's four million free characters", () => {
  assert.ok(loadVoiceSettings(process.cwd()).eng.monthlyCharacterLimit < 4_000_000);
});

test("every book and voice named in voices.json exists", () => {
  for (const [bookId, voice] of Object.entries(loadVoiceSettings(process.cwd()).viet.books)) {
    assert.ok(fs.existsSync(path.join("public/assets/books", bookId, "book.json")), bookId);
    assert.ok(["Thái Sơn", "Thục Đoan"].includes(voice), voice);
  }
});

test("WaveNet characters are counted for each month", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "usage-"));
  fs.mkdirSync(path.join(root, "training"));
  const january = new Date("2027-01-31T10:00:00Z");
  recordWavenetCharacters(root, 100, january);
  recordWavenetCharacters(root, 50, january);
  assert.equal(wavenetCharactersUsed(root, january), 150);
  assert.equal(wavenetCharactersUsed(root, new Date("2027-02-01T10:00:00Z")), 0);
});
