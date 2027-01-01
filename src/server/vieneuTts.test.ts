import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { TimeUpError, vietnamesePieces, VieneuWorkers } from "./vieneuTts";

/** A stand-in for vieneu_worker.py: refuses "bad", dies on "crash", writes the text otherwise. */
const FAKE = [
  process.execPath,
  "-e",
  `require("node:readline").createInterface({ input: process.stdin }).on("line", (l) => {
    const j = JSON.parse(l);
    if (j.text === "crash") process.exit(3);
    if (j.text !== "bad") require("node:fs").writeFileSync(j.wav, j.text);
    console.log(JSON.stringify(j.text === "bad" ? { id: 1, error: "too short" } : { id: 1 }));
  })`,
];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vieneu-"));

test("every piece is made, and one bad piece does not stop the rest", async () => {
  const workers = new VieneuWorkers(2, Infinity, FAKE);
  const texts = ["a", "bad", "c", "d"];
  const results = await Promise.allSettled(texts.map((t) => workers.synthesize(t, "Thái Sơn", path.join(dir, t))));
  workers.close();
  assert.deepEqual(results.map((r) => r.status), ["fulfilled", "rejected", "fulfilled", "fulfilled"]);
  assert.equal(fs.readFileSync(path.join(dir, "d"), "utf8"), "d");
});

test("a stopped process is reported instead of waiting for ever", async () => {
  const workers = new VieneuWorkers(1, Infinity, FAKE);
  const crash = workers.synthesize("crash", "v", path.join(dir, "x"));
  const after = workers.synthesize("a", "v", path.join(dir, "y"));
  await assert.rejects(crash, /process stopped/);
  await assert.rejects(after, /Every VieNeu process has stopped/);
});

test("nothing new starts after the time is over", async () => {
  const workers = new VieneuWorkers(1, Date.now() - 1, FAKE);
  await assert.rejects(workers.synthesize("a", "v", path.join(dir, "z")), TimeUpError);
  workers.close();
});

test("Vietnamese is cut into short pieces with Pāli written as it sounds", () => {
  const pieces = vietnamesePieces(`Bậc Arahant đã đoạn tận tham ái.\n\n* * *\n\n${"Đây là một câu văn khá dài để thử. ".repeat(20)}`);
  assert.match(pieces[0].text, /a ra han/);
  assert.ok(pieces.length > 3);
  assert.ok(pieces.every((p) => Buffer.byteLength(p.text) <= 330));
});
