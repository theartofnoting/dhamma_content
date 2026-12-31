/** Pure helpers for `scripts/translate-book.ts` (offline EN → VI book drafts). */

export interface TranslatedParagraph {
  id: number;
  vi: string;
}

/** Splits a `docs/FILE_BOOKS.md` text into its title line and paragraphs. */
export function splitBookText(raw: string): string[] {
  return raw
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Orders the model's paragraphs, throwing if any is missing, extra or malformed. */
export function assembleTranslation(
  source: string[],
  translated: TranslatedParagraph[]
): string {
  if (!Array.isArray(translated) || translated.length !== source.length) {
    throw new Error(
      `Expected ${source.length} paragraphs, received ${Array.isArray(translated) ? translated.length : "none"}.`
    );
  }
  const byId = new Map(translated.map((p) => [p.id, p.vi]));
  const lines = source.map((original, index) => {
    const id = index + 1;
    const vi = byId.get(id)?.replace(/\s+/g, " ").trim();
    if (!vi) throw new Error(`Paragraph ${id} is missing or empty.`);
    if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(vi)) {
      throw new Error(`Paragraph ${id} contains non-Latin script.`);
    }
    if (original.startsWith("A:") !== vi.startsWith("A:")) {
      throw new Error(`Paragraph ${id} does not keep the "A:" speaker label.`);
    }
    // Catches dropped sentences; Vietnamese normally runs near the English length.
    if (original.length >= 80 && vi.length < original.length * 0.5) {
      throw new Error(`Paragraph ${id} looks truncated.`);
    }
    return vi;
  });
  if (lines[0].length > 200) throw new Error("Title exceeds 200 characters.");
  return `${lines.join("\n\n")}\n`;
}
