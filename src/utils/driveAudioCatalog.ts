import type { DiscourseRecord, LanguageKey } from "../shared/catalog";
import { pickLocalizedText } from "../types/archive";
import type { ResolvedBook } from "./audioBooks";

export const DRIVE_BACKUP_ROOT_FOLDER = "The Art of Noting Audio";

export type BackupCategory = "book" | "discourse" | "practice";

export interface WebsiteAudioBackupItem {
  /** Deterministic unique key matching target Drive relative path. */
  id: string;
  category: BackupCategory;
  groupId: string;
  groupLabel: string;
  /** Folder segments inside `The Art of Noting Audio`. */
  folderSegments: string[];
  fileName: string;
  sourceUrl: string;
  mimeType: string;
  lang: LanguageKey | "original";
}

export interface WebsiteAudioBackupGroup {
  id: string;
  category: BackupCategory;
  label: string;
  count: number;
}

const ALLOWED_REMOTE_AUDIO_HOSTS = new Set([
  "archive.org",
  "raw.githubusercontent.com",
]);

/**
 * Validates that a backup source URL is either a safe same-origin asset/proxy path
 * or an HTTPS URL on an expected public audio host (Archive.org or raw GitHub).
 */
export function isAllowedAudioBackupSourceUrl(rawUrl: string): boolean {
  const url = rawUrl.trim();
  if (!url) return false;
  if (url.startsWith("/")) {
    if (url.startsWith("//")) return false;
    return (
      url.startsWith("/assets/") ||
      url.startsWith("/api/drive-audio?")
    );
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      ALLOWED_REMOTE_AUDIO_HOSTS.has(host) ||
      host.endsWith(".archive.org")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Validates that a public download link is an HTTPS or same-origin relative path
 * (blocking `javascript:`, `data:`, `vbscript:`, or protocol-relative URLs).
 */
export function isSafePublicDownloadUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  const url = rawUrl.trim();
  if (!url) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Sanitizes a folder or file name segment for Google Drive (no slashes, control chars, or dot-dot segments).
 */
export function sanitizeDriveSegment(raw: string, fallback = "Audio"): string {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[\\/]+/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned === "." || cleaned === "..") {
    return fallback;
  }
  return cleaned.slice(0, 140);
}

/**
 * Escapes backslashes and single quotes before placing a literal inside a Google Drive API `q=` string.
 */
export function escapeDriveQueryLiteral(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function inferMimeType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  return "audio/mpeg";
}

function extractFileNameFromPath(
  rawPathOrUrl: string,
  fallbackBase: string
): string {
  const withoutQuery = rawPathOrUrl.split("?")[0].split("#")[0];
  const lastSeg = withoutQuery.split("/").filter(Boolean).at(-1) || "";
  let decoded = lastSeg;
  try {
    decoded = decodeURIComponent(lastSeg);
  } catch {
    decoded = lastSeg;
  }
  const safe = sanitizeDriveSegment(decoded, `${fallbackBase}.mp3`);
  return /\.(mp3|m4a|wav|ogg)$/i.test(safe) ? safe : `${safe}.mp3`;
}

/**
 * Collects every website audio file (books, discourses, and practice guides) into a
 * deterministic, deduplicated backup plan rooted under `The Art of Noting Audio`.
 */
export function collectWebsiteAudioBackupItems(params: {
  books: ResolvedBook[];
  discourses: DiscourseRecord[];
  practiceGuides: DiscourseRecord[];
}): {
  items: WebsiteAudioBackupItem[];
  groups: WebsiteAudioBackupGroup[];
} {
  const seenPaths = new Set<string>();
  const items: WebsiteAudioBackupItem[] = [];
  const groupCounts = new Map<string, WebsiteAudioBackupGroup>();

  const pushItem = (item: WebsiteAudioBackupItem) => {
    if (!isAllowedAudioBackupSourceUrl(item.sourceUrl)) return;
    if (seenPaths.has(item.id)) return;
    seenPaths.add(item.id);
    items.push(item);

    const existing = groupCounts.get(item.groupId);
    if (existing) {
      existing.count += 1;
    } else {
      groupCounts.set(item.groupId, {
        id: item.groupId,
        category: item.category,
        label: item.groupLabel,
        count: 1,
      });
    }
  };

  // 1. Audiobooks: Books/<Book Folder>/<Chapter Folder>/<track_lang.mp3>
  for (const book of params.books) {
    const bookLabel =
      pickLocalizedText(book.title, "vi") ||
      pickLocalizedText(book.title, "en") ||
      book.id;
    const bookFolder = sanitizeDriveSegment(bookLabel, book.id);
    const groupId = `book:${book.id}`;

    for (const chapter of book.chapters) {
      const chapterFolder = sanitizeDriveSegment(chapter.id, "chapter");
      for (const record of chapter.records) {
        for (const lang of ["viet", "eng", "burm"] as const) {
          const asset = record.audioFiles[lang];
          if (!asset?.url) continue;
          const fileName = extractFileNameFromPath(
            asset.path || asset.url,
            `${record.number}_${lang}`
          );
          const folderSegments = ["Books", bookFolder, chapterFolder];
          const id = `${folderSegments.join("/")}/${fileName}`;
          pushItem({
            id,
            category: "book",
            groupId,
            groupLabel: bookLabel,
            folderSegments,
            fileName,
            sourceUrl: asset.url,
            mimeType: inferMimeType(fileName),
            lang,
          });
        }
      }
    }
  }

  // 2. Discourses & Practice Guides
  const collectRecords = (
    records: DiscourseRecord[],
    category: "discourse" | "practice",
    rootFolder: string,
    groupId: string,
    groupLabel: string
  ) => {
    for (const record of records) {
      const lineageFolder = sanitizeDriveSegment(
        record.lineage || "General",
        "General"
      );
      const teacherFolder = sanitizeDriveSegment(
        record.sayadaw || "Archive",
        "Archive"
      );
      for (const lang of ["viet", "eng", "burm"] as const) {
        const asset = record.audioFiles[lang];
        if (!asset?.url) continue;
        const fileName = extractFileNameFromPath(
          asset.path || asset.url,
          `${record.number}_${lang}`
        );
        const folderSegments = [
          rootFolder,
          lineageFolder,
          teacherFolder,
          lang,
        ];
        const id = `${folderSegments.join("/")}/${fileName}`;
        pushItem({
          id,
          category,
          groupId,
          groupLabel,
          folderSegments,
          fileName,
          sourceUrl: asset.url,
          mimeType: inferMimeType(fileName),
          lang,
        });
      }
    }
  };

  collectRecords(
    params.discourses,
    "discourse",
    "Discourses",
    "discourses",
    "Pháp thoại / Discourses"
  );
  collectRecords(
    params.practiceGuides,
    "practice",
    "Practice Guides",
    "practice",
    "Sổ tay thực hành / Practice Guides"
  );

  return {
    items,
    groups: Array.from(groupCounts.values()),
  };
}
