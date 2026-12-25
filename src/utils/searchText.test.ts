import assert from "node:assert/strict";
import test from "node:test";
import {
  createTextMatcher,
  createWordsMatcher,
  findTextMatch,
  foldSearchText,
} from "./searchText";

test("foldSearchText strips Vietnamese and Pāli marks but keeps Burmese signs", () => {
  assert.equal(foldSearchText("Chánh Niệm Đại"), "chanh niem dai");
  assert.equal(foldSearchText("Satipaṭṭhāna"), "satipatthana");
  assert.equal(foldSearchText("တရားတော်"), "တရားတော်".normalize("NFD"));
});

test("a plain query finds accented text, in short and long passages", () => {
  const match = createTextMatcher("chanh niem");
  assert.equal(match("Giữ chánh niệm"), true);
  assert.equal(match(`${"x ".repeat(400)}chánh niệm`), true);
  assert.equal(match("định tâm"), false);
  assert.equal(createTextMatcher("satipatthana")("Kinh Satipaṭṭhāna"), true);
});

test("an accented query stays exact and ignores Unicode composition", () => {
  const match = createTextMatcher("tâm");
  assert.equal(match("tám pháp"), false);
  assert.equal(match("cái tâm".normalize("NFD")), true);
  assert.equal(createTextMatcher("đi")("di chuyển"), false);
});

test("Burmese queries still match", () => {
  assert.equal(createTextMatcher("တရား")("တရားတော်များ"), true);
  assert.equal(createTextMatcher("တရား")("ဆရာတော်"), false);
});

test("words match in any order, from the start of a word", () => {
  const match = createWordsMatcher("dau con");
  assert.equal(match("Quán cơn đau"), true);
  assert.equal(match("second daughter"), false);
  assert.equal(createWordsMatcher("တရား")("ဆရာတရားတော်"), true);
});

test("a found passage is given as a range of the original text", () => {
  const text = "Kinh Satipaṭṭhāna dạy";
  const found = findTextMatch(text, "satipatthana");
  assert.equal(found && text.slice(found.start, found.end), "Satipaṭṭhāna");
});
