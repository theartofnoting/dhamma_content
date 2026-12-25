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
import {
  getSayadawsForLineage,
  matchesTaxonomyFilter,
  resolveLineageLabel,
  resolveSayadawLabel,
} from "../shared/taxonomy";
import type {
  ActivityEvent,
  ActivityEventType,
  GoogleFormTab,
  LineageProfile,
  SayadawProfile,
} from "../types/archive";
import {
  buildGoogleCalendarUrl,
  buildMonthGrid,
  downloadEventIcs,
  isSafeHttpUrl,
} from "../utils/helpers";

interface EventsCalendarSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  events: ActivityEvent[];
  pastEvents: ActivityEvent[];
  /** Forms visitors can open; events linked to any other form get no register button. */
  formTabs: GoogleFormTab[];
  initialLineageId?: string;
  initialSayadawId?: string;
  hideHeading?: boolean;
  onRegisterWithForm: (formTabId: string) => void;
}

const EVENT_TYPES: Array<ActivityEventType | "All"> = [
  "All",
  "Retreat Course",
  "Group Sitting",
  "Dhamma Talk",
  "Study Circle",
];

// Below this size the whole list is visible at once and filters would only add clutter.
const SMALL_LIST_SIZE = 8;

export function EventsCalendarSection({
  dict,
  locale,
  lineages,
  sayadaws,
  events,
  pastEvents,
  formTabs,
  initialLineageId = "all",
  initialSayadawId = "all",
  hideHeading = false,
  onRegisterWithForm,
}: EventsCalendarSectionProps) {
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [selectedType, setSelectedType] = useState<ActivityEventType | "All">(
    "All"
  );
  const [selectedLineageId, setSelectedLineageId] = useState(initialLineageId);
  const [selectedSayadawId, setSelectedSayadawId] = useState(initialSayadawId);
  const [selectedCalendarEventId, setSelectedCalendarEventId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setSelectedLineageId(initialLineageId);
    setSelectedSayadawId(initialSayadawId);
  }, [initialLineageId, initialSayadawId]);

  const sayadawOptions = useMemo(
    () => getSayadawsForLineage(sayadaws, selectedLineageId),
    [sayadaws, selectedLineageId]
  );

  const eventTypeLabel = (type: ActivityEventType | "All") => {
    if (type === "All") return dict.allFilter;
    if (type === "Retreat Course") return dict.eventTypeRetreat;
    if (type === "Group Sitting") return dict.eventTypeSitting;
    if (type === "Dhamma Talk") return dict.eventTypeTalk;
    return dict.eventTypeStudy;
  };

  const statusLabel = (ev: ActivityEvent, isPast: boolean) => {
    if (isPast) return dict.eventStatusEnded;
    return ev.status === "Registration Open"
      ? dict.eventStatusOpen
      : dict.eventStatusUpcoming;
  };

  const canRegister = (ev: ActivityEvent) =>
    formTabs.some((tab) => tab.id === ev.linkedFormTabId);

  const showListControls = events.length > SMALL_LIST_SIZE;
  // A visitor arriving from a lineage link can always clear the filter again.
  const showFilters =
    showListControls ||
    (events.length > 0 &&
      (selectedLineageId !== "all" || selectedSayadawId !== "all"));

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
      events
        .filter((e) => {
          if (selectedType !== "All" && e.eventType !== selectedType) {
            return false;
          }
          return matchesTaxonomyFilter({
            itemLineageId: e.lineageId,
            itemSayadawId: e.sayadawId,
            itemSayadawName: e.teacher,
            selectedLineageId,
            selectedSayadawId,
            lineages,
            sayadaws,
          });
        })
        .slice()
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [
      events,
      lineages,
      sayadaws,
      selectedLineageId,
      selectedSayadawId,
      selectedType,
    ]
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

  const renderEvent = (ev: ActivityEvent, isPast: boolean) => {
    const isLinkLocation = isSafeHttpUrl(ev.locationOrLink);
    const evLineageName = resolveLineageLabel(lineages, ev.lineageId);
    const evTeacherName = resolveSayadawLabel(
      sayadaws,
      ev.sayadawId,
      ev.teacher
    );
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
            <span>{eventTypeLabel(ev.eventType)}</span>
            {evLineageName && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{evLineageName}</span>
              </>
            )}
            <span aria-hidden="true"> · </span>
            <span className="font-medium text-[var(--accent)]">
              {statusLabel(ev, isPast)}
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
            {evTeacherName && (
              <span>
                {dict.sayadawLabel}: <strong>{evTeacherName}</strong>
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
                    {dict.eventOnlineLink}
                  </a>
                ) : (
                  <span>{ev.locationOrLink}</span>
                )}
              </span>
            )}
          </div>
        </div>

        {!isPast && (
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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>{dict.addToGoogleCal}</span>
            </a>

            {canRegister(ev) && (
              <button
                type="button"
                onClick={() => onRegisterWithForm(ev.linkedFormTabId!)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-3.5 py-1.5 text-xs font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] whitespace-nowrap"
              >
                <span>{dict.registerNow}</span>
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <section id="events-section">
      <div>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          {!hideHeading && (
            <div className="max-w-2xl">
              <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)] sm:text-[28px]">
                {dict.navEvents}
              </h2>
              <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                {dict.eventsSectionSubtitle}
              </p>
            </div>
          )}

          {showListControls && (
            <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "list"
                    ? "bg-[var(--accent-fill)] font-semibold text-[var(--on-accent)]"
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
                    ? "bg-[var(--accent-fill)] font-semibold text-[var(--on-accent)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.viewCalendar}</span>
              </button>
            </div>
          )}
        </div>

        {/* Event Type + Shared Lineage & Sayadaw Filters */}
        {showFilters && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {EVENT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={selectedType === type}
                onClick={() => setSelectedType(type)}
                className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedType === type
                    ? "border-[var(--accent-fill)] bg-[var(--accent-fill)] font-semibold text-[var(--on-accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                }`}
              >
                {eventTypeLabel(type)}
              </button>
            ))}

            {lineages.length > 0 && (
              <select
                aria-label={dict.filterAllLineages}
                value={selectedLineageId}
                onChange={(e) => {
                  setSelectedLineageId(e.target.value);
                  setSelectedSayadawId("all");
                }}
                className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">{dict.filterAllLineages}</option>
                {lineages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            )}

            {sayadawOptions.length > 0 && (
              <select
                aria-label={dict.filterAllSayadaws}
                value={selectedSayadawId}
                onChange={(e) => setSelectedSayadawId(e.target.value)}
                className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">{dict.filterAllSayadaws}</option>
                {sayadawOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {filteredEvents.length === 0 ? (
          <div className="mt-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            {dict.noEventsYet}
          </div>
        ) : viewMode === "list" ? (
          <div className="mt-7 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {filteredEvents.map((ev) => renderEvent(ev, false))}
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
              {dict.weekdaysShort.map((d) => (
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
                      {dayEvents.map((ev) => {
                        const isSelected = selectedCalendarEventId === ev.id;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              setSelectedCalendarEventId(
                                isSelected ? null : ev.id
                              )
                            }
                            className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium transition-colors ${
                              isSelected
                                ? "bg-[var(--accent-fill)] font-semibold text-[var(--on-accent)]"
                                : "bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent-fill)] hover:text-[var(--on-accent)]"
                            }`}
                          >
                            {ev.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedCalendarEventId &&
              (() => {
                const activeEv = filteredEvents.find(
                  (e) => e.id === selectedCalendarEventId
                );
                if (!activeEv) return null;
                return (
                  <div className="flex flex-col gap-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[var(--text-muted)]">
                        {activeEv.startDate}
                        {activeEv.timeRange ? ` · ${activeEv.timeRange}` : ""}
                        {" · "}
                        {eventTypeLabel(activeEv.eventType)}
                      </p>
                      <h4 className="mt-1 font-serif text-lg font-medium text-[var(--text-primary)]">
                        {activeEv.title}
                      </h4>
                      {activeEv.description && (
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {activeEv.description}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadEventIcs(activeEv)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{dict.downloadIcs}</span>
                      </button>
                      <a
                        href={buildGoogleCalendarUrl(activeEv)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] whitespace-nowrap"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{dict.addToGoogleCal}</span>
                      </a>
                      {canRegister(activeEv) && (
                        <button
                          type="button"
                          onClick={() =>
                            onRegisterWithForm(activeEv.linkedFormTabId!)
                          }
                          className="inline-flex min-h-[36px] items-center rounded-lg bg-[var(--accent-fill)] px-3.5 py-1.5 text-xs font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] whitespace-nowrap"
                        >
                          {dict.registerNow}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
          </div>
        )}

        {pastEvents.length > 0 && (
          <div className="mt-10">
            <h3 className="font-serif text-xl font-medium text-[var(--text-primary)]">
              {dict.pastEvents}
            </h3>
            <div className="mt-3 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55">
              {[...pastEvents]
                .sort((a, b) => b.startDate.localeCompare(a.startDate))
                .map((ev) => renderEvent(ev, true))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
