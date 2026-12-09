export type LanguageKey = "burm" | "eng" | "viet";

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
  id: string; // canonical key: "<lineage>::<sayadaw>::<numberOrSlug>"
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
  textFiles: Partial<Record<LanguageKey, TextAssetRef>>;
  audioFiles: Partial<Record<LanguageKey, AudioAssetRef>>;
}

export interface TeacherCatalog {
  name: string;
  discourses: DiscourseRecord[];
}

export interface CatalogResponse {
  source: "local" | "github" | "merged";
  repo: string;
  teachers: TeacherCatalog[];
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
 * public/assets/[Lineage_name]/[Sayadaw_name]_[filename]_[language].[ext]
 */
export function buildLineageAssetPath(params: {
  lineageName: string;
  sayadawName: string;
  baseFilename: string;
  lang: LanguageKey;
  extension: string;
}): string {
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
    fallback: "Discourse",
  });
  const ext = params.extension.replace(/^\.+/, "").toLowerCase();
  return `public/assets/${lineage}/${sayadaw}_${stem}_${params.lang}.${ext}`;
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

function parseBaseMetadata(baseFilename: string): {
  number: string;
  slugTitle: string;
  dateRaw: string;
} {
  const numMatch = baseFilename.match(/^\(?(\d+)\)?[_\-\s]*/);
  const number = numMatch ? numMatch[1].padStart(3, "0") : "";
  let remainder = numMatch ? baseFilename.slice(numMatch[0].length) : baseFilename;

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
    // If prefix is NOT purely digits (e.g. not "001_Ovada_Katha"), treat prefix as Sayadaw_name
    if (rest.length > 0 && !/^\d+$/.test(prefix)) {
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

/**
 * Pure zero-hardcode dual-pattern catalog builder.
 * Supports BOTH:
 * 1) Existing folders: public/assets/{text,audio}/<Teacher>/...
 * 2) Canonical Lineage+Sayadaw uploads: public/assets/<Lineage_name>/<Sayadaw_name>_<filename>_<lang>.<ext>
 */
export function buildCatalogFromEntries(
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

    // Ignore editorial images & hidden/readme files
    const topFolder = segments[0];
    if (topFolder.toLowerCase() === "images") continue;

    const filename = segments[segments.length - 1];
    if (
      filename.startsWith(".") ||
      filename.toLowerCase() === "readme.md"
    ) {
      continue;
    }

    let kind: "text" | "audio" | null = null;
    let lineage = "";
    let sayadaw = "";
    let subfolders: string[] = [];
    let isLegacyTypedFolder = false;

    if (
      (topFolder === "text" || topFolder === "audio") &&
      segments.length >= 3
    ) {
      isLegacyTypedFolder = true;
      kind = topFolder;
      lineage = segments[1];
      sayadaw = segments[1];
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
    if (!isLegacyTypedFolder) {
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

    const meta = parseBaseMetadata(effectiveBaseFilename);
    const groupKey = meta.number
      ? `${sayadaw}::${meta.number}`
      : `${sayadaw}::${effectiveBaseFilename}`;
    const canonicalId = `${lineage}::${groupKey}`;

    let record = discourseMap.get(groupKey);
    if (!record) {
      const parsedDate = parseDateRaw(meta.dateRaw);
      record = {
        id: canonicalId,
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
      discourseMap.set(groupKey, record);
    } else {
      if (kind === "text" && /^[0-9a-zA-Z._-]+$/.test(effectiveBaseFilename)) {
        record.baseFilename = effectiveBaseFilename;
        if (meta.slugTitle) record.slugTitle = meta.slugTitle;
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
      discourses: Array.from(discourseMap.values()).sort((a, b) =>
        (a.number || a.baseFilename).localeCompare(
          b.number || b.baseFilename,
          undefined,
          { numeric: true }
        )
      ),
    }));

  const source: CatalogResponse["source"] =
    hasLocal && hasGithub ? "merged" : hasLocal ? "local" : "github";

  return { source, repo, teachers };
}

export interface DiscourseMetaLike {
  number?: string;
  slugTitle?: string;
  dateRaw?: string;
  title?: { vi?: string; en?: string; my?: string };
  keywords?: string[];
  lineage?: string;
  sayadaw?: string;
}

/**
 * Merges a discovered DiscourseRecord with optional Admin metadata overrides.
 * Allows editing number, title/slugTitle, localized display titles, dateRaw,
 * lineage, sayadaw, and keywords cleanly without hardcoding.
 */
export function mergeDiscourseWithMeta(
  discourse: DiscourseRecord,
  meta: DiscourseMetaLike | undefined
): DiscourseRecord {
  if (!meta) return discourse;

  const nextDateRaw = meta.dateRaw !== undefined ? meta.dateRaw : discourse.dateRaw;
  const parsedDate =
    meta.dateRaw !== undefined
      ? parseDateRaw(nextDateRaw)
      : {
          eng: discourse.dateDisplayEng,
          viet: discourse.dateDisplayViet,
          my: discourse.dateDisplayMy,
        };

  const nextSayadaw = meta.sayadaw || discourse.sayadaw;

  return {
    ...discourse,
    lineage: meta.lineage || discourse.lineage,
    sayadaw: nextSayadaw,
    teacher: nextSayadaw,
    number: meta.number !== undefined ? meta.number : discourse.number,
    slugTitle: meta.slugTitle || discourse.slugTitle,
    customTitle: meta.title ?? discourse.customTitle,
    dateRaw: nextDateRaw,
    dateDisplayEng: parsedDate.eng,
    dateDisplayViet: parsedDate.viet,
    dateDisplayMy: parsedDate.my,
    keywords: meta.keywords ?? discourse.keywords,
  };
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

