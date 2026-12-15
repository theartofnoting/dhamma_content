import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import {
  buildStyleDirective,
  chunkParagraphsForTts,
  DEFAULT_GEMINI_VOICE,
  generateDiscourseWav,
  prepareTranscriptForTts,
  type TtsTargetLang,
} from "../src/server/geminiTts.ts";

interface BatchJob {
  inputTextPath: string;
  outputWavPath: string;
  lang: TtsTargetLang;
}

const DEFAULT_TEXT_DIR = path.resolve(
  "public/assets/discourses/text/Aung Thu Kha"
);
const DEFAULT_AUDIO_ROOT = path.resolve(
  "public/assets/discourses/audio/Aung Thu Kha"
);

function discoverMissingJobs(numbersFilter: Set<string> | null, force: boolean): BatchJob[] {
  if (!fs.existsSync(DEFAULT_TEXT_DIR)) return [];
  const files = fs.readdirSync(DEFAULT_TEXT_DIR).sort();
  const jobs: BatchJob[] = [];

  for (const file of files) {
    const match = file.match(/^(\d{3})_(.+)_(eng|viet)\.txt$/i);
    if (!match) continue;
    const [, num, middle, rawLang] = match;
    const lang = rawLang.toLowerCase() as TtsTargetLang;
    if (numbersFilter && !numbersFilter.has(num)) continue;

    const folder = lang === "eng" ? "3_eng" : "3_viet";
    const outputWavPath = path.join(
      DEFAULT_AUDIO_ROOT,
      folder,
      `${num}_${middle}_${lang}.wav`
    );
    if (!force && fs.existsSync(outputWavPath)) continue;

    jobs.push({
      inputTextPath: path.join(DEFAULT_TEXT_DIR, file),
      outputWavPath,
      lang,
    });
  }

  return jobs;
}

/**
 * Reusable CLI to synthesize missing discourse WAV files using Gemini 3.8 Flash Lite TTS.
 *
 * Examples:
 *   npx tsx scripts/generate-gemini-tts.ts --numbers 007,008,009,010
 *   npx tsx scripts/generate-gemini-tts.ts --numbers 007,008,009,010 --dry-run
 *   npx tsx scripts/generate-gemini-tts.ts --missing
 *   npx tsx scripts/generate-gemini-tts.ts <input.txt> <output.wav> <eng|viet> [voice]
 */
async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const voiceIdx = args.indexOf("--voice");
  const voice =
    voiceIdx !== -1 && args[voiceIdx + 1]
      ? args[voiceIdx + 1]
      : DEFAULT_GEMINI_VOICE;

  let jobs: BatchJob[] = [];

  if (args.includes("--missing") || args.includes("--numbers")) {
    const numIdx = args.indexOf("--numbers");
    let numbersFilter: Set<string> | null = null;
    if (numIdx !== -1 && args[numIdx + 1]) {
      numbersFilter = new Set(
        args[numIdx + 1]
          .split(",")
          .map((s) => s.trim().padStart(3, "0"))
          .filter(Boolean)
      );
    }
    jobs = discoverMissingJobs(numbersFilter, force);
  } else {
    const positional = args.filter((a) => !a.startsWith("--"));
    const [inputArg, outputArg, langArg] = positional;
    if (!inputArg || !outputArg || (langArg !== "eng" && langArg !== "viet")) {
      console.error(
        "Usage:\n" +
          "  npx tsx scripts/generate-gemini-tts.ts --numbers 007,008,009,010 [--dry-run] [--force] [--voice Charon]\n" +
          "  npx tsx scripts/generate-gemini-tts.ts --missing [--dry-run] [--force]\n" +
          "  npx tsx scripts/generate-gemini-tts.ts <input.txt> <output.wav> <eng|viet> [--voice Charon]"
      );
      process.exit(1);
    }
    jobs = [
      {
        inputTextPath: path.resolve(inputArg),
        outputWavPath: path.resolve(outputArg),
        lang: langArg,
      },
    ];
  }

  if (jobs.length === 0) {
    console.log("[gemini-tts] No missing audio files to generate.");
    return;
  }

  console.log(
    `[gemini-tts] Found ${jobs.length} file(s) | model=gemini-3.8-flash-lite-tts | voice=${voice}${dryRun ? " (DRY RUN)" : ""}`
  );

  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i];
    const label = `[${i + 1}/${jobs.length}] ${path.basename(job.outputWavPath)}`;
    if (dryRun) {
      const raw = fs.readFileSync(job.inputTextPath, "utf-8");
      const paragraphs = prepareTranscriptForTts(raw, job.lang);
      const chunks = chunkParagraphsForTts(paragraphs, 680);
      console.log(`\n${label} (${chunks.length} chunk${chunks.length === 1 ? "" : "s"}):`);
      chunks.forEach((chunk, idx) => {
        console.log(`  --- Chunk ${idx + 1} (${chunk.length} chars) ---`);
        console.log(`  Style: ${buildStyleDirective(chunk, job.lang)}`);
        console.log(`  Text : ${chunk.replace(/\n+/g, " / ")}`);
      });
      continue;
    }

    console.log(`${label}: synthesizing...`);
    const result = await generateDiscourseWav({
      inputTextPath: job.inputTextPath,
      outputWavPath: job.outputWavPath,
      lang: job.lang,
      voice,
    });
    console.log(
      `${label}: OK | ${result.durationSec}s | ${(result.sizeBytes / 1024).toFixed(1)} KB | chunks=${result.chunkCount} | minPeak=${result.minPeakAmp} | maxGap=${result.maxGapSec}s`
    );
  }
}

main().catch((err) => {
  console.error("[gemini-tts] FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
