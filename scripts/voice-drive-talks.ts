#!/usr/bin/env tsx
/**
 * Makes the English and Vietnamese audio of Drive talks whose text is finished, one talk at a time.
 * The text comes from dhamma-viet-tts-pipeline (`talks/`); this script never translates (ADR-028).
 *
 *   npm run drive:voice -- --dry-run
 *   npm run drive:voice -- --max-talks 1 --max-tts-requests 18
 *
 * At the free daily quota it keeps finished chunks in `training/.tts_resume/` and resumes next time.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { generateDiscourseAudioResumable } from "../src/server/geminiTts";

const ROOT = process.cwd();
const STATE_PATH = path.join(ROOT, "training", "drive_pipeline_state.json");
const ASSETS = path.join(ROOT, "public", "assets", "discourses");

interface TalkState {
  number: string;
  originalTitle: string;
  fileStem: string;
  stages: Record<"burmTxt" | "engTxt" | "vietTxt" | "paliTerms" | "engAudio" | "vietAudio", boolean>;
  completed: boolean;
  lastMessage?: string;
  /** Present while a person still has to confirm which recording this is. */
  audioSourceIdentityReview?: unknown;
}

const argv = process.argv.slice(2);
const numberArg = (flag: string, fallback: number): number =>
  argv.includes(flag) ? Number(argv[argv.indexOf(flag) + 1]) : fallback;
const maxTalks = numberArg("--max-talks", 1);
const maxTtsRequests = numberArg("--max-tts-requests", 18);

const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf-8")) as {
  seriesFolder: string;
  updatedAt: string;
  talks: Record<string, TalkState>;
};

function saveState(): void {
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(`${STATE_PATH}.tmp`, `${JSON.stringify(state, null, 2)}\n`, "utf-8");
  fs.renameSync(`${STATE_PATH}.tmp`, STATE_PATH);
}

const queue = Object.values(state.talks)
  .filter(({ stages: s, audioSourceIdentityReview }) =>
    s.burmTxt && s.engTxt && s.vietTxt && s.paliTerms && !(s.engAudio && s.vietAudio) && !audioSourceIdentityReview
  )
  .sort((a, b) => Number(a.number) - Number(b.number));

async function main(): Promise<void> {
  console.log(`[drive:voice] ${queue.length} talk(s) have text and need audio.`);
  if (argv.includes("--dry-run")) {
    for (const talk of queue) console.log(`  #${talk.number} ${talk.originalTitle}`);
    return;
  }
  if (queue.length === 0) return;
  if (!process.env.GEMINI_API_KEY?.trim()) throw new Error("GEMINI_API_KEY is required.");

  for (const talk of queue.slice(0, maxTalks)) {
    const series = talk.fileStem.split(".")[0];
    for (const lang of ["eng", "viet"] as const) {
      const stage = lang === "eng" ? "engAudio" : "vietAudio";
      if (talk.stages[stage]) continue;
      const res = await generateDiscourseAudioResumable({
        inputTextPath: path.join(ASSETS, "text", state.seriesFolder, `${talk.fileStem}_${lang}.txt`),
        outputAudioPath: path.join(ASSETS, "audio", state.seriesFolder, `${series}_${lang}`, `${talk.fileStem}_${lang}.mp3`),
        resumeDir: path.join(ROOT, "training", ".tts_resume", `${talk.number}_${lang}`),
        lang,
        maxNewRequestsThisRun: maxTtsRequests,
      });
      console.log(`[drive:voice] #${talk.number} ${lang}: ${res.message}`);
      talk.lastMessage = `${lang} audio: ${res.message}`;
      talk.stages[stage] = res.completed;
      saveState();
      if (!res.completed) return;
    }
    talk.completed = true;
    talk.lastMessage = "Text, Pāli terms and EN/VI audio are done.";
    saveState();
  }
}

main().catch((err) => {
  console.error("[drive:voice] Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
