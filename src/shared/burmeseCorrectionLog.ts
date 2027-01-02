import type { BurmeseRevisionRecord } from "../services/proofreadStore";
import {
  computeRawTranscriptDiffs,
  type BurmeseErrorType,
  type BurmeseLivePatchRecord,
} from "./burmeseProofread";

export const GEMINI_CORRECTIONS_JSONL_PATH =
  "training/burmese_corrections.jsonl";
export const GEMINI_CORRECTIONS_GUIDE_PATH =
  "training/gemini_burmese_correction_guide.md";

export interface PhraseReplacement {
  misheard: string;
  corrected: string;
}

/**
 * DECISION (ADR-010): AI-ready, strictly PII-free Burmese ASR correction record.
 * Captures atomic `{ misheard -> corrected }` pairs together with surrounding
 * `contextSnippet` and `errorType` so Gemini transcription/post-editing prompts
 * avoid homophone over-correction and prioritize recurring Pāli/Myanmar ASR errors.
 */
export interface BurmeseCorrectionEntry {
  id: string;
  date: string;
  collection: "discourses" | "practice";
  urlSlug: string;
  itemTitle: string;
  targetFilePath: string;
  kind: "title" | "segment";
  timestamp: string | null;
  before: string;
  after: string;
  phraseChange: PhraseReplacement | null;
  contextSnippet?: string;
  /** Context-sensitive contrast; never a verified replacement or few-shot correction. */
  referenceOnly?: boolean;
  errorType?: BurmeseErrorType;
  note: string;
  status: "live" | "pending" | "pr_created" | "rejected";
}

export interface RecurringMistakePattern {
  misheard: string;
  corrected: string;
  errorType: BurmeseErrorType;
  count: number;
  sampleTimestamp: string | null;
  sampleItemTitle: string;
  sampleContext: string;
  sampleNote?: string;
}

export interface BatchedBurmeseFileUpdate {
  targetFilePath: string;
  proposedText: string;
  urlSlug: string;
  itemTitle: string;
  revisionIds: string[];
  totalChangedSegments: number;
  authors: string[];
  notes: string[];
}

const BOUNDARY_CHARS = new Set([
  " ",
  "\t",
  "\n",
  "\r",
  "။",
  "၊",
  ",",
  ".",
  ";",
  ":",
  "?",
  "!",
  "(",
  ")",
  "“",
  "”",
  '"',
  "'",
]);

/**
 * Extracts the minimal differing Burmese/Pali phrase span between an original
 * AI-transcribed string and the Sayadaw-corrected string, expanding slightly
 * to clean word/punctuation boundaries so Gemini sees clean phrase pairs.
 */
export function extractMinimalPhraseChange(
  beforeRaw: string,
  afterRaw: string
): PhraseReplacement | null {
  const before = beforeRaw.trim();
  const after = afterRaw.trim();
  if (!before || !after || before === after) return null;

  const beforeChars = Array.from(before);
  const afterChars = Array.from(after);

  let prefix = 0;
  const minLen = Math.min(beforeChars.length, afterChars.length);
  while (prefix < minLen && beforeChars[prefix] === afterChars[prefix]) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    beforeChars[beforeChars.length - 1 - suffix] ===
      afterChars[afterChars.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  let startB = prefix;
  let startA = prefix;
  let expandLeft = 0;
  while (
    startB > 0 &&
    startA > 0 &&
    expandLeft < 16 &&
    !BOUNDARY_CHARS.has(beforeChars[startB - 1])
  ) {
    startB -= 1;
    startA -= 1;
    expandLeft += 1;
  }

  let endB = beforeChars.length - suffix;
  let endA = afterChars.length - suffix;
  let expandRight = 0;
  while (
    endB < beforeChars.length &&
    endA < afterChars.length &&
    expandRight < 16 &&
    !BOUNDARY_CHARS.has(beforeChars[endB])
  ) {
    endB += 1;
    endA += 1;
    expandRight += 1;
  }

  const misheard = beforeChars.slice(startB, endB).join("").trim();
  const corrected = afterChars.slice(startA, endA).join("").trim();

  if (!misheard || !corrected || misheard === corrected) return null;
  if (misheard.length > 140 || corrected.length > 140) return null;

  return { misheard, corrected };
}

/**
 * Converts instant highlight-to-fix `BurmeseLivePatchRecord` items into
 * high-precision AI correction entries (exact atomic word/phrase pair + context + category).
 */
export function buildBurmeseCorrectionEntriesFromLivePatches(
  patches: readonly BurmeseLivePatchRecord[],
  options?: { activeOnly?: boolean }
): BurmeseCorrectionEntry[] {
  const activeOnly = options?.activeOnly ?? true;
  const entries: BurmeseCorrectionEntry[] = [];
  const seenKeys = new Set<string>();

  for (const patch of patches) {
    if (activeOnly && !patch.active) continue;
    const before = patch.wrongText.trim();
    const after = patch.rightText.trim();
    if (!before || !after || before === after) continue;

    const dedupeKey = `${patch.targetFilePath}::${patch.timestamp}::${before}=>${after}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const isoDate = patch.createdAtMs
      ? new Date(patch.createdAtMs).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    entries.push({
      id: patch.id,
      date: isoDate,
      collection: patch.collection,
      urlSlug: patch.urlSlug,
      itemTitle: patch.itemTitle,
      targetFilePath: patch.targetFilePath,
      kind: patch.segmentIndex === -1 ? "title" : "segment",
      timestamp: patch.timestamp.trim() || null,
      before,
      after,
      phraseChange: { misheard: before, corrected: after },
      contextSnippet: patch.contextSnippet.trim() || undefined,
      errorType: patch.errorType,
      note: patch.note.trim(),
      status: "live",
    });
  }

  return entries;
}

/**
 * Extracts PII-free Burmese correction pairs from legacy Firestore revisions
 * (excluding rejected proposals by default).
 */
export function buildBurmeseCorrectionEntries(
  revisions: BurmeseRevisionRecord[],
  options?: { includePending?: boolean }
): BurmeseCorrectionEntry[] {
  const includePending = options?.includePending ?? true;
  const entries: BurmeseCorrectionEntry[] = [];
  const seenKeys = new Set<string>();

  for (const rev of revisions) {
    if (rev.status === "rejected") continue;
    if (!includePending && rev.status !== "pr_created") continue;

    const diffs = computeRawTranscriptDiffs(rev.originalText, rev.proposedText);
    const isoDate = rev.createdAtMs
      ? new Date(rev.createdAtMs).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    diffs.forEach((diff, idx) => {
      const before = diff.before.trim();
      const after = diff.after.trim();
      if (!before || !after || before === after) return;

      const dedupeKey = `${rev.targetFilePath}::${diff.label}::${before}=>${after}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      entries.push({
        id: `${rev.id}_${idx}`,
        date: isoDate,
        collection: rev.collection,
        urlSlug: rev.urlSlug,
        itemTitle: rev.itemTitle,
        targetFilePath: rev.targetFilePath,
        kind: diff.kind,
        timestamp: diff.timestamp,
        before,
        after,
        phraseChange: extractMinimalPhraseChange(before, after),
        contextSnippet: before.slice(0, 240),
        errorType: "spelling",
        note: rev.proofreaderNote.trim(),
        status: rev.status,
      });
    });
  }

  return entries;
}

/**
 * Combines live highlight patches and legacy revision diffs into one deduplicated,
 * PII-free list (prioritizing higher-precision highlight patches first).
 */
export function buildCombinedBurmeseCorrectionEntries(
  revisions: BurmeseRevisionRecord[],
  livePatches: readonly BurmeseLivePatchRecord[] = []
): BurmeseCorrectionEntry[] {
  const fromPatches = buildBurmeseCorrectionEntriesFromLivePatches(livePatches);
  const fromRevisions = buildBurmeseCorrectionEntries(revisions, {
    includePending: true,
  });

  const combined: BurmeseCorrectionEntry[] = [];
  const seen = new Set<string>();
  for (const entry of [...fromPatches, ...fromRevisions]) {
    const pairKey = entry.phraseChange
      ? `${entry.targetFilePath}::${entry.timestamp ?? ""}::${entry.phraseChange.misheard}=>${entry.phraseChange.corrected}`
      : `${entry.targetFilePath}::${entry.timestamp ?? ""}::${entry.before}=>${entry.after}`;
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);
    combined.push(entry);
  }
  return combined;
}

/**
 * Aggregates repeated Burmese / Pali misheard phrases sorted by frequency
 * so Gemini prioritizes the highest-impact recurring errors first.
 */
export function extractRecurringMistakePatterns(
  entries: BurmeseCorrectionEntry[]
): RecurringMistakePattern[] {
  const map = new Map<string, RecurringMistakePattern>();

  for (const entry of entries) {
    const pair = entry.phraseChange;
    if (!pair || entry.referenceOnly) continue;
    const key = `${pair.misheard}=>${pair.corrected}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (!existing.sampleContext && entry.contextSnippet) {
        existing.sampleContext = entry.contextSnippet;
      }
      if (!existing.sampleNote && entry.note) {
        existing.sampleNote = entry.note;
      }
    } else {
      map.set(key, {
        misheard: pair.misheard,
        corrected: pair.corrected,
        errorType: entry.errorType ?? "spelling",
        count: 1,
        sampleTimestamp: entry.timestamp,
        sampleItemTitle: entry.itemTitle,
        sampleContext: entry.contextSnippet ?? "",
        sampleNote: entry.note || undefined,
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.misheard.localeCompare(b.misheard)
  );
}

/**
 * Merges newly extracted correction entries with any existing JSONL file in GitHub,
 * preserving full historical corrections without duplicate rows and ZERO PII.
 */
export function mergeBurmeseCorrectionsJsonl(
  existingJsonl: string | null,
  newEntries: BurmeseCorrectionEntry[]
): string {
  const lines: string[] = [];
  const seen = new Set<string>();

  if (existingJsonl && existingJsonl.trim()) {
    for (const rawLine of existingJsonl.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed) as Partial<BurmeseCorrectionEntry>;
        const key = `${parsed.targetFilePath ?? ""}::${parsed.timestamp ?? ""}::${(parsed.before ?? "").trim()}=>${(parsed.after ?? "").trim()}`;
        if (!seen.has(key)) {
          seen.add(key);
          lines.push(JSON.stringify(parsed));
        }
      } catch {
        // Skip malformed lines safely
      }
    }
  }

  for (const entry of newEntries) {
    const key = `${entry.targetFilePath}::${entry.timestamp ?? ""}::${entry.before}=>${entry.after}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // Explicitly omit any PII (no emails, no UIDs, no display names)
    lines.push(
      JSON.stringify({
        date: entry.date,
        collection: entry.collection,
        urlSlug: entry.urlSlug,
        itemTitle: entry.itemTitle,
        targetFilePath: entry.targetFilePath,
        kind: entry.kind,
        timestamp: entry.timestamp,
        before: entry.before,
        after: entry.after,
        phraseChange: entry.phraseChange,
        errorType: entry.errorType ?? "spelling",
        ...(entry.referenceOnly ? { referenceOnly: true } : {}),
        ...(entry.contextSnippet ? { contextSnippet: entry.contextSnippet } : {}),
        ...(entry.note ? { note: entry.note } : {}),
      })
    );
  }

  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}

/**
 * Parses a JSONL correction dataset back into BurmeseCorrectionEntry objects
 * so the Markdown guide reflects the complete cumulative history.
 */
export function parseBurmeseCorrectionsJsonl(
  jsonl: string
): BurmeseCorrectionEntry[] {
  const out: BurmeseCorrectionEntry[] = [];
  let idx = 0;
  for (const rawLine of jsonl.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed) as Partial<BurmeseCorrectionEntry>;
      if (typeof obj.before !== "string" || typeof obj.after !== "string") {
        continue;
      }
      out.push({
        id: obj.id || `hist_${idx}`,
        date: typeof obj.date === "string" ? obj.date : "",
        collection: obj.collection === "practice" ? "practice" : "discourses",
        urlSlug: typeof obj.urlSlug === "string" ? obj.urlSlug : "",
        itemTitle: typeof obj.itemTitle === "string" ? obj.itemTitle : "",
        targetFilePath:
          typeof obj.targetFilePath === "string" ? obj.targetFilePath : "",
        kind: obj.kind === "title" ? "title" : "segment",
        timestamp: typeof obj.timestamp === "string" ? obj.timestamp : null,
        before: obj.before,
        after: obj.after,
        phraseChange:
          obj.referenceOnly === true ? null :
          obj.phraseChange &&
          typeof obj.phraseChange.misheard === "string" &&
          typeof obj.phraseChange.corrected === "string"
            ? obj.phraseChange
            : extractMinimalPhraseChange(obj.before, obj.after),
        contextSnippet:
          typeof obj.contextSnippet === "string"
            ? obj.contextSnippet
            : undefined,
        errorType:
          obj.errorType === "pali_loanword" ||
          obj.errorType === "homophone" ||
          obj.errorType === "spelling" ||
          obj.errorType === "punctuation" ||
          obj.errorType === "missing_phrase"
            ? obj.errorType
            : "spelling",
        note: typeof obj.note === "string" ? obj.note : "",
        ...(obj.referenceOnly === true ? { referenceOnly: true } : {}),
        status: "pr_created",
      });
      idx += 1;
    } catch {
      // ignore malformed line
    }
  }
  return out;
}

/**
 * Generates a ready-to-feed Markdown prompt & few-shot correction guide for Gemini
 * audio transcription models (injected automatically by `talks/` in dhamma-viet-tts-pipeline).
 */
export function buildGeminiBurmeseCorrectionGuideMarkdown(
  entries: BurmeseCorrectionEntry[],
  updatedDate: string = new Date().toISOString().slice(0, 10)
): string {
  const patterns = extractRecurringMistakePatterns(entries);
  const topPatterns = patterns.slice(0, 100);
  const references = entries.filter((entry) => entry.referenceOnly);
  const corrections = entries.filter((entry) => !entry.referenceOnly);
  const recentExamples = corrections.slice(-40).reverse();

  const lines: string[] = [
    `# Gemini Burmese Dhamma Transcription, Translation & Pronunciation Guide`,
    ``,
    `> Auto-maintained from Sayadaw highlight-to-fix proofreading edits & linguistic audits (zero PII). Last updated: ${updatedDate}.`,
    `> Total verified corrections captured: **${corrections.length}** (${patterns.length} unique phrase/spelling fixes — fed automatically into Burmese ASR, EN/VI translation, and Pāli flashcard extraction).`,
    ``,
    `## Instructions for Gemini Transcription Model (Burmese ASR)`,
    `When transcribing Theravāda Vipassanā Dhamma audio in Burmese (Myanmar Unicode):`,
    `1. Strictly preserve Myanmar Unicode spelling, stacked Pāli consonants (e.g., ဿ, ဋ္ဌ, ဗ္ဗ, ဏ္ဍ, န္တ, က္ခ, ဠ), and Dhamma terminology.`,
    `2. NEVER output Thai, Arabic, Persian, or Latin gibberish inside Burmese text.`,
    `3. Avoid EVERY recurring AI transcription error listed in **Section 1** below, verifying surrounding Dhamma & monastic context for homophones.`,
    `4. Use canonical Theravāda Pāli liturgical chants accurately (e.g., \`ဗုဒ္ဓံ ဓမ္မဉ္စ သံဃဉ္စ ဝိပ္ပသန္နေန စေတသာ\`, \`သမာဒိယာမိ\`, \`မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန်\`, \`အနမတဂ္ဂ သံသရာ\`).`,
    `5. Follow Myanmar punctuation (\`။\`, \`၊\`) and keep every \`[MM:SS]\` timestamp intact at the start of each segment.`,
    ``,
  ];

  if (topPatterns.length > 0) {
    lines.push(
      `## 1. Glossary of Common Burmese / Pāli ASR Mistakes (Avoid → Use)`,
      ``,
      `| Avoid (AI Misheard / Misspelled) | Use Instead (Sayadaw Verified) | Category | Occurrences | Notes |`,
      `|---|---|---|---:|---|`
    );
    for (const p of topPatterns) {
      const avoid = p.misheard.replace(/\|/g, "\\|").replace(/\n/g, " ");
      const use = p.corrected.replace(/\|/g, "\\|").replace(/\n/g, " ");
      const note = (p.sampleNote ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
      lines.push(`| ${avoid} | ${use} | \`${p.errorType}\` | ${p.count} | ${note} |`);
    }
    lines.push(``);
  }

  if (references.length > 0) {
    lines.push(
      `### Context-sensitive lexical references (not substitutions)`,
      `Do not autocorrect either valid form. Check each occurrence independently; unresolved polarity is UNCERTAIN.`,
      ``
    );
    for (const entry of references) {
      lines.push(`- \`${entry.before}\` / \`${entry.after}\`: ${entry.note.replace(/\n/g, " ")}`);
    }
    lines.push(``);
  }

  lines.push(
    `## 2. Mandatory Burmese → English & Vietnamese Translation Rules`,
    `When translating Burmese Dhamma transcripts into English or Vietnamese:`,
    `1. **Theravāda Accuracy:**`,
    `   - \`ရဟန္တာ\` = **Arahant** / **bậc A-la-hán** (NEVER "ordinary monk / tỳ-kheo").`,
    `   - \`မဂ်၊ ဖိုလ်၊ နိဗ္ဗာန်\` = **Path (Magga), Fruition (Phala), and Nibbāna** / **Đạo, Quả và Niết-bàn** (NEVER confuse \`မဂ်\` with \`မေတ္တာ\`/Mettā).`,
    `   - \`ရှစ်ပါးသီလ\` / \`ဥပုသ်သီလ\` = **Eight Precepts / Uposatha Precepts** / **Bát Quan Trai Giới** (NEVER "Bát Giới Trụ" or "Five Precepts").`,
    `   - \`ဝဋ်ကြွေးချေ\` = **Settling the Debts of Saṃsāra** / **Trả nợ luân hồi** (check spelling: \`luân hồi\`, never \`lu hồi\`).`,
    `   - \`ဘုရား တပည့်တော် တပည့်တော်မ တို့\` / \`တပည့်တော် တပည့်တော်မ\` / \`ဒါယကာ ဒါယိကာမ\` (male & female lay devotees) = **devoted male and female disciples** / **thiện nam tín nữ** (NEVER "những nam tín nữ", "những nam nữ Phật tử", or "những nam nữ đệ tử").`,
    `   - \`ဘုရား ရတနာ ၊ တရား ရတနာ ၊ သံဃာ ရတနာ\` / \`ဗုဒ္ဓရတနာ ၊ ဓမ္မရတနာ ၊ သံဃာရတနာ\` (Triple Gem) = **Buddha Ratana, Dhamma Ratana, Saṅgha Ratana** / **Phật Bảo, Pháp Bảo, Tăng Bảo** (NEVER hybrid "Phật Ratanā, Pháp Ratanā, Tăng Ratanā").`,
    `   - \`ဗျသနတရား ငါးပါး\` = **five misfortunes/losses** / **năm điều bất hạnh (ngũ nạn)**.`,
    `   - \`ကျိန်း\` (monastic honorific) = **rest / sleep** (nghỉ ngơi / an nghỉ).`,
    `   - \`အစာရှာ\` = **foraging for food** (tìm kiếm thức ăn), NEVER "searching for origin".`,
    `2. **Myanmar Geography & Calendar Fidelity:**`,
    `   - **Myanmar Era (ME) → Gregorian Year:** \`Gregorian = ME + 638\` (e.g., \`၁၃၂၅\` ME = **1963 CE**, NOT 1961).`,
    `   - **Months:** \`ဝါဆို\` = **Waso** (July, Rains Retreat / An cư kiết hạ), NEVER substitute \`Tabaung\`.`,
    `   - **Townships:** \`လေးမျက်နှာ\` = **Lemyethna** (NEVER replace with \`Myanaung\`); \`ဟင်္သာတ\` = **Hinthada**.`,
    `3. **Zero Meta-Commentary or Apology Leaks:**`,
    `   - Output ONLY the translated transcript lines with \`[MM:SS]\` timestamps.`,
    `   - NEVER insert translator apologies, alignment notes, or meta-comments (e.g., NEVER output \`[Xin lỗi, đoạn ...]\` or \`[Note: ...]\`).`,
    ``,
    `## 3. Mandatory Pāli & Burmese Pronunciation Rules (Flashcards & TTS)`,
    `When generating \`phoneticEn\`, \`phoneticVi\`, and \`phoneticMy\` for Pāli flashcards or TTS prompts:`,
    `1. **Strict Character Hygiene:**`,
    `   - \`phoneticEn\` and \`phoneticMy\`: **ASCII Latin letters, hyphens, spaces, and commas ONLY** (NO Myanmar script, NO Arabic/Persian/Thai characters, NO dots \`.\` between syllables).`,
    `   - \`phoneticVi\`: **Vietnamese Latin letters, hyphens, spaces, and commas ONLY** (NO Arabic/Persian/Thai/Myanmar leaks).`,
    `2. **Authentic Theravāda Pāli Phonetics (\`phoneticEn\` / \`phoneticVi\`):**`,
    `   - Short \`a\` = open-mid \`uh\` (\`sum\`, \`pah\`), NEVER English flat \`æ\` (\`sang\`/\`sam\`). Long \`ā\` = \`aa\` (\`SAA\`).`,
    `   - Niggahīta \`ṃ\` before \`s\`: soft nasal \`m/ng\` — **\`Saṃsāra\` = \`sum-SAA-rah\` (VI: \`Săm-sa-ra\`)**, NEVER \`sahng-SAA-rah\` or English \`sam-sair-uh\`.`,
    `   - \`c\` / \`cc\` is ALWAYS \`ch\` (\`Anicca\` = \`ah-NITCH-chah\`, \`Cetanā\` = \`CHEH-tah-naa\`, \`Pācittiya\` = \`paa-CHIT-tee-yah\`).`,
    `   - \`ñ\` / \`ññ\` is ALWAYS \`ny\` (\`Ñāṇa\` = \`NYAA-nah\`, \`Paññā\` = \`PAHN-nyaa\`, \`Pariññā\` = \`pah-RIN-nyaa\`).`,
    `   - Clear tapped \`r\` (NEVER Vietnamese \`d/z\`).`,
    `3. **Authentic Spoken Burmese Sayadaw Phonetics (\`phoneticMy\`):**`,
    `   - Represent **spoken Myanmar phonology**, NOT literal Pāli spelling:`,
    `     - \`သံသရာ\` (\`Saṃsāra\`) = **\`thun-dha-ya\`** (voiceless dental \`th\` + voiced \`dh\` + \`ya\`; NEVER \`than-tha-ya\` which English TTS reads as *"than"*).`,
    `     - \`သီလ\` (\`Sīla\`) = **\`thee-la\`** (use \`ee\` not bare \`i\` so TTS never reads *"thigh"*).`,
    `     - \`သမာဓိ\` (\`Samādhi\`) = **\`tha-ma-dee\`**; \`သန္တိ\` (\`Santi\`) = **\`thun-tee\`**.`,
    `     - \`ရ\` in spoken Burmese Dhamma terms sounds like **\`y\`**: \`သင်္ခါရ\` = \`thin-kha-ya\`, \`ဗုဒ္ဓရတနာ\` = \`boke-da ya-da-na\`.`,
    `     - Closed syllables \`-ိစ္စ / -ိဗ္ဗာန် / -ိဋ္ဌိ / -ိမိတ်\` sound like **\`-ayk\`**: \`အနိစ္စ\` = \`ah-nayk-sa\`, \`နိဗ္ဗာန်\` = \`nayk-ban\`, \`ဒိဋ္ဌိ\` = \`dayk-htee\`.`,
    `     - Closed syllables \`-ုက္ခ / -ုပ် / -ုသ် / -ုပ္ပါဒ်\` sound like **\`-oke\`**: \`ဒုက္ခ\` = \`doke-kha\`, \`ရုပ်နာမ်\` = \`yoke-nan\`, \`ဥပုသ်သီလ\` = \`oo-boke thee-la\`.`,
    `     - \`သံဃာ\` = \`thun-ga\`, \`ဈာန်\` = \`zan\`, \`စူဠသောတာပန်\` = \`soo-la thaw-ta-pan\`.`,
    ``
  );

  if (recentExamples.length > 0) {
    lines.push(
      `## 4. Few-Shot Contextual Corrections (Recent Verified Examples)`,
      ``
    );
    recentExamples.forEach((ex, i) => {
      const loc = ex.timestamp ? ` [${ex.timestamp}]` : "";
      const tag = ex.errorType ? ` · \`${ex.errorType}\`` : "";
      lines.push(
        `### Example ${i + 1} — ${ex.itemTitle || ex.urlSlug}${loc}${tag}`
      );
      lines.push(`- **Wrong (AI draft):** ${ex.before.replace(/\n/g, " ")}`);
      lines.push(`- **Correct (Verified):** ${ex.after.replace(/\n/g, " ")}`);
      if (ex.contextSnippet && ex.contextSnippet !== ex.before) {
        lines.push(
          `- **Context:** ${ex.contextSnippet.replace(/\n/g, " ")}`
        );
      }
      if (ex.note) {
        lines.push(`- **Editor note:** ${ex.note.replace(/\n/g, " ")}`);
      }
      lines.push(``);
    });
  } else {
    lines.push(
      `_No Burmese corrections captured yet. Corrections will populate here automatically as Sayadaw submits highlight fixes._`,
      ``
    );
  }

  return `${lines.join("\n")}\n`;
}

/**
 * Consolidates multiple selected pending revisions into ONE deduplicated file list
 * per `targetFilePath` (using the newest submission per file) so a single GitHub PR
 * can publish an entire proofreading session in ONE build instead of N builds.
 */
/**
 * Adds one revision's line changes on top of text that already contains others.
 * Returns the line numbers both sides changed differently instead of picking one.
 */
export function mergeRevisionText(
  base: string,
  original: string,
  proposed: string
): { text: string; conflictLines: number[] } {
  if (base === original || base === proposed) return { text: proposed, conflictLines: [] };
  const baseLines = base.split("\n");
  const originalLines = original.split("\n");
  const proposedLines = proposed.split("\n");
  if (baseLines.length !== originalLines.length || proposedLines.length !== originalLines.length) {
    return { text: base, conflictLines: [0] };
  }
  const conflictLines: number[] = [];
  const merged = baseLines.map((line, i) => {
    if (proposedLines[i] === originalLines[i] || proposedLines[i] === line) return line;
    if (line === originalLines[i]) return proposedLines[i];
    conflictLines.push(i + 1);
    return line;
  });
  return { text: merged.join("\n"), conflictLines };
}

export function consolidateRevisionsForBatchPr(
  revisions: BurmeseRevisionRecord[]
): BatchedBurmeseFileUpdate[] {
  const sorted = [...revisions].sort((a, b) => a.createdAtMs - b.createdAtMs);
  const byFile = new Map<string, BatchedBurmeseFileUpdate>();
  const authorsByFile = new Map<string, Set<string>>();

  for (const rev of sorted) {
    const authorUids = authorsByFile.get(rev.targetFilePath) ?? new Set<string>();
    authorsByFile.set(rev.targetFilePath, authorUids.add(rev.authorUid));
    const existing = byFile.get(rev.targetFilePath);
    if (!existing) {
      byFile.set(rev.targetFilePath, {
        targetFilePath: rev.targetFilePath,
        proposedText: rev.proposedText,
        urlSlug: rev.urlSlug,
        itemTitle: rev.itemTitle,
        revisionIds: [rev.id],
        totalChangedSegments: rev.changedSegmentCount,
        authors: rev.authorName ? [rev.authorName] : [],
        notes: rev.proofreaderNote.trim() ? [rev.proofreaderNote.trim()] : [],
      });
    } else {
      const merged = mergeRevisionText(existing.proposedText, rev.originalText, rev.proposedText);
      // One person's newer revision replaces their older one; other people's work never vanishes.
      if (merged.conflictLines.length > 0 && authorUids.size === 1) {
        merged.text = rev.proposedText;
      } else if (merged.conflictLines.length > 0) {
        const where = merged.conflictLines[0] === 0 ? "" : ` (line ${merged.conflictLines.join(", ")})`;
        throw new Error(
          `Two revisions of "${rev.itemTitle}" change the same passage${where}. Create their Pull Requests one at a time, or reject one first.`
        );
      }
      existing.proposedText = merged.text;
      existing.revisionIds.push(rev.id);
      existing.totalChangedSegments += rev.changedSegmentCount;
      if (rev.authorName && !existing.authors.includes(rev.authorName)) {
        existing.authors.push(rev.authorName);
      }
      const trimmedNote = rev.proofreaderNote.trim();
      if (trimmedNote && !existing.notes.includes(trimmedNote)) {
        existing.notes.push(trimmedNote);
      }
    }
  }

  return Array.from(byFile.values());
}
