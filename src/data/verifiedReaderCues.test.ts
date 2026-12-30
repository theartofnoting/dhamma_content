import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseTranscript, type DiscourseRecord } from "./lectures";
import { resolveVerifiedReaderCues, verifiedReaderCueMaps } from "./verifiedReaderCues";

test("pinned language reader cues bind exact text and spoken MP3, preserve paragraphs and fail closed", async () => {
  assert.ok(verifiedReaderCueMaps.length >= 1);
  for (const m of verifiedReaderCueMaps) {
    const bytes = readFileSync(m.textPath);
    const audio = readFileSync(m.audioPath);
    const hash = (value: Buffer) => createHash("sha256").update(value).digest("hex");
    assert.equal(hash(bytes), m.textSha256);
    assert.equal(hash(audio), m.audioSha256);
    const raw = bytes.toString("utf8");
    const record = { textFiles: { [m.language]: {path:m.textPath} }, audioFiles: { [m.language]: {path:m.audioPath,url:"/spoken.mp3"} } } as unknown as DiscourseRecord;
    const cues = await resolveVerifiedReaderCues(record,m.language,raw);
    const source = parseTranscript(raw).segments;
    for (const row of m.rows) {
      const text = source[row.ordinal-1].text;
      if (source.filter(s=>s.text===text).length===1) assert.equal(cues.get(text),row.seconds);
    }
    assert.ok(cues.size > 0);
    assert.equal(hash(Buffer.from(raw.trim())),m.trimmedTextSha256);
    assert.equal((await resolveVerifiedReaderCues(record,m.language,raw.trim())).size,cues.size);
    assert.equal((await resolveVerifiedReaderCues(record,m.language,raw+"\nCHANGED CONTENT")).size,0);
    assert.equal((await resolveVerifiedReaderCues(record,"burm",raw)).size,0);
    const wrong = {...record,audioFiles:{[m.language]:{path:"public/assets/wrong.mp3",url:"/wrong.mp3"}}} as unknown as DiscourseRecord;
    assert.equal((await resolveVerifiedReaderCues(wrong,m.language,raw)).size,0);
    const timed = readFileSync(`public/timed-translations/${basename(m.textPath)}`, "utf8").trimEnd().split("\n");
    assert.equal(timed[0], parseTranscript(raw).headerTitle);
    assert.equal(timed.length, source.length + 1);
    const starts = new Map(m.rows.map(row => [row.ordinal,row.seconds]));
    for (let i=0;i<source.length;i++) {
      const line=timed[i+1];
      const match=line.match(/^\[(UNALIGNED|\d{2}:\d{2}:\d{2}\.\d{3})\] (.*)$/);
      assert.ok(match); assert.equal(match[2],source[i].text);
      const expected=starts.get(i+1);
      if(expected===undefined) assert.equal(match[1],"UNALIGNED");
      else {const [h,min,sec]=match[1].split(":").map(Number); assert.ok(Math.abs(h*3600+min*60+sec-expected)<=.0005);}
    }
  }
});
