import type { LineageProfile } from "../types/archive";
import { isDiscoursePublic } from "../shared/catalog";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import { createTextMatcher, createWordsMatcher } from "./searchText";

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
  if (!isDiscoursePublic(d.id, d.lineage)) return false;
  if (opts.selectedLineage !== "all" && d.lineage !== opts.selectedLineage) {
    return false;
  }
  if (opts.selectedSayadaw !== "all" && d.sayadaw !== opts.selectedSayadaw) {
    return false;
  }

  if (opts.selectedTopic !== "all") {
    if (!d.topics?.some((topic) => topic === opts.selectedTopic)) return false;
  }

  if (!opts.query.trim()) return true;

  const about = [
    d.number,
    d.lineage,
    d.sayadaw,
    d.slugTitle,
    d.dateRaw,
    d.dateDisplayEng,
    d.dateDisplayViet,
    ...d.keywords,
    d.customTitle?.vi,
    d.customTitle?.en,
    d.customTitle?.my,
    tr?.titles.burm,
    tr?.titles.eng,
    tr?.titles.viet,
    ...Object.values(d.summary ?? {}),
  ];
  // The words may be spread over the title, teacher and summary; in a transcript they must stand together.
  if (createWordsMatcher(opts.query)(about.filter(Boolean).join(" "))) {
    return true;
  }
  const matches = createTextMatcher(opts.query);
  return [
    ...about,
    tr?.raw.burm, tr?.raw.eng, tr?.raw.viet].some(
    (text) => Boolean(text) && matches(text!)
  );
}

/** General catalog discovery only: a mixed original counts once, never as
 * a language-specific playable/completable track. */
export function countDiscourseRecordings(record: DiscourseRecord): number {
  return Object.values(record.audioFiles).filter(Boolean).length + Number(Boolean(record.originalRecording));
}

export function hasAnyRecording(record: DiscourseRecord): boolean {
  return countDiscourseRecordings(record) > 0;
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
    if (hasAnyRecording(d)) audio += 1;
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
  if (filter === "audio") return hasAnyRecording(d);
  return true;
}

export type DiscourseSortOption =
  | "recommended"
  | "number-asc"
  | "number-desc"
  | "date-desc"
  | "date-asc"
  | "title-asc";

/** Collection-configured default applies only to an unsearched lineage or a teacher in one lineage.
 * Explicit sort choices and topic/search relevance remain authoritative. */
export function resolveCollectionSort(
  requested: DiscourseSortOption,
  lineages: Pick<LineageProfile, "name" | "defaultDiscourseSort">[],
  discourses: Pick<DiscourseRecord, "lineage" | "sayadaw">[],
  filters: { selectedLineage: string; selectedSayadaw: string; selectedTopic: string; query: string }
): DiscourseSortOption {
  if (requested !== "recommended" || filters.query.trim() || filters.selectedTopic !== "all") return requested;
  const names = filters.selectedLineage !== "all"
    ? [filters.selectedLineage]
    : filters.selectedSayadaw !== "all"
      ? [...new Set(discourses.filter(d => d.sayadaw === filters.selectedSayadaw).map(d => d.lineage))]
      : [];
  if (names.length !== 1) return requested;
  return lineages.find(lineage => lineage.name === names[0])?.defaultDiscourseSort ?? requested;
}

/**
 * Parses a DD.MM.YYYY dateRaw string into a UTC epoch timestamp for reliable chronological sorting.
 * Returns null if missing or invalid.
 */
export function parseDateRawTimestamp(dateRaw: string | undefined): number | null {
  if (!dateRaw) return null;
  const m = dateRaw.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ts = Date.UTC(year, month - 1, day);
  return Number.isFinite(ts) ? ts : null;
}

function compareDiscourseNumberNatural(
  a: Pick<DiscourseRecord, "number" | "baseFilename">,
  b: Pick<DiscourseRecord, "number" | "baseFilename">
): number {
  const parseTuple = (raw: string): [number, number] | null => {
    const m = raw.trim().match(/^(\d+)(?:\.(\d+))?$/);
    if (!m) return null;
    if (m[2] !== undefined) {
      return [Number(m[1]), Number(m[2])];
    }
    return [0, Number(m[1])];
  };
  const ta = parseTuple(a.number || "");
  const tb = parseTuple(b.number || "");
  if (ta && tb) {
    if (ta[0] !== tb[0]) return ta[0] - tb[0];
    if (ta[1] !== tb[1]) return ta[1] - tb[1];
  }
  return (a.number || a.baseFilename).localeCompare(
    b.number || b.baseFilename,
    undefined,
    { numeric: true }
  );
}

/**
 * Numbers only mean something within one teacher's collection, so the default order keeps teachers
 * together. Talks readable in the visitor's language come first; the largest collection leads.
 */
export function sortByReadableThenTeacher(
  discourses: DiscourseRecord[],
  lang: LanguageKey
): DiscourseRecord[] {
  const isReadable = (d: DiscourseRecord) => Boolean(d.textFiles[lang]);
  const teacherKey = (d: DiscourseRecord) => `${d.lineage}::${d.sayadaw}`;
  const sizes = new Map<string, number>();
  for (const d of discourses) {
    const key = teacherKey(d);
    sizes.set(key, (sizes.get(key) ?? 0) + 1);
  }
  return [...discourses].sort((a, b) => {
    const readable = Number(isReadable(b)) - Number(isReadable(a));
    if (readable !== 0) return readable;
    const keyA = teacherKey(a);
    const keyB = teacherKey(b);
    if (keyA !== keyB) {
      return sizes.get(keyB)! - sizes.get(keyA)! || keyA.localeCompare(keyB);
    }
    return compareDiscourseNumberNatural(a, b);
  });
}

/**
 * Returns a newly sorted array of discourses according to the selected sort mode.
 * Undated discourses always settle cleanly after dated entries in chronological modes.
 */
export function sortDiscourses(
  discourses: DiscourseRecord[],
  sortBy: DiscourseSortOption,
  getTitle?: (d: DiscourseRecord) => string,
  locale = "vi"
): DiscourseRecord[] {
  if (sortBy === "recommended") {
    return sortByReadableThenTeacher(
      discourses,
      locale === "vi" ? "viet" : locale === "my" ? "burm" : "eng"
    );
  }
  const copy = [...discourses];
  if (sortBy === "number-asc") {
    return copy.sort(compareDiscourseNumberNatural);
  }
  if (sortBy === "number-desc") {
    return copy.sort((a, b) => compareDiscourseNumberNatural(b, a));
  }
  if (sortBy === "date-desc" || sortBy === "date-asc") {
    const dir = sortBy === "date-desc" ? -1 : 1;
    return copy.sort((a, b) => {
      const ta = parseDateRawTimestamp(a.dateRaw);
      const tb = parseDateRawTimestamp(b.dateRaw);
      if (ta !== null && tb !== null && ta !== tb) {
        return (ta - tb) * dir;
      }
      if (ta !== null && tb === null) return -1;
      if (ta === null && tb !== null) return 1;
      return compareDiscourseNumberNatural(a, b);
    });
  }
  return copy.sort((a, b) => {
    const titleA = (getTitle ? getTitle(a) : a.slugTitle).trim();
    const titleB = (getTitle ? getTitle(b) : b.slugTitle).trim();
    const cmp = titleA.localeCompare(titleB, locale, {
      sensitivity: "base",
      numeric: true,
    });
    return cmp !== 0 ? cmp : compareDiscourseNumberNatural(a, b);
  });
}
