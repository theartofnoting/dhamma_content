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
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]">
              {dict.navEvents}
            </h2>
            <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {dict.eventsSectionSubtitle}
            </p>
          </div>

          <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.viewList}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "calendar"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
              className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                selectedType === type
                  ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {type === "All" ? dict.allFilter : type}
            </button>
          ))}
        </div>

        {filteredEvents.length === 0 ? (
          <div className="mt-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            {dict.noEventsYet}
          </div>
        ) : viewMode === "list" ? (
          <div className="mt-7 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {filteredEvents.map((ev) => {
              const isLinkLocation = isSafeHttpUrl(ev.locationOrLink);
              return (
                <article
                  key={ev.id}
                  className="flex flex-col gap-5 px-6 py-6 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 max-w-3xl">
                    <p className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                      {ev.startDate}
                      {ev.endDate && ev.endDate !== ev.startDate
                        ? ` – ${ev.endDate}`
                        : ""}
                      <span aria-hidden="true"> · </span>
                      <span>{ev.eventType}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-medium text-[var(--accent)]">
                        {ev.status}
                      </span>
                    </p>
                    <h3 className="mt-1.5 font-serif text-2xl font-medium text-[var(--text-primary)]">
                      {ev.title}
                    </h3>
                    {ev.description && (
                      <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {ev.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
                      {ev.timeRange && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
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
                          <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          {isLinkLocation ? (
                            <a
                              href={ev.locationOrLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[var(--accent)] hover:underline"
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

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadEventIcs(ev)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>{dict.downloadIcs}</span>
                    </button>

                    <a
                      href={buildGoogleCalendarUrl(ev)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>{dict.addToGoogleCal}</span>
                    </a>

                    {ev.linkedFormTabId && (
                      <button
                        type="button"
                        onClick={() => onRegisterWithForm(ev.linkedFormTabId!)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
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
          <div className="mt-7 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h3 className="font-serif text-xl font-medium text-[var(--text-primary)]">
                {monthLabel}
              </h3>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center font-mono text-[11px] text-[var(--text-muted)]">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-subtle)]">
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
                      cell.inCurrentMonth
                        ? "bg-[var(--bg-canvas)]"
                        : "bg-[var(--bg-surface)]/70"
                    }`}
                  >
                    <p
                      className={`font-mono text-xs tabular-nums ${
                        cell.inCurrentMonth
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]"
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
                          className="block w-full truncate rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-left text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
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
