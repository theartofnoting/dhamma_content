import fs from "node:fs";
import path from "node:path";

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
 * 7. GitHub Pages repository storage budget (< 750 MB warn, < 950 MB fail) and `--check-dist` output parity.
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
  const practiceBurmFiles: string[] = [];

  for (const [base, langs] of Array.from(groups.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const requiredLangs: Array<"burm" | "eng" | "viet"> = ["burm", "eng", "viet"];
    const missing = requiredLangs.filter((l) => !langs[l]);
    if (missing.length > 0) {
      recordError(
        `Transcript group missing language(s) [${missing.join(", ")}] for ${rel(base)}`,
      );
    }
    if (langs.burm) {
      if (langs.burm.includes(`${path.sep}discourses${path.sep}text${path.sep}`)) {
        discourseBurmFiles.push(langs.burm);
      } else {
        practiceBurmFiles.push(langs.burm);
      }
    }

    const lineCounts: Record<string, number> = {};
    const timestampSeqs: Record<string, string[]> = {};

    for (const lang of requiredLangs) {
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

    if (missing.length === 0) {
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

  return { discourseBurmFiles, practiceBurmFiles };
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

  const archivePath = path.join(PUBLIC_DIR, "content", "archive.json");
  if (!fs.existsSync(archivePath)) {
    recordError("Missing public/content/archive.json");
    return;
  }
  const archive = JSON.parse(fs.readFileSync(archivePath, "utf8")) as {
    lineages?: Array<{ coverImage?: string }>;
    sayadaws?: Array<{ portraitImage?: string }>;
    visualGuides?: Array<{ panels?: Array<{ imageUrl?: string }> }>;
    discourseMeta?: Record<
      string,
      { number?: string; externalAudioUrls?: { burm?: string } }
    >;
  };

  for (const file of discourseBurmFiles) {
    const baseName = path.basename(file);

    const series3Match = baseName.match(/^(\d{3})_Ovada_Katha_.*_burm\.txt$/);
    if (series3Match) {
      const num = series3Match[1];
      if (!hasNonEmptyPrefixedAudio(burmDir, num)) {
        recordError(`Series 3 missing Burmese audio for talk ${num} in ${rel(burmDir)}`);
      }
      if (!hasNonEmptyPrefixedAudio(engDir, num)) {
        recordError(`Series 3 missing English audio for talk ${num} in ${rel(engDir)}`);
      }
      if (!hasNonEmptyPrefixedAudio(vietDir, num)) {
        recordError(`Series 3 missing Vietnamese audio for talk ${num} in ${rel(vietDir)}`);
      }
    }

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

function checkStorageAndDist(assetsBytes: number, checkDist: boolean) {
  const assetsMb = (assetsBytes / MB).toFixed(1);
  if (assetsBytes > STORAGE_FAIL_BYTES) {
    recordError(`public/assets/ is ${assetsMb} MB (> 950 MB hard limit)`);
  } else if (assetsBytes > STORAGE_WARN_BYTES) {
    recordWarning(
      `public/assets/ is ${assetsMb} MB (> 750 MB warning threshold; consider moving/compressing heavy WAVs or migrating media before Folder 1 scales)`,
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

function main() {
  const checkDist = process.argv.includes("--check-dist");
  const assetsBytes = checkPathAndAssetHygiene();
  checkZeroGmailLeak();
  const { discourseBurmFiles } = checkTranscriptPurityAndAlignment();
  checkAudioCompletenessMetadataAndImages(discourseBurmFiles);
  checkPaliJsonHygiene();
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
