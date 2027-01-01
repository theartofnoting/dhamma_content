import type { ListeningTopicId } from "../shared/topicIds";
import type { SiteLocale } from "../data/i18n";
import type { OriginalRecording, ReadingCoverage, IndexedReadingRange } from "../shared/transcriptPolicy";

export type LocalizedText = Partial<Record<SiteLocale, string>> & { en?: string };

export interface BookResource {
  id: string;
  title: string;
  url: string;
  language?: "burm" | "eng" | "viet" | "pali";
  note?: string;
}

export interface LineageProfile {
  id: string;
  name: string;
  description: LocalizedText;
  coverImage?: string;
  /** Recommended list order for a lineage when no search/topic is active. */
  defaultDiscourseSort?: "date-asc";
}

export interface SayadawProfile {
  id: string;
  lineageId: string;
  name: string;
  honorific?: string;
  monastery?: string;
  bio: LocalizedText;
  portraitImage?: string;
  books: BookResource[];
}

export interface DiscourseMetadataOverride {
  number?: string;
  slugTitle?: string;
  dateRaw?: string;
  title?: LocalizedText;
  keywords?: string[];
  lineageId?: string;
  sayadawId?: string;
  lineage?: string;
  sayadaw?: string;
  summary?: LocalizedText;
  /** What the talk helps with, the main topic first (ids in src/shared/topicIds.ts). */
  topics?: ListeningTopicId[];
  /** Optional direct HTTPS stream URLs (e.g. public Google Drive Burmese MP3s not committed to GitHub). */
  externalAudioUrls?: Partial<Record<"burm" | "eng" | "viet", string>>;
  /** Explicitly expected transcript languages for mono- or independent-language recordings. */
  transcriptLanguages?: Array<"burm" | "eng" | "viet">;
  /** Actual spoken streams, not synchronized translations. No row/timestamp pairing. */
  transcriptAlignment?: "independent";
  originalRecording?: OriginalRecording;
  readingCoverage?: ReadingCoverage;
  /** Optional source-clip bounds for an indexed reading, not transcript alignment. */
  indexedReadingRange?: IndexedReadingRange;
  /** Substantial unresolved portions were omitted; not a full transcript. */
  indexedReadingExcerpt?: true;
}

export type TipCategory =
  | "Sitting"
  | "Walking"
  | "Daily Life"
  | "Mindfulness"
  | "Abhidhamma";

export interface PracticeTip {
  id: string;
  category: TipCategory;
  lineageId?: string;
  sayadawId?: string;
  title: LocalizedText;
  body: LocalizedText;
}

export type VisualGuideKind = "infographic" | "comic";

export interface VisualGuidePanel {
  id: string;
  imageUrl: string;
  imageUrlByLocale?: LocalizedText;
  caption?: LocalizedText;
}

export interface VisualGuide {
  id: string;
  kind: VisualGuideKind;
  title: LocalizedText;
  summary?: LocalizedText;
  lineageId?: string;
  sayadawId?: string;
  linkedRecordId?: string;
  pdfUrl?: string;
  panels: VisualGuidePanel[];
}

export type ActivityEventType =
  | "Retreat Course"
  | "Group Sitting"
  | "Dhamma Talk"
  | "Study Circle";

export type ActivityEventStatus =
  | "Registration Open"
  | "Upcoming"
  | "Completed";

export interface ActivityEvent {
  id: string;
  title: string;
  eventType: ActivityEventType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  timeRange: string;
  locationOrLink: string;
  lineageId?: string;
  sayadawId?: string;
  teacher: string;
  status: ActivityEventStatus;
  description: string;
  linkedFormTabId?: string;
}

export interface GoogleFormTab {
  id: string;
  label: string;
  description: string;
  lineageId?: string;
  sayadawId?: string;
  rawUrl: string;
  embedUrl: string;
  heightPx: number;
}

/**
 * One chapter of a listening book: an ordered list of discourse ids.
 * `label` (e.g. "Lời tựa") replaces "Chapter N" for parts the source does not number.
 */
export interface AudioBookChapter {
  id: string;
  label?: LocalizedText;
  title: LocalizedText;
  recordIds: string[];
}

/** Who made a book and under what terms it is shared. */
export interface BookAttribution {
  author: string;
  rights: LocalizedText;
  /** Display rights in the reader; the required rights metadata is retained. */
  showRights?: boolean;
  translator?: string;
  originalTitle?: string;
  /** Edition or publisher the text was taken from. */
  source?: string;
}

/** Talks grouped into chapters for continuous listening (`/books/<id>`). */
export interface AudioBook {
  id: string;
  title: LocalizedText;
  description?: LocalizedText;
  sayadawId?: string;
  /** Set for books kept as files (ADR-023). */
  attribution?: BookAttribution;
  chapters: AudioBookChapter[];
}

/** Shown before a book opens; the reader must accept it. Edited in Admin. */
export interface BookWarning {
  bookId: string;
  text: LocalizedText;
}

export interface ArchiveStoreData {
  version: number;
  updatedAt: string;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  discourseMeta: Record<string, DiscourseMetadataOverride>;
  practiceMeta?: Record<string, DiscourseMetadataOverride>;
  tips: PracticeTip[];
  visualGuides?: VisualGuide[];
  audioBooks?: AudioBook[];
  bookWarnings?: BookWarning[];
  events: ActivityEvent[];
  formTabs: GoogleFormTab[];
}

export type PublicSectionId =
  | "discourses"
  | "books"
  | "lineage"
  | "tips"
  | "favorites"
  | "utilities"
  | "events"
  | "forms";

export type PublicPageId =
  | "home"
  | PublicSectionId
  | "redistribution-policy";

export interface GitHubRepoTarget {
  owner: string;
  repo: string;
  branch: string;
}

export interface GitHubAuthUser {
  login: string;
  name: string | null;
  avatar_url: string;
}

export type AdminAuthMode = "github";

export interface AdminSession {
  isAuthenticated: boolean;
  authMode: AdminAuthMode | null;
  token: string;
  githubToken?: string;
  user: GitHubAuthUser | null;
  repoTarget: GitHubRepoTarget;
  writableRepos: Array<{
    fullName: string;
    owner: string;
    name: string;
    defaultBranch: string;
  }>;
}

export function pickLocalizedText(
  text: LocalizedText | string | undefined,
  locale: SiteLocale
): string {
  if (!text) return "";
  if (typeof text === "string") return text;
  return text[locale] || text.en || text.vi || text.my || "";
}
