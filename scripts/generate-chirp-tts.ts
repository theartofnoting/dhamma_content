#!/usr/bin/env tsx
/**
 * Google Cloud TTS Chirp 3: HD Discourse Audio Generator
 * ------------------------------------------------------
 * Generates expressive, storytelling 24 kHz mono 64 kbps MP3 discourse narration
 * with authentic Theravāda Pāli pronunciation (EN IPA `customPronunciations` +
 * VI `pali_viet_tts_dictionary.csv` phonetic mapping).
 *
 * Strictly checks both local disk AND GitHub `main` before synthesizing so
 * existing audio is never overwritten. Supports uploading long MP3 files
 * (>= threshold, default 5 MB) directly to Archive.org instead of S3/GitHub.
 *
 * Usage:
 *   # Generate a short sample clip for approval (first 3 paragraphs)
 *   npx tsx scripts/generate-chirp-tts.ts \
 *     --input "public/assets/discourses/text/Aung Thu Kha/1.007_Dhamma_Talk_eng.txt" \
 *     --output "training/.tts_samples/sample_1.007_eng_charon.mp3" \
 *     --lang eng --voice en-US-Chirp3-HD-Charon --sample-paragraphs 3
 *
 *   # Generate a full discourse MP3 (auto-skips if exists locally or on GitHub main)
 *   npx tsx scripts/generate-chirp-tts.ts \
 *     --input "public/assets/discourses/text/Aung Thu Kha/1.007_Dhamma_Talk_eng.txt" \
 *     --output "public/assets/discourses/audio/Aung Thu Kha/1_eng/1.007_Dhamma_Talk_eng.mp3" \
 *     --lang eng --voice en-US-Chirp3-HD-Charon
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_CHIRP_VOICES,
  DEFAULT_SPEAKING_RATE,
  findExistingExternalAudioInArchiveJson,
  generateChirpDiscourseMp3,
  type ChirpTargetLang,
} from "../src/server/cloudChirpTts.ts";
import {
  DEFAULT_ARCHIVE_THRESHOLD_BYTES,
  registerArchiveOrgUrlInArchiveJson,
  shouldHostOnArchiveOrg,
  uploadAudioToArchiveOrg,
} from "../src/server/archiveOrgUpload.ts";

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      out[key] = next;
      i += 1;
    } else {
      out[key] = true;
    }
  }
  return out;
}

async function existsOnGitHubMain(relRepoPath: string): Promise<boolean> {
  const owner = (process.env.VITE_GITHUB_OWNER || "theartofnoting").trim();
  const repo = (process.env.VITE_GITHUB_REPO || "dhamma_content").trim();
  const branch = (process.env.VITE_GITHUB_BRANCH || "main").trim();
  const encodedPath = relRepoPath
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("/");
  const url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodedPath}`;
  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const inputPath = typeof args.input === "string" ? args.input : "";
  const outputPath = typeof args.output === "string" ? args.output : "";
  const lang =
    args.lang === "eng" || args.lang === "viet"
      ? (args.lang as ChirpTargetLang)
      : null;

  if (!inputPath || !outputPath || !lang) {
    console.error(
      "Usage: tsx scripts/generate-chirp-tts.ts --input <txt> --output <mp3> --lang <eng|viet> [--voice <name>] [--rate <0.85-1.05>] [--sample-paragraphs <N>] [--upload-archive-org] [--record-id <id>]"
    );
    process.exit(1);
  }

  const resolvedInput = path.resolve(inputPath);
  const resolvedOutput = path.resolve(outputPath);
  const sampleParagraphs =
    typeof args["sample-paragraphs"] === "string"
      ? Number(args["sample-paragraphs"])
      : undefined;
  const allowOverwrite = Boolean(args.overwrite) || Boolean(sampleParagraphs);

  if (!allowOverwrite) {
    if (fs.existsSync(resolvedOutput) && fs.statSync(resolvedOutput).size > 44) {
      console.log(`SKIP (exists locally): ${resolvedOutput}`);
      return;
    }
    const relFromRepo = path.relative(process.cwd(), resolvedOutput).split(path.sep).join("/");
    if (relFromRepo.startsWith("public/assets/") && (await existsOnGitHubMain(relFromRepo))) {
      console.log(`SKIP (exists on GitHub main): ${relFromRepo}`);
      return;
    }
    const existingExternalUrl = findExistingExternalAudioInArchiveJson({
      archiveJsonPath: path.resolve(process.cwd(), "public", "content", "archive.json"),
      repoRelAudioPath: relFromRepo,
      lang,
    });
    if (existingExternalUrl) {
      console.log(`SKIP (exists in archive.json externalAudioUrls): ${existingExternalUrl}`);
      return;
    }
  }

  const voiceName =
    typeof args.voice === "string" ? args.voice : DEFAULT_CHIRP_VOICES[lang];
  const speakingRate =
    typeof args.rate === "string"
      ? Number(args.rate)
      : DEFAULT_SPEAKING_RATE[lang];
  const resumeKey = path
    .basename(resolvedOutput, ".mp3")
    .replace(/[^a-zA-Z0-9._-]+/g, "_");
  const resumeDir = sampleParagraphs
    ? undefined
    : path.resolve(process.cwd(), "training", ".tts_resume", resumeKey);

  const result = await generateChirpDiscourseMp3({
    inputTextPath: resolvedInput,
    outputMp3Path: resolvedOutput,
    lang,
    voiceName,
    speakingRate,
    maxParagraphs: sampleParagraphs,
    resumeDir,
    allowOverwrite,
  });

  console.log(JSON.stringify({ ok: true, ...result }, null, 2));

  if (args["upload-archive-org"] && !sampleParagraphs) {
    const thresholdMb =
      typeof args["threshold-mb"] === "string"
        ? Number(args["threshold-mb"])
        : DEFAULT_ARCHIVE_THRESHOLD_BYTES / (1024 * 1024);
    const forceUpload = Boolean(args["force-archive-org"]);
    if (forceUpload || shouldHostOnArchiveOrg(result.qa.sizeBytes, thresholdMb * 1024 * 1024)) {
      const upload = await uploadAudioToArchiveOrg({
        localFilePath: resolvedOutput,
        itemIdentifier:
          typeof args["archive-item"] === "string"
            ? args["archive-item"]
            : undefined,
        title: path.basename(resolvedOutput, ".mp3").replace(/_/g, " "),
        creator: "Aung Thu Kha Sayadaw (Vipassana Bhavana Archive)",
        language: lang === "eng" ? "eng" : "vie",
      });
      console.log(JSON.stringify({ archiveOrgUpload: upload }, null, 2));

      if (typeof args["record-id"] === "string" && args["record-id"].trim()) {
        registerArchiveOrgUrlInArchiveJson({
          archiveJsonPath: path.resolve(process.cwd(), "public", "content", "archive.json"),
          recordId: args["record-id"].trim(),
          lang,
          publicUrl: upload.publicDownloadUrl,
        });
        console.log(
          `Registered externalAudioUrls.${lang} in public/content/archive.json for ${args["record-id"]}`
        );
      }
    } else {
      console.log(
        `File size ${(result.qa.sizeBytes / (1024 * 1024)).toFixed(2)} MB is below Archive.org threshold (${thresholdMb} MB); keeping locally in repo.`
      );
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
