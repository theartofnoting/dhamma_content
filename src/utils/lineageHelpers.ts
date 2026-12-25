export type LineageArtworkKey =
  | "bodhi-sky"
  | "forest-walkway"
  | "stupa-mist"
  | "lotus-minimal"
  | "alms-bowl"
  | "pali-study"
  | "bodhi-morning";

export const LINEAGE_ARTWORK_ORDER: readonly LineageArtworkKey[] = [
  "bodhi-sky",
  "lotus-minimal",
  "pali-study",
  "stupa-mist",
  "bodhi-morning",
  "forest-walkway",
  "alms-bowl",
];

const LEGACY_PLACEHOLDER_PATTERNS = [
  "sayadaw_vipassana_hall_",
  "sayadaw_abhidhamma_manuscript_",
  "sayadaw_nikaya_scrolls_",
  "hero_monastery_library_",
] as const;

export function isLegacyPlaceholderImage(rawImage?: string): boolean {
  if (!rawImage || !rawImage.trim()) return true;
  return LEGACY_PLACEHOLDER_PATTERNS.some((pattern) =>
    rawImage.includes(pattern)
  );
}

export type LineageCardAction =
  | "open-teacher"
  | "open-practice"
  | "scroll-spotlight";

export function resolveLineageCardAction(input: {
  discourseCount: number;
  practiceGuideCount: number;
  hasPracticeHandler: boolean;
}): LineageCardAction {
  if (input.discourseCount > 0) return "open-teacher";
  if (input.practiceGuideCount > 0 && input.hasPracticeHandler) {
    return "open-practice";
  }
  return "scroll-spotlight";
}

function normalizeTaxonomyToken(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Resolves a folder-default lineage name (e.g. "Aung Thu Kha", "MyayZin")
 * onto its canonical configured Lineage profile name (e.g. "Aung Thu Kha Tradition",
 * "Myay Zin Tradition") when a matching configured lineage exists.
 */
export function canonicalizeLineageName(
  rawLineage: string,
  configuredLineages: ReadonlyArray<{ name: string }>
): string {
  const trimmed = rawLineage.trim();
  if (!trimmed) return "";
  const norm = normalizeTaxonomyToken(trimmed);
  const compact = norm.replace(/\s+/g, "");

  for (const lin of configuredLineages) {
    const linNorm = normalizeTaxonomyToken(lin.name);
    if (linNorm === norm) return lin.name;
    const linNoTrad = linNorm.replace(/\btradition\b/g, "").trim();
    if (
      linNoTrad &&
      (linNoTrad === norm || linNoTrad.replace(/\s+/g, "") === compact)
    ) {
      return lin.name;
    }
  }
  return trimmed;
}

/**
 * Resolves a folder-default Sayadaw name (e.g. "Aung Thu Kha") onto its
 * canonical configured Sayadaw profile name (e.g. "Ven. Aung Thu Kha")
 * within the same lineage so discourses never split across duplicate teacher entries.
 */
export function canonicalizeSayadawName(
  rawSayadaw: string,
  lineageId: string | undefined,
  configuredSayadaws: ReadonlyArray<{ name: string; lineageId?: string }>
): string {
  const trimmed = rawSayadaw.trim();
  if (!trimmed) return "";
  const norm = normalizeTaxonomyToken(trimmed);
  const stripHonorific = (s: string) =>
    normalizeTaxonomyToken(s)
      .replace(/^(sayadaw|ven|venerable|ashin|u|luang por)\s+/g, "")
      .trim();
  const stripped = stripHonorific(trimmed);

  const scoped = lineageId
    ? configuredSayadaws.filter((s) => s.lineageId === lineageId)
    : configuredSayadaws;
  const pool = scoped.length > 0 ? scoped : configuredSayadaws;

  for (const s of pool) {
    const sNorm = normalizeTaxonomyToken(s.name);
    if (sNorm === norm) return s.name;
    const sStripped = stripHonorific(s.name);
    if (stripped && sStripped && sStripped === stripped) return s.name;
  }
  return trimmed;
}

export interface LineageCoverTarget {
  id: string;
  name: string;
  coverImage?: string;
}

/**
 * Gives every lineage without its own cover the next stock photograph, in list order.
 * To choose a picture for a lineage, set its `coverImage` in Admin.
 */
export function assignLineageCovers<T extends LineageCoverTarget>(
  lineages: readonly T[],
  artworkMap: Record<LineageArtworkKey, string>,
  resolveUrl: (raw: string) => string = (raw) => raw
): Map<string, string> {
  const assigned = new Map<string, string>();
  let next = 0;

  for (const lin of lineages) {
    const raw = lin.coverImage?.trim();
    assigned.set(
      lin.id,
      raw && !isLegacyPlaceholderImage(raw)
        ? resolveUrl(raw)
        : artworkMap[LINEAGE_ARTWORK_ORDER[next++ % LINEAGE_ARTWORK_ORDER.length]]
    );
  }

  return assigned;
}

