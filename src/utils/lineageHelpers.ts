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
  "forest-walkway",
  "stupa-mist",
  "lotus-minimal",
  "alms-bowl",
  "pali-study",
  "bodhi-morning",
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

export interface PortraitAssignmentTarget {
  id: string;
  name: string;
  lineageName?: string;
  portraitImage?: string;
}

export function resolvePreferredArtworkKey(
  entry: Pick<PortraitAssignmentTarget, "id" | "name" | "lineageName">
): LineageArtworkKey | null {
  const id = entry.id.toLowerCase();
  const name = entry.name.toLowerCase();
  const lineage = (entry.lineageName || "").toLowerCase();

  if (
    id === "luang-por-pramote" ||
    name.includes("pramote") ||
    lineage.includes("thai forest")
  ) {
    return "forest-walkway";
  }
  if (id === "aung-thu-kha-thantitharra" || name.includes("thantitharra")) {
    return "bodhi-sky";
  }
  if (id === "ven-aung-thu-kha" || name.includes("aung thu kha")) {
    return "stupa-mist";
  }
  if (id === "ven-parami" || name.includes("parami")) {
    return "lotus-minimal";
  }
  if (id === "sayadaw-mxfs2rjv-kbmdcn" || name.includes("kelasa")) {
    return "alms-bowl";
  }
  if (id === "sayadaw-mxfs3qz2-5dzctt" || name.includes("pannadipa")) {
    return "pali-study";
  }
  if (
    id === "sayadaw-mxfs5uhs-iprtru" ||
    name.includes("thae inn gu") ||
    lineage.includes("thae inn gu")
  ) {
    return "bodhi-morning";
  }
  return null;
}

/**
 * Assigns a portrait URL for every teacher entry while guaranteeing that
 * default daylight photographs are never duplicated while unused images remain
 * in the pool. Explicit custom admin portraits are always preserved.
 */
export function assignLineagePortraits<T extends PortraitAssignmentTarget>(
  entries: readonly T[],
  artworkMap: Record<LineageArtworkKey, string>,
  resolveUrl: (raw: string) => string = (raw) => raw
): Map<string, string> {
  const assigned = new Map<string, string>();
  const usedKeys = new Set<LineageArtworkKey>();
  const pending: T[] = [];

  // 1. Respect explicit custom portraits first
  for (const entry of entries) {
    const raw = entry.portraitImage?.trim();
    if (raw && !isLegacyPlaceholderImage(raw)) {
      assigned.set(entry.id, resolveUrl(raw));
    } else {
      pending.push(entry);
    }
  }

  // 2. Claim semantic preferred artwork keys without collisions
  const stillPending: T[] = [];
  for (const entry of pending) {
    const preferred = resolvePreferredArtworkKey(entry);
    if (preferred && !usedKeys.has(preferred)) {
      usedKeys.add(preferred);
      assigned.set(entry.id, artworkMap[preferred]);
    } else {
      stillPending.push(entry);
    }
  }

  // 3. Assign remaining teachers to unused artwork keys before ever cycling
  const unusedKeys = LINEAGE_ARTWORK_ORDER.filter((key) => !usedKeys.has(key));
  let overflowIdx = 0;

  for (const entry of stillPending) {
    const nextKey =
      unusedKeys.shift() ??
      LINEAGE_ARTWORK_ORDER[overflowIdx++ % LINEAGE_ARTWORK_ORDER.length];
    assigned.set(entry.id, artworkMap[nextKey]);
  }

  return assigned;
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

export function resolvePreferredLineageCoverKey(
  lineage: Pick<LineageCoverTarget, "id" | "name">
): LineageArtworkKey | null {
  const token = `${lineage.id} ${lineage.name}`
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (token.includes("aung thu kha") || token.includes("aung-thu-kha")) {
    return "bodhi-sky";
  }
  if (token.includes("thai forest") || token.includes("thai-forest")) {
    return "forest-walkway";
  }
  if (token.includes("myay zin") || token.includes("myayzin")) {
    return "stupa-mist";
  }
  if (token.includes("mogok")) {
    return "lotus-minimal";
  }
  if (token.includes("mahasi")) {
    return "pali-study";
  }
  if (token.includes("thae inn gu") || token.includes("thae-inn-gu")) {
    return "bodhi-morning";
  }
  return null;
}

/**
 * Assigns a distinct daylight editorial cover image for every Meditation Lineage
 * while honoring custom non-placeholder admin cover uploads.
 */
export function assignLineageCovers<T extends LineageCoverTarget>(
  lineages: readonly T[],
  artworkMap: Record<LineageArtworkKey, string>,
  resolveUrl: (raw: string) => string = (raw) => raw
): Map<string, string> {
  const assigned = new Map<string, string>();
  const usedKeys = new Set<LineageArtworkKey>();
  const pending: T[] = [];

  for (const lin of lineages) {
    const raw = lin.coverImage?.trim();
    if (raw && !isLegacyPlaceholderImage(raw)) {
      assigned.set(lin.id, resolveUrl(raw));
    } else {
      pending.push(lin);
    }
  }

  const stillPending: T[] = [];
  for (const lin of pending) {
    const preferred = resolvePreferredLineageCoverKey(lin);
    if (preferred && !usedKeys.has(preferred)) {
      usedKeys.add(preferred);
      assigned.set(lin.id, artworkMap[preferred]);
    } else {
      stillPending.push(lin);
    }
  }

  const unusedKeys = LINEAGE_ARTWORK_ORDER.filter((key) => !usedKeys.has(key));
  let overflowIdx = 0;
  for (const lin of stillPending) {
    const nextKey =
      unusedKeys.shift() ??
      LINEAGE_ARTWORK_ORDER[overflowIdx++ % LINEAGE_ARTWORK_ORDER.length];
    assigned.set(lin.id, artworkMap[nextKey]);
  }

  return assigned;
}

