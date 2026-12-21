import type { DiscourseRecord } from "../data/lectures";
import { buildCanonicalUrl } from "../shared/seoBuild";

export type ShareOutcome = "shared" | "copied" | "failed";

export function buildRecordShareUrl(record: DiscourseRecord): string {
  const prefix = record.collection === "practice" ? "practice" : "discourse";
  const path = `/${prefix}/${record.urlSlug}`;
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://theartofnoting.com";
  return buildCanonicalUrl(origin, path);
}

async function copyTextToClipboard(text: string): Promise<boolean> {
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

export async function shareDiscourseRecord(params: {
  record: DiscourseRecord;
  title: string;
  sayadaw?: string;
}): Promise<ShareOutcome> {
  const { record, title, sayadaw } = params;
  const url = buildRecordShareUrl(record);
  const shareText = sayadaw ? `${title} — ${sayadaw}` : title;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title,
        text: shareText,
        url,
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

  const copied = await copyTextToClipboard(url);
  return copied ? "copied" : "failed";
}
