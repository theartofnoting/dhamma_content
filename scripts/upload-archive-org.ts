#!/usr/bin/env tsx
/**
 * Upload Long Discourse Audio to Internet Archive (archive.org IAS3 API)
 * ----------------------------------------------------------------------
 * Replaces S3 for long discourse MP3 files. Uses ARCHIVE_ACCESS_KEY and
 * ARCHIVE_SECRET_KEY from environment variables and optionally registers the
 * public `https://archive.org/download/<item>/<file>.mp3` URL inside
 * `public/content/archive.json`.
 *
 * Usage:
 *   npx tsx scripts/upload-archive-org.ts \
 *     --file "public/assets/discourses/audio/Aung Thu Kha/4_eng/4.004_Bhavanga_Citta_19.7.2025_eng.mp3" \
 *     --lang eng \
 *     --item vipassana-bhavana-discourses \
 *     --record-id "discourses/aung-thu-kha/4.004_bhavanga_citta_19.7.2025"
 */
import "dotenv/config";
import path from "node:path";
import {
  registerArchiveOrgUrlInArchiveJson,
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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const filePath = typeof args.file === "string" ? args.file : "";
  if (!filePath) {
    console.error(
      "Usage: tsx scripts/upload-archive-org.ts --file <mp3> [--item <id>] [--lang <eng|viet|burm>] [--title <title>] [--record-id <archiveRecordId>]"
    );
    process.exit(1);
  }

  const resolvedFile = path.resolve(filePath);
  const langArg =
    args.lang === "eng" || args.lang === "viet" || args.lang === "burm"
      ? args.lang
      : undefined;

  const result = await uploadAudioToArchiveOrg({
    localFilePath: resolvedFile,
    itemIdentifier: typeof args.item === "string" ? args.item : undefined,
    remoteFilename: typeof args.name === "string" ? args.name : undefined,
    title:
      typeof args.title === "string"
        ? args.title
        : path.basename(resolvedFile, path.extname(resolvedFile)).replace(/_/g, " "),
    creator: "Aung Thu Kha Sayadaw (Vipassana Bhavana Archive)",
    language:
      langArg === "eng" ? "eng" : langArg === "viet" ? "vie" : langArg === "burm" ? "mya" : undefined,
  });

  console.log(JSON.stringify(result, null, 2));

  if (typeof args["record-id"] === "string" && args["record-id"].trim() && langArg) {
    registerArchiveOrgUrlInArchiveJson({
      archiveJsonPath: path.resolve(process.cwd(), "public", "content", "archive.json"),
      recordId: args["record-id"].trim(),
      lang: langArg,
      publicUrl: result.publicDownloadUrl,
    });
    console.log(
      `Updated public/content/archive.json -> discourseMeta["${args["record-id"].trim()}"].externalAudioUrls.${langArg}`
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
