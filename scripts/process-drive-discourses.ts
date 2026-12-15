#!/usr/bin/env tsx
/**
 * DECISION (ADR-010): 236-File Google Drive Sequential ("Cuốn Chiếu") Offline Pipeline
 * -----------------------------------------------------------------------------------
 * Processes Sayadaw's public Google Drive Burmese MP3 archive strictly ONE talk
 * end-to-end before starting the next ("cuốn chiếu"):
 *   1. Download Burmese MP3 temporarily to /tmp/drive_audio/ (NEVER committed to git).
 *   2. Transcribe Burmese -> *_burm.txt using Gemini with `training/gemini_burmese_correction_guide.md`
 *      automatically injected so every Sayadaw highlight fix improves future transcripts.
 *   3. Translate Burmese -> *_eng.txt and *_viet.txt preserving [MM:SS] timestamps & Pāli diacritics.
 *   4. Extract new Pāli terms (not yet in paliGlossary.ts) into `training/extracted_pali_terms.json`.
 *   5. Synthesize EN audio via free Gemini TTS (resumable chunk-by-chunk) -> compact 64kbps mono `.mp3`.
 *   6. Synthesize VI audio via free Gemini TTS (resumable chunk-by-chunk) -> compact 64kbps mono `.mp3`.
 *
 * Strictly honors free-tier daily quota: when 429 / RESOURCE_EXHAUSTED is hit mid-talk,
 * saves chunk progress in `training/.tts_resume/` (gitignored) and `training/drive_pipeline_state.json`
 * (git-tracked), exiting cleanly so the next day's run finishes Talk N before starting Talk N+1.
 *
 * Usage:
 *   npm run drive:process -- --dry-run
 *   npm run drive:process
 *   npm run drive:process -- --max-talks 1 --max-tts-requests 18
 *   npm run drive:process -- --start 001 --text-only
 */
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  PALI_GLOSSARY,
  type PaliCategory,
  type PaliTerm,
} from "../src/data/paliGlossary";
import {
  audioAi,
  generateDiscourseAudioResumable,
} from "../src/server/geminiTts";

const DEFAULT_DRIVE_FOLDER_ID = "1Z2hI2Qz6ZDDCv7dPpwC75rn3CN9MnGjS";
const DRIVE_FOLDER_CODE = "01";
const SERIES_NUMBER = "1"; // Folder 1 -> discourse numbers 1.001, 1.002, ..., 1.235
const SERIES_FOLDER_NAME = "Aung Thu Kha";
const DEFAULT_LINEAGE_DISPLAY = "Aung Thu Kha Tradition";
const DEFAULT_SAYADAW_DISPLAY = "Ven. Thantitharra";
const ROOT = process.cwd();
const ARCHIVE_JSON_PATH = path.join(ROOT, "public", "content", "archive.json");
const TEXT_OUT_DIR = path.join(
  ROOT,
  "public",
  "assets",
  "discourses",
  "text",
  SERIES_FOLDER_NAME
);
const AUDIO_EN_OUT_DIR = path.join(
  ROOT,
  "public",
  "assets",
  "discourses",
  "audio",
  SERIES_FOLDER_NAME,
  `${SERIES_NUMBER}_eng`
);
const AUDIO_VI_OUT_DIR = path.join(
  ROOT,
  "public",
  "assets",
  "discourses",
  "audio",
  SERIES_FOLDER_NAME,
  `${SERIES_NUMBER}_viet`
);
const STATE_PATH = path.join(ROOT, "training", "drive_pipeline_state.json");
const GUIDE_PATH = path.join(
  ROOT,
  "training",
  "gemini_burmese_correction_guide.md"
);
const EXTRACTED_PALI_PATH = path.join(
  ROOT,
  "training",
  "extracted_pali_terms.json"
);
const TTS_RESUME_ROOT = path.join(ROOT, "training", ".tts_resume");
const TMP_AUDIO_ROOT = path.join(os.tmpdir(), "dhamma_drive_audio");

const TEXT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_TEXT_MODEL = "gemini-4-hydrogen";
const TRANSCRIBE_MODEL = "gemini-3.5-flash-lite";

const textAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export interface DriveAudioEntry {
  number: string;
  numericOrder: number;
  fileId: string;
  originalTitle: string;
  fileStem: string;
}

export interface TalkPipelineState {
  number: string;
  fileId: string;
  originalTitle: string;
  fileStem: string;
  driveViewUrl: string;
  stages: {
    burmTxt: boolean;
    engTxt: boolean;
    vietTxt: boolean;
    paliTerms: boolean;
    engAudio: boolean;
    vietAudio: boolean;
  };
  completed: boolean;
  updatedAt: string;
  lastMessage?: string;
}

interface PipelineStateFile {
  folderId: string;
  folderCode?: string;
  folderTitle?: string;
  seriesFolder: string;
  updatedAt: string;
  talks: Record<string, TalkPipelineState>;
}

interface ExtractedPaliCandidate {
  id: string;
  pali: string;
  burmese: string;
  englishTerm: string;
  vietnameseTerm: string;
  phoneticEn: string;
  phoneticVi: string;
  phoneticMy: string;
  meaningEn: string;
  meaningVi: string;
  meaningMy: string;
  sourceTalk: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.toLowerCase().includes("quota")
  );
}

/**
 * Fetches the public Google Drive folder listing without requiring OAuth or exposing
 * any personal Gmail account, filtering out macOS `._*` AppleDouble stubs.
 */
export async function listPublicDriveMp3s(
  folderId: string
): Promise<DriveAudioEntry[]> {
  const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) {
    throw new Error(
      `Failed to fetch public Drive folder (${res.status} ${res.statusText}).`
    );
  }
  const html = await res.text();
  const matches = [
    ...html.matchAll(
      /href="https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)\/view[^"]*"[^>]*>[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g
    ),
  ];

  const entries: DriveAudioEntry[] = [];
  const seenIds = new Set<string>();

  for (const m of matches) {
    const fileId = m[1];
    const rawTitle = decodeHtmlEntities(m[2]).trim();
    if (!fileId || seenIds.has(fileId)) continue;
    // Skip macOS resource fork metadata files (e.g. `._(001)...mp3`)
    if (rawTitle.startsWith("._") || !/\.mp3$/i.test(rawTitle)) continue;

    seenIds.add(fileId);
    const numMatch = rawTitle.match(/^\(?(\d{1,3})\)?/);
    const numericOrder = numMatch ? Number(numMatch[1]) : 9999;
    const number = String(numericOrder).padStart(3, "0");
    const dottedNumber = `${SERIES_NUMBER}.${number}`;
    const fileStem = `${dottedNumber}_Dhamma_Talk`;
    const cleanRawTitle = rawTitle.replace(/\.mp3$/i, "").trim();
    const displayOriginalTitle = cleanRawTitle.replace(
      /^\(?\d{1,3}\)?\s*/,
      `(${dottedNumber}) `
    );

    entries.push({
      number,
      numericOrder,
      fileId,
      originalTitle: displayOriginalTitle,
      fileStem,
    });
  }

  return entries.sort(
    (a, b) =>
      a.numericOrder - b.numericOrder ||
      a.originalTitle.localeCompare(b.originalTitle)
  );
}

function loadState(folderId: string): PipelineStateFile {
  if (fs.existsSync(STATE_PATH)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(STATE_PATH, "utf-8")
      ) as PipelineStateFile;
      if (parsed && typeof parsed.talks === "object") {
        return parsed;
      }
    } catch {
      // Rebuild cleanly if corrupt
    }
  }
  return {
    folderId,
    folderCode: DRIVE_FOLDER_CODE,
    folderTitle: "01 အထွေထွေ",
    seriesFolder: SERIES_FOLDER_NAME,
    updatedAt: new Date().toISOString(),
    talks: {},
  };
}

function saveState(state: PipelineStateFile): void {
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  const tmp = `${STATE_PATH}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf-8");
  fs.renameSync(tmp, STATE_PATH);
}

function loadCorrectionGuide(): string {
  if (fs.existsSync(GUIDE_PATH)) {
    return fs.readFileSync(GUIDE_PATH, "utf-8").trim();
  }
  return "";
}

async function downloadDriveFile(
  fileId: string,
  destPath: string
): Promise<void> {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 16_384) {
    return;
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  // Handle Google Drive virus-scan confirmation page for large MP3s
  const baseUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
  const res = await fetch(baseUrl, { redirect: "follow" });
  if (!res.ok) {
    throw new Error(`Drive download failed (${res.status}) for ${fileId}`);
  }
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("text/html")) {
    throw new Error(
      `Drive returned HTML instead of MP3 for ${fileId}. Verify link sharing is set to "Anyone with the link".`
    );
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 4096) {
    throw new Error(`Downloaded MP3 for ${fileId} is unexpectedly small.`);
  }
  const tmp = `${destPath}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, destPath);
}

const EXTRACTED_PALI_APP_PATH = path.join(
  ROOT,
  "src",
  "data",
  "paliExtracted.json"
);
const TRANSCRIBE_RESUME_ROOT = path.join(ROOT, "training", ".transcribe_resume");
const TRANSLATE_RESUME_ROOT = path.join(ROOT, "training", ".translate_resume");
const TRANSCRIBE_CHUNK_SECONDS = 300; // 5-minute chunks ensure fast 100% verbatim output with zero summarization
const TRANSLATE_BATCH_SIZE = 16; // 16 paragraphs per call prevents LLM truncation/dropping

function stripCodeFences(raw: string): string {
  return raw
    .replace(/^```[a-zA-Z0-9_-]*\s*\n?/gm, "")
    .replace(/\n?```\s*$/gm, "")
    .trim();
}

function probeAudioDurationSeconds(filePath: string): number {
  try {
    const out = execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] }
    ).trim();
    const val = Number(out);
    return Number.isFinite(val) && val > 0 ? val : TRANSCRIBE_CHUNK_SECONDS;
  } catch {
    return TRANSCRIBE_CHUNK_SECONDS;
  }
}

function splitMp3ForTranscription(
  mp3Path: string,
  chunkDir: string,
  segmentSeconds = TRANSCRIBE_CHUNK_SECONDS
): string[] {
  fs.mkdirSync(chunkDir, { recursive: true });
  const existing = fs
    .readdirSync(chunkDir)
    .filter((f) => f.endsWith(".mp3"))
    .sort()
    .map((f) => path.join(chunkDir, f));
  if (existing.length > 0) return existing;

  const outPattern = path.join(chunkDir, "part_%03d.mp3");
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      mp3Path,
      "-f",
      "segment",
      "-segment_time",
      String(segmentSeconds),
      "-ac",
      "1",
      "-ar",
      "16000",
      "-b:a",
      "32k",
      outPattern,
    ],
    { stdio: "pipe" }
  );
  return fs
    .readdirSync(chunkDir)
    .filter((f) => f.endsWith(".mp3"))
    .sort()
    .map((f) => path.join(chunkDir, f));
}

function formatOffsetTimestamp(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Splits a Burmese/English/Vietnamese transcript into title line + ordered paragraph blocks.
 */
function splitTranscriptBlocks(rawText: string): {
  titleLine: string;
  paragraphs: string[];
} {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { titleLine: "", paragraphs: [] };
  const firstIsTimestamp = /^\[\d{1,3}:\d{2}(?::\d{2})?\]/.test(lines[0]);
  if (firstIsTimestamp) {
    return { titleLine: "", paragraphs: lines };
  }
  return { titleLine: lines[0], paragraphs: lines.slice(1) };
}

function isTransientRetryable(err: unknown): {
  retryable: boolean;
  isMinuteLimit: boolean;
  isOverloaded: boolean;
} {
  const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
  const isMinuteLimit =
    msg.includes("per minute") ||
    msg.includes("rate limit") ||
    msg.includes("too many requests");
  const isOverloaded =
    msg.includes("503") ||
    msg.includes("500") ||
    msg.includes("high demand") ||
    msg.includes("unavailable") ||
    msg.includes("overloaded") ||
    msg.includes("deadline exceeded");
  return {
    retryable: isMinuteLimit || isOverloaded,
    isMinuteLimit,
    isOverloaded,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithRateLimitRetry<T>(
  label: string,
  fn: (model: string) => Promise<T>,
  maxRetries = 4
): Promise<T> {
  let activeModel = TEXT_MODEL;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn(activeModel);
    } catch (err) {
      const { retryable, isMinuteLimit, isOverloaded } = isTransientRetryable(err);
      if (retryable && attempt < maxRetries) {
        // Retry fast free-tier gemini-3.5-flash-lite once before switching to fallback
        if (isOverloaded && activeModel === TEXT_MODEL && attempt >= 1) {
          activeModel = FALLBACK_TEXT_MODEL;
          console.log(
            `        [${label}] ${TEXT_MODEL} still returning 503; switching to ${FALLBACK_TEXT_MODEL} after 5s...`
          );
          await sleep(5_000);
          continue;
        }
        const waitSec = isMinuteLimit ? 25 + attempt * 15 : 6 + attempt * 6;
        console.log(
          `        [${label}] Transient ${isMinuteLimit ? "rate limit" : "503"}, waiting ${waitSec}s before retry (${attempt + 1}/${maxRetries})...`
        );
        await sleep(waitSec * 1000);
        continue;
      }
      throw err;
    }
  }
  throw new Error(`${label} failed after retries.`);
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIdx < items.length) {
        const idx = nextIdx;
        nextIdx += 1;
        results[idx] = await worker(items[idx], idx);
      }
    })
  );
  return results;
}

async function transcribeBurmeseAudio(
  mp3Path: string,
  entry: DriveAudioEntry
): Promise<string> {
  const guide = loadCorrectionGuide();
  const chunkDir = path.join(TMP_AUDIO_ROOT, `chunks_${entry.number}`);
  const resumeDir = path.join(TRANSCRIBE_RESUME_ROOT, entry.number);
  fs.mkdirSync(resumeDir, { recursive: true });

  const parts = splitMp3ForTranscription(
    mp3Path,
    chunkDir,
    TRANSCRIBE_CHUNK_SECONDS
  );

  // Precompute exact cumulative offsets so chunks can be transcribed concurrently in order
  let cumulativeOffsetSec = 0;
  const partMeta = parts.map((filePath, idx) => {
    const duration = probeAudioDurationSeconds(filePath);
    const offsetSec = Math.round(cumulativeOffsetSec);
    cumulativeOffsetSec += duration;
    return { filePath, idx, duration, offsetSec };
  });

  console.log(
    `        Split Burmese audio into ${parts.length} × ${Math.round(TRANSCRIBE_CHUNK_SECONDS / 60)}-min chunks (concurrency 3) for 100% verbatim transcription.`
  );

  const orderedChunks = await runWithConcurrency(
    partMeta,
    3,
    async ({ filePath, idx, duration, offsetSec }) => {
      const resumeFile = path.join(
        resumeDir,
        `part_${String(idx).padStart(3, "0")}.txt`
      );

      if (fs.existsSync(resumeFile) && fs.statSync(resumeFile).size > 40) {
        const cached = fs.readFileSync(resumeFile, "utf-8").trim();
        console.log(
          `        [Chunk ${idx + 1}/${parts.length}] Resumed cached verbatim Burmese (${cached.split("\n").filter(Boolean).length} lines).`
        );
        return cached;
      }

      const audioBase64 = fs.readFileSync(filePath).toString("base64");
      const prompt = [
        `You are a native Myanmar Theravāda Vipassanā transcriptionist (Mahāsi / Aung Thu Kha lineage).`,
        `TASK: Transcribe EVERY SINGLE SPOKEN WORD of this Burmese audio clip into pure, standard Myanmar Unicode script.`,
        `STRICT VERBATIM RULES:`,
        `- 100% WORD-FOR-WORD VERBATIM transcription. NEVER summarize, NEVER condense, NEVER paraphrase, and NEVER skip repetitions, stories, Pāli chanting, or examples.`,
        `- Use ONLY valid Myanmar Unicode characters (plus standard punctuation like ။ ၊). NEVER output Thai characters or Latin gibberish.`,
        `- Break the speech into short natural paragraphs every 25–45 seconds (2–5 sentences per paragraph).`,
        `- Prefix EVERY SINGLE paragraph with its clip-relative timestamp [MM:SS] starting from [00:00] up to [${formatOffsetTimestamp(duration)}].`,
        `- Put each timestamped paragraph on its own single line (no hard line wraps inside a paragraph).`,
        `- Output ONLY the Burmese Unicode transcript lines — NO English commentary, NO headers, NO markdown fences.`,
        guide
          ? `\nMANDATORY BURMESE & PĀLI SPELLING CORRECTION GUIDE (from Sayadaw proofreading):\n${guide}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const res = await callWithRateLimitRetry(
        `Transcribe chunk ${idx + 1}/${parts.length}`,
        (model) =>
          textAi.interactions.create({
            model,
            input: [
              { type: "text", text: prompt },
              { type: "audio", data: audioBase64, mime_type: "audio/mpeg" },
            ],
            generation_config: { thinking_level: "low" },
            store: false,
          })
      );
      const partText = stripCodeFences(res.output_text ?? "");

      if (!partText) {
        throw new Error(
          `Empty Burmese transcription for talk ${entry.number} part ${idx + 1}.`
        );
      }

      const shiftedRaw = partText
        .replace(/\s+(?=\[\d{1,2}:\d{2}\])/g, "\n")
        .replace(
          /\[(\d{1,2}):(\d{2})\]/g,
          (_match, mm: string, ss: string) => {
            const localSec = Number(mm) * 60 + Number(ss);
            return `[${formatOffsetTimestamp(offsetSec + localSec)}]`;
          }
        );

      const rawLines = shiftedRaw
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);

      const mergedLines: string[] = [];
      for (const line of rawLines) {
        const m = line.match(/^(\[\d{1,3}:\d{2}\])\s*(.*)$/);
        if (!m) {
          if (mergedLines.length > 0) {
            mergedLines[mergedLines.length - 1] += ` ${line}`;
          } else {
            mergedLines.push(`[${formatOffsetTimestamp(offsetSec)}] ${line}`);
          }
          continue;
        }
        const [, ts, body] = m;
        if (!body) continue;
        const prev = mergedLines[mergedLines.length - 1];
        if (prev && prev.length < 180) {
          mergedLines[mergedLines.length - 1] = `${prev} ${body}`;
        } else {
          mergedLines.push(`${ts} ${body}`);
        }
      }
      const adjusted = mergedLines.join("\n");

      fs.writeFileSync(resumeFile, `${adjusted}\n`, "utf-8");
      console.log(
        `        [Chunk ${idx + 1}/${parts.length}] Transcribed ${adjusted.split("\n").length} verbatim paragraphs (${adjusted.length} chars, offset ${formatOffsetTimestamp(offsetSec)}).`
      );
      return adjusted;
    }
  );

  const transcriptBlocks: string[] = [entry.originalTitle, ...orderedChunks];
  fs.rmSync(chunkDir, { recursive: true, force: true });
  fs.rmSync(resumeDir, { recursive: true, force: true });
  return `${transcriptBlocks.join("\n")}\n`;
}

async function translateBurmeseTranscript(
  entry: DriveAudioEntry,
  burmText: string,
  target: "eng" | "viet",
  engReference?: string
): Promise<string> {
  const burmParsed = splitTranscriptBlocks(burmText);
  const engParsed = engReference ? splitTranscriptBlocks(engReference) : null;
  const resumeDir = path.join(TRANSLATE_RESUME_ROOT, `${entry.number}_${target}`);
  fs.mkdirSync(resumeDir, { recursive: true });

  const dottedNumber = `${SERIES_NUMBER}.${entry.number}`;
  const titleInstruction =
    target === "eng"
      ? `Translate this Burmese Theravāda Dhamma talk title into a concise, dignified English title (one line only, preserve the talk number prefix "${dottedNumber}. ...", no markdown, no quotes).`
      : `Dịch tiêu đề bài pháp thoại tiếng Miến sau sang tiếng Việt trang nghiêm, tự nhiên (chỉ 1 dòng duy nhất, giữ mã số bài "Số ${dottedNumber}. ...", không thêm markdown hay dấu ngoặc kép).`;

  const titleResumeFile = path.join(resumeDir, "title.txt");
  let translatedTitle = "";
  if (fs.existsSync(titleResumeFile) && fs.statSync(titleResumeFile).size > 2) {
    translatedTitle = fs.readFileSync(titleResumeFile, "utf-8").trim();
  } else {
    const titleInput = engParsed?.titleLine
      ? `BURMESE TITLE: ${burmParsed.titleLine || entry.originalTitle}\nENGLISH TITLE: ${engParsed.titleLine}`
      : burmParsed.titleLine || entry.originalTitle;
    const titleRes = await callWithRateLimitRetry(`Title ${target}`, (model) =>
      textAi.interactions.create({
        model,
        system_instruction: titleInstruction,
        input: titleInput,
        generation_config: { thinking_level: "low" },
        store: false,
      })
    );
    translatedTitle = stripCodeFences(titleRes.output_text ?? "")
      .split(/\n+/)[0]
      ?.trim() || entry.originalTitle;
    fs.writeFileSync(titleResumeFile, `${translatedTitle}\n`, "utf-8");
  }

  const guide = loadCorrectionGuide();
  const batchInstruction =
    target === "eng"
      ? `You are an expert Theravāda Vipassanā Dhamma translator (Mahāsi / Aung Thu Kha tradition). Translate the following Burmese Dhamma transcript batch into calm, clear, 100% faithful English.
STRICT RULES:
- Translate EVERY SINGLE [MM:SS] paragraph completely and faithfully (1-to-1). NEVER summarize, NEVER shorten, NEVER merge, and NEVER drop any paragraph.
- Keep the EXACT SAME [MM:SS] timestamp at the start of every matching paragraph, one paragraph per line.
- Use accurate Pāli diacritics where appropriate (Satipaṭṭhāna, Vipassanā, Nibbāna, saṃsāra, saṅkhāra, anicca, dukkha, anattā, yoniso manasikāra, sīla, samādhi, paññā).
- NEVER insert meta-comments, apologies, or alignment explanations (e.g., no "[Note: ...]" or "[Sorry, ...]").
- Output ONLY the translated timestamped lines — no headers, no commentary, no markdown fences.${
          guide
            ? `\n\nMANDATORY BURMESE DHAMMA CORRECTION & TRANSLATION RULES:\n${guide}`
            : ""
        }`
      : `Bạn là dịch giả chuyên sâu về Pháp hành Thiền Tứ Niệm Xứ (truyền thống Mahāsi / Aung Thu Kha). Hãy dịch trọn vẹn đoạn pháp thoại tiếng Miến sau sang tiếng Việt trang nghiêm, rõ ràng, tự nhiên, chuẩn thuật ngữ Phật học Nguyên thủy (Theravāda).
QUY TẮC NGHIÊM NGẶT:
- Dịch ĐẦY ĐỦ, TRUNG THỰC 100% TỪNG ĐOẠN [MM:SS] theo đúng tỷ lệ 1-1. TUYỆT ĐỐI KHÔNG tóm tắt, KHÔNG rút gọn, KHÔNG gộp đoạn và KHÔNG bỏ sót bất kỳ câu nào.
- Giữ nguyên CHÍNH XÁC từng mốc thời gian [MM:SS] đầu mỗi dòng khớp với bản gốc, mỗi đoạn trên 1 dòng.
- Dùng thuật ngữ Pāli có dấu phụ chuẩn xác khi cần thiết (Satipaṭṭhāna, Vipassanā, Nibbāna, saṃsāra, sīla, samādhi, paññā, anicca, dukkha, anattā...).
- TUYỆT ĐỐI KHÔNG chèn lời xin lỗi, ghi chú căn dòng hay lời bình của người dịch (ví dụ KHÔNG viết "[Xin lỗi, đoạn ...]").
- Chỉ xuất các dòng văn bản đã dịch có mốc [MM:SS], không thêm tiêu đề, lời bình hay markdown.${
          guide
            ? `\n\nQUY TẮC SỬA LỖI TIẾNG MIẾN & DỊCH THUẬT BẮT BUỘC (PHẢI TUÂN THỦ):\n${guide}`
            : ""
        }`;

  const totalParagraphs = burmParsed.paragraphs.length;
  const totalBatches = Math.max(
    1,
    Math.ceil(totalParagraphs / TRANSLATE_BATCH_SIZE)
  );
  const batchIndices = Array.from({ length: totalBatches }, (_, idx) => idx);
  const orderedBatches = await runWithConcurrency(
    batchIndices,
    3,
    async (b) => {
      const start = b * TRANSLATE_BATCH_SIZE;
      const end = Math.min(totalParagraphs, start + TRANSLATE_BATCH_SIZE);
      const burmBatch = burmParsed.paragraphs.slice(start, end);
      const engBatch = engParsed
        ? engParsed.paragraphs.slice(start, end)
        : undefined;

      const batchFile = path.join(
        resumeDir,
        `batch_${String(b).padStart(3, "0")}.txt`
      );

      if (fs.existsSync(batchFile) && fs.statSync(batchFile).size > 20) {
        const cached = fs.readFileSync(batchFile, "utf-8").trim();
        console.log(
          `        [${target.toUpperCase()} Batch ${b + 1}/${totalBatches}] Resumed cached (${cached.split("\n").length}/${burmBatch.length} lines).`
        );
        return cached;
      }

      const inputBody =
        engBatch && engBatch.length > 0
          ? `BURMESE ORIGINAL (${burmBatch.length} paragraphs):\n${burmBatch.join("\n")}\n\nENGLISH REFERENCE (${engBatch.length} paragraphs):\n${engBatch.join("\n")}`
          : `BURMESE ORIGINAL (${burmBatch.length} paragraphs):\n${burmBatch.join("\n")}`;

      const burmBatchLen = burmBatch.join("\n").length;
      const maxExpectedLen = Math.max(9000, burmBatchLen * 4);
      let batchOut = "";
      for (let guardTry = 0; guardTry < 2; guardTry += 1) {
        const interaction = await callWithRateLimitRetry(
          `${target.toUpperCase()} batch ${b + 1}/${totalBatches}`,
          (model) =>
            textAi.interactions.create({
              model,
              system_instruction: batchInstruction,
              input: inputBody,
              generation_config: { thinking_level: "low" },
              store: false,
            })
        );

        const candidate = stripCodeFences(interaction.output_text ?? "")
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .join("\n");

        if (candidate && candidate.length <= maxExpectedLen) {
          batchOut = candidate;
          break;
        }
        console.log(
          `        [${target.toUpperCase()} Batch ${b + 1}/${totalBatches}] Guard rejected abnormal output length (${candidate.length} > ${maxExpectedLen}); retrying cleanly...`
        );
      }

      if (!batchOut) {
        throw new Error(
          `Abnormal or empty ${target} translation returned by Gemini for batch ${b + 1}/${totalBatches}.`
        );
      }

      fs.writeFileSync(batchFile, `${batchOut}\n`, "utf-8");
      console.log(
        `        [${target.toUpperCase()} Batch ${b + 1}/${totalBatches}] Translated ${batchOut.split("\n").length}/${burmBatch.length} paragraphs (${batchOut.length} chars).`
      );
      return batchOut;
    }
  );

  const translatedBlocks: string[] = [translatedTitle, ...orderedBatches];
  fs.rmSync(resumeDir, { recursive: true, force: true });
  return `${translatedBlocks.join("\n")}\n`;
}

function sampleAcrossFullText(text: string, maxChars = 9000): string {
  if (text.length <= maxChars) return text;
  const third = Math.floor(maxChars / 3);
  const midStart = Math.floor((text.length - third) / 2);
  return [
    text.slice(0, third),
    text.slice(midStart, midStart + third),
    text.slice(-third),
  ].join("\n...\n");
}

async function extractNewPaliTerms(
  entry: DriveAudioEntry,
  burmText: string,
  engText: string,
  vietText: string
): Promise<number> {
  const existingIds = new Set(PALI_GLOSSARY.map((t) => t.id.toLowerCase()));
  let appTerms: PaliTerm[] = [];
  if (fs.existsSync(EXTRACTED_PALI_APP_PATH)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(EXTRACTED_PALI_APP_PATH, "utf-8")
      ) as PaliTerm[];
      if (Array.isArray(parsed)) {
        appTerms = parsed;
        for (const item of appTerms) existingIds.add(item.id.toLowerCase());
      }
    } catch {
      appTerms = [];
    }
  }

  let savedList: ExtractedPaliCandidate[] = [];
  if (fs.existsSync(EXTRACTED_PALI_PATH)) {
    try {
      savedList = JSON.parse(
        fs.readFileSync(EXTRACTED_PALI_PATH, "utf-8")
      ) as ExtractedPaliCandidate[];
      for (const item of savedList) {
        existingIds.add(item.id.toLowerCase());
      }
    } catch {
      savedList = [];
    }
  }

  const schema = {
    type: "object",
    properties: {
      terms: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            pali: { type: "string" },
            burmese: { type: "string" },
            englishTerm: { type: "string" },
            vietnameseTerm: { type: "string" },
            phoneticEn: { type: "string" },
            phoneticVi: { type: "string" },
            phoneticMy: { type: "string" },
            category: {
              type: "string",
              enum: ["foundation", "insight", "virtue", "mind", "path"],
            },
            meaningEn: { type: "string" },
            meaningVi: { type: "string" },
            meaningMy: { type: "string" },
            practiceNoteEn: { type: "string" },
            practiceNoteVi: { type: "string" },
            practiceNoteMy: { type: "string" },
            patterns: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: [
            "id",
            "pali",
            "burmese",
            "englishTerm",
            "vietnameseTerm",
            "phoneticEn",
            "phoneticVi",
            "phoneticMy",
            "category",
            "meaningEn",
            "meaningVi",
            "meaningMy",
            "practiceNoteEn",
            "practiceNoteVi",
            "practiceNoteMy",
            "patterns",
          ],
        },
      },
    },
    required: ["terms"],
  };

  const guide = loadCorrectionGuide();
  const paliSystemInstruction = [
    "Extract 4 to 8 important Theravāda Pāli Dhamma terms mentioned in this talk that are NOT already in EXISTING_TERM_IDS.",
    "Provide accurate canonical Myanmar script (e.g. ဈာန်, ကမ္မဋ္ဌာန်း, ဥဒယဗ္ဗယ, စူဠသောတာပန်), concise English/Vietnamese equivalents, authentic syllable-stressed phonetics, concise meanings, practical meditation notes, and text matching patterns (Pāli with & without diacritics + Burmese script) for yogi flashcards.",
    "STRICT PHONETIC RULES:",
    "- phoneticEn MUST use ASCII Latin syllables with hyphens & CAPS stress (e.g. 'sum-SAA-rah', 'pah-TITCH-chah-sah-MOOP-paa-dah'). NEVER leave raw un-syllabified Pāli or diacritics in phoneticEn.",
    "- phoneticMy MUST use spoken Burmese Sayadaw romanization in ASCII Latin with hyphens (e.g. 'thun-dha-ya', 'thee-la', 'nayk-ban', 'doke-kha'). NEVER output Myanmar script, dots '.', or literal Pāli spelling in phoneticMy.",
    "- phoneticVi MUST use clean Vietnamese Latin syllables with hyphens (e.g. 'Săm-sa-ra', 'Pa-tích-cha-sa-múp-pa-đa'). NEVER leak Arabic, Persian, Thai, or Myanmar characters.",
    guide ? `\nREFERENCE PRONUNCIATION & BURMESE SPELLING RULES:\n${guide}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const interaction = await callWithRateLimitRetry(
    `Extract Pali terms #${entry.number}`,
    (model) =>
      textAi.interactions.create({
        model,
        system_instruction: paliSystemInstruction,
        input: `EXISTING_TERM_IDS: ${Array.from(existingIds).join(", ")}\n\nBURMESE:\n${sampleAcrossFullText(burmText, 9000)}\n\nENGLISH:\n${sampleAcrossFullText(engText, 9000)}\n\nVIETNAMESE:\n${sampleAcrossFullText(vietText, 9000)}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
        generation_config: { thinking_level: "low" },
        store: false,
      })
  );

  const rawJson = stripCodeFences(interaction.output_text ?? "{}");
  const validCategories = new Set<PaliCategory>([
    "foundation",
    "insight",
    "virtue",
    "mind",
    "path",
  ]);

  let added = 0;
  try {
    const parsed = JSON.parse(rawJson) as {
      terms?: Array<
        ExtractedPaliCandidate & {
          category?: PaliCategory;
          practiceNoteEn?: string;
          practiceNoteVi?: string;
          practiceNoteMy?: string;
          patterns?: string[];
        }
      >;
    };
    for (const term of parsed.terms ?? []) {
      const cleanId = term.id
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (!cleanId || existingIds.has(cleanId)) continue;
      existingIds.add(cleanId);

      const category: PaliCategory =
        term.category && validCategories.has(term.category)
          ? term.category
          : "foundation";

      const patternSet = new Set<string>(
        [term.pali, term.burmese, ...(term.patterns ?? [])]
          .map((p) => p?.trim())
          .filter((p): p is string => Boolean(p) && p.length >= 2)
      );

      const sanitizeAsciiPhonetic = (raw: string, fallback: string): string => {
        const clean = raw
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9,\-\s]/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        return clean || fallback;
      };
      const sanitizeVietPhonetic = (raw: string, fallback: string): string => {
        const clean = raw
          .replace(/[\u0600-\u06FF\u0E00-\u0E7F\u1000-\u109F]/g, "")
          .replace(/\s+/g, " ")
          .trim();
        return clean || fallback;
      };

      const safePhoneticEn = sanitizeAsciiPhonetic(term.phoneticEn, term.pali);
      const safePhoneticMy = sanitizeAsciiPhonetic(term.phoneticMy, safePhoneticEn);
      const safePhoneticVi = sanitizeVietPhonetic(term.phoneticVi, safePhoneticEn);

      appTerms.push({
        id: cleanId,
        pali: term.pali.trim(),
        burmese: term.burmese.trim(),
        englishTerm: term.englishTerm.trim(),
        vietnameseTerm: term.vietnameseTerm.trim(),
        phoneticEn: safePhoneticEn,
        phoneticVi: safePhoneticVi,
        phoneticMy: safePhoneticMy,
        category,
        meaning: {
          vi: term.meaningVi.trim(),
          en: term.meaningEn.trim(),
          my: term.meaningMy.trim(),
        },
        practiceNote: {
          vi: (term.practiceNoteVi || term.meaningVi).trim(),
          en: (term.practiceNoteEn || term.meaningEn).trim(),
          my: (term.practiceNoteMy || term.meaningMy).trim(),
        },
        patterns: Array.from(patternSet),
      });

      savedList.push({
        id: cleanId,
        pali: term.pali,
        burmese: term.burmese,
        englishTerm: term.englishTerm,
        vietnameseTerm: term.vietnameseTerm,
        phoneticEn: safePhoneticEn,
        phoneticVi: safePhoneticVi,
        phoneticMy: safePhoneticMy,
        meaningEn: term.meaningEn,
        meaningVi: term.meaningVi,
        meaningMy: term.meaningMy,
        sourceTalk: `${SERIES_NUMBER}.${entry.number} ${entry.originalTitle}`,
      });
      added += 1;
    }
  } catch {
    // Non-fatal parse error
  }

  fs.mkdirSync(path.dirname(EXTRACTED_PALI_PATH), { recursive: true });
  fs.writeFileSync(
    EXTRACTED_PALI_PATH,
    `${JSON.stringify(savedList, null, 2)}\n`,
    "utf-8"
  );
  fs.mkdirSync(path.dirname(EXTRACTED_PALI_APP_PATH), { recursive: true });
  fs.writeFileSync(
    EXTRACTED_PALI_APP_PATH,
    `${JSON.stringify(appTerms, null, 2)}\n`,
    "utf-8"
  );
  return added;
}

function cleanDiscourseLineTitle(
  rawText: string,
  fallback: string
): string {
  const firstNonEmpty =
    rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && !/^\[\d{1,2}:\d{2}(?::\d{2})?\]/.test(line)) ??
    "";
  const cleaned = firstNonEmpty
    .replace(/^(?:Số|So|No\.?|Talk|#)\s*/i, "")
    .replace(/^\(?\d+(?:\.\d+)?\)?[.\-:\s]*/, "")
    .trim();
  return cleaned || fallback;
}

/**
 * Registers or updates a Folder 1 discourse (e.g. `1.006`) inside `public/content/archive.json`
 * under `Aung Thu Kha Tradition` / `Ven. Thantitharra` so it displays and sorts immediately
 * alongside `3.001`–`3.012` without creating a duplicate teacher or lineage group.
 */
function registerDiscourseMetaInArchive(
  entry: DriveAudioEntry,
  burmText: string,
  engText: string,
  vietText: string
): void {
  if (!fs.existsSync(ARCHIVE_JSON_PATH)) return;
  try {
    const raw = fs.readFileSync(ARCHIVE_JSON_PATH, "utf-8");
    const archive = JSON.parse(raw) as {
      version?: number;
      updatedAt?: string;
      discourseMeta?: Record<string, Record<string, unknown>>;
      [key: string]: unknown;
    };
    if (!archive || typeof archive !== "object") return;
    if (!archive.discourseMeta || typeof archive.discourseMeta !== "object") {
      archive.discourseMeta = {};
    }

    const dottedNumber = `${SERIES_NUMBER}.${entry.number}`;
    const canonicalId = `${SERIES_FOLDER_NAME}::${SERIES_FOLDER_NAME}::${dottedNumber}`;
    const fallbackMy = entry.originalTitle.replace(/^\(?\d+(?:\.\d+)?\)?\s*/, "").trim();
    const titleMy = cleanDiscourseLineTitle(burmText, fallbackMy || `Dhamma Talk ${dottedNumber}`);
    const titleEn = cleanDiscourseLineTitle(engText, `Dhamma Talk ${dottedNumber}`);
    const titleVi = cleanDiscourseLineTitle(vietText, `Bài Pháp Thoại ${dottedNumber}`);

    const existing = archive.discourseMeta[canonicalId] ?? {};
    const existingExternalAudio =
      existing.externalAudioUrls && typeof existing.externalAudioUrls === "object"
        ? (existing.externalAudioUrls as Record<string, string>)
        : {};
    const driveBurmeseStreamUrl = `https://drive.usercontent.google.com/download?id=${entry.fileId}&export=download&confirm=t`;

    archive.discourseMeta[canonicalId] = {
      ...existing,
      lineage: DEFAULT_LINEAGE_DISPLAY,
      sayadaw: DEFAULT_SAYADAW_DISPLAY,
      number: dottedNumber,
      slugTitle: titleEn || "Dhamma Talk",
      title: {
        vi: titleVi,
        en: titleEn,
        my: titleMy,
      },
      dateRaw: typeof existing.dateRaw === "string" ? existing.dateRaw : "",
      keywords: Array.isArray(existing.keywords) ? existing.keywords : [],
      externalAudioUrls: {
        ...existingExternalAudio,
        burm: driveBurmeseStreamUrl,
      },
    };
    archive.updatedAt = new Date().toISOString();

    const tmpPath = `${ARCHIVE_JSON_PATH}.tmp`;
    fs.writeFileSync(tmpPath, `${JSON.stringify(archive, null, 2)}\n`, "utf-8");
    fs.renameSync(tmpPath, ARCHIVE_JSON_PATH);
  } catch (err) {
    console.warn(
      `  [archive.json] Warning: could not update metadata for ${SERIES_NUMBER}.${entry.number}:`,
      err instanceof Error ? err.message : String(err)
    );
  }
}

function parseCliArgs(argv: string[]) {
  const getVal = (flag: string): string | undefined => {
    const idx = argv.indexOf(flag);
    return idx >= 0 && idx + 1 < argv.length ? argv[idx + 1] : undefined;
  };
  return {
    dryRun: argv.includes("--dry-run"),
    textOnly: argv.includes("--text-only"),
    folderId: getVal("--folder-id") || DEFAULT_DRIVE_FOLDER_ID,
    startNum: Number(getVal("--start") || "1"),
    maxTalks: Number(getVal("--max-talks") || "1"),
    maxTtsRequests: Number(getVal("--max-tts-requests") || "18"),
  };
}

async function main(): Promise<void> {
  const opts = parseCliArgs(process.argv.slice(2));
  console.log(
    `[drive:process] Scanning public Google Drive folder ${opts.folderId}...`
  );
  const allEntries = await listPublicDriveMp3s(opts.folderId);
  const eligible = allEntries.filter((e) => e.numericOrder >= opts.startNum);

  console.log(
    `[drive:process] Discovered ${allEntries.length} valid Burmese MP3 talks (${eligible.length} from #${String(opts.startNum).padStart(3, "0")} onward).`
  );

  const state = loadState(opts.folderId);
  let completedCount = 0;
  for (const e of allEntries) {
    if (state.talks[e.number]?.completed) completedCount += 1;
  }

  // Strictly sequential ("cuốn chiếu"):
  // - In normal mode: pick the FIRST talk that hasn't finished all 6 stages (text + audio).
  // - In --text-only mode: pick the FIRST talk that hasn't finished Stages 1-4 (text + Pāli flashcards).
  const pendingQueue = eligible.filter((e) => {
    const st = state.talks[e.number];
    if (!st) return true;
    if (opts.textOnly) {
      return !(
        st.stages.burmTxt &&
        st.stages.engTxt &&
        st.stages.vietTxt &&
        st.stages.paliTerms
      );
    }
    return !st.completed;
  });
  const textCompletedCount = allEntries.filter((e) => {
    const st = state.talks[e.number];
    return Boolean(
      st?.stages.burmTxt &&
        st?.stages.engTxt &&
        st?.stages.vietTxt &&
        st?.stages.paliTerms
    );
  }).length;
  console.log(
    `[drive:process] Folder 01 progress — Full (text+audio): ${completedCount}/${allEntries.length} | Text+Flashcards: ${textCompletedCount}/${allEntries.length} | Pending queue: ${pendingQueue.length}`
  );

  if (pendingQueue.length === 0) {
    console.log("[drive:process] All talks in this Drive folder are 100% completed!");
    return;
  }

  if (opts.dryRun) {
    const nextTalk = pendingQueue[0];
    console.log("\n--- DRY RUN (Sequential 'Cuốn Chiếu' Plan) ---");
    console.log(`Next active talk: #${nextTalk.number} — ${nextTalk.originalTitle}`);
    console.log(`  Drive ID: ${nextTalk.fileId}`);
    console.log(
      `  Burmese txt -> ${path.relative(ROOT, path.join(TEXT_OUT_DIR, `${nextTalk.fileStem}_burm.txt`))}`
    );
    console.log(
      `  English txt -> ${path.relative(ROOT, path.join(TEXT_OUT_DIR, `${nextTalk.fileStem}_eng.txt`))}`
    );
    console.log(
      `  Viet txt    -> ${path.relative(ROOT, path.join(TEXT_OUT_DIR, `${nextTalk.fileStem}_viet.txt`))}`
    );
    console.log(
      `  EN 64k MP3  -> ${path.relative(ROOT, path.join(AUDIO_EN_OUT_DIR, `${nextTalk.fileStem}_eng.mp3`))}`
    );
    console.log(
      `  VI 64k MP3  -> ${path.relative(ROOT, path.join(AUDIO_VI_OUT_DIR, `${nextTalk.fileStem}_viet.mp3`))}`
    );
    console.log(
      `  ASR Guide   -> ${fs.existsSync(GUIDE_PATH) ? "LOADED (training/gemini_burmese_correction_guide.md)" : "not found"}`
    );
    console.log(
      `  Rule        -> Talk #${nextTalk.number} MUST finish all 6 stages before #${pendingQueue[1]?.number ?? "end"} starts.`
    );
    return;
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    throw new Error("GEMINI_API_KEY is required in environment / Secrets.");
  }

  let processedThisRun = 0;

  for (const entry of pendingQueue) {
    if (processedThisRun >= opts.maxTalks) break;

    const burmPath = path.join(TEXT_OUT_DIR, `${entry.fileStem}_burm.txt`);
    const engPath = path.join(TEXT_OUT_DIR, `${entry.fileStem}_eng.txt`);
    const vietPath = path.join(TEXT_OUT_DIR, `${entry.fileStem}_viet.txt`);
    const engAudioPath = path.join(AUDIO_EN_OUT_DIR, `${entry.fileStem}_eng.mp3`);
    const vietAudioPath = path.join(AUDIO_VI_OUT_DIR, `${entry.fileStem}_viet.mp3`);

    const talkState: TalkPipelineState = state.talks[entry.number] ?? {
      number: entry.number,
      fileId: entry.fileId,
      originalTitle: entry.originalTitle,
      fileStem: entry.fileStem,
      driveViewUrl: `https://drive.google.com/file/d/${entry.fileId}/view`,
      stages: {
        burmTxt: fs.existsSync(burmPath),
        engTxt: fs.existsSync(engPath),
        vietTxt: fs.existsSync(vietPath),
        paliTerms: false,
        engAudio: fs.existsSync(engAudioPath),
        vietAudio: fs.existsSync(vietAudioPath),
      },
      completed: false,
      updatedAt: new Date().toISOString(),
    };
    state.talks[entry.number] = talkState;

    console.log(
      `\n=== [Talk #${entry.number}] ${entry.originalTitle} (Sequential 'Cuốn Chiếu') ===`
    );

    try {
      // Stage 1: Download temp MP3 -> Transcribe Burmese (with ASR guide injected)
      if (!talkState.stages.burmTxt || !fs.existsSync(burmPath)) {
        const tmpMp3 = path.join(TMP_AUDIO_ROOT, `${entry.number}.mp3`);
        console.log("  [1/6] Downloading original Burmese MP3 to /tmp (not committed to git)...");
        await downloadDriveFile(entry.fileId, tmpMp3);
        console.log("  [1/6] Transcribing Burmese with Sayadaw ASR correction guide...");
        const burmText = await transcribeBurmeseAudio(tmpMp3, entry);
        fs.mkdirSync(TEXT_OUT_DIR, { recursive: true });
        fs.writeFileSync(burmPath, burmText, "utf-8");
        fs.rmSync(tmpMp3, { force: true });
        talkState.stages.burmTxt = true;
        talkState.lastMessage = "Burmese transcription saved.";
        saveState(state);
      }

      const burmText = fs.readFileSync(burmPath, "utf-8");

      // Stage 2: Translate Burmese -> English
      if (!talkState.stages.engTxt || !fs.existsSync(engPath)) {
        console.log("  [2/6] Translating Burmese -> English (batched 1-to-1 verbatim)...");
        const engText = await translateBurmeseTranscript(entry, burmText, "eng");
        fs.writeFileSync(engPath, engText, "utf-8");
        talkState.stages.engTxt = true;
        talkState.lastMessage = "English translation saved.";
        saveState(state);
      }

      const engText = fs.readFileSync(engPath, "utf-8");

      // Stage 3: Translate Burmese + English -> Vietnamese
      if (!talkState.stages.vietTxt || !fs.existsSync(vietPath)) {
        console.log("  [3/6] Translating Burmese -> Vietnamese (batched 1-to-1 verbatim)...");
        const vietText = await translateBurmeseTranscript(
          entry,
          burmText,
          "viet",
          engText
        );
        fs.writeFileSync(vietPath, vietText, "utf-8");
        talkState.stages.vietTxt = true;
        talkState.lastMessage = "Vietnamese translation saved.";
        saveState(state);
      }

      const vietText = fs.readFileSync(vietPath, "utf-8");

      // Register / sync Folder 1 metadata (1.001..1.235) into public/content/archive.json
      registerDiscourseMetaInArchive(entry, burmText, engText, vietText);

      // Stage 4: Extract new Pāli flashcard terms
      if (!talkState.stages.paliTerms) {
        console.log("  [4/6] Extracting new Pāli terms for flashcards...");
        const added = await extractNewPaliTerms(entry, burmText, engText, vietText);
        talkState.stages.paliTerms = true;
        talkState.lastMessage = `Extracted ${added} new Pāli flashcard terms.`;
        saveState(state);
      }

      if (opts.textOnly) {
        console.log(
          `  [--text-only] Finished text & Pāli extraction for Talk #${entry.number}. Stopping before TTS.`
        );
        processedThisRun += 1;
        continue;
      }

      // Stage 5: Resumable EN TTS -> 64kbps mono MP3
      if (!talkState.stages.engAudio || !fs.existsSync(engAudioPath)) {
        console.log("  [5/6] Synthesizing EN audio (resumable -> 64kbps MP3)...");
        const res = await generateDiscourseAudioResumable({
          inputTextPath: engPath,
          outputAudioPath: engAudioPath,
          resumeDir: path.join(TTS_RESUME_ROOT, `${entry.number}_eng`),
          lang: "eng",
          maxNewRequestsThisRun: opts.maxTtsRequests,
        });
        console.log(`        ${res.message}`);
        talkState.lastMessage = `EN TTS: ${res.message}`;
        if (!res.completed) {
          saveState(state);
          console.log(
            `[drive:process] Pausing cleanly on Talk #${entry.number} (EN audio ${res.chunksCompleted}/${res.chunksTotal}). Run again tomorrow to finish #${entry.number} before starting #${pendingQueue[1]?.number ?? "next"}.`
          );
          return;
        }
        talkState.stages.engAudio = true;
        saveState(state);
      }

      // Stage 6: Resumable VI TTS -> 64kbps mono MP3
      if (!talkState.stages.vietAudio || !fs.existsSync(vietAudioPath)) {
        console.log("  [6/6] Synthesizing VI audio (resumable -> 64kbps MP3)...");
        const res = await generateDiscourseAudioResumable({
          inputTextPath: vietPath,
          outputAudioPath: vietAudioPath,
          resumeDir: path.join(TTS_RESUME_ROOT, `${entry.number}_viet`),
          lang: "viet",
          maxNewRequestsThisRun: opts.maxTtsRequests,
        });
        console.log(`        ${res.message}`);
        talkState.lastMessage = `VI TTS: ${res.message}`;
        if (!res.completed) {
          saveState(state);
          console.log(
            `[drive:process] Pausing cleanly on Talk #${entry.number} (VI audio ${res.chunksCompleted}/${res.chunksTotal}). Run again tomorrow to finish #${entry.number} before starting #${pendingQueue[1]?.number ?? "next"}.`
          );
          return;
        }
        talkState.stages.vietAudio = true;
        saveState(state);
      }

      talkState.completed = true;
      talkState.lastMessage = "All 6 stages completed (text, Pāli, EN & VI 64kbps MP3).";
      saveState(state);
      processedThisRun += 1;
      console.log(`  [DONE] Talk #${entry.number} 100% complete!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      talkState.lastMessage = `Paused with error: ${msg.slice(0, 200)}`;
      saveState(state);
      if (isQuotaError(err)) {
        console.log(
          `[drive:process] Free Gemini daily quota reached on Talk #${entry.number}. Progress saved cleanly — re-run tomorrow to finish #${entry.number} first.`
        );
        return;
      }
      throw err;
    }
  }
}

const isCliEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith("process-drive-discourses.ts");

if (isCliEntry) {
  main().catch((err) => {
    console.error("[drive:process] Error:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
