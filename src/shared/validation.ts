import { isListeningTopicId } from "./topicIds";
import { declaredIndependentTranscriptLanguages, parseOriginalRecording, parseIndexedReadingRange, isIndexedReadingExcerptValid } from "./transcriptPolicy";
import { isIndexedTextOnlyReadingPublic, isOriginalRecordingPublic } from "./catalog";
import type {
  ActivityEvent,
  AudioBook,
  AudioBookChapter,
  ArchiveStoreData,
  DiscourseMetadataOverride,
  GoogleFormTab,
  LineageProfile,
  LocalizedText,
  PracticeTip,
  SayadawProfile,
  VisualGuide,
  VisualGuidePanel,
} from "../types/archive";
import { BOOK_ID_PATTERN } from "./audioBookAudit";
import { sanitizeBookWarnings } from "./bookWarnings";

const ALLOWED_ASSET_EXTENSIONS = new Set([
  ".txt",
  ".mp3",
  ".m4a",
  ".wav",
  ".ogg",
  ".opus",
]);

const ALLOWED_VISUAL_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".pdf",
]);

const VALID_VISUAL_KINDS = new Set(["infographic", "comic"]);

const VALID_TIP_CATEGORIES = new Set([
  "Sitting",
  "Walking",
  "Daily Life",
  "Mindfulness",
  "Abhidhamma",
]);

const VALID_EVENT_TYPES = new Set([
  "Retreat Course",
  "Group Sitting",
  "Dhamma Talk",
  "Study Circle",
]);

const VALID_EVENT_STATUSES = new Set([
  "Registration Open",
  "Upcoming",
  "Completed",
]);

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeGoogleFormUrl(rawInput: string): {
  valid: boolean;
  embedUrl: string;
  cleanRawUrl: string;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: true, embedUrl: "", cleanRawUrl: "" };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return {
        valid: false,
        embedUrl: "",
        cleanRawUrl: trimmed,
        error: "Only HTTPS Google Forms links are permitted.",
      };
    }

    const host = parsed.hostname.toLowerCase();
    const isGoogleFormHost =
      host === "docs.google.com" && parsed.pathname.startsWith("/forms/");

    if (!isGoogleFormHost) {
      return {
        valid: false,
        embedUrl: "",
        cleanRawUrl: trimmed,
        error:
          "Please paste a full https://docs.google.com/forms/... URL (short forms.gle links cannot be embedded directly).",
      };
    }

    const embedParsed = new URL(parsed.toString());
    embedParsed.searchParams.set("embedded", "true");
    return {
      valid: true,
      embedUrl: embedParsed.toString(),
      cleanRawUrl: parsed.toString(),
    };
  } catch {
    return {
      valid: false,
      embedUrl: "",
      cleanRawUrl: trimmed,
      error: "Please enter a valid https://docs.google.com/forms/... URL.",
    };
  }
}

/**
 * Validates that a relative repository path strictly targets a safe asset
 * inside `public/assets/` with an allowed transcript/audio extension and no
 * directory traversal, backslashes, or null bytes.
 */
export function validateSafeAssetRelativePath(rawPath: string): string | null {
  if (typeof rawPath !== "string") return null;
  const clean = rawPath.replace(/^\/+/, "").trim();
  if (
    !clean ||
    !clean.startsWith("public/assets/") ||
    clean.startsWith("public/assets/images/") ||
    clean.startsWith("public/assets/aistudio/") ||
    clean.includes("..") ||
    clean.includes("\\") ||
    clean.includes("\0") ||
    /[\u0000-\u001f\u007f]/.test(clean)
  ) {
    return null;
  }

  const segments = clean.split("/");
  if (segments.length < 4 || segments.some((seg) => !seg || seg === "." || seg === "..")) {
    return null;
  }

  const filename = segments[segments.length - 1];
  const dotIdx = filename.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const ext = filename.slice(dotIdx).toLowerCase();
  const isVisualPath = clean.startsWith("public/assets/practice/visuals/");
  if (isVisualPath) {
    if (!ALLOWED_VISUAL_EXTENSIONS.has(ext)) return null;
  } else if (!ALLOWED_ASSET_EXTENSIONS.has(ext)) {
    return null;
  }

  return clean;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function sanitizeLocalizedText(raw: unknown, maxLen = 4000): LocalizedText {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const out: LocalizedText = {};
  const vi = clampString(obj.vi, maxLen);
  const en = clampString(obj.en, maxLen);
  const my = clampString(obj.my, maxLen);
  if (vi) out.vi = vi;
  if (en) out.en = en;
  if (my) out.my = my;
  return out;
}

function sanitizeImagePath(raw: unknown): string | undefined {
  const s = clampString(raw, 500);
  if (!s) return undefined;
  if (
    (s.startsWith("/assets/images/") ||
      s.startsWith("/assets/practice/visuals/") ||
      s.startsWith("/assets/aistudio/")) &&
    !s.includes("..") &&
    !s.includes("\\")
  ) {
    return s;
  }
  if (isSafeHttpUrl(s)) return s;
  return undefined;
}

export function validateAndSanitizeArchivePayload(raw: unknown): {
  valid: boolean;
  archive?: ArchiveStoreData;
  error?: string;
} {
  if (!raw || typeof raw !== "object") {
    return { valid: false, error: "Invalid archive payload structure." };
  }
  const obj = raw as Record<string, unknown>;
  if (
    !Array.isArray(obj.lineages) ||
    !Array.isArray(obj.sayadaws) ||
    !Array.isArray(obj.tips) ||
    !Array.isArray(obj.events) ||
    !Array.isArray(obj.formTabs)
  ) {
    return { valid: false, error: "Archive payload is missing required lists." };
  }

  if (
    obj.lineages.length > 200 ||
    obj.sayadaws.length > 500 ||
    obj.tips.length > 500 ||
    obj.events.length > 500 ||
    obj.formTabs.length > 50
  ) {
    return { valid: false, error: "Archive payload exceeds allowed item limits." };
  }

  const lineages: LineageProfile[] = [];
  for (const item of obj.lineages) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    const name = clampString(rec.name, 160);
    if (!id || !name) continue;
    const coverImage = sanitizeImagePath(rec.coverImage);
    lineages.push({
      id,
      name,
      description: sanitizeLocalizedText(rec.description, 2000),
      ...(coverImage ? { coverImage } : {}),
      ...(rec.defaultDiscourseSort === "date-asc" ? { defaultDiscourseSort: "date-asc" as const } : {}),
    });
  }

  const sayadaws: SayadawProfile[] = [];
  for (const item of obj.sayadaws) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    const name = clampString(rec.name, 160);
    if (!id || !name) continue;

    const booksRaw = Array.isArray(rec.books) ? rec.books : [];
    const books = [];
    for (const b of booksRaw.slice(0, 100)) {
      if (!b || typeof b !== "object") continue;
      const bRec = b as Record<string, unknown>;
      const bId = clampString(bRec.id, 120);
      const bTitle = clampString(bRec.title, 240);
      const bUrl = clampString(bRec.url, 1000);
      if (!bId || !bTitle) continue;
      if (!isSafeHttpUrl(bUrl)) {
        return {
          valid: false,
          error: `Invalid book URL for "${bTitle}". Only http:// and https:// links are allowed.`,
        };
      }
      books.push({
        id: bId,
        title: bTitle,
        url: bUrl,
      });
    }

    const portraitImage = sanitizeImagePath(rec.portraitImage);
    sayadaws.push({
      id,
      lineageId: clampString(rec.lineageId, 120),
      name,
      honorific: clampString(rec.honorific, 80),
      monastery: clampString(rec.monastery, 200),
      bio: sanitizeLocalizedText(rec.bio, 3000),
      ...(portraitImage ? { portraitImage } : {}),
      books,
    });
  }

  const sanitizeMetadataOverrideMap = (
    rawMap: unknown,
    label: string
  ): {
    valid: boolean;
    result?: Record<string, DiscourseMetadataOverride>;
    error?: string;
  } => {
    const out: Record<string, DiscourseMetadataOverride> = {};
    if (!rawMap || typeof rawMap !== "object") {
      return { valid: true, result: out };
    }
    const entries = Object.entries(rawMap as Record<string, unknown>);
    if (entries.length > 5000) {
      return { valid: false, error: `Too many ${label} metadata entries.` };
    }
    for (const [key, val] of entries) {
      if (!key || key.length > 300 || !val || typeof val !== "object") continue;
      const rec = val as Record<string, unknown>;
      const keywords = Array.isArray(rec.keywords)
        ? rec.keywords
            .map((k) => clampString(k, 80))
            .filter(Boolean)
            .slice(0, 40)
        : undefined;
      const number = clampString(rec.number, 32);
      const slugTitle = clampString(rec.slugTitle, 240);
      const dateRaw = clampString(rec.dateRaw, 40);
      const lineageId = clampString(rec.lineageId, 120);
      const sayadawId = clampString(rec.sayadawId, 120);
      const lineage = clampString(rec.lineage, 160);
      const sayadaw = clampString(rec.sayadaw, 160);
      const title = sanitizeLocalizedText(rec.title, 300);
      const summary = sanitizeLocalizedText(rec.summary, 2000);
      const externalAudioUrls: Partial<Record<"burm" | "eng" | "viet", string>> = {};
      if (rec.externalAudioUrls && typeof rec.externalAudioUrls === "object") {
        const rawAudioMap = rec.externalAudioUrls as Record<string, unknown>;
        for (const lang of ["burm", "eng", "viet"] as const) {
          const url = clampString(rawAudioMap[lang], 1000);
          if (url && isSafeHttpUrl(url)) {
            externalAudioUrls[lang] = url;
          }
        }
      }

      const entry: DiscourseMetadataOverride = {};
      if (rec.indexedReadingExcerpt !== undefined) {
        if (!isIndexedReadingExcerptValid(rec) || label !== "discourse") return {valid: false, error: `Invalid indexed reading excerpt for "${key}".`};
        entry.indexedReadingExcerpt = true;
      }
      if (rec.indexedReadingRange !== undefined) {
        const range = parseIndexedReadingRange(rec.indexedReadingRange, rec.readingCoverage);
        if (!range || label !== "discourse") return {valid: false, error: `Invalid indexed reading range for "${key}".`};
        entry.indexedReadingRange = range;
      }
      if (rec.transcriptAlignment !== undefined || rec.readingCoverage !== undefined) {
        // Do not quietly discard unsafe or unknown audio keys for an explicit text-only record.
        const langs = declaredIndependentTranscriptLanguages(rec.readingCoverage === "indexed-review-text-only" || rec.readingCoverage === "original-audio-only"
          ? {...rec, externalAudioUrls: rec.externalAudioUrls as typeof externalAudioUrls}
          : {...rec, externalAudioUrls});
        if (!langs || label !== "discourse") {
          return { valid: false, error: `Invalid independent transcript declaration for "${key}".` };
        }
        entry.transcriptAlignment = "independent";
        if (rec.readingCoverage === "indexed-review" || rec.readingCoverage === "indexed-review-text-only" || rec.readingCoverage === "original-audio-only")
          entry.readingCoverage = rec.readingCoverage;
        entry.transcriptLanguages = langs;
      } else if (Array.isArray(rec.transcriptLanguages)) {
        const langs = rec.transcriptLanguages.filter(
          (lang): lang is "burm" | "eng" | "viet" =>
            lang === "burm" || lang === "eng" || lang === "viet"
        );
        if (langs.length > 0 && langs.length === rec.transcriptLanguages.length) {
          entry.transcriptLanguages = [...new Set(langs)];
        }
      }
      if (number) entry.number = number;
      if (slugTitle) entry.slugTitle = slugTitle;
      if (dateRaw) entry.dateRaw = dateRaw;
      if (Object.keys(title).length > 0) entry.title = title;
      if (keywords) entry.keywords = keywords;
      if (Array.isArray(rec.topics)) {
        const topics = [...new Set(rec.topics.filter(isListeningTopicId))];
        if (topics.length > 0) entry.topics = topics;
      }
      if (lineageId) entry.lineageId = lineageId;
      if (sayadawId) entry.sayadawId = sayadawId;
      if (lineage) entry.lineage = lineage;
      if (sayadaw) entry.sayadaw = sayadaw;
      if (Object.keys(summary).length > 0) entry.summary = summary;
      if (Object.keys(externalAudioUrls).length > 0) {
        entry.externalAudioUrls = externalAudioUrls;
      }
      if (rec.originalRecording !== undefined) {
        const recording = parseOriginalRecording(rec.originalRecording, entry.transcriptAlignment, entry.transcriptLanguages, entry.readingCoverage);
        if (!recording || label !== "discourse" ||
          !isOriginalRecordingPublic(key, {...entry, originalRecording: recording})) {
          return { valid: false, error: `Invalid original recording for "${key}".` };
        }
        entry.originalRecording = recording;
      }
      if (entry.readingCoverage === "indexed-review-text-only" && !isIndexedTextOnlyReadingPublic(key, entry)) {
        return {valid: false, error: `Invalid indexed text-only reading for "${key}".`};
      }
      out[key] = entry;
    }
    return { valid: true, result: out };
  };

  const discourseMetaCheck = sanitizeMetadataOverrideMap(
    obj.discourseMeta,
    "discourse"
  );
  if (!discourseMetaCheck.valid) {
    return { valid: false, error: discourseMetaCheck.error };
  }
  const discourseMeta = discourseMetaCheck.result ?? {};

  const practiceMetaCheck = sanitizeMetadataOverrideMap(
    obj.practiceMeta,
    "practice"
  );
  if (!practiceMetaCheck.valid) {
    return { valid: false, error: practiceMetaCheck.error };
  }
  const practiceMeta = practiceMetaCheck.result ?? {};

  const tips: PracticeTip[] = [];
  for (const item of obj.tips) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    const cat = clampString(rec.category, 40);
    if (!id || !VALID_TIP_CATEGORIES.has(cat)) continue;
    const lineageId = clampString(rec.lineageId, 120);
    const sayadawId = clampString(rec.sayadawId, 120);
    tips.push({
      id,
      category: cat as PracticeTip["category"],
      ...(lineageId ? { lineageId } : {}),
      ...(sayadawId ? { sayadawId } : {}),
      title: sanitizeLocalizedText(rec.title, 300),
      body: sanitizeLocalizedText(rec.body, 4000),
    });
  }

  const visualGuides: VisualGuide[] = [];
  const rawVisuals = Array.isArray(obj.visualGuides) ? obj.visualGuides : [];
  if (rawVisuals.length > 300) {
    return { valid: false, error: "Too many visual guides in archive payload." };
  }
  for (const item of rawVisuals) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    const kind = clampString(rec.kind, 32);
    if (!id || !VALID_VISUAL_KINDS.has(kind)) continue;
    const rawPanels = Array.isArray(rec.panels) ? rec.panels : [];
    const panels: VisualGuidePanel[] = [];
    for (const p of rawPanels.slice(0, 40)) {
      if (!p || typeof p !== "object") continue;
      const pRec = p as Record<string, unknown>;
      const pId = clampString(pRec.id, 120);
      const imageUrl = sanitizeImagePath(pRec.imageUrl);
      if (!pId || !imageUrl) continue;
      const locUrlsRaw = pRec.imageUrlByLocale as
        | Record<string, unknown>
        | undefined;
      const imageUrlByLocale: LocalizedText = {};
      if (locUrlsRaw && typeof locUrlsRaw === "object") {
        const viUrl = sanitizeImagePath(locUrlsRaw.vi);
        const enUrl = sanitizeImagePath(locUrlsRaw.en);
        const myUrl = sanitizeImagePath(locUrlsRaw.my);
        if (viUrl) imageUrlByLocale.vi = viUrl;
        if (enUrl) imageUrlByLocale.en = enUrl;
        if (myUrl) imageUrlByLocale.my = myUrl;
      }
      const caption = sanitizeLocalizedText(pRec.caption, 800);
      panels.push({
        id: pId,
        imageUrl,
        ...(Object.keys(imageUrlByLocale).length > 0
          ? { imageUrlByLocale }
          : {}),
        ...(Object.keys(caption).length > 0 ? { caption } : {}),
      });
    }
    if (panels.length === 0) continue;
    const lineageId = clampString(rec.lineageId, 120);
    const sayadawId = clampString(rec.sayadawId, 120);
    const linkedRecordId = clampString(rec.linkedRecordId, 300);
    const pdfUrl = sanitizeImagePath(rec.pdfUrl);
    const summary = sanitizeLocalizedText(rec.summary, 1000);
    visualGuides.push({
      id,
      kind: kind as VisualGuide["kind"],
      title: sanitizeLocalizedText(rec.title, 300),
      ...(Object.keys(summary).length > 0 ? { summary } : {}),
      ...(lineageId ? { lineageId } : {}),
      ...(sayadawId ? { sayadawId } : {}),
      ...(linkedRecordId ? { linkedRecordId } : {}),
      ...(pdfUrl ? { pdfUrl } : {}),
      panels,
    });
  }

  // Ids become part of the address `/books/<id>`, so only slug characters are kept.
  const audioBooks: AudioBook[] = [];
  const rawBooks = Array.isArray(obj.audioBooks) ? obj.audioBooks : [];
  if (rawBooks.length > 200) {
    return { valid: false, error: "Too many books in archive payload." };
  }
  for (const item of rawBooks) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    if (!BOOK_ID_PATTERN.test(id)) continue;
    const chapters: AudioBookChapter[] = [];
    for (const c of (Array.isArray(rec.chapters) ? rec.chapters : []).slice(0, 200)) {
      if (!c || typeof c !== "object") continue;
      const cRec = c as Record<string, unknown>;
      const chapterId = clampString(cRec.id, 120);
      if (!BOOK_ID_PATTERN.test(chapterId)) continue;
      const recordIds = (Array.isArray(cRec.recordIds) ? cRec.recordIds : [])
        .slice(0, 500)
        .map((recordId) => clampString(recordId, 300))
        .filter(Boolean);
      const label = sanitizeLocalizedText(cRec.label, 300);
      chapters.push({
        id: chapterId,
        ...(Object.keys(label).length > 0 ? { label } : {}),
        title: sanitizeLocalizedText(cRec.title, 300),
        recordIds,
      });
    }
    const sayadawId = clampString(rec.sayadawId, 120);
    const description = sanitizeLocalizedText(rec.description, 2000);
    audioBooks.push({
      id,
      title: sanitizeLocalizedText(rec.title, 300),
      ...(Object.keys(description).length > 0 ? { description } : {}),
      ...(sayadawId ? { sayadawId } : {}),
      chapters,
    });
  }

  const events: ActivityEvent[] = [];
  for (const item of obj.events) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    const title = clampString(rec.title, 240);
    const startDate = clampString(rec.startDate, 20);
    const eventType = clampString(rec.eventType, 40);
    const status = clampString(rec.status, 40);
    if (!id || !title || !startDate) continue;
    if (!VALID_EVENT_TYPES.has(eventType) || !VALID_EVENT_STATUSES.has(status)) {
      continue;
    }
    const locationOrLink = clampString(rec.locationOrLink, 500);
    if (
      /^(javascript|data|vbscript):/i.test(locationOrLink)
    ) {
      return { valid: false, error: `Unsafe event location URL in "${title}".` };
    }
    const linkedFormTabId = clampString(rec.linkedFormTabId, 120);
    const lineageId = clampString(rec.lineageId, 120);
    const sayadawId = clampString(rec.sayadawId, 120);
    events.push({
      id,
      title,
      eventType: eventType as ActivityEvent["eventType"],
      status: status as ActivityEvent["status"],
      startDate,
      endDate: clampString(rec.endDate, 20) || startDate,
      timeRange: clampString(rec.timeRange, 80),
      locationOrLink,
      ...(lineageId ? { lineageId } : {}),
      ...(sayadawId ? { sayadawId } : {}),
      teacher: clampString(rec.teacher, 160),
      description: clampString(rec.description, 2000),
      ...(linkedFormTabId ? { linkedFormTabId } : {}),
    });
  }

  const formTabs: GoogleFormTab[] = [];
  for (const item of obj.formTabs) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    const label = clampString(rec.label, 160);
    if (!id || !label) continue;
    const rawUrl = clampString(rec.rawUrl, 1000);
    const check = normalizeGoogleFormUrl(rawUrl);
    if (!check.valid) {
      return {
        valid: false,
        error: check.error || `Invalid Google Form URL for "${label}".`,
      };
    }
    const rawHeight = Number(rec.heightPx);
    const heightPx =
      Number.isFinite(rawHeight) && rawHeight >= 300 && rawHeight <= 2000
        ? Math.round(rawHeight)
        : 720;
    const lineageId = clampString(rec.lineageId, 120);
    const sayadawId = clampString(rec.sayadawId, 120);
    formTabs.push({
      id,
      label,
      description: clampString(rec.description, 600),
      ...(lineageId ? { lineageId } : {}),
      ...(sayadawId ? { sayadawId } : {}),
      rawUrl: check.cleanRawUrl,
      embedUrl: check.embedUrl,
      heightPx,
    });
  }

  return {
    valid: true,
    archive: {
      version: typeof obj.version === "number" ? obj.version : 2,
      updatedAt: new Date().toISOString(),
      lineages,
      sayadaws,
      discourseMeta,
      practiceMeta,
      tips,
      visualGuides,
      audioBooks,
      bookWarnings: sanitizeBookWarnings(obj.bookWarnings),
      events,
      formTabs,
    },
  };
}
