import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import type {
  AudioBook,
  DiscourseMetadataOverride,
  SayadawProfile,
} from "../src/types/archive";
import { isListeningTopicId } from "../src/shared/topicIds";
import { isOriginalAudioOnly, resolveTranscriptAuditPolicy, type TranscriptLanguage } from "../src/shared/transcriptPolicy";
import { findAudioBookProblems } from "../src/shared/audioBookAudit";
import { scanFileBooksOnDisk } from "../src/server/fileBooks";
import { sanitizeBookWarnings } from "../src/shared/bookWarnings";
import {
  buildCatalogFromEntries,
  findIndexedTextOnlyAudioProblems,
  isIndexedTextOnlyReadingPublic,
  isApprovedTextOnlyLanguage,
  isDiscoursePublic,
  isDiscourseMetaPublic,
  expectedPublicAssetBlob,
  isPublicDiscourseAsset,
  mergeDiscourseWithMeta,
  parseDatedTeacherAsset,
  type RawAssetEntry,
} from "../src/shared/catalog.ts";

/**
 * Automated site integrity & hygiene safeguard (ADR-013).
 *
 * Enforces:
 * 1. Zero `%20` in asset/content paths under `public/`.
 * 2. Zero disallowed file extensions or 0-byte media/transcript files under `public/assets/`.
 * 3. Zero-Gmail-Leak privacy rule (ADR-009) across source, public content, training data, rules, and docs.
 * 4. Transcript Unicode script purity & strict 1-to-1 line/timestamp alignment across burm/eng/viet.
 * 5. Series 3 (001-012) 3-language audio completeness, Folder 1 Drive URL coverage, and UI image existence.
 * 6. Pali JSON glossary uniqueness and Latin-only phonetic hygiene.
 * 7. Burmese ASR dictionary guard (`pali_loanword` rules from `training/burmese_corrections.jsonl`).
 * 8. Dictionary parity guard (`paliExtracted.json` ↔ `extracted_pali_terms.json` and `burmese_corrections.jsonl` ↔ `gemini_burmese_correction_guide.md`).
 * 9. Vietnamese TTS Pali dictionary coverage (`training/pali_viet_tts_dictionary.csv` vs all `*_viet.txt` transcripts).
 * 10. GitHub Pages repository storage budget (< 750 MB warn, < 950 MB fail) and `--check-dist` output parity.
 */

const REPO_ROOT = process.cwd();
const PUBLIC_DIR = path.join(REPO_ROOT, "public");
const ASSETS_DIR = path.join(PUBLIC_DIR, "assets");
const DIST_DIR = path.join(REPO_ROOT, "dist");
const MB = 1024 * 1024;
const STORAGE_WARN_BYTES = 750 * MB;
const STORAGE_FAIL_BYTES = 950 * MB;

const DISALLOWED_ASSET_EXTS = new Set([
  ".py",
  ".ts",
  ".tsx",
  ".sh",
  ".env",
  ".log",
  ".tmp",
]);
const NON_EMPTY_CHECK_EXTS = new Set([
  ".txt",
  ".mp3",
  ".wav",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
]);

const GMAIL_REGEX = /[A-Za-z0-9._%+-]+@gmail\.com/i;
const TIMESTAMP_RE = /^\[(\d+):(\d{2})(?::(\d{2}))?\]/;
const TITLE_HEADER_RE = /^Title(?:\s*\([^)]+\))?\s*:/i;
const META_LEAK_RE =
  /(\(Note:|\[Note:|Note to (?:the )?reader|Translation note|AI-generated|as an AI|\*\*Note\b|\(Translator'?s? note|I apologize, but|Here is the translation)/i;

const errors: string[] = [];
const warnings: string[] = [];

function recordError(msg: string) {
  errors.push(msg);
}

function recordWarning(msg: string) {
  warnings.push(msg);
}

function walkFilesAndDirs(rootDir: string): { files: string[]; dirs: string[] } {
  const files: string[] = [];
  const dirs: string[] = [];
  if (!fs.existsSync(rootDir)) return { files, dirs };

  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".git") continue;
        dirs.push(fullPath);
        stack.push(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }
  return { files: files.sort(), dirs: dirs.sort() };
}

function rel(p: string): string {
  return path.relative(REPO_ROOT, p);
}

function checkPathAndAssetHygiene(): number {
  const { files, dirs } = walkFilesAndDirs(PUBLIC_DIR);

  for (const dir of dirs) {
    if (dir.includes("%20")) {
      recordError(`Disallowed "%20" directory path: ${rel(dir)}`);
    }
  }

  let assetsBytes = 0;
  for (const file of files) {
    const r = rel(file);
    if (r.includes("%20")) {
      recordError(`Disallowed "%20" file path: ${r}`);
    }

    if (file.startsWith(ASSETS_DIR + path.sep)) {
      const stat = fs.statSync(file);
      assetsBytes += stat.size;
      const ext = path.extname(file).toLowerCase();
      if (DISALLOWED_ASSET_EXTS.has(ext)) {
        recordError(`Disallowed source/script extension inside public/assets: ${r}`);
      }
      if (NON_EMPTY_CHECK_EXTS.has(ext) && stat.size === 0) {
        recordError(`Zero-byte asset or transcript file: ${r}`);
      }
    }
  }

  return assetsBytes;
}

function checkZeroGmailLeak() {
  const TEXT_EXTS = new Set([
    ".ts",
    ".tsx",
    ".js",
    ".mjs",
    ".json",
    ".jsonl",
    ".md",
    ".txt",
    ".rules",
    ".html",
    ".yml",
    ".yaml",
  ]);
  const targets = [
    "src",
    "public",
    "training",
    "scripts",
    "firestore.rules",
    "ARCHITECTURE.md",
    "CONTEXT.md",
  ];

  for (const target of targets) {
    const fullTarget = path.join(REPO_ROOT, target);
    if (!fs.existsSync(fullTarget)) continue;
    const stat = fs.statSync(fullTarget);
    const candidateFiles = stat.isDirectory()
      ? walkFilesAndDirs(fullTarget).files
      : [fullTarget];

    for (const file of candidateFiles) {
      const ext = path.extname(file).toLowerCase();
      if (!TEXT_EXTS.has(ext)) continue;
      const content = fs.readFileSync(file, "utf8");
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i += 1) {
        if (GMAIL_REGEX.test(lines[i])) {
          recordError(
            `Zero-Gmail-Leak violation (ADR-009) in ${rel(file)}:${i + 1}`,
          );
        }
      }
    }
  }
}

function parseTimestamp(line: string): { seconds: number; raw: string } | null {
  const m = line.match(TIMESTAMP_RE);
  if (!m) return null;
  const seconds =
    m[3] !== undefined
      ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
      : Number(m[1]) * 60 + Number(m[2]);
  return { seconds, raw: m[0] };
}

function isAllowedCharForLang(ch: string, lang: "burm" | "eng" | "viet"): boolean {
  const cp = ch.codePointAt(0)!;
  if (cp < 128 || /\s/u.test(ch)) return true;

  const isLatinOrPunct =
    /[\p{Script=Latin}\p{Mark}]/u.test(ch) ||
    (cp >= 0x2000 && cp <= 0x206f) ||
    "°–—‘’“”•…→←✓×÷§".includes(ch);

  if (lang === "burm") {
    return isLatinOrPunct || /\p{Script=Myanmar}/u.test(ch);
  }
  return isLatinOrPunct;
}

function checkTranscriptPurityAndAlignment(): {
  discourseBurmFiles: string[];
  finalizedDiscourseBurmFiles: string[];
  practiceBurmFiles: string[];
} {
  const textRoots = [
    path.join(ASSETS_DIR, "discourses", "text"),
    path.join(ASSETS_DIR, "practice"),
  ];

  const allTxtFiles: string[] = [];
  for (const r of textRoots) {
    if (!fs.existsSync(r)) continue;
    for (const f of walkFilesAndDirs(r).files) {
      if (f.endsWith(".txt")) allTxtFiles.push(f);
    }
  }

  const groups = new Map<
    string,
    Partial<Record<"burm" | "eng" | "viet", string>>
  >();

  for (const file of allTxtFiles) {
    const m = file.match(/^(.*)_(burm|eng|viet)\.txt$/);
    if (!m) {
      recordError(`Transcript file missing _burm/_eng/_viet suffix: ${rel(file)}`);
      continue;
    }
    const base = m[1];
    const lang = m[2] as "burm" | "eng" | "viet";
    const entry = groups.get(base) ?? {};
    entry[lang] = file;
    groups.set(base, entry);
  }

  const discourseBurmFiles: string[] = [];
  const finalizedDiscourseBurmFiles: string[] = [];
  const practiceBurmFiles: string[] = [];

  const archivePath = path.join(PUBLIC_DIR, "content", "archive.json");
  const archive = fs.existsSync(archivePath)
    ? (JSON.parse(fs.readFileSync(archivePath, "utf8")) as {
        discourseMeta?: Record<
          string,
          {
            externalAudioUrls?: Partial<Record<"burm" | "eng" | "viet", string>>;
            transcriptLanguages?: Array<"burm" | "eng" | "viet">;
            transcriptAlignment?: unknown;
            originalRecording?: unknown;
            readingCoverage?: unknown;
            topics?: unknown;
          }
        >;
      })
    : undefined;

  // DECISION (ADR-024): a missing topic only warns, because the daily pipeline adds talks without one.
  for (const [id, meta] of Object.entries(archive?.discourseMeta ?? {})) {
    const topics: unknown[] = Array.isArray(meta.topics) ? meta.topics : [];
    if (!topics.every(isListeningTopicId)) {
      recordError(`discourseMeta "${id}" has a topic that is not in src/shared/topicIds.ts`);
    } else if (topics.length === 0) {
      recordWarning(`discourseMeta "${id}" has no topic, so it is missing from the topic lists`);
    }
  }

  const independentGroups = new Map<string, number>();
  for (const [base, langs] of Array.from(groups.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const relParts = path
      .relative(path.join(ASSETS_DIR, "discourses", "text"), base)
      .split(path.sep);
    const dated =
      relParts.length === 3
        ? parseDatedTeacherAsset(relParts[0], relParts[1], relParts[2])
        : null;
    // <Lineage>/<Teacher>/<Teacher>_<NNN>_<title>; the teacher's name must match its folder.
    const numbered =
      relParts.length === 3 &&
      relParts[2].startsWith(`${relParts[1].replace(/ /g, "-")}_`)
        ? /_(\d{3})_/.exec(relParts[2])
        : null;
    const recordId = dated
      ? `${relParts[0]}::${dated.sayadaw}::${dated.number}`
      : numbered
        ? `${relParts[0]}::${relParts[1]}::${numbered[1]}`
        : undefined;
    const record = recordId ? archive?.discourseMeta?.[recordId] : undefined;
    const present = Object.keys(langs) as TranscriptLanguage[];
    const policy = resolveTranscriptAuditPolicy(record, present);
    if (recordId && record?.transcriptAlignment === "independent") {
      independentGroups.set(recordId, (independentGroups.get(recordId) ?? 0) + 1);
    }
    for (const problem of policy.problems) {
      recordError(`${problem} for ${rel(base)}`);
    }
    const isUnproofreadBurmDraft = policy.singleLanguageRecording &&
      policy.required[0] === "burm";
    if (langs.burm) {
      if (langs.burm.includes(`${path.sep}discourses${path.sep}text${path.sep}`)) {
        discourseBurmFiles.push(langs.burm);
        if (!isUnproofreadBurmDraft) {
          finalizedDiscourseBurmFiles.push(langs.burm);
        }
      } else {
        practiceBurmFiles.push(langs.burm);
      }
    }

    const lineCounts: Record<string, number> = {};
    const timestampSeqs: Record<string, string[]> = {};

    for (const lang of present) {
      const file = langs[lang];
      if (!file) continue;

      const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
      let nonEmptyCount = 0;
      let headerTitles = 0;
      let seenTimestamp = false;
      let prevSeconds = -1;
      const seenSecs = new Map<number, number>();
      const timestamps: string[] = [];

      for (let i = 0; i < lines.length; i += 1) {
        const lineNum = i + 1;
        const trimmed = lines[i].trim();
        if (!trimmed) continue;
        nonEmptyCount += 1;

        const ts = parseTimestamp(trimmed);
        if (ts) {
          seenTimestamp = true;
          timestamps.push(ts.raw);
          if (ts.seconds < prevSeconds) {
            recordError(
              `Non-monotonic timestamp in ${rel(file)}:${lineNum} (${ts.raw})`,
            );
          }
          if (seenSecs.has(ts.seconds)) {
            recordError(
              `Duplicate timestamp ${ts.raw} in ${rel(file)}:${lineNum} (also line ${seenSecs.get(ts.seconds)})`,
            );
          }
          seenSecs.set(ts.seconds, lineNum);
          prevSeconds = ts.seconds;
        } else if (!seenTimestamp && TITLE_HEADER_RE.test(trimmed)) {
          headerTitles += 1;
        }

        if (META_LEAK_RE.test(trimmed)) {
          recordError(
            `AI meta-comment leak detected in ${rel(file)}:${lineNum}: ${trimmed.slice(0, 80)}`,
          );
        }

        let badCharCount = 0;
        let firstBadSample = "";
        for (const ch of trimmed) {
          if (!isAllowedCharForLang(ch, lang)) {
            badCharCount += 1;
            if (!firstBadSample) {
              firstBadSample = `${ch} (U+${ch.codePointAt(0)!.toString(16).toUpperCase()})`;
            }
          }
        }
        if (badCharCount > 0) {
          recordError(
            `Disallowed Unicode script (${badCharCount} chars, first=${firstBadSample}) in ${rel(file)}:${lineNum}`,
          );
        }
      }

      if (headerTitles > 1) {
        recordError(
          `Multiple Title headers (${headerTitles}) in ${rel(file)}`,
        );
      }

      lineCounts[lang] = nonEmptyCount;
      timestampSeqs[lang] = timestamps;
    }

    if (policy.problems.length === 0 && policy.alignAcrossLanguages && policy.required.length > 1) {
      const burmCount = lineCounts.burm;
      const engCount = lineCounts.eng;
      const vietCount = lineCounts.viet;
      if (burmCount !== engCount || burmCount !== vietCount) {
        recordError(
          `Line count mismatch for ${rel(base)}: burm=${burmCount}, eng=${engCount}, viet=${vietCount}`,
        );
      }

      const refTs = timestampSeqs.burm;
      for (const cmpLang of ["eng", "viet"] as const) {
        const cmpTs = timestampSeqs[cmpLang];
        const maxLen = Math.max(refTs.length, cmpTs.length);
        for (let idx = 0; idx < maxLen; idx += 1) {
          if (refTs[idx] !== cmpTs[idx]) {
            recordError(
              `Timestamp alignment mismatch for ${rel(base)} (burm vs ${cmpLang}) at segment ${idx + 1}: ${refTs[idx] ?? "<END>"} != ${cmpTs[idx] ?? "<END>"}`,
            );
            break;
          }
        }
      }
    }
  }

  for (const [id, meta] of Object.entries(archive?.discourseMeta ?? {})) {
    if (meta.transcriptAlignment === undefined) continue;
    const originalOnly = isOriginalAudioOnly(meta);
    const expectedGroups = originalOnly ? 0 : 1;
    if ((independentGroups.get(id) ?? 0) !== expectedGroups) {
      recordError(originalOnly
        ? `Original audio-only declaration "${id}" must have zero on-disk transcript groups.`
        : `Independent transcript declaration "${id}" must resolve to exactly one on-disk transcript group.`);
    }
  }
  return { discourseBurmFiles, finalizedDiscourseBurmFiles, practiceBurmFiles };
}

function hasNonEmptyPrefixedAudio(dirPath: string, prefix: string): boolean {
  if (!fs.existsSync(dirPath)) return false;
  const entries = fs.readdirSync(dirPath);
  return entries.some((name) => {
    if (!name.startsWith(`${prefix}_`) && !name.startsWith(`(${prefix})`)) {
      return false;
    }
    const ext = path.extname(name).toLowerCase();
    if (ext !== ".mp3" && ext !== ".wav") return false;
    const stat = fs.statSync(path.join(dirPath, name));
    return stat.isFile() && stat.size > 0;
  });
}

function checkAudioCompletenessMetadataAndImages(discourseBurmFiles: string[]) {
  const audioRoot = path.join(ASSETS_DIR, "discourses", "audio", "Aung Thu Kha");
  const burmDir = path.join(audioRoot, "3_burmese");
  const engDir = path.join(audioRoot, "3_eng");
  const vietDir = path.join(audioRoot, "3_viet");

  const engDir4 = path.join(audioRoot, "4_eng");
  const vietDir4 = path.join(audioRoot, "4_viet");
  const burmDir4 = path.join(audioRoot, "4_burmese");
  const practiceDir = path.join(ASSETS_DIR, "practice", "Ang_Thu_Kha");

  const archivePath = path.join(PUBLIC_DIR, "content", "archive.json");
  if (!fs.existsSync(archivePath)) {
    recordError("Missing public/content/archive.json");
    return;
  }
  const archive = JSON.parse(fs.readFileSync(archivePath, "utf8")) as {
    lineages?: Array<{ coverImage?: string }>;
    sayadaws?: Array<{ id: string; name: string; portraitImage?: string }>;
    visualGuides?: Array<{ panels?: Array<{ imageUrl?: string }> }>;
    audioBooks?: unknown;
    bookWarnings?: unknown;
    discourseMeta?: Record<string, DiscourseMetadataOverride>;
    practiceMeta?: Record<
      string,
      { number?: string; externalAudioUrls?: Partial<Record<"burm" | "eng" | "viet", string>> }
    >;
  };

  for (const problem of findAudioBookProblems({
    books: archive.audioBooks,
    discourseMeta: archive.discourseMeta ?? {},
    sayadaws: archive.sayadaws ?? [],
  })) {
    recordError(problem);
  }
  const { books: fileBooks, problems: fileBookProblems } = scanFileBooksOnDisk(PUBLIC_DIR, {
    audioBooks: Array.isArray(archive.audioBooks)
      ? (archive.audioBooks as AudioBook[]).filter(Boolean)
      : [],
    sayadaws: archive.sayadaws as SayadawProfile[] | undefined,
  });
  fileBookProblems.forEach(recordError);

  const rawWarnings: unknown[] = Array.isArray(archive.bookWarnings) ? archive.bookWarnings : [];
  const bookWarnings = sanitizeBookWarnings(rawWarnings);
  if (bookWarnings.length !== rawWarnings.length) {
    recordError("archive.json bookWarnings has an entry with a bad book id, no text, or a repeated book");
  }
  const bookIds = new Set(
    [...fileBooks.map((b) => b.book), ...((archive.audioBooks ?? []) as AudioBook[])].map((b) => b.id),
  );
  for (const { bookId } of bookWarnings) {
    if (!bookIds.has(bookId)) recordWarning(`bookWarnings names "${bookId}", which is not a book on the site`);
  }

  for (const file of discourseBurmFiles) {
    const baseName = path.basename(file);

    // Series 3 (001-012): MUST have all 3 languages (burm + eng + viet) via local file or HTTPS externalAudioUrls
    const series3Match = baseName.match(/^(?:3\.)?(\d{3})_Ovada_Katha_.*_burm\.txt$/);
    if (series3Match) {
      const num = series3Match[1];
      const metaKey = `Aung Thu Kha::Aung Thu Kha::${num}`;
      const ext = archive.discourseMeta?.[metaKey]?.externalAudioUrls;
      if (!hasNonEmptyPrefixedAudio(burmDir, num) && !ext?.burm?.startsWith("https://")) {
        recordError(
          `Series 3 missing Burmese audio for talk ${num} in ${rel(burmDir)} (and no HTTPS externalAudioUrls.burm in archive.json)`,
        );
      }
      if (!hasNonEmptyPrefixedAudio(engDir, num) && !ext?.eng?.startsWith("https://")) {
        recordError(`Series 3 missing English audio for talk ${num} in ${rel(engDir)}`);
      }
      if (!hasNonEmptyPrefixedAudio(vietDir, num) && !ext?.viet?.startsWith("https://")) {
        recordError(`Series 3 missing Vietnamese audio for talk ${num} in ${rel(vietDir)}`);
      }
    }

    // Series 4 (4.001-4.012): MUST have all 3 languages (burm + eng + viet) via local file or HTTPS externalAudioUrls
    const series4Match = baseName.match(/^(4\.\d{3})_.*_burm\.txt$/);
    if (series4Match) {
      const num = series4Match[1];
      const metaKey = `Aung Thu Kha::Aung Thu Kha::${num}`;
      const meta = archive.discourseMeta?.[metaKey];
      const ext = meta?.externalAudioUrls;
      if (!meta) {
        recordError(`Missing archive.json discourseMeta entry "${metaKey}"`);
      } else {
        if (!hasNonEmptyPrefixedAudio(burmDir4, num) && !ext?.burm?.startsWith("https://")) {
          recordError(
            `Series 4 missing Burmese audio for "${metaKey}" (neither local file nor HTTPS externalAudioUrls.burm in archive.json)`,
          );
        }
        if (!hasNonEmptyPrefixedAudio(engDir4, num) && !ext?.eng?.startsWith("https://")) {
          recordError(
            `Series 4 missing English audio for "${metaKey}" in ${rel(engDir4)} (and no HTTPS externalAudioUrls.eng)`,
          );
        }
        if (!hasNonEmptyPrefixedAudio(vietDir4, num) && !ext?.viet?.startsWith("https://")) {
          recordError(
            `Series 4 missing Vietnamese audio for "${metaKey}" in ${rel(vietDir4)} (and no HTTPS externalAudioUrls.viet)`,
          );
        }
      }
    }

    // Series 1 & 2 (1.xxx, 2.xxx): MUST always preserve HTTPS externalAudioUrls.burm in archive.json
    const driveSeriesMatch = baseName.match(/^((?:1|2)\.\d{3})_.*_burm\.txt$/);
    if (driveSeriesMatch) {
      const num = driveSeriesMatch[1];
      const metaKey = `Aung Thu Kha::Aung Thu Kha::${num}`;
      const meta = archive.discourseMeta?.[metaKey];
      if (!meta) {
        recordError(`Missing archive.json discourseMeta entry "${metaKey}"`);
      } else if (!meta.externalAudioUrls?.burm?.startsWith("https://")) {
        recordError(
          `Missing or non-HTTPS externalAudioUrls.burm for "${metaKey}" in archive.json`,
        );
      }
    }
  }

  // Practice 001 (Aloke Pay Tayar): MUST have all 3 languages (burm + eng + viet) via local file or HTTPS practiceMeta.externalAudioUrls
  const practiceExt =
    archive.practiceMeta?.["practice::Ang Thu Kha::Ang Thu Kha::001"]?.externalAudioUrls;
  for (const [langKey, suffix] of [
    ["burm", "_burm.mp3"],
    ["eng", "_eng.mp3"],
    ["viet", "_viet.mp3"],
  ] as const) {
    const localPracticeMp3 = path.join(practiceDir, `001_Aloke_Pay_Tayar_4.3.2025${suffix}`);
    const hasLocal = fs.existsSync(localPracticeMp3) && fs.statSync(localPracticeMp3).size > 0;
    if (!hasLocal && !practiceExt?.[langKey]?.startsWith("https://")) {
      recordError(
        `Practice 001 missing ${langKey} audio (neither local file nor HTTPS practiceMeta.externalAudioUrls.${langKey} in archive.json)`,
      );
    }
  }

  const imagePaths: Array<{ source: string; assetPath: string }> = [];
  for (const lineage of archive.lineages ?? []) {
    if (lineage.coverImage) {
      imagePaths.push({ source: "archive.json lineage coverImage", assetPath: lineage.coverImage });
    }
  }
  for (const sayadaw of archive.sayadaws ?? []) {
    if (sayadaw.portraitImage) {
      imagePaths.push({ source: "archive.json sayadaw portraitImage", assetPath: sayadaw.portraitImage });
    }
  }
  for (const guide of archive.visualGuides ?? []) {
    for (const panel of guide.panels ?? []) {
      if (panel.imageUrl) {
        imagePaths.push({ source: "archive.json visualGuide panel", assetPath: panel.imageUrl });
      }
    }
  }

  const heroFile = path.join(REPO_ROOT, "src", "components", "HeroSection.tsx");
  if (fs.existsSync(heroFile)) {
    const heroContent = fs.readFileSync(heroFile, "utf8");
    const m = heroContent.match(/MYANMAR_MONASTERY_HERO_IMAGE\s*=\s*["']([^"']+)["']/);
    if (!m) {
      recordError("Could not find MYANMAR_MONASTERY_HERO_IMAGE in src/components/HeroSection.tsx");
    } else {
      imagePaths.push({ source: "HeroSection.tsx MYANMAR_MONASTERY_HERO_IMAGE", assetPath: m[1] });
    }
  }

  const seoFile = path.join(REPO_ROOT, "src", "shared", "seoBuild.ts");
  if (fs.existsSync(seoFile)) {
    const seoContent = fs.readFileSync(seoFile, "utf8");
    const m = seoContent.match(/DEFAULT_OG_IMAGE_PATH\s*=\s*["']([^"']+)["']/);
    if (!m) {
      recordError("Could not find DEFAULT_OG_IMAGE_PATH in src/shared/seoBuild.ts");
    } else {
      imagePaths.push({ source: "seoBuild.ts DEFAULT_OG_IMAGE_PATH", assetPath: m[1] });
    }
  }

  for (const { source, assetPath } of imagePaths) {
    if (!assetPath.startsWith("/")) continue;
    const diskPath = path.join(PUBLIC_DIR, assetPath.replace(/^\/+/, ""));
    if (!fs.existsSync(diskPath) || fs.statSync(diskPath).size === 0) {
      recordError(`Broken image reference (${source}): ${assetPath} does not exist under public/`);
    }
  }
}

function checkPaliJsonHygiene() {
  const jsonPaths = [
    path.join(REPO_ROOT, "src", "data", "paliExtracted.json"),
    path.join(REPO_ROOT, "training", "extracted_pali_terms.json"),
  ];
  const badPhoneticRe = /[\u1000-\u109F\u0600-\u06FF\u0E00-\u0E7F\u4E00-\u9FFF.]/;

  for (const jp of jsonPaths) {
    if (!fs.existsSync(jp)) {
      recordError(`Missing Pali glossary JSON file: ${rel(jp)}`);
      continue;
    }
    const items = JSON.parse(fs.readFileSync(jp, "utf8")) as Array<Record<string, unknown>>;
    const seenIds = new Set<string>();
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const id = String(item.id ?? "");
      if (!id) {
        recordError(`Empty id in ${rel(jp)} at index ${i}`);
      } else if (seenIds.has(id)) {
        recordError(`Duplicate id "${id}" in ${rel(jp)}`);
      }
      seenIds.add(id);

      for (const field of ["phoneticEn", "phoneticVi", "phoneticMy"] as const) {
        const val = String(item[field] ?? "");
        if (badPhoneticRe.test(val)) {
          recordError(
            `Invalid script or raw dot in ${rel(jp)} [${id}].${field} = ${JSON.stringify(val)}`,
          );
        }
      }
    }
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseCsvRows(raw: string): string[][] {
  const src = raw.startsWith("\uFEFF") ? raw.slice(1) : raw;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === "") {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim().length > 0)) {
      rows.push(row);
    }
  }
  return rows;
}

interface JsonlCorrectionRow {
  errorType?: string;
  phraseChange?: { misheard?: string; corrected?: string } | null;
}

function loadBurmeseJsonlRules(): Array<{
  misheard: string;
  corrected: string;
  errorType: string;
}> {
  const jsonlPath = path.join(REPO_ROOT, "training", "burmese_corrections.jsonl");
  if (!fs.existsSync(jsonlPath)) {
    recordError("Missing training/burmese_corrections.jsonl");
    return [];
  }
  const rules: Array<{ misheard: string; corrected: string; errorType: string }> = [];
  const raw = fs.readFileSync(jsonlPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as JsonlCorrectionRow;
      const misheard = parsed.phraseChange?.misheard?.trim() ?? "";
      const corrected = parsed.phraseChange?.corrected?.trim() ?? "";
      if (misheard && corrected) {
        rules.push({
          misheard,
          corrected,
          errorType: parsed.errorType ?? "spelling",
        });
      }
    } catch {
      recordError(`Malformed JSONL line in training/burmese_corrections.jsonl: ${trimmed.slice(0, 80)}`);
    }
  }
  return rules;
}

function checkBurmeseAsrDictionaryGuard(
  burmFiles: string[],
  rules: Array<{ misheard: string; corrected: string; errorType: string }>,
) {
  const paliRules = rules
    .filter((r) => r.errorType === "pali_loanword")
    .map((r) => ({
      ...r,
      regex: new RegExp(`${escapeRegExp(r.misheard)}(?!\\u1039)`),
    }));

  for (const file of burmFiles) {
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx];
      if (!line.trim()) continue;
      for (const rule of paliRules) {
        const candidate = rule.corrected.includes(rule.misheard)
          ? line.split(rule.corrected).join("")
          : line;
        if (rule.regex.test(candidate)) {
          recordError(
            `Burmese ASR Pali loanword error "${rule.misheard}" (should be "${rule.corrected}") in ${rel(file)}:${idx + 1}`,
          );
        }
      }
    }
  }
}

function checkDictionaryParity(
  rules: Array<{ misheard: string; corrected: string; errorType: string }>,
) {
  const appPath = path.join(REPO_ROOT, "src", "data", "paliExtracted.json");
  const trainPath = path.join(REPO_ROOT, "training", "extracted_pali_terms.json");
  if (fs.existsSync(appPath) && fs.existsSync(trainPath)) {
    const appItems = JSON.parse(fs.readFileSync(appPath, "utf8")) as Array<Record<string, unknown>>;
    const trainItems = JSON.parse(fs.readFileSync(trainPath, "utf8")) as Array<Record<string, unknown>>;
    const appMap = new Map(appItems.map((t) => [String(t.id ?? ""), t]));
    const trainMap = new Map(trainItems.map((t) => [String(t.id ?? ""), t]));

    for (const id of appMap.keys()) {
      if (!trainMap.has(id)) {
        recordError(`Pali term "${id}" in src/data/paliExtracted.json is missing from training/extracted_pali_terms.json (run npm run dict:sync)`);
      }
    }
    for (const id of trainMap.keys()) {
      if (!appMap.has(id)) {
        recordError(`Obsolete Pali term "${id}" in training/extracted_pali_terms.json is absent from src/data/paliExtracted.json (run npm run dict:sync)`);
      }
    }
    for (const [id, appItem] of appMap.entries()) {
      const trainItem = trainMap.get(id);
      if (!trainItem) continue;
      for (const field of ["pali", "burmese", "phoneticEn", "phoneticVi", "phoneticMy"] as const) {
        if (String(appItem[field] ?? "") !== String(trainItem[field] ?? "")) {
          recordError(
            `Pali dictionary parity mismatch on [${id}].${field} between src/data/paliExtracted.json and training/extracted_pali_terms.json (run npm run dict:sync)`,
          );
        }
      }
    }
  }

  const guidePath = path.join(REPO_ROOT, "training", "gemini_burmese_correction_guide.md");
  if (!fs.existsSync(guidePath)) {
    recordError("Missing training/gemini_burmese_correction_guide.md");
  } else {
    const guideText = fs.readFileSync(guidePath, "utf8");
    for (const rule of rules) {
      if (!guideText.includes(rule.misheard)) {
        recordError(
          `Burmese correction "${rule.misheard}" in training/burmese_corrections.jsonl is missing from training/gemini_burmese_correction_guide.md`,
        );
      }
    }
  }
}

function checkVietnameseTtsPaliCoverage() {
  const csvPath = path.join(REPO_ROOT, "training", "pali_viet_tts_dictionary.csv");
  if (!fs.existsSync(csvPath)) {
    recordError("Missing training/pali_viet_tts_dictionary.csv");
    return;
  }

  const rows = parseCsvRows(fs.readFileSync(csvPath, "utf8"));
  if (rows.length < 2) {
    recordError("training/pali_viet_tts_dictionary.csv has no dictionary rows");
    return;
  }

  const header = rows[0].map((c) => c.trim());
  if (
    header.length < 3 ||
    header[0] !== "Từ gốc" ||
    header[1] !== "Cách đọc" ||
    header[2] !== "Phân biệt hoa thường"
  ) {
    recordError(
      `Invalid CSV header in training/pali_viet_tts_dictionary.csv: expected "Từ gốc,Cách đọc,Phân biệt hoa thường"`,
    );
  }

  const MAX_ENTRIES = 2000;
  const MAX_WORD_LEN = 64;
  const MAX_READING_LEN = 200;
  const exactSet = new Set<string>();
  const foldedSet = new Set<string>();
  const allFolded = new Set<string>();
  let entryCount = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const word = (row[0] ?? "").normalize("NFC").trim();
    const reading = (row[1] ?? "").normalize("NFC").trim();
    const rawCase = (row[2] ?? "").trim().toLowerCase();
    if (!word || !reading) {
      recordError(`Empty word or reading in training/pali_viet_tts_dictionary.csv row ${i + 1}`);
      continue;
    }
    if (word.length > MAX_WORD_LEN) {
      recordError(`Word exceeds ${MAX_WORD_LEN} chars in training/pali_viet_tts_dictionary.csv row ${i + 1}: "${word}"`);
    }
    if (reading.length > MAX_READING_LEN) {
      recordError(`Reading exceeds ${MAX_READING_LEN} chars in training/pali_viet_tts_dictionary.csv row ${i + 1}: "${word}"`);
    }
    if (!/^(có|co|không|khong|true|false|1|0|yes|no)$/i.test(rawCase)) {
      recordError(`Invalid match_case value "${row[2] ?? ""}" in training/pali_viet_tts_dictionary.csv row ${i + 1}`);
    }
    const matchCase = /^(có|co|true|1|yes)$/i.test(rawCase);
    const folded = word.toLowerCase();
    const clash = matchCase
      ? exactSet.has(word) || foldedSet.has(folded)
      : allFolded.has(folded);
    if (clash) {
      recordError(`Duplicate dictionary entry "${word}" in training/pali_viet_tts_dictionary.csv row ${i + 1}`);
    }
    if (matchCase) {
      exactSet.add(word);
    } else {
      foldedSet.add(folded);
    }
    allFolded.add(folded);
    entryCount += 1;
  }

  if (entryCount > MAX_ENTRIES) {
    recordError(`training/pali_viet_tts_dictionary.csv exceeds ${MAX_ENTRIES} entries (${entryCount})`);
  }

  const hasCsvCoverage = (token: string): boolean => {
    const nfc = token.normalize("NFC");
    return exactSet.has(nfc) || foldedSet.has(nfc.toLowerCase());
  };

  const vietFiles = [
    ...walkFilesAndDirs(path.join(ASSETS_DIR, "discourses", "text")).files,
    ...walkFilesAndDirs(path.join(ASSETS_DIR, "practice")).files,
  ].filter((f) => f.endsWith("_viet.txt"));

  const paliCharRe = /[āīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ]/;
  const tokenRe =
    /[A-Za-zÀ-ỹāīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ']+(?:-[A-Za-zÀ-ỹāīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ']+)*/g;
  const missingTokens = new Set<string>();

  for (const vf of vietFiles) {
    const content = fs.readFileSync(vf, "utf8").normalize("NFC");
    for (const match of content.matchAll(tokenRe)) {
      const tok = match[0].replace(/^'+|'+$/g, "");
      if (!tok || !paliCharRe.test(tok)) continue;
      if (hasCsvCoverage(tok)) continue;
      const diacriticParts = tok.split("-").filter((part) => paliCharRe.test(part));
      if (
        diacriticParts.length === 0 ||
        diacriticParts.some((part) => !hasCsvCoverage(part))
      ) {
        missingTokens.add(tok);
      }
    }
  }

  if (missingTokens.size > 0) {
    const sample = Array.from(missingTokens).slice(0, 15).join(", ");
    recordError(
      `training/pali_viet_tts_dictionary.csv omits ${missingTokens.size} Pali diacritic token(s) from *_viet.txt (e.g. ${sample})`,
    );
  }
}

function computeOffloadedDuplicateBytes(): number {
  const archivePath = path.join(PUBLIC_DIR, "content", "archive.json");
  if (!fs.existsSync(archivePath)) return 0;
  const archive = JSON.parse(fs.readFileSync(archivePath, "utf8")) as {
    discourseMeta?: Record<string, DiscourseMetadataOverride>;
    practiceMeta?: Record<string, { externalAudioUrls?: Partial<Record<"burm" | "eng" | "viet", string>> }>;
  };
  const { files } = walkFilesAndDirs(ASSETS_DIR);
  const entries: RawAssetEntry[] = files.map((file) => {
    const relFromPublic = path.relative(PUBLIC_DIR, file).split(path.sep).join("/");
    return {
      path: `public/${relFromPublic}`,
      size: fs.statSync(file).size,
      source: "local",
      url: `/${relFromPublic}`,
    };
  });
  const catalog = buildCatalogFromEntries(entries, "local/audit");
  // Files can all exist and still not meet in one talk (e.g. text renamed to 3.001_
  // while audio stays 001_), so check the catalog visitors actually get.
  for (const group of catalog.teachers) {
    for (const d of group.discourses) {
      if (d.collection === "practice" || !d.textFiles.burm) continue;
      const meta = archive.discourseMeta?.[d.id];
      const talk = meta ? mergeDiscourseWithMeta(d, meta) : d;
      if (!meta) recordError(`Talk "${d.id}" has text but no archive.json discourseMeta (title/teacher lost)`);
      if (!talk.audioFiles.burm && !(meta && (isIndexedTextOnlyReadingPublic(d.id, meta) || isApprovedTextOnlyLanguage(d.id, "burm", meta, d.textFiles.burm.path))))
        recordError(`Talk "${d.id}" has Burmese text but no Burmese audio in the catalog`);
    }
  }
  const OFFLOAD_THRESHOLD_BYTES = 18 * MB;
  let offloadedBytes = 0;
  for (const group of catalog.teachers) {
    for (const d of group.discourses) {
      const meta =
        d.collection === "practice"
          ? archive.practiceMeta?.[d.id]
          : archive.discourseMeta?.[d.id];
      const extUrls = meta?.externalAudioUrls;
      if (!extUrls) continue;
      for (const lang of ["burm", "eng", "viet"] as const) {
        const audio = d.audioFiles[lang];
        if (
          audio &&
          (audio.size ?? 0) >= OFFLOAD_THRESHOLD_BYTES &&
          extUrls[lang]?.trim().startsWith("https://")
        ) {
          offloadedBytes += audio.size ?? 0;
        }
      }
    }
  }
  return offloadedBytes;
}

function checkStorageAndDist(assetsBytes: number, checkDist: boolean) {
  const offloadedBytes = computeOffloadedDuplicateBytes();
  const effectiveAssetsBytes = Math.max(0, assetsBytes - offloadedBytes);
  const assetsMb = (effectiveAssetsBytes / MB).toFixed(1);
  if (effectiveAssetsBytes > STORAGE_FAIL_BYTES) {
    recordError(`public/assets/ deployable size is ${assetsMb} MB (> 950 MB hard limit)`);
  } else if (effectiveAssetsBytes > STORAGE_WARN_BYTES) {
    recordWarning(
      `public/assets/ deployable size is ${assetsMb} MB (> 750 MB warning threshold; consider moving/compressing heavy WAVs or migrating media before Folder 1 scales)`,
    );
  }

  if (!checkDist) return;

  if (!fs.existsSync(DIST_DIR)) {
    recordError("--check-dist passed, but dist/ directory does not exist");
    return;
  }

  const requiredFiles = [
    "index.html",
    "assets-manifest.json",
    "pali-audio-manifest.json",
    "favicon.svg",
    "robots.txt",
    "sitemap.xml",
    "burmese_editing/index.html", // older address of /proofread
    "proofread/index.html",
    "proof_read/index.html",
  ];

  for (const rf of requiredFiles) {
    const p = path.join(DIST_DIR, rf);
    if (!fs.existsSync(p) || fs.statSync(p).size === 0) {
      recordError(`Missing or empty required build output: dist/${rf}`);
    }
  }

  const dist404 = path.join(DIST_DIR, "404.html");
  if (!fs.existsSync(dist404)) {
    if (process.env.CI === "true") {
      recordError("Missing dist/404.html in CI environment");
    } else {
      recordWarning(
        "dist/404.html is not present locally (copied in GitHub Pages workflow before upload)",
      );
    }
  }

  const { files, dirs } = walkFilesAndDirs(DIST_DIR);
  let distBytes = 0;
  for (const d of dirs) {
    if (d.includes("%20")) {
      recordError(`Disallowed "%20" directory inside dist/: ${rel(d)}`);
    }
  }
  for (const f of files) {
    distBytes += fs.statSync(f).size;
    if (f.includes("%20")) {
      recordError(`Disallowed "%20" file inside dist/: ${rel(f)}`);
    }
  }
  const distMb = (distBytes / MB).toFixed(1);
  if (distBytes > STORAGE_FAIL_BYTES) {
    recordError(`dist/ is ${distMb} MB (> 950 MB hard limit)`);
  } else if (distBytes > STORAGE_WARN_BYTES) {
    recordWarning(`dist/ is ${distMb} MB (> 750 MB warning threshold)`);
  }
}

function checkPublicationGate(root: string) {
  const archivePath = path.join(root, "content", "archive.json");
  if (!fs.existsSync(archivePath)) {
    recordError("Publication audit requires archive metadata");
    return;
  }
  const archive = JSON.parse(fs.readFileSync(archivePath, "utf8"));
  for (const map of [archive.discourseMeta ?? {}, archive.practiceMeta ?? {}]) {
    for (const [id, meta] of Object.entries(map)) {
      if (!isDiscourseMetaPublic(id, meta as DiscourseMetadataOverride)) {
        recordError("Withheld metadata present in publishable archive: " + id);
      }
    }
  }
  const assets = path.join(root, "assets");
  for (const file of walkFilesAndDirs(assets).files) {
    const relative = "public/" + path.relative(root, file).split(path.sep).join("/");
    if (!isPublicDiscourseAsset(relative)) {
      recordError("Withheld raw asset present in publishable tree: " + relative);
    }
    const expectedBlob = expectedPublicAssetBlob(relative);
    if (expectedBlob) {
      const bytes = fs.readFileSync(file);
      const actualBlob = createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
      if (actualBlob !== expectedBlob) recordError("Reviewed release asset changed: " + relative);
    }
  }
  // Match actual audio paths through the same catalog scanner, not filename heuristics.
  if (Object.values(archive.discourseMeta ?? {}).some(meta =>
      ["indexed-review-text-only", "original-audio-only"].includes((meta as DiscourseMetadataOverride).readingCoverage ?? ""))) {
    const entries: RawAssetEntry[] = walkFilesAndDirs(assets).files.map(file => ({
      path: "public/" + path.relative(root, file).split(path.sep).join("/"), source: "local", url: ""
    }));
    const records = buildCatalogFromEntries(entries, "local/publication-audit").teachers.flatMap(t=>t.discourses);
    findIndexedTextOnlyAudioProblems(records, archive.discourseMeta).forEach(recordError);
  }
  const manifestPath = path.join(root, "assets-manifest.json");
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    for (const group of manifest.teachers ?? []) {
      for (const record of group.discourses ?? []) {
        if (!isDiscoursePublic(record.id, record.lineage)) {
          recordError("Withheld record present in built catalog: " + record.id);
        }
      }
    }
  }
}

function main() {
  const checkDist = process.argv.includes("--check-dist");
  checkPublicationGate(PUBLIC_DIR);
  if (checkDist) checkPublicationGate(DIST_DIR);
  const assetsBytes = checkPathAndAssetHygiene();
  checkZeroGmailLeak();
  const { discourseBurmFiles, finalizedDiscourseBurmFiles, practiceBurmFiles } = checkTranscriptPurityAndAlignment();
  checkAudioCompletenessMetadataAndImages(discourseBurmFiles);
  checkPaliJsonHygiene();
  const burmeseRules = loadBurmeseJsonlRules();
  checkBurmeseAsrDictionaryGuard([...finalizedDiscourseBurmFiles, ...practiceBurmFiles], burmeseRules);
  checkDictionaryParity(burmeseRules);
  checkVietnameseTtsPaliCoverage();
  checkStorageAndDist(assetsBytes, checkDist);

  console.log(
    `Site integrity audit (${checkDist ? "source + dist" : "source"}): ${discourseBurmFiles.length} discourse groups checked, ${(assetsBytes / MB).toFixed(1)} MB in public/assets/`,
  );

  for (const w of warnings) {
    console.warn(`WARN: ${w}`);
  }
  for (const e of errors) {
    console.error(`ERROR: ${e}`);
  }

  if (errors.length > 0) {
    console.error(`\nAudit failed with ${errors.length} error(s).`);
    process.exit(1);
  }
  console.log("Audit passed with 0 errors.");
}

main();
