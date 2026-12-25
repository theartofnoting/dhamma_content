import { Calendar, FileSpreadsheet } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  ActivityEvent,
  GoogleFormTab,
  LineageProfile,
  SayadawProfile,
} from "../types/archive";
import { EventsCalendarSection } from "./EventsCalendarSection";
import { FormsEmbedSection } from "./FormsEmbedSection";

export type UtilityTabId = "events" | "forms";

interface UtilitiesSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  activeTab: UtilityTabId;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  events: ActivityEvent[];
  pastEvents: ActivityEvent[];
  formTabs: GoogleFormTab[];
  activeFormTabId: string;
  initialLineageId?: string;
  initialSayadawId?: string;
  onChangeTab: (tab: UtilityTabId) => void;
  onSelectFormTab: (formTabId: string) => void;
  onRegisterWithForm: (formTabId: string) => void;
}

export function UtilitiesSection({
  dict,
  locale,
  activeTab,
  lineages,
  sayadaws,
  events,
  pastEvents,
  formTabs,
  activeFormTabId,
  initialLineageId = "all",
  initialSayadawId = "all",
  onChangeTab,
  onSelectFormTab,
  onRegisterWithForm,
}: UtilitiesSectionProps) {
  // With no form to offer there is nothing to switch between, so the page is simply the calendar.
  const hasForms = formTabs.length > 0;
  const heading = hasForms
    ? dict.navUtilities
    : activeTab === "events"
      ? dict.navEvents
      : dict.navForms;
  const subtitle = hasForms
    ? dict.utilitiesSectionSubtitle
    : activeTab === "events"
      ? dict.eventsSectionSubtitle
      : dict.formsSectionSubtitle;

  return (
    <section
      id="utilities-section"
      className="bg-[var(--bg-canvas)] py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="flex flex-col gap-6 border-b border-[var(--border-subtle)] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[38px]">
              {heading}
            </h1>
            <p className="mt-2.5 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {subtitle}
            </p>
          </div>

          {hasForms && (
            <div
              role="tablist"
              aria-label={dict.navUtilities}
              className="inline-flex w-full items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 sm:w-auto shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "events"}
                onClick={() => onChangeTab("events")}
                className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap sm:flex-initial ${
                  activeTab === "events"
                    ? "bg-[var(--accent-fill)] font-semibold text-[var(--on-accent)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{dict.navEvents}</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    activeTab === "events"
                      ? "opacity-85"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  ({events.length})
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "forms"}
                onClick={() => onChangeTab("forms")}
                className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap sm:flex-initial ${
                  activeTab === "forms"
                    ? "bg-[var(--accent-fill)] font-semibold text-[var(--on-accent)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <FileSpreadsheet
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{dict.navForms}</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    activeTab === "forms"
                      ? "opacity-85"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  ({formTabs.length})
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-8">
          {activeTab === "events" ? (
            <EventsCalendarSection
              dict={dict}
              locale={locale}
              lineages={lineages}
              sayadaws={sayadaws}
              events={events}
              pastEvents={pastEvents}
              formTabs={formTabs}
              hideHeading={!hasForms}
              initialLineageId={initialLineageId}
              initialSayadawId={initialSayadawId}
              onRegisterWithForm={onRegisterWithForm}
            />
          ) : (
            <FormsEmbedSection
              dict={dict}
              lineages={lineages}
              sayadaws={sayadaws}
              formTabs={formTabs}
              hideHeading={!hasForms}
              activeTabId={activeFormTabId}
              initialLineageId={initialLineageId}
              initialSayadawId={initialSayadawId}
              onSelectTab={onSelectFormTab}
            />
          )}
        </div>
      </div>
    </section>
  );
}
