import type { AlignedRow, LanguageKey } from "../data/lectures";

// Speech runs at well over 100 words a minute. A text far below that cannot be the full talk.
const MIN_WORDS_PER_MINUTE = 30;
const MIN_TALK_SECONDS = 600;

/** True when a Vietnamese or English text is far too short for the length of the original talk. */
export function isCondensedText(
  rows: AlignedRow[],
  lang: LanguageKey
): boolean {
  if (lang === "burm") return false; // Burmese is written without spaces between words.
  let words = 0;
  let lastSecond = 0;
  for (const row of rows) {
    words += row[lang]?.text.split(/\s+/).filter(Boolean).length ?? 0;
    lastSecond = Math.max(lastSecond, row.seconds ?? 0);
  }
  return (
    words > 0 &&
    lastSecond >= MIN_TALK_SECONDS &&
    words / (lastSecond / 60) < MIN_WORDS_PER_MINUTE
  );
}
