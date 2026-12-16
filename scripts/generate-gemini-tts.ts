import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PALI_GLOSSARY } from "../src/data/paliGlossary.ts";
import {
  buildPaliTermTtsSpec,
  buildStyleDirective,
  chunkParagraphsForTts,
  DEFAULT_GEMINI_VOICE,
  generateDiscourseWav,
  prepareTranscriptForTts,
  synthesizePaliTermAudio,
  type PaliPronounceLang,
  type TtsTargetLang,
} from "../src/server/geminiTts.ts";

/**
 * ARCHITECTURAL DECISION (ADR-007 & ADR-008 — Generate Once Offline, Commit to GitHub Forever):
 * - All Gemini TTS voice synthesis happens ONLY through this explicit offline CLI script,
 *   NEVER automatically on visitor traffic in production.
 * - Generated `.wav` files are saved directly into `public/assets/...` so they are committed
 *   to GitHub once and served statically at $0 cost forever on GitHub Pages.
 * - Existing valid `.wav` files are strictly skipped by default (unless `--force` is passed)
 *   so re-running after a free-tier daily quota limit (`429`) resumes cleanly without ever
 *   regenerating or re-paying for completed clips.
 */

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
const DEFAULT_PALI_AUDIO_DIR = path.resolve("public/assets/pali/audio");
const ALL_PALI_LANGS: PaliPronounceLang[] = ["pali", "burm", "eng", "viet"];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
    const outputMp3Path = path.join(
      DEFAULT_AUDIO_ROOT,
      folder,
      `${num}_${middle}_${lang}.mp3`
    );
    const hasWav =
      fs.existsSync(outputWavPath) && fs.statSync(outputWavPath).size > 44;
    const hasMp3 =
      fs.existsSync(outputMp3Path) && fs.statSync(outputMp3Path).size > 44;
    if (!force && (hasWav || hasMp3)) {
      continue;
    }

    jobs.push({
      inputTextPath: path.join(DEFAULT_TEXT_DIR, file),
      outputWavPath,
      lang,
    });
  }

  return jobs;
}

async function runPaliBatch(args: string[], voice: string, dryRun: boolean, force: boolean) {
  const langsIdx = args.indexOf("--langs");
  const requestedLangs: PaliPronounceLang[] =
    langsIdx !== -1 && args[langsIdx + 1]
      ? (args[langsIdx + 1]
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter((s): s is PaliPronounceLang =>
            ALL_PALI_LANGS.includes(s as PaliPronounceLang)
          ))
      : ALL_PALI_LANGS;

  const limitIdx = args.indexOf("--limit");
  const maxCount =
    limitIdx !== -1 && args[limitIdx + 1]
      ? Math.max(1, Number.parseInt(args[limitIdx + 1], 10) || 0)
      : Number.POSITIVE_INFINITY;

  const delayIdx = args.indexOf("--delay");
  const delayMs =
    delayIdx !== -1 && args[delayIdx + 1]
      ? Math.max(0, Number.parseInt(args[delayIdx + 1], 10) || 1500)
      : 1500;

  const termsIdx = args.indexOf("--terms");
  const termFilter =
    termsIdx !== -1 && args[termsIdx + 1]
      ? new Set(
          args[termsIdx + 1]
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        )
      : null;

  fs.mkdirSync(DEFAULT_PALI_AUDIO_DIR, { recursive: true });

  const pending: Array<{
    term: (typeof PALI_GLOSSARY)[number];
    lang: PaliPronounceLang;
    outputWavPath: string;
  }> = [];
  let alreadyCachedCount = 0;

  // Order by language priority (pali -> burm -> eng -> viet) or requested order so the most
  // irreplaceable voices (authentic Pāli & Burmese) are generated and saved into GitHub first.
  for (const lang of requestedLangs) {
    for (const term of PALI_GLOSSARY) {
      if (termFilter && !termFilter.has(term.id)) continue;
      const outputWavPath = path.join(DEFAULT_PALI_AUDIO_DIR, `${term.id}_${lang}.wav`);
      if (!force && fs.existsSync(outputWavPath) && fs.statSync(outputWavPath).size > 44) {
        alreadyCachedCount += 1;
        continue;
      }
      pending.push({ term, lang, outputWavPath });
    }
  }

  const totalClips = alreadyCachedCount + pending.length;
  console.log(
    `[pali-tts] Saved in repo: ${alreadyCachedCount}/${totalClips} | Missing: ${pending.length} | voice=${voice}${dryRun ? " (DRY RUN)" : ""}`
  );

  if (pending.length === 0) {
    console.log("[pali-tts] All Pāli flashcard audio clips are already saved in public/assets/pali/audio/.");
    return;
  }

  const toRun = pending.slice(0, maxCount);
  let generated = 0;

  for (let i = 0; i < toRun.length; i += 1) {
    const { term, lang, outputWavPath } = toRun[i];
    const tag = `[${i + 1}/${toRun.length}] ${term.id}_${lang}.wav`;

    if (dryRun) {
      const spec = buildPaliTermTtsSpec(term, lang);
      console.log(`${tag} | lang=${spec.languageCode} | text="${spec.text}"`);
      continue;
    }

    try {
      const wavBuf = await synthesizePaliTermAudio({
        term,
        lang,
        outputWavPath,
        voice,
      });
      generated += 1;
      console.log(`${tag}: OK (${(wavBuf.length / 1024).toFixed(1)} KB)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`${tag}: STOPPED (${msg})`);
      if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
        const remaining = pending.length - generated;
        console.log(
          `[pali-tts] Free quota reached after generating ${generated} clip(s). ` +
            `${alreadyCachedCount + generated}/${totalClips} saved in public/assets/pali/audio/. ` +
            `Re-run the exact same command in the next quota window to resume (${remaining} remaining).`
        );
        return;
      }
      throw err;
    }

    if (i < toRun.length - 1 && delayMs > 0) {
      await sleep(delayMs);
    }
  }

  console.log(
    `[pali-tts] Done! Generated ${generated} new clip(s). Total saved in public/assets/pali/audio/: ${alreadyCachedCount + generated}/${totalClips}.`
  );
}

/**
 * Reusable offline CLI to synthesize missing discourse or Pāli flashcard WAV files
 * into `public/assets/` for permanent zero-cost GitHub hosting.
 *
 * Examples:
 *   npx tsx scripts/generate-gemini-tts.ts --pali [--langs pali,burm,eng,viet] [--limit 20] [--dry-run]
 *   npx tsx scripts/generate-gemini-tts.ts --numbers 007,008,009,010 [--dry-run] [--force]
 *   npx tsx scripts/generate-gemini-tts.ts --missing [--dry-run] [--force]
 *   npx tsx scripts/generate-gemini-tts.ts <input.txt> <output.wav> <eng|viet> [--voice Charon]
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

  if (args.includes("--pali")) {
    await runPaliBatch(args, voice, dryRun, force);
    return;
  }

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
          "  npx tsx scripts/generate-gemini-tts.ts --pali [--langs pali,burm,eng,viet] [--terms satipatthana,vipassana] [--limit N] [--delay 1500] [--dry-run] [--force]\n" +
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

  const succeeded: string[] = [];
  const failed: Array<{ file: string; reason: string }> = [];

  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i];
    const baseName = path.basename(job.outputWavPath);
    const label = `[${i + 1}/${jobs.length}] ${baseName}`;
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
    try {
      const result = await generateDiscourseWav({
        inputTextPath: job.inputTextPath,
        outputWavPath: job.outputWavPath,
        lang: job.lang,
        voice,
      });
      succeeded.push(baseName);
      console.log(
        `${label}: OK | ${result.durationSec}s | ${(result.sizeBytes / 1024).toFixed(1)} KB | chunks=${result.chunkCount} | minPeak=${result.minPeakAmp} | maxGap=${result.maxGapSec}s`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      failed.push({ file: baseName, reason });
      console.error(`${label}: FAILED (${reason})`);
      if (reason.includes("429") || reason.includes("RESOURCE_EXHAUSTED")) {
        console.error(
          "[gemini-tts] Daily/rate quota hit — stopping batch safely so remaining files can be resumed via `--missing`."
        );
        break;
      }
    }
  }

  if (!dryRun) {
    console.log(
      `[gemini-tts] Summary: ${succeeded.length} succeeded, ${failed.length} failed.`
    );
    if (failed.length > 0) {
      console.error(
        `[gemini-tts] Incomplete/missing files:\n` +
          failed.map((f) => `  - ${f.file}: ${f.reason}`).join("\n")
      );
      process.exit(1);
    }
  }
}

main().catch((err) => {
  console.error("[gemini-tts] FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
