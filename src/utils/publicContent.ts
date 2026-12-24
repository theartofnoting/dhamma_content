import type { ActivityEvent, GoogleFormTab } from "../types/archive";
import { normalizeGoogleFormUrl } from "../shared/validation";

/** Local calendar day as YYYY-MM-DD, the format used by event dates. */
export function todayKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${String(now.getDate()).padStart(2, "0")}`;
}

export function isPastEvent(event: ActivityEvent, today = todayKey()): boolean {
  return (
    event.status === "Completed" || (event.endDate || event.startDate) < today
  );
}

/** Forms saved in Admin without a working link stay hidden from visitors. */
export function getUsableForms(formTabs: GoogleFormTab[]): GoogleFormTab[] {
  return formTabs.filter((tab) => {
    const result = normalizeGoogleFormUrl(tab.embedUrl || tab.rawUrl);
    return Boolean(result.valid && result.embedUrl);
  });
}
