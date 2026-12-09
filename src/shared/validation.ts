import type {
  ActivityEvent,
  ArchiveStoreData,
  DiscourseMetadataOverride,
  GoogleFormTab,
  LineageProfile,
  LocalizedText,
  PracticeTip,
  SayadawProfile,
} from "../types/archive";

const ALLOWED_ASSET_EXTENSIONS = new Set([
  ".txt",
  ".mp3",
  ".m4a",
  ".wav",
  ".ogg",
  ".opus",
]);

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
  if (!ALLOWED_ASSET_EXTENSIONS.has(ext)) {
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
  if (s.startsWith("/assets/images/") && !s.includes("..") && !s.includes("\\")) {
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

  const discourseMeta: Record<string, DiscourseMetadataOverride> = {};
  if (obj.discourseMeta && typeof obj.discourseMeta === "object") {
    const entries = Object.entries(obj.discourseMeta as Record<string, unknown>);
    if (entries.length > 5000) {
      return { valid: false, error: "Too many discourse metadata entries." };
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
      const lineage = clampString(rec.lineage, 160);
      const sayadaw = clampString(rec.sayadaw, 160);
      const title = sanitizeLocalizedText(rec.title, 300);
      const summary = sanitizeLocalizedText(rec.summary, 2000);

      const entry: DiscourseMetadataOverride = {};
      if (number) entry.number = number;
      if (slugTitle) entry.slugTitle = slugTitle;
      if (dateRaw) entry.dateRaw = dateRaw;
      if (Object.keys(title).length > 0) entry.title = title;
      if (keywords) entry.keywords = keywords;
      if (lineage) entry.lineage = lineage;
      if (sayadaw) entry.sayadaw = sayadaw;
      if (Object.keys(summary).length > 0) entry.summary = summary;
      discourseMeta[key] = entry;
    }
  }

  const tips: PracticeTip[] = [];
  for (const item of obj.tips) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = clampString(rec.id, 120);
    const cat = clampString(rec.category, 40);
    if (!id || !VALID_TIP_CATEGORIES.has(cat)) continue;
    tips.push({
      id,
      category: cat as PracticeTip["category"],
      title: sanitizeLocalizedText(rec.title, 300),
      body: sanitizeLocalizedText(rec.body, 4000),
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
    events.push({
      id,
      title,
      eventType: eventType as ActivityEvent["eventType"],
      status: status as ActivityEvent["status"],
      startDate,
      endDate: clampString(rec.endDate, 20) || startDate,
      timeRange: clampString(rec.timeRange, 80),
      locationOrLink,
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
    formTabs.push({
      id,
      label,
      description: clampString(rec.description, 600),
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
      tips,
      events,
      formTabs,
    },
  };
}
