#!/usr/bin/env tsx
/**
 * DECISION (ADR-015): Automated Dictionary Synchronization & Coverage Check
 * -------------------------------------------------------------------------
 * Prevents drift across the repository's Burmese ASR, Pāli Flashcard, and
 * Vietnamese TTS dictionaries:
 *   1. Syncs `training/extracted_pali_terms.json` directly from the canonical
 *      `src/data/paliExtracted.json` SSOT (preserving `sourceTalk` per ID).
 *   2. Verifies 1-to-1 parity between `training/burmese_corrections.jsonl` and
 *      `training/gemini_burmese_correction_guide.md` (with `--write-guide` to
 *      regenerate the guide cleanly from JSONL while keeping Sections 2 & 3).
 *   3. Verifies 100% Pāli diacritic token coverage across all `*_viet.txt`
 *      transcripts inside `training/pali_viet_tts_dictionary.csv`.
 *
 * Usage:
 *   npm run dict:sync
 *   npm run dict:sync -- --write-guide
 *   npm run dict:sync -- --check
 */
import fs from "node:fs";
import path from "node:path";
import type { PaliTerm } from "../src/data/paliGlossary";
import {
  buildGeminiBurmeseCorrectionGuideMarkdown,
  parseBurmeseCorrectionsJsonl,
} from "../src/shared/burmeseCorrectionLog";

const REPO_ROOT = process.cwd();
const PALI_APP_PATH = path.join(REPO_ROOT, "src", "data", "paliExtracted.json");
const PALI_TRAIN_PATH = path.join(
  REPO_ROOT,
  "training",
  "extracted_pali_terms.json",
);
const BURMESE_JSONL_PATH = path.join(
  REPO_ROOT,
  "training",
  "burmese_corrections.jsonl",
);
const BURMESE_GUIDE_PATH = path.join(
  REPO_ROOT,
  "training",
  "gemini_burmese_correction_guide.md",
);
const VIET_TTS_CSV_PATH = path.join(
  REPO_ROOT,
  "training",
  "pali_viet_tts_dictionary.csv",
);

interface SyncedTrainPaliTerm {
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

interface TtsCsvEntry {
  word: string;
  reading: string;
  matchCase: boolean;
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

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

function main() {
  const args = new Set(process.argv.slice(2));
  const checkOnly = args.has("--check");
  const writeGuide = args.has("--write-guide");
  let hasError = false;

  // 1. Sync training/extracted_pali_terms.json from src/data/paliExtracted.json
  const appTerms = JSON.parse(
    fs.readFileSync(PALI_APP_PATH, "utf8"),
  ) as PaliTerm[];
  const existingTrainTerms: Array<Partial<SyncedTrainPaliTerm>> = fs.existsSync(
    PALI_TRAIN_PATH,
  )
    ? (JSON.parse(
        fs.readFileSync(PALI_TRAIN_PATH, "utf8"),
      ) as Array<Partial<SyncedTrainPaliTerm>>)
    : [];

  const sourceTalkById = new Map<string, string>();
  for (const item of existingTrainTerms) {
    if (item.id && item.sourceTalk) {
      sourceTalkById.set(item.id, item.sourceTalk);
    }
  }

  const expectedTrainTerms: SyncedTrainPaliTerm[] = appTerms.map((term) => ({
    id: term.id,
    pali: term.pali,
    burmese: term.burmese,
    englishTerm: term.englishTerm,
    vietnameseTerm: term.vietnameseTerm,
    phoneticEn: term.phoneticEn,
    phoneticVi: term.phoneticVi,
    phoneticMy: term.phoneticMy,
    meaningEn: term.meaning.en,
    meaningVi: term.meaning.vi,
    meaningMy: term.meaning.my,
    sourceTalk: sourceTalkById.get(term.id) ?? "curated-sync",
  }));

  const expectedTrainJson = `${JSON.stringify(expectedTrainTerms, null, 2)}\n`;
  const currentTrainJson = fs.existsSync(PALI_TRAIN_PATH)
    ? fs.readFileSync(PALI_TRAIN_PATH, "utf8")
    : "";

  if (expectedTrainJson !== currentTrainJson) {
    if (checkOnly) {
      console.error(
        "ERROR: training/extracted_pali_terms.json is out of sync with src/data/paliExtracted.json. Run `npm run dict:sync`.",
      );
      hasError = true;
    } else {
      fs.writeFileSync(PALI_TRAIN_PATH, expectedTrainJson, "utf8");
      console.log(
        `Synced training/extracted_pali_terms.json (${expectedTrainTerms.length} terms).`,
      );
    }
  } else {
    console.log(
      `Pāli JSON parity OK (${expectedTrainTerms.length} terms in sync).`,
    );
  }

  // 2. Check Burmese corrections JSONL <-> Markdown guide parity
  const jsonlRaw = fs.readFileSync(BURMESE_JSONL_PATH, "utf8");
  const burmeseEntries = parseBurmeseCorrectionsJsonl(jsonlRaw);
  let guideRaw = fs.existsSync(BURMESE_GUIDE_PATH)
    ? fs.readFileSync(BURMESE_GUIDE_PATH, "utf8")
    : "";

  if (writeGuide && !checkOnly) {
    const today = new Date().toISOString().slice(0, 10);
    guideRaw = buildGeminiBurmeseCorrectionGuideMarkdown(burmeseEntries, today);
    fs.writeFileSync(BURMESE_GUIDE_PATH, guideRaw, "utf8");
    console.log(
      `Regenerated training/gemini_burmese_correction_guide.md (${burmeseEntries.length} entries).`,
    );
  }

  const missingInGuide: string[] = [];
  for (const entry of burmeseEntries) {
    if (entry.referenceOnly) {
      for (const form of [entry.before, entry.after]) {
        if (form.trim() && !guideRaw.includes(form.trim())) missingInGuide.push(form.trim());
      }
      continue;
    }
    const misheard = entry.phraseChange?.misheard?.trim();
    if (misheard && !guideRaw.includes(misheard)) {
      missingInGuide.push(misheard);
    }
  }
  if (missingInGuide.length > 0) {
    console.error(
      `ERROR: ${missingInGuide.length} Burmese correction(s) in burmese_corrections.jsonl are missing from gemini_burmese_correction_guide.md: ${missingInGuide.join(", ")}`,
    );
    hasError = true;
  } else {
    console.log(
      `Burmese correction guide parity OK (${burmeseEntries.length} JSONL entries matched).`,
    );
  }

  // 3. Check Vietnamese TTS Pāli CSV dictionary coverage across all *_viet.txt
  if (!fs.existsSync(VIET_TTS_CSV_PATH)) {
    console.error("ERROR: Missing training/pali_viet_tts_dictionary.csv.");
    hasError = true;
  } else {
    const rows = parseCsvRows(fs.readFileSync(VIET_TTS_CSV_PATH, "utf8"));
    const entries: TtsCsvEntry[] = [];
    for (let i = 1; i < rows.length; i += 1) {
      const [rawWord = "", rawReading = "", rawCase = "không"] = rows[i];
      const word = rawWord.normalize("NFC").trim();
      const reading = rawReading.normalize("NFC").trim();
      const matchCase = /^(có|co|true|1|yes)$/i.test(rawCase.trim());
      if (word && reading) {
        entries.push({ word, reading, matchCase });
      }
    }

    const exactSet = new Set(
      entries.filter((e) => e.matchCase).map((e) => e.word),
    );
    const foldedSet = new Set(
      entries.filter((e) => !e.matchCase).map((e) => e.word.toLowerCase()),
    );
    const hasEntry = (token: string): boolean => {
      const nfc = token.normalize("NFC");
      return exactSet.has(nfc) || foldedSet.has(nfc.toLowerCase());
    };

    const paliCharRe = /[āīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ]/;
    const tokenRe =
      /[A-Za-zÀ-ỹāīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ']+(?:-[A-Za-zÀ-ỹāīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ']+)*/g;
    const vietFiles = [
      ...walkFiles(path.join(REPO_ROOT, "public", "assets", "discourses", "text")),
      ...walkFiles(path.join(REPO_ROOT, "public", "assets", "practice")),
    ].filter((f) => f.endsWith("_viet.txt"));

    const missingTokens = new Set<string>();
    for (const vf of vietFiles) {
      const txt = fs.readFileSync(vf, "utf8").normalize("NFC");
      for (const match of txt.matchAll(tokenRe)) {
        const tok = match[0].replace(/^'+|'+$/g, "");
        if (!tok || !paliCharRe.test(tok)) continue;
        if (hasEntry(tok)) continue;
        const diacriticParts = tok
          .split("-")
          .filter((part) => paliCharRe.test(part));
        if (
          diacriticParts.length === 0 ||
          diacriticParts.some((part) => !hasEntry(part))
        ) {
          missingTokens.add(tok);
        }
      }
    }

    if (missingTokens.size > 0) {
      console.error(
        `ERROR: ${missingTokens.size} Pāli diacritic token(s) in *_viet.txt missing from training/pali_viet_tts_dictionary.csv: ${Array.from(missingTokens).slice(0, 20).join(", ")}`,
      );
      hasError = true;
    } else {
      console.log(
        `Vietnamese TTS Pāli CSV coverage OK (${entries.length} dictionary entries covering ${vietFiles.length} *_viet.txt files).`,
      );
    }
  }

  if (hasError) {
    process.exit(1);
  }
}

main();
