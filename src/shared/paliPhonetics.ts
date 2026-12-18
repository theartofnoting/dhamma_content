/**
 * Pure linguistic helpers for authentic Theravāda Pāli, Burmese, and Vietnamese
 * flashcard pronunciation (both offline static audio generation and browser speech).
 */

const INDEPENDENT_VOWELS: Record<string, string> = {
  a: "අ",
  ā: "ආ",
  i: "ඉ",
  ī: "ඊ",
  u: "උ",
  ū: "ඌ",
  e: "එ",
  ē: "ඒ",
  o: "ඔ",
  ō: "ඕ",
};

const DEPENDENT_VOWELS: Record<string, string> = {
  a: "",
  ā: "ා",
  i: "ි",
  ī: "ී",
  u: "ු",
  ū: "ූ",
  e: "ෙ",
  ē: "ේ",
  o: "ො",
  ō: "ෝ",
};

// Ordered longest-first so aspirated digraphs (kh, gh, ch, jh, ṭh, ḍh, th, dh, ph, bh) match before single letters
const CONSONANTS: Array<[string, string]> = [
  ["kh", "ඛ"],
  ["gh", "ඝ"],
  ["ch", "ඡ"],
  ["jh", "ඣ"],
  ["ṭh", "ඨ"],
  ["ḍh", "ඪ"],
  ["th", "ථ"],
  ["dh", "ධ"],
  ["ph", "ඵ"],
  ["bh", "භ"],
  ["k", "ක"],
  ["g", "ග"],
  ["ṅ", "ං"], // Standard Sinhala anusvara before velars (e.g. භවංග, සංඝ, සංඛාර) produces authentic /ŋ/
  ["c", "ච"],
  ["j", "ජ"],
  ["ñ", "ඤ"],
  ["ṭ", "ට"],
  ["ḍ", "ඩ"],
  ["ṇ", "ණ"],
  ["t", "ත"],
  ["d", "ද"],
  ["n", "න"],
  ["p", "ප"],
  ["b", "බ"],
  ["m", "ම"],
  ["y", "ය"],
  ["r", "ර"],
  ["l", "ල"],
  ["ḷ", "ළ"],
  ["v", "ව"],
  ["w", "ව"],
  ["s", "ස"],
  ["h", "හ"],
];

const HAL_KIRIMA = "්";
const ANUSVARA = "ං";

function isPaliVowelChar(ch: string): boolean {
  return "aāiīuūeo".includes(ch);
}

/**
 * Determines whether Pāli `e` or `o` at `idx` in `word` is in a closed syllable
 * (followed by a consonant cluster or niggahīta ṃ/ṁ/ṅ) and therefore short,
 * versus open syllable (long ē / ō in Theravāda Pāli recitation).
 */
function isFollowedByCluster(word: string, nextIdx: number): boolean {
  if (nextIdx >= word.length) return false;
  const rest = word.slice(nextIdx);
  if (rest.startsWith("ṃ") || rest.startsWith("ṁ") || rest.startsWith("ṅ")) {
    return true;
  }
  // Match first consonant (including aspirated digraphs)
  let firstLen = 0;
  for (const [latin] of CONSONANTS) {
    if (rest.startsWith(latin)) {
      firstLen = latin.length;
      break;
    }
  }
  if (firstLen === 0) return false;
  const afterFirst = rest.slice(firstLen);
  if (!afterFirst) return false;
  // If the next character is another consonant (not a vowel), it's a consonant cluster
  return !isPaliVowelChar(afterFirst[0]);
}

function transliteratePaliWordToSinhala(rawWord: string): string {
  const word = rawWord.normalize("NFC").toLowerCase();
  let out = "";
  let i = 0;

  while (i < word.length) {
    const ch = word[i];

    // Niggahīta (ṃ / ṁ)
    if (ch === "ṃ" || ch === "ṁ") {
      out += ANUSVARA;
      i += 1;
      continue;
    }

    // Velar nasal ṅ: before a velar stop (k/kh/g/gh), standard Sinhala uses anusvara ං
    if (ch === "ṅ") {
      const rest = word.slice(i + 1);
      if (/^(?:kh|gh|k|g)/.test(rest)) {
        out += ANUSVARA;
      } else {
        out += "ඞ" + HAL_KIRIMA;
      }
      i += 1;
      continue;
    }

    // Independent vowel (at start of word or after another vowel)
    if (isPaliVowelChar(ch)) {
      let key = ch;
      if ((ch === "e" || ch === "o") && !isFollowedByCluster(word, i + 1)) {
        key = ch === "e" ? "ē" : "ō";
      }
      out += INDEPENDENT_VOWELS[key] ?? ch;
      i += 1;
      continue;
    }

    // Consonant match (aspirated digraphs first)
    let matchedLatin = "";
    let matchedSinhala = "";
    for (const [latin, sinhala] of CONSONANTS) {
      if (word.startsWith(latin, i)) {
        matchedLatin = latin;
        matchedSinhala = sinhala;
        break;
      }
    }

    if (matchedLatin) {
      i += matchedLatin.length;
      if (i < word.length && isPaliVowelChar(word[i])) {
        const vCh = word[i];
        let vKey = vCh;
        if ((vCh === "e" || vCh === "o") && !isFollowedByCluster(word, i + 1)) {
          vKey = vCh === "e" ? "ē" : "ō";
        }
        out += matchedSinhala + (DEPENDENT_VOWELS[vKey] ?? "");
        i += 1;
      } else {
        // Consonant without following vowel gets virama (hal kirīma)
        out += matchedSinhala + HAL_KIRIMA;
      }
      continue;
    }

    // Pass through unknown punctuation/digits safely
    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Converts standard IAST Romanized Pāli (e.g. "Satipaṭṭhāna", "Bhavaṅga-citta",
 * "Lobha · Dosa · Moha") into authentic Sri Lankan Theravāda Sinhala script
 * (e.g. "සතිපට්ඨාන", "භවංග චිත්ත", "ලෝභ, දෝස, මෝහ") for native Theravāda
 * pronunciation without any English-accent bias.
 */
export function paliIastToSinhala(paliText: string): string {
  const normalized = paliText
    .normalize("NFC")
    .replace(/\s*·\s*/g, ", ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return "";

  return normalized
    .split(/([,\s]+)/)
    .map((segment) => {
      if (!segment || /^[,\s]+$/.test(segment)) return segment;
      return transliteratePaliWordToSinhala(segment);
    })
    .join("")
    .replace(/\s+,/g, ",")
    .trim();
}

/**
 * Cleans Vietnamese flashcard labels before TTS synthesis so native Vietnamese
 * voices speak pure, natural Vietnamese without stumbling on parenthesized Pāli
 * diacritics or slash punctuation (e.g. "Hý luận / Pháp kéo dài luân hồi (Papañca)"
 * -> "Hý luận, Pháp kéo dài luân hồi").
 */
export function formatVietnameseForSpeech(vietnameseTerm: string): string {
  const withoutParens = vietnameseTerm
    .normalize("NFC")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/\s*·\s*/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/^[,;\s]+|[,;\s]+$/g, "")
    .trim();

  return withoutParens || vietnameseTerm.trim();
}

/**
 * Formats Vietnamese-style Pāli phonetic text (e.g. "Sa-ti-pat-tha-na",
 * "Đúc-kha sát-cha") for clean pure-vowel pronunciation when using a native
 * `vi-VN` browser voice fallback.
 */
export function formatPaliViForBrowserSpeech(phoneticVi: string): string {
  return phoneticVi
    .normalize("NFC")
    .replace(/\s*·\s*/g, ", ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
