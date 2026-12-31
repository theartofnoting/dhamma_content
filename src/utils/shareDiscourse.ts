import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord } from "../data/lectures";
import { buildTeacherUrlSlug } from "../shared/catalog";
import { buildCanonicalUrl } from "../shared/seoBuild";

export type ShareOutcome = "shared" | "copied" | "failed";

function getCurrentOrigin(): string {
  return typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : "https://theartofnoting.com";
}

export function buildRecordShareUrl(
  record: Pick<DiscourseRecord, "collection" | "urlSlug">,
  origin = getCurrentOrigin()
): string {
  const prefix = record.collection === "practice" ? "practice" : "discourse";
  const path = `/${prefix}/${record.urlSlug}`;
  return buildCanonicalUrl(origin, path);
}

const CREDIT_WORDS: Record<SiteLocale, { source: string; date: string }> = {
  vi: { source: "Nguồn", date: "Ngày giảng" },
  en: { source: "Source", date: "Date" },
  my: { source: "အရင်းအမြစ်", date: "ရက်စွဲ" },
};

/** The credit line that the redistribution policy requires, filled in for one talk. */
export function buildCreditLine(params: {
  record: Pick<DiscourseRecord, "collection" | "urlSlug">;
  title: string;
  /** Left out when the source does not name a teacher or date. */
  sayadaw?: string;
  date?: string;
  locale: SiteLocale;
}): string {
  const { record, title, sayadaw, date, locale } = params;
  const words = CREDIT_WORDS[locale];
  const url = buildRecordShareUrl(record, "https://theartofnoting.com");
  return `${words.source}: ${title}${sayadaw ? ` — ${sayadaw}` : ""}${
    date ? ` (${words.date}: ${date})` : ""
  } · ${url}`;
}

export function buildTeacherShareUrl(sayadawName: string): string {
  const slug = buildTeacherUrlSlug(sayadawName);
  return buildCanonicalUrl(getCurrentOrigin(), `/teacher/${slug}`);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

async function shareOrCopyUrl(params: {
  title: string;
  text: string;
  url: string;
}): Promise<ShareOutcome> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User cancelled the native share sheet; do not show an error
        return "failed";
      }
      // Fall back to clipboard copy on unsupported environments (e.g. iframe)
    }
  }

  const copied = await copyTextToClipboard(params.url);
  return copied ? "copied" : "failed";
}

export async function shareDiscourseRecord(params: {
  record: DiscourseRecord;
  title: string;
  sayadaw?: string;
}): Promise<ShareOutcome> {
  const { record, title, sayadaw } = params;
  const url = buildRecordShareUrl(record);
  const shareText = sayadaw ? `${title} — ${sayadaw}` : title;
  return shareOrCopyUrl({ title, text: shareText, url });
}

export async function shareTeacherPlaylist(params: {
  sayadawName: string;
  lineageName?: string;
  title?: string;
}): Promise<ShareOutcome> {
  const { sayadawName, lineageName, title } = params;
  const url = buildTeacherShareUrl(sayadawName);
  const resolvedTitle = title || sayadawName;
  const shareText =
    lineageName && lineageName !== sayadawName
      ? `${resolvedTitle} · ${lineageName}`
      : resolvedTitle;
  return shareOrCopyUrl({ title: resolvedTitle, text: shareText, url });
}
