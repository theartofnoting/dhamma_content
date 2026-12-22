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
