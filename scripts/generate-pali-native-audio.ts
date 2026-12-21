import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PALI_GLOSSARY, type PaliAudioLang, type PaliTerm } from "../src/data/paliGlossary.ts";
import {
  formatVietnameseForSpeech,
  paliIastToSinhala,
} from "../src/shared/paliPhonetics.ts";

/**
 * Offline zero-cost generator for authentic native flashcard pronunciation clips:
 *   - `burm`: Native Myanmar voice (`tl=my`) reading Myanmar script directly
 *   - `viet`: Native Vietnamese voice (`tl=vi`) reading sanitized Vietnamese term
 *   - `pali`: Native Theravāda Sinhala voice (`tl=si`) reading lossless IAST->Sinhala Pāli
 *   - `eng` : Native English voice (`tl=en`) reading concise English term
 *
 * Outputs compact 64 kbps mono 24 kHz MP3 files (~10–18 KB each) under
 * `public/assets/pali/audio/<termId>_<lang>.mp3` for permanent zero-cost GitHub Pages hosting.
 *
 * Usage:
 *   npx tsx scripts/generate-pali-native-audio.ts [--langs pali,burm,viet,eng] [--force] [--terms vipassana,satipatthana]
 */

const AUDIO_DIR = path.resolve("public/assets/pali/audio");
const ALL_LANGS: PaliAudioLang[] = ["pali", "burm", "viet", "eng"];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildQueryForTerm(
  term: PaliTerm,
  lang: PaliAudioLang
): { tl: string; text: string } {
  if (lang === "burm") {
    return { tl: "my", text: term.burmese.trim() };
  }
  if (lang === "viet") {
    return { tl: "vi", text: formatVietnameseForSpeech(term.vietnameseTerm) };
  }
  if (lang === "pali") {
    return { tl: "si", text: paliIastToSinhala(term.pali) };
  }
  return { tl: "en", text: term.englishTerm.trim() };
}

async function fetchNativeTtsMp3(tl: string, text: string): Promise<Buffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
    tl
  )}&q=${encodeURIComponent(text)}`;

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!ct.includes("audio")) {
        throw new Error(`Unexpected content-type: ${ct}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 512) {
        throw new Error(`Audio payload too small (${buf.length} bytes)`);
      }
      return buf;
    } catch (err) {
      if (attempt === 4) throw err;
      await sleep(750 * attempt);
    }
  }
  throw new Error("Unreachable");
}

function probeDurationSec(filePath: string): number {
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
    { encoding: "utf8" }
  ).trim();
  const dur = Number.parseFloat(out);
  return Number.isFinite(dur) ? dur : 0;
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");

  const langsIdx = args.indexOf("--langs");
  const langs: PaliAudioLang[] =
    langsIdx !== -1 && args[langsIdx + 1]
      ? args[langsIdx + 1]
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter((s): s is PaliAudioLang => ALL_LANGS.includes(s as PaliAudioLang))
      : ALL_LANGS;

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

  const concurrencyIdx = args.indexOf("--concurrency");
  const concurrency =
    concurrencyIdx !== -1 && args[concurrencyIdx + 1]
      ? Math.max(1, Math.min(8, Number.parseInt(args[concurrencyIdx + 1], 10) || 4))
      : 4;

  fs.mkdirSync(AUDIO_DIR, { recursive: true });

  const jobs: Array<{ term: PaliTerm; lang: PaliAudioLang; outPath: string }> = [];
  let skipped = 0;

  for (const term of PALI_GLOSSARY) {
    if (termFilter && !termFilter.has(term.id)) continue;
    for (const lang of langs) {
      const outPath = path.join(AUDIO_DIR, `${term.id}_${lang}.mp3`);
      if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 512) {
        skipped += 1;
        continue;
      }
      jobs.push({ term, lang, outPath });
    }
  }

  console.log(
    `[pali-native-audio] Total terms=${PALI_GLOSSARY.length} | langs=${langs.join(",")} | skipped=${skipped} | toGenerate=${jobs.length} | concurrency=${concurrency}`
  );
  if (jobs.length === 0) return;

  let cursor = 0;
  let completed = 0;
  let failed = 0;
  const failures: string[] = [];

  async function worker() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= jobs.length) return;
      const { term, lang, outPath } = jobs[idx];
      const { tl, text } = buildQueryForTerm(term, lang);
      try {
        const mp3 = await fetchNativeTtsMp3(tl, text);
        const tmp = `${outPath}.tmp-${process.pid}-${idx}`;
        fs.writeFileSync(tmp, mp3);
        const dur = probeDurationSec(tmp);
        if (dur < 0.2 || dur > 15) {
          fs.unlinkSync(tmp);
          throw new Error(`Invalid audio duration (${dur}s)`);
        }
        fs.renameSync(tmp, outPath);
        completed += 1;
        if (completed % 40 === 0 || completed === jobs.length) {
          console.log(
            `[pali-native-audio] Progress: ${completed}/${jobs.length} (failed=${failed})`
          );
        }
      } catch (err) {
        failed += 1;
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${term.id}_${lang} (${tl} "${text}"): ${msg}`);
      }
      await sleep(120);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  console.log(
    `[pali-native-audio] Finished: generated=${completed}, skipped=${skipped}, failed=${failed}`
  );
  if (failures.length > 0) {
    console.error("Failures:\n" + failures.slice(0, 20).join("\n"));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[pali-native-audio] Fatal:", err);
  process.exit(1);
});
