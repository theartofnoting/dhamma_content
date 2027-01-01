#!/usr/bin/env tsx
/**
 * Makes audio for one talk, one book, or every book (ADR-029). It never translates.
 * Vietnamese: VieNeu-TTS on this computer, free. English: Google Cloud WaveNet, kept inside the free
 * monthly amount. Voices are chosen in training/voices.json. Guide: docs/MAKE_VOICES.md.
 *
 *   npm run voices -- --target=all-books --lang=viet --dry-run
 *   npm run voices -- --target=purity-of-heart --lang=viet --sample [--voice="Thục Đoan"]
 *   npm run voices -- --target=all-books --lang=viet --max-minutes=300
 *   npm run voices -- --target=1.030 --lang=both --reviewed
 *
 * Needs ffmpeg. Vietnamese needs scripts/vieneu_requirements.txt (VIENEU_PYTHON names the Python).
 * English needs GOOGLE_CLOUD_API_KEY. Archive.org needs ARCHIVE_ACCESS_KEY and ARCHIVE_SECRET_KEY.
 * Finished work is never made again, so a stopped run can be repeated.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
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
  generateChirpDiscourseMp3,
  type ChirpTargetLang,
} from "../src/server/cloudChirpTts";
import { generateVietnameseMp3, TimeUpError, vietnamesePieces, VieneuWorkers } from "../src/server/vieneuTts";
import { loadVoiceSettings, recordWavenetCharacters, voiceFor, wavenetCharactersUsed } from "../src/server/voiceSettings";
import { addHostedBookAudio, findTextsWithoutVoice, type VoiceText } from "../src/server/voiceTargets";

const ROOT = process.cwd();
const RESUME_ROOT = path.join(ROOT, "training", ".tts_resume");
const SAMPLE_DIR = path.join(ROOT, "training", ".tts_samples");
const WORKERS = os.availableParallelism();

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

interface VoiceJob {
  text: VoiceText;
  voice: string;
  characters: number;
}

/** Makes one file, stores it on GitHub or Archive.org, and records its address. */
async function makeVoice({ text, voice, characters }: VoiceJob, workers: VieneuWorkers | null): Promise<void> {
  const rawText = fs.readFileSync(text.textPath, "utf8");
  // The key holds the text itself, so an edited text is never joined to old audio.
  const key = createHash("sha256").update(`${voice}\n${rawText}`).digest("hex").slice(0, 24);
  const finished = path.join(RESUME_ROOT, `${key}.mp3`);
  // Present when an earlier run made the audio but could not upload it.
  if (!fs.existsSync(finished)) {
    if (workers) {
      // Named after the place, not the text, so that an edit reuses the pieces that did not change.
      const piecesDir = path.join(RESUME_ROOT, createHash("sha256").update(text.textPath.slice(ROOT.length)).digest("hex").slice(0, 24));
      await generateVietnameseMp3({ rawText, voice, outputMp3Path: finished, piecesDir, workers });
    } else {
      // Before the request: an interrupted file may be billed too.
      recordWavenetCharacters(ROOT, characters);
      const result = await generateChirpDiscourseMp3({
        inputTextPath: text.textPath,
        outputMp3Path: finished,
        lang: text.lang,
        voiceName: voice,
        resumeDir: path.join(RESUME_ROOT, key),
      });
      for (const warning of result.durationAnomalyWarnings) console.warn(`  Please listen: ${warning}`);
    }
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

async function makeSample(jobs: VoiceJob[], name: string): Promise<void> {
  // A text from the middle says more about the voice than a title page does.
  const { text, voice } = jobs[Math.floor(jobs.length / 2)];
  const output = path.join(SAMPLE_DIR, `${name}_${text.lang}_${voice.replace(/\s+/g, "-")}.mp3`);
  if (text.lang === "viet") {
    const workers = new VieneuWorkers(Math.min(WORKERS, 4));
    try {
      const piecesDir = path.join(SAMPLE_DIR, "pieces");
      await generateVietnameseMp3({
        rawText: fs.readFileSync(text.textPath, "utf8"), voice, outputMp3Path: output, piecesDir, workers, maxPieces: 8,
      });
    } finally {
      workers.close();
    }
  } else {
    await generateChirpDiscourseMp3({
      inputTextPath: text.textPath, outputMp3Path: output, lang: text.lang, voiceName: voice, maxParagraphs: 4, allowOverwrite: true,
    });
  }
  console.log(`SAMPLE ${path.relative(ROOT, output)} from ${text.remoteName}`);
}

/** Vietnamese is free, so only time limits it. Two files at once keep every process busy. */
async function makeVietnamese(jobs: VoiceJob[], stopAt: number): Promise<string[]> {
  const workers = new VieneuWorkers(WORKERS, stopAt);
  const waiting = [...jobs];
  const failed: string[] = [];
  const lane = async (): Promise<void> => {
    for (let job = waiting.shift(); job; job = waiting.shift()) {
      try {
        await makeVoice(job, workers);
      } catch (err) {
        if (err instanceof TimeUpError) return;
        // One difficult lesson must not hold back the other books.
        failed.push(`${job.text.remoteName}: ${err instanceof Error ? err.message : err}`);
      }
    }
  };
  await Promise.all([lane(), lane()]);
  workers.close();
  return failed;
}

async function makeEnglish(jobs: VoiceJob[], stopAt: number, maxChars: number): Promise<void> {
  const monthly = loadVoiceSettings(ROOT).eng.monthlyCharacterLimit;
  let used = 0;
  for (const job of jobs) {
    if (Date.now() >= stopAt) return;
    if (wavenetCharactersUsed(ROOT) + job.characters > monthly) {
      console.warn(`Stopped: this month's ${monthly.toLocaleString("en-US")} WaveNet characters would be passed.`);
      return;
    }
    if (used + job.characters > maxChars) {
      console.warn(`Stopped at --max-chars=${maxChars}.`);
      return;
    }
    used += job.characters;
    await makeVoice(job, null);
  }
}

async function main(): Promise<void> {
  const target = option("target");
  const langArg = option("lang") || "viet";
  if (!target || !["viet", "eng", "both"].includes(langArg)) {
    throw new Error("Usage: npm run voices -- --target=<talk number|book id|all-books> --lang=viet|eng|both [--dry-run|--sample]");
  }
  const langs: ChirpTargetLang[] = langArg === "both" ? ["viet", "eng"] : [langArg as ChirpTargetLang];
  if (option("voice") && (!flag("sample") || langs.length > 1)) {
    throw new Error("--voice is for a sample in one language. To change a published voice, edit training/voices.json.");
  }
  const maxChars = Number(option("max-chars") || "300000");
  const maxMinutes = Number(option("max-minutes") || "300");
  if (!(maxChars > 0) || !(maxMinutes > 0)) throw new Error("--max-chars and --max-minutes must be positive numbers.");
  const stopAt = Date.now() + maxMinutes * 60_000;

  const settings = loadVoiceSettings(ROOT);
  const jobs = findTextsWithoutVoice(ROOT, target, langs).map((text): VoiceJob => {
    const voice = option("voice") || voiceFor(settings, text.lang, text.kind === "book" ? text.bookId : undefined);
    const raw = fs.readFileSync(text.textPath, "utf8");
    const characters =
      text.lang === "eng"
        ? countBillableCharacters(raw, "eng", voice)
        : vietnamesePieces(raw).reduce((sum, piece) => sum + piece.text.length, 0);
    return { text, voice, characters };
  });
  const viet = jobs.filter((job) => job.text.lang === "viet");
  const eng = jobs.filter((job) => job.text.lang === "eng");
  const sum = (list: VoiceJob[]): string => list.reduce((n, job) => n + job.characters, 0).toLocaleString("en-US");
  console.log(`${target}: without audio: ${viet.length} Vietnamese (${sum(viet)} characters, free), ${eng.length} English (${sum(eng)} characters on WaveNet).`);

  if (flag("dry-run")) {
    for (const { text, voice, characters } of jobs) {
      console.log(`  ${text.kind === "book" ? `${text.bookId}/` : ""}${text.remoteName}  ${characters.toLocaleString("en-US")}  ${voice}`);
    }
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `missing=${jobs.length}\n`);
    return;
  }
  if (jobs.length === 0) return;
  if (eng.length > 0 && !process.env.GOOGLE_CLOUD_API_KEY?.trim()) throw new Error("GOOGLE_CLOUD_API_KEY is missing.");

  if (flag("sample")) {
    for (const list of [viet, eng]) if (list.length > 0) await makeSample(list, target);
    return;
  }

  if (jobs.some((job) => job.text.kind === "talk") && !flag("reviewed")) {
    throw new Error("A talk needs --reviewed: its text passed ADR-026 and holds no original Pāli chant to splice in.");
  }
  // Checked before any work. 20,000 characters is about 25 minutes, still under 18 MB.
  if (jobs.some((job) => job.text.kind === "book" || job.characters > 20_000) && !getArchiveOrgCredentialsFromEnv()) {
    throw new Error("Books and long talks go to Archive.org: ARCHIVE_ACCESS_KEY and ARCHIVE_SECRET_KEY are missing.");
  }

  const failed = viet.length > 0 ? await makeVietnamese(viet, stopAt) : [];
  if (eng.length > 0) await makeEnglish(eng, stopAt, maxChars);
  const left = findTextsWithoutVoice(ROOT, target, langs).length;
  console.log(`Made ${jobs.length - left} file(s). Left: ${left}.`);
  if (failed.length > 0) throw new Error(`${failed.length} file(s) failed:\n  ${failed.join("\n  ")}`);
}

main().catch((err) => {
  console.error("[voices]", err instanceof Error ? err.message : err);
  process.exit(1);
});
