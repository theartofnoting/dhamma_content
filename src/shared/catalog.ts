import type { ListeningTopicId } from "./topicIds";
import publicationPolicy from "../data/discourse-publication.json";
import type { FileBook } from "./fileBooks";
import { declaredIndependentTranscriptLanguages, isIndexedTextOnlyReading, isOriginalAudioOnly, parseOriginalRecording, parseIndexedReadingRange, isIndexedReadingRangeValid, isIndexedReadingExcerptValid, type IndexedReadingRange, type OriginalRecording, type ReadingCoverage } from "./transcriptPolicy";

export type LanguageKey = "burm" | "eng" | "viet";
export type ContentCollection = "discourses" | "practice" | "books";

export const UNKNOWN_SAYADAW_KEY = "Unknown";

export interface TextAssetRef {
  path: string;
  url: string;
  filename: string;
  source: "local" | "github";
}

export interface AudioAssetRef {
  path: string;
  url: string;
  filename: string;
  size: number;
  source: "local" | "github";
}

export interface DiscourseRecord {
  id: string; // canonical key: "<lineage>::<sayadaw>::<numberOrSlug>" (prefixed with "practice::" for practice guides)
  collection: ContentCollection; // top folder under assets/; "books" records come from fileBooks.ts
  urlSlug: string; // clean short URL slug: "<lineage-slug>/<number-or-title-slug>", e.g. "aung-thu-kha/3-001"
  lineage: string;
  sayadaw: string; // teacher name or "Unknown"
  teacher: string; // alias for lineage/sayadaw display compatibility
  number: string;
  baseFilename: string;
  slugTitle: string;
  customTitle?: { vi?: string; en?: string; my?: string };
  dateRaw: string;
  dateDisplayEng: string;
  dateDisplayViet: string;
  dateDisplayMy: string;
  series?: string;
  keywords: string[];
  /** What the talk helps with, the main topic first. */
  topics?: ListeningTopicId[];
  /** One sentence on what the talk is about. */
  summary?: { vi?: string; en?: string; my?: string };
  transcriptAlignment?: "independent";
  originalRecording?: OriginalRecording;
  readingCoverage?: ReadingCoverage;
  indexedReadingRange?: IndexedReadingRange;
  indexedReadingExcerpt?: true;
  textFiles: Partial<Record<LanguageKey, TextAssetRef>>;
  audioFiles: Partial<Record<LanguageKey, AudioAssetRef>>;
  /** Pictures shown above the text of a book lesson, in order (fileBooks.ts). */
  images?: TextAssetRef[];
}

export interface TeacherCatalog {
  name: string;
  discourses: DiscourseRecord[];
}

export interface CatalogResponse {
  source: "local" | "github" | "merged";
  repo: string;
  teachers: TeacherCatalog[];
  /** Books kept as files under assets/books/ (ADR-023). */
  books?: FileBook[];
}

export interface RawAssetEntry {
  path: string; // relative to repo root, e.g. "public/assets/..."
  size?: number;
  source: "local" | "github";
  url: string;
}

const AUDIO_FORMAT_PRIORITY: Record<string, number> = {
  ".m4a": 4,
  ".opus": 3,
  ".mp3": 2,
  ".ogg": 2,
  ".wav": 1,
};

const LANG_ALIAS_MAP: Record<string, LanguageKey> = {
  burm: "burm",
  burmese: "burm",
  my: "burm",
  myanmar: "burm",
  eng: "eng",
  en: "eng",
  english: "eng",
  viet: "viet",
  vi: "viet",
  vn: "viet",
  vietnamese: "viet",
};

export function normalizeLangAlias(raw: string | undefined): LanguageKey | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return LANG_ALIAS_MAP[key] ?? null;
}

export function encodeAssetPath(relativePath: string): string {
  return relativePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Converts a lineage name, discourse number, or title into a clean lowercase URL segment.
 * Examples:
 * - "Aung Thu Kha" -> "aung-thu-kha"
 * - "3.001" -> "3-001"
 * - "Ovādakathā" -> "ovadakatha"
 * - "Thiền Định" -> "thien-dinh"
 */
export function slugifyUrlPart(raw: string): string {
  return raw
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Builds the short, human-readable discourse URL slug: `<lineage-slug>/<number-or-title-slug>`.
 * Example: `aung-thu-kha/3-001`
 */
export function buildDiscourseUrlSlug(
  discourse: Pick<DiscourseRecord, "lineage" | "number" | "slugTitle" | "baseFilename">
): string {
  const lineageSlug = slugifyUrlPart(discourse.lineage) || "dhamma";
  const itemRaw = discourse.number?.trim() || discourse.slugTitle?.trim() || discourse.baseFilename?.trim() || "";
  const itemSlug = slugifyUrlPart(itemRaw) || "discourse";
  return `${lineageSlug}/${itemSlug}`;
}

function safeDecodeURIComponent(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Resolves a discourse from either the clean short URL (`aung-thu-kha/3-001`)
 * or legacy encoded canonical ID (`Aung%20Thu%20Kha%3A%3AAung%20Thu%20Kha%3A%3A001`).
 */
export function findDiscourseByUrlParam(
  discourses: DiscourseRecord[],
  rawParam: string
): DiscourseRecord | null {
  discourses = discourses.filter((record) => isDiscoursePublic(record.id, record.lineage));
  const trimmed = rawParam.trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) return null;

  const decoded = safeDecodeURIComponent(trimmed).trim().replace(/^\/+|\/+$/g, "");
  const lowerTrimmed = trimmed.toLowerCase();
  const lowerDecoded = decoded.toLowerCase();

  // 1. Exact clean urlSlug match (preferred)
  const bySlug = discourses.find(
    (d) =>
      d.urlSlug.toLowerCase() === lowerTrimmed ||
      d.urlSlug.toLowerCase() === lowerDecoded
  );
  if (bySlug) return bySlug;

  // 2. Exact legacy canonical ID match (100% backward compatibility)
  const byId = discourses.find((d) => d.id === decoded || d.id === trimmed);
  if (byId) return byId;

  // 3. Fallback: match by original un-overridden filename number inside same lineage
  const parts = lowerDecoded.split("/");
  if (parts.length === 2) {
    const [linPart, numPart] = parts;
    const byLineageAndBaseNum = discourses.find((d) => {
      if (slugifyUrlPart(d.lineage) !== linPart) return false;
      const baseNumMatch = d.baseFilename.match(/^(\d+)/);
      const baseNumSlug = baseNumMatch ? slugifyUrlPart(baseNumMatch[1]) : "";
      return baseNumSlug === numPart || slugifyUrlPart(d.number) === numPart;
    });
    if (byLineageAndBaseNum) return byLineageAndBaseNum;
  }

  return null;
}

/**
 * Builds the clean, shareable URL slug for a Sayadaw / Teacher playlist route (`/teacher/<slug>`).
 * Examples:
 * - "Luang Por Pramote" -> "luang-por-pramote"
 * - "Ven. Thantitharra" -> "ven-thantitharra"
 * - "Ven. Aung Thu Kha" -> "ven-aung-thu-kha"
 */
export function buildTeacherUrlSlug(sayadawName: string): string {
  return slugifyUrlPart(sayadawName) || "teacher";
}

export interface ResolvedTeacherRoute {
  sayadawName: string;
  lineageName: string;
  slug: string;
}

/**
 * Resolves `/teacher/<slug>` against configured sayadaws (by canonical name slug or legacy ID)
 * and falls back to speakers discovered across discourses.
 */
export function resolveTeacherBySlug(
  rawSlug: string,
  sayadaws: Array<{ id: string; name: string; lineageId?: string }>,
  lineages: Array<{ id: string; name: string }>,
  discourses: Array<Pick<DiscourseRecord, "lineage" | "sayadaw">>
): ResolvedTeacherRoute | null {
  const trimmed = rawSlug.trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) return null;

  const decoded = safeDecodeURIComponent(trimmed).trim().replace(/^\/+|\/+$/g, "");
  const normalized = slugifyUrlPart(decoded);
  const lowerDecoded = decoded.toLowerCase();
  if (!normalized && !lowerDecoded) return null;

  const matchedProfile = sayadaws.find(
    (s) =>
      (normalized && buildTeacherUrlSlug(s.name) === normalized) ||
      s.id.toLowerCase() === lowerDecoded
  );
  if (matchedProfile) {
    const lineageFromProfile = matchedProfile.lineageId
      ? lineages.find((l) => l.id === matchedProfile.lineageId)?.name || ""
      : "";
    const lineageFromDiscourse =
      discourses.find(
        (d) => d.sayadaw.toLowerCase() === matchedProfile.name.toLowerCase()
      )?.lineage || "";
    return {
      sayadawName: matchedProfile.name,
      lineageName: lineageFromProfile || lineageFromDiscourse,
      slug: buildTeacherUrlSlug(matchedProfile.name),
    };
  }

  const matchedDiscourse = discourses.find(
    (d) => normalized && buildTeacherUrlSlug(d.sayadaw) === normalized
  );
  if (matchedDiscourse) {
    return {
      sayadawName: matchedDiscourse.sayadaw,
      lineageName: matchedDiscourse.lineage,
      slug: buildTeacherUrlSlug(matchedDiscourse.sayadaw),
    };
  }

  return null;
}

/**
 * Sanitizes a single path segment (Lineage name, Sayadaw name, or filename stem)
 * so it can never introduce directory traversal or unsafe characters.
 */
export function sanitizePathSegment(
  raw: string,
  options: { allowSpaces?: boolean; fallback?: string } = {}
): string {
  const { allowSpaces = true, fallback = "Untitled" } = options;
  const cleaned = raw
    .normalize("NFC")
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\.{2,}/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/^\.+/, "")
    .trim()
    .replace(/\s+/g, allowSpaces ? " " : "_");

  if (!cleaned) return fallback;
  if (allowSpaces) return cleaned;
  const trimmedUnderscores = cleaned.replace(/_+/g, "_").replace(/^_+|_+$/g, "");
  return trimmedUnderscores || fallback;
}

/**
 * Builds the canonical Admin upload path:
 * - discourses: public/assets/discourses/{text,audio}/[Lineage_name]/[Sayadaw_name]_[filename]_[language].[ext]
 * - practice:   public/assets/practice/[Lineage_name]/[Sayadaw_name]_[filename]_[language].[ext]
 */
export function buildLineageAssetPath(params: {
  lineageName: string;
  sayadawName: string;
  baseFilename: string;
  lang: LanguageKey;
  extension: string;
  collection?: ContentCollection;
}): string {
  const collection: ContentCollection = params.collection ?? "discourses";
  const lineage = sanitizePathSegment(params.lineageName, {
    allowSpaces: true,
    fallback: "General",
  });
  const sayadaw =
    params.sayadawName.trim().toLowerCase() === "unknown" || !params.sayadawName.trim()
      ? UNKNOWN_SAYADAW_KEY
      : sanitizePathSegment(params.sayadawName, {
          allowSpaces: false,
          fallback: UNKNOWN_SAYADAW_KEY,
        });
  const stem = sanitizePathSegment(params.baseFilename, {
    allowSpaces: false,
    fallback: collection === "practice" ? "Practice_Guide" : "Discourse",
  });
  const ext = params.extension.replace(/^\.+/, "").toLowerCase();
  if (collection === "practice") {
    return `public/assets/practice/${lineage}/${sayadaw}_${stem}_${params.lang}.${ext}`;
  }
  const kind = ext === "txt" ? "text" : "audio";
  return `public/assets/discourses/${kind}/${lineage}/${sayadaw}_${stem}_${params.lang}.${ext}`;
}

export function parseDateRaw(dateRaw: string): {
  eng: string;
  viet: string;
  my: string;
} {
  const m = dateRaw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!m) return { eng: dateRaw || "", viet: dateRaw || "", my: dateRaw || "" };
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const monthsEng = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const monthName = monthsEng[month - 1] ?? `Month ${month}`;
  return {
    eng: `${monthName} ${day}, ${year}`,
    viet: `${day} tháng ${month}, ${year}`,
    my: `${day}.${month}.${year}`,
  };
}

function parseFileIdentity(
  filename: string,
  subfolders: string[]
): {
  baseFilename: string;
  lang: LanguageKey | null;
  ext: string;
  series?: string;
} | null {
  const dotIdx = filename.lastIndexOf(".");
  if (dotIdx <= 0) return null;

  const ext = filename.slice(dotIdx).toLowerCase();
  const stem = filename.slice(0, dotIdx);

  let folderLang: LanguageKey | null = null;
  let series: string | undefined;

  for (const dir of subfolders) {
    const seriesLangMatch = dir.match(/^([a-zA-Z0-9]+)_([a-zA-Z]+)$/);
    if (seriesLangMatch) {
      const maybeLang = normalizeLangAlias(seriesLangMatch[2]);
      if (maybeLang) {
        series = seriesLangMatch[1];
        folderLang = maybeLang;
        continue;
      }
    }
    const pureLang = normalizeLangAlias(dir);
    if (pureLang) {
      folderLang = pureLang;
      continue;
    }
    if (/^\d+$/.test(dir)) {
      series = dir;
    }
  }

  let fileLang: LanguageKey | null = null;
  let baseFilename = stem;
  const suffixMatch = stem.match(/^(.+)_([a-zA-Z]+)$/);
  if (suffixMatch) {
    const maybeLang = normalizeLangAlias(suffixMatch[2]);
    if (maybeLang) {
      fileLang = maybeLang;
      baseFilename = suffixMatch[1];
    }
  }

  return {
    baseFilename,
    lang: fileLang ?? folderLang,
    ext,
    series,
  };
}

export function parseBaseMetadata(baseFilename: string): {
  number: string;
  slugTitle: string;
  dateRaw: string;
} {
  // Support dotted series numbers first: e.g. "1.001_Dhamma_Talk" -> "1.001"
  const dottedMatch = baseFilename.match(/^\(?(\d+)\.(\d+)\)?[_\-\s]*/);
  let number = "";
  let remainder = baseFilename;
  if (dottedMatch) {
    const seriesPart = String(Number(dottedMatch[1]));
    const itemPart = dottedMatch[2].padStart(3, "0");
    number = `${seriesPart}.${itemPart}`;
    remainder = baseFilename.slice(dottedMatch[0].length);
  } else {
    const numMatch = baseFilename.match(/^\(?(\d+)\)?[_\-\s]*/);
    number = numMatch ? numMatch[1].padStart(3, "0") : "";
    remainder = numMatch ? baseFilename.slice(numMatch[0].length) : baseFilename;
  }

  const dateMatch = remainder.match(
    /[_\-\s]*\(?(\d{1,2}\.\d{1,2}\.\d{4})(?:\s*(?:am|pm))?\)?$/i
  );
  const dateRaw = dateMatch ? dateMatch[1] : "";
  if (dateMatch) {
    remainder = remainder.slice(0, remainder.length - dateMatch[0].length);
  }

  const slugTitle = remainder.replace(/[_-]+/g, " ").trim() || baseFilename;
  return { number, slugTitle, dateRaw };
}

/**
 * Compares two DiscourseRecords by dotted folder.item number (e.g. 1.001 < 1.002 < 1.235 < 3.001 < 3.012),
 * falling back cleanly to natural numeric string sorting.
 */
export function compareDiscourseRecords(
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

function extractLineageAndSayadawFromDirectPath(
  lineageFolder: string,
  baseFilename: string
): {
  lineage: string;
  sayadaw: string;
  contentStem: string;
} {
  // Matches "[Sayadaw_name]_[filename]" where Sayadaw_name can be "Unknown" or a speaker name
  const firstSep = baseFilename.indexOf("_");
  if (firstSep > 0) {
    const prefix = baseFilename.slice(0, firstSep);
    const rest = baseFilename.slice(firstSep + 1);
    // If prefix is NOT purely digits or dotted series.num (e.g. not "001_..." or "1.001_..."),
    // treat prefix as Sayadaw_name
    if (rest.length > 0 && !/^\d+(?:\.\d+)?$/.test(prefix)) {
      const normalizedSayadaw =
        prefix.toLowerCase() === "unknown"
          ? UNKNOWN_SAYADAW_KEY
          : prefix.replace(/-/g, " ").trim();
      return {
        lineage: lineageFolder,
        sayadaw: normalizedSayadaw,
        contentStem: rest,
      };
    }
  }
  return {
    lineage: lineageFolder,
    sayadaw: lineageFolder,
    contentStem: baseFilename,
  };
}

const DATED_TEACHER_NUMBER_RE = /^(\d{4})(\d{2})(\d{2})-[a-z0-9-]+?(?:-(\d{2}))?$/;

/**
 * Returns true for collision-free dated teacher identifiers such as
 * `20260802-sayadaw-kelasa` or `20260817-sayadaw-kelasa-01`.
 */
export function isDatedTeacherNumber(rawNumber: string | undefined): boolean {
  if (!rawNumber) return false;
  return DATED_TEACHER_NUMBER_RE.test(rawNumber.trim());
}

/**
 * Formats a discourse number for compact UI badges.
 * Regular numeric codes (`3.001`, `020`) are returned unchanged, while long
 * dated-teacher slugs (`20260817-sayadaw-kelasa-01`) condense to `17.08.26 · 01`.
 */
export function formatDiscourseNumberLabel(rawNumber: string | undefined): string {
  const trimmed = (rawNumber ?? "").trim();
  if (!trimmed) return "";
  const match = trimmed.match(DATED_TEACHER_NUMBER_RE);
  if (!match) return trimmed;
  const [, yyyy, mm, dd, part] = match;
  const compactDate = `${dd}.${mm}.${yyyy.slice(-2)}`;
  return part ? `${compactDate} · ${part}` : compactDate;
}

/**
 * Date-first recordings under Lineage/Teacher. Require the teacher in the
 * filename to match its folder; date, teacher and optional clip part identify
 * one recording. Slugs include the teacher so same-date talks cannot collide.
 */
export function parseDatedTeacherAsset(
  lineage: string,
  teacherFolder: string,
  baseFilename: string
): { sayadaw: string; number: string; slugTitle: string; dateRaw: string } | null {
  const match = baseFilename.match(/^(\d{2})_(\d{2})_(\d{2})_(.+)$/);
  if (!match) return null;
  const [, dd, mm, yy, rest] = match;
  const year = 2000 + Number(yy);
  const date = new Date(Date.UTC(year, Number(mm) - 1, Number(dd)));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== Number(mm) - 1 ||
    date.getUTCDate() !== Number(dd)
  ) {
    return null;
  }

  const normalizedTeacher = teacherFolder.replace(/[_-]+/g, " ").trim();
  const folderStem = teacherFolder.replace(/[ _-]+/g, "_");
  const restStem = rest.replace(/[ _-]+/g, "_");
  let part = "";
  if (restStem !== folderStem) {
    if (!restStem.startsWith(`${folderStem}_`)) return null;
    part = restStem.slice(folderStem.length + 1);
    if (!/^\d{2}$/.test(part) || Number(part) < 1) return null;
  }
  const teacherSlug = slugifyUrlPart(normalizedTeacher);
  if (!lineage || !teacherSlug) return null;
  return {
    sayadaw: normalizedTeacher,
    number: `${year}${mm}${dd}-${teacherSlug}${part ? `-${part}` : ""}`,
    slugTitle: `${normalizedTeacher} - ${dd}/${mm}/${year}${part ? ` (${part})` : ""}`,
    dateRaw: `${Number(dd)}.${Number(mm)}.${year}`,
  };
}

/**
 * Pure zero-hardcode dual-pattern catalog builder.
 * Supports legacy typed folders, moved typed folders under `discourses`, and
 * canonical Lineage+Sayadaw uploads.
 */
function buildUnfilteredCatalogFromEntries(
  entries: RawAssetEntry[],
  repo: string
): CatalogResponse {
  const lineageMap = new Map<string, Map<string, DiscourseRecord>>();
  const audioRankMap = new Map<string, { priority: number; source: "local" | "github" }>();

  let hasLocal = false;
  let hasGithub = false;

  for (const entry of entries) {
    const normalizedPath = entry.path.replace(/^\/+/, "");
    if (!normalizedPath.startsWith("public/assets/")) continue;

    const afterAssets = normalizedPath.slice("public/assets/".length);
    const segments = afterAssets.split("/").filter(Boolean);
    if (segments.length < 2) continue;

    // Ignore editorial images & uploaded static photo folders (e.g. aistudio).
    // Books have their own naming rules and scanner (fileBooks.ts).
    const topFolder = segments[0];
    const topFolderLower = topFolder.toLowerCase();
    if (["images", "aistudio", "books"].includes(topFolderLower)) continue;

    const filename = segments[segments.length - 1];
    if (
      filename.startsWith(".") ||
      filename.toLowerCase() === "readme.md"
    ) {
      continue;
    }

    let collection: ContentCollection = "discourses";
    let kind: "text" | "audio" | null = null;
    let lineage = "";
    let sayadaw = "";
    let subfolders: string[] = [];
    let isLegacyTypedFolder = false;

    if (
      topFolderLower === "practice" ||
      topFolderLower === "practice_tips"
    ) {
      collection = "practice";
      const secondLower = segments[1]?.toLowerCase();
      if (
        (secondLower === "text" || secondLower === "audio") &&
        segments.length >= 4
      ) {
        kind = secondLower as "text" | "audio";
        lineage = segments[2].replace(/_/g, " ").trim() || "General";
        subfolders = segments.slice(3, -1);
      } else if (segments.length >= 3) {
        lineage = segments[1].replace(/_/g, " ").trim() || "General";
        subfolders = segments.slice(2, -1);
      } else {
        lineage = "General";
        subfolders = [];
      }
    } else if (
      (topFolder === "text" || topFolder === "audio") &&
      segments.length >= 3
    ) {
      isLegacyTypedFolder = true;
      kind = topFolder;
      lineage = segments[1];
      sayadaw = segments[1];
      subfolders = segments.slice(2, -1);
    } else if (
      topFolderLower === "discourses" &&
      (segments[1]?.toLowerCase() === "text" ||
        segments[1]?.toLowerCase() === "audio") &&
      segments.length >= 4
    ) {
      kind = segments[1].toLowerCase() as "text" | "audio";
      lineage = segments[2];
      subfolders = segments.slice(3, -1);
    } else if (topFolderLower === "discourses" && segments.length >= 3) {
      lineage = segments[1];
      subfolders = segments.slice(2, -1);
    } else {
      lineage = topFolder;
      subfolders = segments.slice(1, -1);
    }

    const identity = parseFileIdentity(filename, subfolders);
    if (!identity || !identity.lang) continue;

    if (!kind) {
      if (identity.ext === ".txt") {
        kind = "text";
      } else if (identity.ext in AUDIO_FORMAT_PRIORITY) {
        kind = "audio";
      } else {
        continue;
      }
    }

    if (kind === "text" && identity.ext !== ".txt") continue;
    if (kind === "audio" && !(identity.ext in AUDIO_FORMAT_PRIORITY)) continue;

    let effectiveBaseFilename = identity.baseFilename;
    const isDatedTeacherPath =
      collection === "discourses" &&
      !isLegacyTypedFolder &&
      topFolderLower === "discourses" &&
      subfolders.length === 1 &&
      /^\d{2}_\d{2}_\d{2}_/.test(effectiveBaseFilename);
    const datedMeta = isDatedTeacherPath
      ? parseDatedTeacherAsset(lineage, subfolders[0], effectiveBaseFilename)
      : null;
    if (isDatedTeacherPath && !datedMeta) continue;
    if (datedMeta) {
      sayadaw = datedMeta.sayadaw;
    } else if (!isLegacyTypedFolder) {
      const extracted = extractLineageAndSayadawFromDirectPath(
        lineage,
        identity.baseFilename
      );
      lineage = extracted.lineage;
      sayadaw = extracted.sayadaw;
      effectiveBaseFilename = extracted.contentStem;
    }

    if (entry.source === "local") hasLocal = true;
    if (entry.source === "github") hasGithub = true;

    let discourseMap = lineageMap.get(lineage);
    if (!discourseMap) {
      discourseMap = new Map<string, DiscourseRecord>();
      lineageMap.set(lineage, discourseMap);
    }

    // Series 3 text filenames carry the public number (3.001), while existing audio
    // paths and archive.json metadata use the original three-digit catalog ID (001).
    // Without this, those talks lose their audio, title and teacher.
    const catalogBaseFilename =
      normalizedPath.startsWith("public/assets/discourses/text/Aung Thu Kha/") &&
      /^3\.\d{3}_Ovada_Katha_/i.test(effectiveBaseFilename)
        ? effectiveBaseFilename.slice(2)
        : effectiveBaseFilename;
    const meta = datedMeta ?? parseBaseMetadata(catalogBaseFilename);
    const groupKey = meta.number
      ? `${sayadaw}::${meta.number}`
      : `${sayadaw}::${effectiveBaseFilename}`;
    const mapKey =
      collection === "practice" ? `practice::${groupKey}` : groupKey;
    const canonicalId =
      collection === "practice"
        ? `practice::${lineage}::${groupKey}`
        : `${lineage}::${groupKey}`;

    let record = discourseMap.get(mapKey);
    if (!record) {
      const parsedDate = parseDateRaw(meta.dateRaw);
      record = {
        id: canonicalId,
        collection,
        urlSlug: buildDiscourseUrlSlug({
          lineage,
          number: meta.number,
          slugTitle: meta.slugTitle,
          baseFilename: effectiveBaseFilename,
        }),
        lineage,
        sayadaw,
        teacher: sayadaw,
        number: meta.number,
        baseFilename: effectiveBaseFilename,
        slugTitle: meta.slugTitle,
        dateRaw: meta.dateRaw,
        dateDisplayEng: parsedDate.eng,
        dateDisplayViet: parsedDate.viet,
        dateDisplayMy: parsedDate.my,
        series: identity.series,
        keywords: [],
        textFiles: {},
        audioFiles: {},
      };
      discourseMap.set(mapKey, record);
    } else {
      if (kind === "text" && /^[0-9a-zA-Z._-]+$/.test(effectiveBaseFilename)) {
        record.baseFilename = effectiveBaseFilename;
        if (meta.slugTitle) record.slugTitle = meta.slugTitle;
        record.urlSlug = buildDiscourseUrlSlug(record);
      }
      if (!record.dateRaw && meta.dateRaw) {
        const parsedDate = parseDateRaw(meta.dateRaw);
        record.dateRaw = meta.dateRaw;
        record.dateDisplayEng = parsedDate.eng;
        record.dateDisplayViet = parsedDate.viet;
        record.dateDisplayMy = parsedDate.my;
      }
    }

    if (identity.series && !record.series) {
      record.series = identity.series;
    }

    if (kind === "text") {
      const existing = record.textFiles[identity.lang];
      if (!existing || (existing.source === "github" && entry.source === "local")) {
        record.textFiles[identity.lang] = {
          path: normalizedPath,
          url: entry.url,
          filename,
          source: entry.source,
        };
      }
    } else {
      const rankKey = `${canonicalId}:${identity.lang}`;
      const incomingPriority = AUDIO_FORMAT_PRIORITY[identity.ext] ?? 0;
      const existingRank = audioRankMap.get(rankKey);
      const shouldReplace =
        !existingRank ||
        incomingPriority > existingRank.priority ||
        (incomingPriority === existingRank.priority &&
          existingRank.source === "github" &&
          entry.source === "local");

      if (shouldReplace) {
        audioRankMap.set(rankKey, {
          priority: incomingPriority,
          source: entry.source,
        });
        record.audioFiles[identity.lang] = {
          path: normalizedPath,
          url: entry.url,
          filename,
          size: entry.size ?? 0,
          source: entry.source,
        };
      }
    }
  }

  const teachers: TeacherCatalog[] = Array.from(lineageMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, discourseMap]) => ({
      name,
      discourses: Array.from(discourseMap.values()).sort(compareDiscourseRecords),
    }));

  const source: CatalogResponse["source"] =
    hasLocal && hasGithub ? "merged" : hasLocal ? "local" : "github";

  return { source, repo, teachers };
}

/** Explicit reviewed statuses are data, not filename/date exceptions. Existing
 * records may be grandfathered, but that is NOT an assertion of audio review.
 * Unknown or unrecognized statuses in a governed lineage are withheld. */
export type PublicationStatus = "public_teaching" | "private_practice_report" | "needs_review" | "legacy_unreviewed";
export interface DiscoursePublicationPolicy {
  version: number;
  governedLineages: readonly string[];
  records: Readonly<Record<string, string>>;
  approvedReleases?: Readonly<Record<string, {
    assetBlobs: Readonly<Record<string, string>>;
    externalAudioUrls: Partial<Record<LanguageKey, string>>;
  }>>;
}
const POLICY: DiscoursePublicationPolicy = publicationPolicy;
const lineageKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
function governedLineage(lineage: string, policy: DiscoursePublicationPolicy): boolean {
  return policy.governedLineages.some((name) => lineageKey(name) === lineageKey(lineage));
}
export function isDiscoursePublic(
  id: string,
  lineage?: string,
  policy: DiscoursePublicationPolicy = POLICY,
): boolean {
  const canonicalLineage = id.replace(/^practice::/, "").split("::")[0] ?? "";
  if (governedLineage(lineage ?? "", policy) && !governedLineage(canonicalLineage, policy)) return false;
  const status = Object.hasOwn(policy.records, id) ? policy.records[id] : undefined;
  if (status === "public_teaching") return Boolean(policy.approvedReleases?.[id]);
  if (status !== undefined) return status === "legacy_unreviewed";
  return !governedLineage(canonicalLineage, policy) && !governedLineage(lineage ?? "", policy);
}
/** Protect raw static/API paths as well as parsed records. Invalid assets under
 * a governed lineage are blocked, not merely omitted from the UI. */
export function isPublicDiscourseAsset(
  repoPath: string,
  policy: DiscoursePublicationPolicy = POLICY,
): boolean {
  const clean = repoPath.replace(/^\/+/, "").replace(/^assets\//, "public/assets/");
  if (!clean.startsWith("public/assets/")) return true;
  const segments = clean.slice("public/assets/".length).split("/");
  // Include legacy and canonical layouts; an unparseable file under a governed
  // lineage must never become directly accessible via the static copy.
  const governed = segments.slice(0, -1).some((part) => governedLineage(part, policy));
  const records = buildUnfilteredCatalogFromEntries(
    [{ path: clean, source: "local", url: "" }], "privacy/path-check",
  ).teachers.flatMap((group) => group.discourses);
  if (!governed && records.length === 0) return true;
  if (records.length !== 1 || !isDiscoursePublic(records[0].id, records[0].lineage, policy)) return false;
  const release = policy.approvedReleases?.[records[0].id];
  if (policy.records[records[0].id] === "public_teaching") {
    return Boolean(release && Object.hasOwn(release.assetBlobs, clean));
  }
  return true;
}
export function buildCatalogFromEntries(
  entries: RawAssetEntry[], repo: string, policy: DiscoursePublicationPolicy = POLICY,
): CatalogResponse {
  const catalog = buildUnfilteredCatalogFromEntries(entries.filter((entry) =>
    isPublicDiscourseAsset(entry.path, policy)), repo);
  return {
    ...catalog,
    teachers: catalog.teachers.map((group) => ({
      ...group,
      discourses: group.discourses.filter((record) => isDiscoursePublic(record.id, record.lineage, policy)),
    })).filter((group) => group.discourses.length > 0),
  };
}

type PublicDiscourseMeta = Pick<DiscourseMetaLike, "lineage" | "externalAudioUrls" | "transcriptAlignment" | "transcriptLanguages" | "originalRecording" | "readingCoverage" | "indexedReadingRange" | "indexedReadingExcerpt">;

/** Original recordings are outside the governed-lineage approved release contract. */
export function isOriginalRecordingPublic(
  id: string, meta: PublicDiscourseMeta, policy: DiscoursePublicationPolicy = POLICY,
): boolean {
  return isIndexedReadingRangeValid(meta) && isIndexedReadingExcerptValid(meta) && !id.startsWith("practice::") &&
    !Object.hasOwn(policy.records, id) &&
    !governedLineage(id.split("::")[0], policy) &&
    !governedLineage(meta.lineage ?? "", policy) &&
    (meta.readingCoverage !== "original-audio-only" || isOriginalAudioOnly(meta)) &&
    Boolean(parseOriginalRecording(meta.originalRecording, meta.transcriptAlignment, meta.transcriptLanguages, meta.readingCoverage)) &&
    !Object.values(meta.externalAudioUrls ?? {}).includes(meta.originalRecording?.url ?? "");
}

/** Text-only review is for ungoverned discourse records only; governed releases
 * must continue using their separate exact-asset approval contract. */
export function isIndexedTextOnlyReadingPublic(
  id: string, meta: PublicDiscourseMeta, policy: DiscoursePublicationPolicy = POLICY,
): boolean {
  return isIndexedReadingRangeValid(meta) && isIndexedReadingExcerptValid(meta) && !id.startsWith("practice::") &&
    !Object.hasOwn(policy.records, id) &&
    !governedLineage(id.split("::")[0], policy) &&
    !governedLineage(meta.lineage ?? "", policy) &&
    isDiscoursePublic(id, meta.lineage, policy) &&
    isIndexedTextOnlyReading(meta);
}

/** A text-only disclosure must not accidentally ship any same-record audio asset. */
export function findIndexedTextOnlyAudioProblems(
  discourses: DiscourseRecord[], metaMap: Record<string, DiscourseMetaLike> | undefined,
): string[] {
  return discourses.flatMap(d => {
    const coverage = metaMap?.[d.id]?.readingCoverage;
    if (coverage === "indexed-review-text-only" && Object.values(d.audioFiles).some(Boolean))
      return [`Indexed text-only record "${d.id}" must not have local audio assets.`];
    if (coverage === "original-audio-only" && (Object.values(d.audioFiles).some(Boolean) || Object.values(d.textFiles).some(Boolean)))
      return [`Original audio-only record "${d.id}" must not have local audio or transcript assets.`];
    return [];
  });
}

/** Remove all suppressed meta before exporting it, including audio-only entries. */
export function isDiscourseMetaPublic(
  id: string, meta: PublicDiscourseMeta | undefined,
  policy: DiscoursePublicationPolicy = POLICY,
): boolean {
  if (!isDiscoursePublic(id, meta?.lineage, policy)) return false;
  if (meta && (!isIndexedReadingRangeValid(meta) || !isIndexedReadingExcerptValid(meta))) return false;
  if (meta?.readingCoverage === "indexed-review-text-only")
    return isIndexedTextOnlyReadingPublic(id, meta, policy);
  if (meta && (meta.originalRecording !== undefined || meta.readingCoverage !== undefined) && !isOriginalRecordingPublic(id, meta, policy)) return false;
  if (policy.records[id] !== "public_teaching") return true;
  const released = policy.approvedReleases?.[id]?.externalAudioUrls;
  if (!meta || !released) return false;
  const urls = meta.externalAudioUrls ?? {};
  return Object.keys(urls).length === Object.keys(released).length &&
    Object.entries(released).every(([lang, url]) => urls[lang as LanguageKey] === url);
}
export function publicDiscourseMeta<T extends PublicDiscourseMeta>(
  meta: Record<string, T> | undefined,
): Record<string, T> {
  return Object.fromEntries(Object.entries(meta ?? {}).filter(([id, value]) =>
    value && isDiscourseMetaPublic(id, value)));
}
/** A reviewed teaching release may intentionally have verified text but no approved
 * recording for one language. Never infer permission to reuse the unreviewed recording. */
export function isApprovedTextOnlyLanguage(id: string, lang: LanguageKey, meta: PublicDiscourseMeta, repoPath: string, policy: DiscoursePublicationPolicy = POLICY): boolean {
  const release=policy.approvedReleases?.[id];
  return policy.records[id] === "public_teaching" && Boolean(release) &&
    isDiscourseMetaPublic(id, meta, policy) &&
    Boolean(meta.transcriptLanguages?.includes(lang)) &&
    !release?.externalAudioUrls[lang] &&
    Boolean(release?.assetBlobs[repoPath]) &&
    Boolean(release && Object.hasOwn(release.assetBlobs, repoPath));
}

export function expectedPublicAssetBlob(repoPath: string): string | undefined {
  for (const [id, release] of Object.entries(POLICY.approvedReleases ?? {})) {
    if (POLICY.records[id] === "public_teaching" && Object.hasOwn(release.assetBlobs, repoPath)) {
      return release.assetBlobs[repoPath];
    }
  }
}

export interface DiscourseMetaLike {
  number?: string;
  slugTitle?: string;
  dateRaw?: string;
  title?: { vi?: string; en?: string; my?: string };
  keywords?: string[];
  topics?: ListeningTopicId[];
  summary?: { vi?: string; en?: string; my?: string };
  lineage?: string;
  sayadaw?: string;
  externalAudioUrls?: Partial<Record<LanguageKey, string>>;
  transcriptLanguages?: LanguageKey[];
  transcriptAlignment?: "independent";
  originalRecording?: OriginalRecording;
  readingCoverage?: ReadingCoverage;
  indexedReadingRange?: IndexedReadingRange;
  indexedReadingExcerpt?: true;
}

/**
 * Merges a discovered DiscourseRecord with optional Admin metadata overrides.
 * Allows editing number, title/slugTitle, localized display titles, dateRaw,
 * lineage, sayadaw, keywords, and external streaming audio URLs cleanly without hardcoding.
 */
export function mergeDiscourseWithMeta(
  discourse: DiscourseRecord,
  meta: DiscourseMetaLike | undefined
): DiscourseRecord {
  if (!meta) {
    return {
      ...discourse,
      urlSlug: discourse.urlSlug || buildDiscourseUrlSlug(discourse),
    };
  }

  const nextDateRaw = meta.dateRaw !== undefined ? meta.dateRaw : discourse.dateRaw;
  const parsedDate =
    meta.dateRaw !== undefined
      ? parseDateRaw(nextDateRaw)
      : {
          eng: discourse.dateDisplayEng,
          viet: discourse.dateDisplayViet,
          my: discourse.dateDisplayMy,
        };

  const nextLineage = meta.lineage || discourse.lineage;
  const nextSayadaw = meta.sayadaw || discourse.sayadaw;
  const nextNumber = meta.number !== undefined ? meta.number : discourse.number;
  const nextSlugTitle = meta.slugTitle || discourse.slugTitle;

  let mergedAudioFiles = discourse.audioFiles;
  if (meta.externalAudioUrls) {
    const nextAudioFiles: Partial<Record<LanguageKey, AudioAssetRef>> = {
      ...discourse.audioFiles,
    };
    let changed = false;
    for (const lang of ["burm", "eng", "viet"] as const) {
      const extUrl = meta.externalAudioUrls[lang]?.trim();
      // A leftover temporary render must not shadow the approved audio.
      const isTemporaryRender = nextAudioFiles[lang]?.filename.endsWith(".tmp.mp3");
      if (extUrl && (!nextAudioFiles[lang] || isTemporaryRender)) {
        nextAudioFiles[lang] = {
          path: "",
          url: extUrl,
          filename: extractFilenameFromUrl(
            extUrl,
            `${nextNumber || discourse.baseFilename}_${lang}.mp3`
          ),
          size: 0,
          source: "github",
        };
        changed = true;
      }
    }
    if (changed) {
      mergedAudioFiles = nextAudioFiles;
    }
  }

  const originalRecording = discourse.collection === "discourses" &&
    !governedLineage(discourse.lineage, POLICY) &&
    isOriginalRecordingPublic(discourse.id, meta) &&
    !Object.values(mergedAudioFiles).some(audio => audio?.url === meta.originalRecording?.url)
    ? parseOriginalRecording(meta.originalRecording, meta.transcriptAlignment, meta.transcriptLanguages, meta.readingCoverage) ?? undefined
    : undefined;

  const readingCoverage = originalRecording ? meta.readingCoverage :
    discourse.collection === "discourses" && !governedLineage(discourse.lineage, POLICY) &&
    isIndexedTextOnlyReadingPublic(discourse.id, meta) && !Object.values(mergedAudioFiles).some(Boolean)
      ? "indexed-review-text-only" : undefined;
  const indexedReadingRange = parseIndexedReadingRange(meta.indexedReadingRange, readingCoverage);
  const merged: DiscourseRecord = {
    ...discourse,
    urlSlug: buildDiscourseUrlSlug({
      lineage: nextLineage,
      number: nextNumber,
      slugTitle: nextSlugTitle,
      baseFilename: discourse.baseFilename,
    }),
    lineage: nextLineage,
    sayadaw: nextSayadaw,
    teacher: nextSayadaw,
    number: nextNumber,
    slugTitle: nextSlugTitle,
    customTitle: meta.title ?? discourse.customTitle,
    dateRaw: nextDateRaw,
    dateDisplayEng: parsedDate.eng,
    dateDisplayViet: parsedDate.viet,
    dateDisplayMy: parsedDate.my,
    keywords: meta.keywords ?? discourse.keywords,
    topics: meta.topics,
    summary: meta.summary,
    transcriptAlignment: meta.transcriptAlignment ?? discourse.transcriptAlignment,
    originalRecording,
    readingCoverage,
    audioFiles: mergedAudioFiles,
  };
  if (indexedReadingRange) merged.indexedReadingRange = indexedReadingRange;
  else delete merged.indexedReadingRange;
  if (meta.indexedReadingExcerpt === true && isIndexedReadingExcerptValid({indexedReadingExcerpt: true, readingCoverage})) merged.indexedReadingExcerpt = true;
  else delete merged.indexedReadingExcerpt;
  return merged;
}

function isSafeExternalAudioUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

function extractFilenameFromUrl(url: string, fallback: string): string {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split("/").filter(Boolean).pop();
    if (segment) {
      return safeDecodeURIComponent(segment);
    }
  } catch {
    // ignore malformed URL fallback
  }
  return fallback;
}

/**
 * Materialize the same authorized records for both reader navigation and
 * transcript hydration. Raw discovery alone does not carry transcript metadata.
 */
export function materializeCatalogCollection(
  catalog: CatalogResponse | null | undefined,
  metaMap: Record<string, DiscourseMetaLike> | undefined,
  collection: ContentCollection = "discourses",
): DiscourseRecord[] {
  const discovered = (catalog?.teachers.flatMap(t => t.discourses) ?? [])
    .filter(d => collection === "practice" ? d.collection === "practice" : d.collection !== "practice");
  return materializeDiscoursesWithMeta(discovered, metaMap, collection);
}

/**
 * Merges file-discovered DiscourseRecords with archive.json metadata AND
 * synthesizes standalone DiscourseRecords for metadata-only external-audio
 * entries (e.g. Archive.org MP3 collections without local .txt/.mp3 files).
 */
export function materializeDiscoursesWithMeta(
  discovered: DiscourseRecord[],
  metaMap: Record<string, DiscourseMetaLike> | undefined,
  collection: ContentCollection = "discourses"
): DiscourseRecord[] {
  const seenIds = new Set<string>();
  const results: DiscourseRecord[] = [];

  for (const d of discovered) {
    seenIds.add(d.id);
    if (!isDiscoursePublic(d.id, d.lineage) || !isDiscourseMetaPublic(d.id, metaMap?.[d.id])) continue;
    const meta = metaMap?.[d.id];
    const merged = mergeDiscourseWithMeta(d, meta);
    if (meta?.readingCoverage !== undefined) {
      const declared = declaredIndependentTranscriptLanguages(meta);
      const present = Object.keys(merged.textFiles);
      if (merged.readingCoverage !== meta.readingCoverage || !declared || declared.length !== present.length ||
          !declared.every(lang => present.includes(lang)) ||
          (meta.readingCoverage === "original-audio-only" && Object.values(merged.audioFiles).some(Boolean))) continue;
    }
    results.push(merged);
  }

  if (metaMap) {
    for (const [id, meta] of Object.entries(metaMap)) {
      if (!meta || seenIds.has(id) || !isDiscourseMetaPublic(id, meta)) continue;
      const originalOnly = meta.readingCoverage === "original-audio-only";
      if (meta.readingCoverage !== undefined && !originalOnly) continue;
      const originalRecording = originalOnly
        ? parseOriginalRecording(meta.originalRecording, meta.transcriptAlignment, meta.transcriptLanguages, meta.readingCoverage) ?? undefined
        : undefined;
      const isPracticeId = id.startsWith("practice::");
      if (collection === "practice" && !isPracticeId) continue;
      if (collection === "discourses" && isPracticeId) continue;

      const extAudio = meta.externalAudioUrls ?? {};
      if (!originalRecording && !Object.values(extAudio).some(Boolean)) continue;

      const audioFiles: Partial<Record<LanguageKey, AudioAssetRef>> = {};
      let hasAnyAudio = false;

      const strippedId = isPracticeId ? id.slice("practice::".length) : id;
      const idParts = strippedId.split("::");
      const idLineage = idParts[0]?.trim() || "";
      const idSayadaw = idParts[1]?.trim() || "";
      const idNumberOrSlug = idParts[2]?.trim() || "";

      const lineage = meta.lineage?.trim() || idLineage || "General";
      const sayadaw = meta.sayadaw?.trim() || idSayadaw || UNKNOWN_SAYADAW_KEY;
      const number =
        meta.number !== undefined ? meta.number.trim() : idNumberOrSlug;
      const slugTitle =
        meta.slugTitle?.trim() ||
        meta.title?.vi?.trim() ||
        meta.title?.en?.trim() ||
        meta.title?.my?.trim() ||
        number ||
        "Discourse";
      const baseFilename = number ? `${number}_${slugTitle}` : slugTitle;

      for (const lang of ["burm", "eng", "viet"] as const) {
        const url = extAudio[lang]?.trim();
        if (isSafeExternalAudioUrl(url)) {
          audioFiles[lang] = {
            path: "",
            url,
            filename: extractFilenameFromUrl(
              url,
              `${number || slugTitle}_${lang}.mp3`
            ),
            size: 0,
            source: "github",
          };
          hasAnyAudio = true;
        }
      }

      if (!hasAnyAudio && !originalRecording) continue;

      const dateRaw = meta.dateRaw?.trim() || "";
      const parsedDate = parseDateRaw(dateRaw);

      results.push({
        id,
        collection,
        urlSlug: buildDiscourseUrlSlug({
          lineage,
          number,
          slugTitle,
          baseFilename,
        }),
        lineage,
        sayadaw,
        teacher: sayadaw,
        number,
        baseFilename,
        slugTitle,
        customTitle: meta.title,
        dateRaw,
        dateDisplayEng: parsedDate.eng,
        dateDisplayViet: parsedDate.viet,
        dateDisplayMy: parsedDate.my,
        keywords: meta.keywords ?? [],
        topics: meta.topics,
        summary: meta.summary,
        ...(originalRecording ? {
          originalRecording,
          transcriptAlignment: "independent" as const,
          readingCoverage: "original-audio-only" as const,
        } : {}),
        textFiles: {},
        audioFiles,
      });
    }
  }

  return results.sort(compareDiscourseRecords);
}

/**
 * Updates discourseMeta entries whenever a Lineage is renamed so discourses
 * remain linked to the renamed lineage cleanly.
 */
export function cascadeLineageRename<T extends { lineage?: string }>(
  discourseMeta: Record<string, T>,
  oldName: string,
  newName: string
): Record<string, T> {
  const oldLower = oldName.trim().toLowerCase();
  const cleanNew = newName.trim();
  if (!oldLower || !cleanNew || oldLower === cleanNew.toLowerCase()) {
    return discourseMeta;
  }
  const next: Record<string, T> = {};
  for (const [id, meta] of Object.entries(discourseMeta)) {
    if (meta.lineage && meta.lineage.trim().toLowerCase() === oldLower) {
      next[id] = { ...meta, lineage: cleanNew };
    } else {
      next[id] = meta;
    }
  }
  return next;
}

/**
 * Updates discourseMeta entries whenever a Sayadaw is renamed so discourses
 * remain linked to the renamed Sayadaw cleanly.
 */
export function cascadeSayadawRename<T extends { sayadaw?: string }>(
  discourseMeta: Record<string, T>,
  oldName: string,
  newName: string
): Record<string, T> {
  const oldLower = oldName.trim().toLowerCase();
  const cleanNew = newName.trim();
  if (!oldLower || !cleanNew || oldLower === cleanNew.toLowerCase()) {
    return discourseMeta;
  }
  const next: Record<string, T> = {};
  for (const [id, meta] of Object.entries(discourseMeta)) {
    if (meta.sayadaw && meta.sayadaw.trim().toLowerCase() === oldLower) {
      next[id] = { ...meta, sayadaw: cleanNew };
    } else {
      next[id] = meta;
    }
  }
  return next;
}

