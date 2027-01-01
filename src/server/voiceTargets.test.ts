import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { addHostedBookAudio, findTextsWithoutVoice } from "./voiceTargets";

function site(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "voices-"));
  for (const [name, text] of Object.entries({ "public/content/archive.json": "{}", ...files })) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  }
  return root;
}
const TEXT = "public/assets/discourses/text/Aung Thu Kha/";
const AUDIO = "public/assets/discourses/audio/Aung Thu Kha/";
const BOOK = "public/assets/books/my-book/";

test("a talk is skipped when its audio is on GitHub or in archive.json", () => {
  const root = site({
    [`${TEXT}1.030_Talk_eng.txt`]: "a",
    [`${TEXT}1.030_Talk_viet.txt`]: "a",
    [`${AUDIO}1_eng/1.030_Talk_eng.mp3`]: "x",
  });
  assert.deepEqual(findTextsWithoutVoice(root, "1.030", ["viet", "eng"]).map((t) => t.remoteName), ["1.030_Talk_viet.mp3"]);
  fs.writeFileSync(
    path.join(root, "public/content/archive.json"),
    JSON.stringify({ discourseMeta: { "Aung Thu Kha::Aung Thu Kha::1.030": { externalAudioUrls: { viet: "https://a/b.mp3" } } } }),
  );
  assert.equal(findTextsWithoutVoice(root, "1.030", ["viet", "eng"]).length, 0);
});

test("series 3 audio named without its series is recognised", () => {
  const root = site({ [`${TEXT}3.001_Ovada_viet.txt`]: "a", [`${AUDIO}3_viet/001_Ovada_viet.mp3`]: "x" });
  assert.equal(findTextsWithoutVoice(root, "3.001", ["viet"]).length, 0);
});

test("a talk whose recording is not confirmed is refused", () => {
  const root = site({
    [`${TEXT}1.012_Talk_viet.txt`]: "a",
    "training/drive_pipeline_state.json": JSON.stringify({ talks: { "012": { audioSourceIdentityReview: "PENDING" } } }),
  });
  assert.throws(() => findTextsWithoutVoice(root, "1.012", ["viet"]), /still being confirmed/);
});

test("book lessons already in files or links are skipped, and new ones join the list", () => {
  const root = site({
    [`${BOOK}chapters/01-a/001-x_viet.txt`]: "a",
    [`${BOOK}chapters/01-a/001-x_eng.txt`]: "a",
    [`${BOOK}chapters/01-a/002-y_viet.txt`]: "a",
    [`${BOOK}audio.json`]: JSON.stringify({ links: { "01-a/001-x_eng.mp3": "https://talks.org/x.mp3" } }),
  });
  const names = () => findTextsWithoutVoice(root, "my-book", ["viet", "eng"]).map((t) => t.remoteName);
  assert.deepEqual(names(), ["01-a/001-x_viet.mp3", "01-a/002-y_viet.mp3"]);
  addHostedBookAudio(path.join(root, BOOK), "https://archive.org/download/theartofnoting-my-book/", "01-a/002-y_viet.mp3");
  assert.deepEqual(names(), ["01-a/001-x_viet.mp3"]);
  const list = JSON.parse(fs.readFileSync(path.join(root, BOOK, "audio.json"), "utf8"));
  assert.equal(list.links["01-a/001-x_eng.mp3"], "https://talks.org/x.mp3");
  assert.throws(() => addHostedBookAudio(path.join(root, BOOK), "https://archive.org/download/other/", "z"), /already uses/);
});

test("an unsafe or unknown target is refused", () => {
  const root = site({});
  assert.throws(() => findTextsWithoutVoice(root, "../secret", ["viet"]), /neither a talk number/);
  assert.throws(() => findTextsWithoutVoice(root, "no-such-book", ["viet"]), /no book/);
});
