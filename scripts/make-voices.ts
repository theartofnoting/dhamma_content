#!/usr/bin/env tsx
/**
 * Makes English and Vietnamese audio with Google Cloud WaveNet for one talk or one book (ADR-028).
 * It never translates. Guide: docs/MAKE_VOICES.md.
 *
 *   npm run voices -- --target=1.030 --lang=viet --dry-run      what is missing and how much it bills
 *   npm run voices -- --target=purity-of-heart --lang=viet --sample
 *   npm run voices -- --target=purity-of-heart --lang=viet --max-chars=300000
 *   npm run voices -- --target=1.030 --lang=both --reviewed
 *
 * Needs ffmpeg and GOOGLE_CLOUD_API_KEY; Archive.org uploads also need ARCHIVE_ACCESS_KEY and
 * ARCHIVE_SECRET_KEY. Finished files are never made again, so a stopped run can be repeated.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  ARCHIVE_ORG_DOWNLOAD_BASE,
  DEFAULT_ARCHIVE_ORG_ITEM,
  getArchiveOrgCredentialsFromEnv,
  registerArchiveOrgUrlInArchiveJson,
  shouldHostOnArchiveOrg,
  uploadAudioToArchiveOrg,
  type ArchiveOrgUploadOptions,
} from "../src/server/archiveOrgUpload";
import {
  countBillableCharacters,
  DEFAULT_CHIRP_VOICES,
  generateChirpDiscourseMp3,
  type ChirpTargetLang,
} from "../src/server/cloudChirpTts";
import { addHostedBookAudio, findTextsWithoutVoice, type VoiceText } from "../src/server/voiceTargets";

const ROOT = process.cwd();
const RESUME_ROOT = path.join(ROOT, "training", ".tts_resume");
const SAMPLE_DIR = path.join(ROOT, "training", ".tts_samples");

const option = (name: string): string =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3).trim() ?? "";
const flag = (name: string): boolean => process.argv.includes(`--${name}`);

async function uploadWithRetry(opts: ArchiveOrgUploadOptions): Promise<string> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return (await uploadAudioToArchiveOrg(opts)).publicDownloadUrl;
    } catch (err) {
      if (attempt === 3) throw err;
      console.warn(`  Archive.org upload failed (${attempt}/3), trying again.`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 10_000));
    }
  }
}

/** Makes one file, stores it on GitHub or Archive.org, and records its address. */
async function makeVoice(text: VoiceText, voiceName: string): Promise<void> {
  // The key holds the text itself, so an edited text is never joined to old audio.
  const key = createHash("sha256").update(`${voiceName}\n${fs.readFileSync(text.textPath, "utf8")}`).digest("hex").slice(0, 24);
  const finished = path.join(RESUME_ROOT, `${key}.mp3`);
  // Present when an earlier run paid for the audio but could not upload it.
  if (!fs.existsSync(finished)) {
    const result = await generateChirpDiscourseMp3({
      inputTextPath: text.textPath,
      outputMp3Path: finished,
      lang: text.lang,
      voiceName,
      resumeDir: path.join(RESUME_ROOT, key),
    });
    for (const warning of result.durationAnomalyWarnings) console.warn(`  Please listen: ${warning}`);
  }
  const sizeBytes = fs.statSync(finished).size;

  // Books always go to Archive.org: together they are larger than a site may hold.
  const hosted = text.kind === "book" || shouldHostOnArchiveOrg(sizeBytes);
  if (!hosted) {
    fs.mkdirSync(path.dirname(text.audioPath), { recursive: true });
    fs.copyFileSync(finished, text.audioPath);
  } else {
    const item = text.kind === "book" ? `theartofnoting-${text.bookId}` : DEFAULT_ARCHIVE_ORG_ITEM;
    const publicUrl = await uploadWithRetry({
      localFilePath: finished,
      itemIdentifier: item,
      remoteFilename: text.remoteName,
      title: text.kind === "book" ? text.bookId.replace(/-/g, " ") : path.basename(text.remoteName, ".mp3"),
      language: text.lang === "eng" ? "eng" : "vie",
    });
    if (text.kind === "book") {
      const bookDir = path.join(ROOT, "public", "assets", "books", text.bookId);
      addHostedBookAudio(bookDir, `${ARCHIVE_ORG_DOWNLOAD_BASE}/${item}/`, text.remoteName);
    } else {
      registerArchiveOrgUrlInArchiveJson({
        archiveJsonPath: path.join(ROOT, "public", "content", "archive.json"),
        recordId: text.recordId,
        lang: text.lang,
        publicUrl,
      });
    }
  }
  fs.rmSync(finished);
  console.log(`DONE ${text.remoteName}: ${(sizeBytes / 1024 / 1024).toFixed(1)} MB, ${hosted ? "Archive.org" : "GitHub"}`);
}

async function main(): Promise<void> {
  const target = option("target");
  const langArg = option("lang") || "viet";
  const langs: ChirpTargetLang[] = langArg === "both" ? ["viet", "eng"] : [langArg as ChirpTargetLang];
  if (!target || langs.some((l) => !(l in DEFAULT_CHIRP_VOICES))) {
    throw new Error("Usage: npm run voices -- --target=<talk number|book id> --lang=viet|eng|both [--dry-run|--sample]");
  }
  const voiceFor = (lang: ChirpTargetLang): string => option("voice") || DEFAULT_CHIRP_VOICES[lang];
  if (option("voice") && langs.length > 1) throw new Error("--voice needs one language: --lang=viet or --lang=eng.");
  const maxChars = Number(option("max-chars") || "300000");
  if (!(maxChars > 0)) throw new Error("--max-chars must be a positive number.");

  const texts = findTextsWithoutVoice(ROOT, target, langs);
  const jobs = texts.map((text) => ({
    text,
    chars: countBillableCharacters(fs.readFileSync(text.textPath, "utf8"), text.lang, voiceFor(text.lang)),
  }));
  const total = jobs.reduce((sum, j) => sum + j.chars, 0);
  console.log(`${target}: ${jobs.length} file(s) without audio, about ${total.toLocaleString("en-US")} billed characters.`);

  if (flag("dry-run")) {
    for (const { text, chars } of jobs) console.log(`  ${text.remoteName}  ${chars.toLocaleString("en-US")}`);
    return;
  }
  if (jobs.length === 0) return;
  if (!process.env.GOOGLE_CLOUD_API_KEY?.trim()) throw new Error("GOOGLE_CLOUD_API_KEY is missing.");

  if (flag("sample")) {
    // The middle text says more about the voice than a title page does.
    for (const lang of langs) {
      const ofLang = jobs.filter((j) => j.text.lang === lang);
      if (ofLang.length === 0) continue;
      const { text } = ofLang[Math.floor(ofLang.length / 2)];
      const output = path.join(SAMPLE_DIR, `${target}_${lang}_${voiceFor(lang)}.mp3`);
      await generateChirpDiscourseMp3({
        inputTextPath: text.textPath,
        outputMp3Path: output,
        lang,
        voiceName: voiceFor(lang),
        maxParagraphs: 4,
        allowOverwrite: true,
      });
      console.log(`SAMPLE ${path.relative(ROOT, output)} from ${text.remoteName}`);
    }
    return;
  }

  if (jobs.some((j) => j.text.kind === "talk") && !flag("reviewed")) {
    throw new Error("A talk needs --reviewed: its text passed ADR-026 and holds no original Pāli chant to splice in.");
  }
  // Checked before spending anything. 20,000 characters is about 25 minutes, still under 18 MB.
  if (jobs.some((j) => j.text.kind === "book" || j.chars > 20_000) && !getArchiveOrgCredentialsFromEnv()) {
    throw new Error("Books and long talks go to Archive.org: ARCHIVE_ACCESS_KEY and ARCHIVE_SECRET_KEY are missing.");
  }

  let used = 0;
  let done = 0;
  for (const { text, chars } of jobs) {
    if (used + chars > maxChars) break;
    used += chars;
    await makeVoice(text, voiceFor(text.lang));
    done += 1;
  }
  const left = jobs.length - done;
  console.log(`Made ${done} file(s), about ${used.toLocaleString("en-US")} characters. Left: ${left}.`);
  if (done === 0) throw new Error(`The next file alone is longer than --max-chars=${maxChars}.`);
}

main().catch((err) => {
  console.error("[voices]", err instanceof Error ? err.message : err);
  process.exit(1);
});
