import type { DiscourseRecord, LoadedTranscripts } from "../data/lectures";

export type AvailabilityFilter = "all" | "viet" | "eng" | "burm" | "audio";

export interface AvailabilityCounts {
  all: number;
  viet: number;
  eng: number;
  burm: number;
  audio: number;
}

/**
 * Extracts genuine, admin-curated topic keywords from the current discourse set.
 * Never auto-scrapes filename stems (e.g. "Ovada Katha") and omits any keyword
 * that trivially matches 100% of the list (which would be a non-reactive filter).
 */
export function extractFilterableTopics(
  discourses: DiscourseRecord[],
  maxTopics = 8
): Array<{ topic: string; count: number }> {
  if (discourses.length <= 1) return [];

  const counts = new Map<string, { label: string; count: number }>();

  for (const d of discourses) {
    const seenForDiscourse = new Set<string>();
    for (const kw of d.keywords) {
      const clean = kw.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seenForDiscourse.has(key)) continue;
      seenForDiscourse.add(key);

      const prev = counts.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(key, { label: clean, count: 1 });
      }
    }
  }

  return Array.from(counts.values())
    .filter((entry) => entry.count > 0 && entry.count < discourses.length)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, maxTopics)
    .map((entry) => ({ topic: entry.label, count: entry.count }));
}

export function matchesDiscourseBaseFilters(
  d: DiscourseRecord,
  tr: LoadedTranscripts | undefined,
  opts: {
    query: string;
    selectedLineage: string;
    selectedSayadaw: string;
    selectedTopic: string;
  }
): boolean {
  if (opts.selectedLineage !== "all" && d.lineage !== opts.selectedLineage) {
    return false;
  }
  if (opts.selectedSayadaw !== "all" && d.sayadaw !== opts.selectedSayadaw) {
    return false;
  }

  if (opts.selectedTopic !== "all") {
    const tLower = opts.selectedTopic.toLowerCase();
    const matchesTopic = d.keywords.some(
      (k) => k.trim().toLowerCase() === tLower
    );
    if (!matchesTopic) return false;
  }

  const q = opts.query.trim().toLowerCase();
  if (!q) return true;

  return (
    d.number.toLowerCase().includes(q) ||
    d.lineage.toLowerCase().includes(q) ||
    d.sayadaw.toLowerCase().includes(q) ||
    d.slugTitle.toLowerCase().includes(q) ||
    d.dateRaw.toLowerCase().includes(q) ||
    d.dateDisplayEng.toLowerCase().includes(q) ||
    d.dateDisplayViet.toLowerCase().includes(q) ||
    d.keywords.some((k) => k.toLowerCase().includes(q)) ||
    (tr?.titles.burm ?? "").toLowerCase().includes(q) ||
    (tr?.titles.eng ?? "").toLowerCase().includes(q) ||
    (tr?.titles.viet ?? "").toLowerCase().includes(q) ||
    (tr?.raw.burm ?? "").toLowerCase().includes(q) ||
    (tr?.raw.eng ?? "").toLowerCase().includes(q) ||
    (tr?.raw.viet ?? "").toLowerCase().includes(q)
  );
}

export function computeAvailabilityCounts(
  baseDiscourses: DiscourseRecord[]
): AvailabilityCounts {
  let viet = 0;
  let eng = 0;
  let burm = 0;
  let audio = 0;

  for (const d of baseDiscourses) {
    if (d.textFiles.viet || d.audioFiles.viet) viet += 1;
    if (d.textFiles.eng || d.audioFiles.eng) eng += 1;
    if (d.textFiles.burm || d.audioFiles.burm) burm += 1;
    if (Object.keys(d.audioFiles).length > 0) audio += 1;
  }

  return {
    all: baseDiscourses.length,
    viet,
    eng,
    burm,
    audio,
  };
}

export function matchesAvailabilityFilter(
  d: DiscourseRecord,
  filter: AvailabilityFilter
): boolean {
  if (filter === "viet") return Boolean(d.textFiles.viet || d.audioFiles.viet);
  if (filter === "eng") return Boolean(d.textFiles.eng || d.audioFiles.eng);
  if (filter === "burm") return Boolean(d.textFiles.burm || d.audioFiles.burm);
  if (filter === "audio") return Object.keys(d.audioFiles).length > 0;
  return true;
}
