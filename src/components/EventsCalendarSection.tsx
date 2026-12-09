import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  List,
  MapPin,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { ActivityEvent, ActivityEventType } from "../types/archive";
import {
  buildGoogleCalendarUrl,
  buildMonthGrid,
  downloadEventIcs,
  isSafeHttpUrl,
} from "../utils/helpers";

interface EventsCalendarSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  events: ActivityEvent[];
  onRegisterWithForm: (formTabId: string) => void;
}

const EVENT_TYPES: Array<ActivityEventType | "All"> = [
  "All",
  "Retreat Course",
  "Group Sitting",
  "Dhamma Talk",
  "Study Circle",
];

export function EventsCalendarSection({
  dict,
  locale,
  events,
  onRegisterWithForm,
}: EventsCalendarSectionProps) {
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [selectedType, setSelectedType] = useState<ActivityEventType | "All">(
    "All"
  );

  const initialDate = useMemo(() => {
    const first = events[0]?.startDate;
    if (first) {
      const parsed = new Date(`${first}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }, [events]);

  const [cursorYear, setCursorYear] = useState(initialDate.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(initialDate.getMonth());
  const [hasUserNavigated, setHasUserNavigated] = useState(false);

  useEffect(() => {
    if (!hasUserNavigated && events.length > 0) {
      setCursorYear(initialDate.getFullYear());
      setCursorMonth(initialDate.getMonth());
    }
  }, [events.length, hasUserNavigated, initialDate]);

  const filteredEvents = useMemo(
    () =>
      (selectedType === "All"
        ? events
        : events.filter((e) => e.eventType === selectedType)
      )
        .slice()
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [events, selectedType]
  );

  const monthCells = useMemo(
    () => buildMonthGrid(cursorYear, cursorMonth),
    [cursorYear, cursorMonth]
  );

  const monthLabel = useMemo(() => {
    const d = new Date(cursorYear, cursorMonth, 1);
    return d.toLocaleDateString(
      locale === "vi" ? "vi-VN" : locale === "my" ? "my-MM" : "en-US",
      { month: "long", year: "numeric" }
    );
  }, [cursorMonth, cursorYear, locale]);

  const shiftMonth = (delta: number) => {
    const next = new Date(cursorYear, cursorMonth + delta, 1);
    setHasUserNavigated(true);
    setCursorYear(next.getFullYear());
    setCursorMonth(next.getMonth());
  };

  return (
    <section
      id="events-section"
      className="border-t border-[#E5DFD3] bg-[#F4EFE6]/45 py-14"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider uppercase text-[#78716C]">
              {dict.navEvents}
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
              {dict.navEvents}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              {dict.eventsSectionSubtitle}
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-[#E5DFD3] bg-white p-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-[#1E4D3B] text-white"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.viewList}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "calendar"
                  ? "bg-[#1E4D3B] text-white"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.viewCalendar}</span>
            </button>
          </div>
        </div>

        {/* Event Type Filters */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {EVENT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedType === type
                  ? "border-[#1C1917] bg-[#1C1917] text-white"
                  : "border-[#E5DFD3] bg-white text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              {type === "All" ? dict.allFilter : type}
            </button>
          ))}
        </div>

        {filteredEvents.length === 0 ? (
          <div className="mt-7 rounded-xl border border-[#E5DFD3] bg-white px-6 py-12 text-center text-sm text-[#78716C]">
            {dict.noEventsYet}
          </div>
        ) : viewMode === "list" ? (
          <div className="mt-7 divide-y divide-[#EFEAE0] overflow-hidden rounded-xl border border-[#E5DFD3] bg-white">
            {filteredEvents.map((ev) => {
              const isLinkLocation = isSafeHttpUrl(ev.locationOrLink);
              return (
                <article
                  key={ev.id}
                  className="flex flex-col gap-5 px-6 py-6 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 max-w-3xl">
                    <p className="font-mono text-xs tabular-nums text-[#78716C]">
                      {ev.startDate}
                      {ev.endDate && ev.endDate !== ev.startDate
                        ? ` – ${ev.endDate}`
                        : ""}
                      <span aria-hidden="true"> · </span>
                      <span>{ev.eventType}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="text-[#1E4D3B]">{ev.status}</span>
                    </p>
                    <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#1C1917]">
                      {ev.title}
                    </h3>
                    {ev.description && (
                      <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                        {ev.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#57534E]">
                      {ev.timeRange && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-[#78716C]" />
                          <span>{ev.timeRange}</span>
                        </span>
                      )}
                      {ev.teacher && (
                        <span>
                          {dict.sayadawLabel}: <strong>{ev.teacher}</strong>
                        </span>
                      )}
                      {ev.locationOrLink && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
                          {isLinkLocation ? (
                            <a
                              href={ev.locationOrLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#1E4D3B] hover:underline"
                            >
                              Online Session Link
                            </a>
                          ) : (
                            <span>{ev.locationOrLink}</span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Reminder (.ics / Google Calendar) & Form Registration Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadEventIcs(ev)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F4EFE6] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5 text-[#1E4D3B]" />
                      <span>{dict.downloadIcs}</span>
                    </button>

                    <a
                      href={buildGoogleCalendarUrl(ev)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F4EFE6] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#1E4D3B]" />
                      <span>{dict.addToGoogleCal}</span>
                    </a>

                    {ev.linkedFormTabId && (
                      <button
                        type="button"
                        onClick={() => onRegisterWithForm(ev.linkedFormTabId!)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#173D2E] whitespace-nowrap"
                      >
                        <span>{dict.registerNow}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Month Calendar Grid View */
          <div className="mt-7 overflow-hidden rounded-xl border border-[#E5DFD3] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] px-5 py-4">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="rounded-md border border-[#E5DFD3] p-1.5 text-[#57534E] hover:text-[#1C1917]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                {monthLabel}
              </h3>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="rounded-md border border-[#E5DFD3] p-1.5 text-[#57534E] hover:text-[#1C1917]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 border-b border-[#E5DFD3] bg-[#FBF9F5] text-center font-mono text-[11px] text-[#78716C]">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-[#EFEAE0]">
              {monthCells.map((cell) => {
                const dayEvents = filteredEvents.filter(
                  (ev) =>
                    cell.dateKey >= ev.startDate &&
                    cell.dateKey <= (ev.endDate || ev.startDate)
                );
                return (
                  <div
                    key={cell.dateKey}
                    className={`min-h-[96px] p-2 ${
                      cell.inCurrentMonth ? "bg-white" : "bg-[#FAF8F4]/70"
                    }`}
                  >
                    <p
                      className={`font-mono text-xs tabular-nums ${
                        cell.inCurrentMonth
                          ? "text-[#1C1917]"
                          : "text-[#A8A29E]"
                      }`}
                    >
                      {cell.dayNumber}
                    </p>
                    <div className="mt-1 space-y-1">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => downloadEventIcs(ev)}
                          title={`${ev.title} — ${dict.downloadIcs}`}
                          className="block w-full truncate rounded bg-[#1E4D3B]/10 px-1.5 py-0.5 text-left text-[11px] font-medium text-[#1E4D3B] hover:bg-[#1E4D3B] hover:text-white"
                        >
                          {ev.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
