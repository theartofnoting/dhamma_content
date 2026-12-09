import type { ActivityEvent } from "../types/archive";

/**
 * Strictly validates and normalizes Google Forms URLs for safe iframe embedding.
 * Rejects javascript:, data:, or any non-Google Forms host.
 */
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

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function escapeIcsText(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function formatIcsDate(yyyyMmDd: string): string {
  return yyyyMmDd.replace(/-/g, "");
}

function nextDayIcs(yyyyMmDd: string): string {
  const d = new Date(`${yyyyMmDd}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return formatIcsDate(yyyyMmDd);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export function downloadEventIcs(event: ActivityEvent): void {
  const dtStart = formatIcsDate(event.startDate);
  const dtEnd = nextDayIcs(event.endDate || event.startDate);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Vipassana Bhavana//Dhamma Archive//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${event.id}@vipassanabhavana`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(`${event.description}${event.teacher ? `\nTeacher: ${event.teacher}` : ""}${event.timeRange ? `\nTime: ${event.timeRange}` : ""}`)}`,
    `LOCATION:${escapeIcsText(event.locationOrLink)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  const blob = new Blob([lines.join("\r\n")], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${event.id || "vipassana-activity"}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildGoogleCalendarUrl(event: ActivityEvent): string {
  const start = formatIcsDate(event.startDate);
  const end = nextDayIcs(event.endDate || event.startDate);
  const details = [
    event.description,
    event.teacher ? `Teacher: ${event.teacher}` : "",
    event.timeRange ? `Time: ${event.timeRange}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${start}/${end}`,
    details,
    location: event.locationOrLink,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildMonthGrid(year: number, monthIndex: number): Array<{
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}> {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const cells: Array<{
    dateKey: string;
    dayNumber: number;
    inCurrentMonth: boolean;
  }> = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const prevDate = new Date(year, monthIndex - 1, d);
    cells.push({
      dateKey: `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      dayNumber: d,
      inCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      dateKey: `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      dayNumber: d,
      inCurrentMonth: true,
    });
  }

  const remaining = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    const nextDate = new Date(year, monthIndex + 1, d);
    cells.push({
      dateKey: `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      dayNumber: d,
      inCurrentMonth: false,
    });
  }

  return cells;
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function slugifyId(input: string): string {
  return (
    input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `item-${Date.now()}`
  );
}
