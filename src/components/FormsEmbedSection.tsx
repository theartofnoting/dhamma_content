import { ExternalLink, FileSpreadsheet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { UiDictionary } from "../data/i18n";
import {
  getSayadawsForLineage,
  matchesTaxonomyFilter,
  resolveLineageLabel,
  resolveSayadawLabel,
} from "../shared/taxonomy";
import type {
  GoogleFormTab,
  LineageProfile,
  SayadawProfile,
} from "../types/archive";
import { normalizeGoogleFormUrl } from "../utils/helpers";

interface FormsEmbedSectionProps {
  dict: UiDictionary;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  formTabs: GoogleFormTab[];
  activeTabId: string;
  initialLineageId?: string;
  initialSayadawId?: string;
  embedded?: boolean;
  onSelectTab: (id: string) => void;
}

export function FormsEmbedSection({
  dict,
  lineages,
  sayadaws,
  formTabs,
  activeTabId,
  initialLineageId = "all",
  initialSayadawId = "all",
  embedded = false,
  onSelectTab,
}: FormsEmbedSectionProps) {
  const [selectedLineageId, setSelectedLineageId] = useState(initialLineageId);
  const [selectedSayadawId, setSelectedSayadawId] = useState(initialSayadawId);

  useEffect(() => {
    setSelectedLineageId(initialLineageId);
    setSelectedSayadawId(initialSayadawId);
  }, [initialLineageId, initialSayadawId]);

  const sayadawOptions = useMemo(
    () => getSayadawsForLineage(sayadaws, selectedLineageId),
    [sayadaws, selectedLineageId]
  );

  const visibleTabs = useMemo(
    () =>
      formTabs.filter((tab) =>
        matchesTaxonomyFilter({
          itemLineageId: tab.lineageId,
          itemSayadawId: tab.sayadawId,
          selectedLineageId,
          selectedSayadawId,
          lineages,
          sayadaws,
        })
      ),
    [formTabs, lineages, sayadaws, selectedLineageId, selectedSayadawId]
  );

  const activeTab =
    visibleTabs.find((t) => t.id === activeTabId) ?? visibleTabs[0] ?? null;

  const validated = activeTab
    ? normalizeGoogleFormUrl(activeTab.embedUrl || activeTab.rawUrl)
    : null;

  const activeLineageName = resolveLineageLabel(lineages, activeTab?.lineageId);
  const activeSayadawName = resolveSayadawLabel(sayadaws, activeTab?.sayadawId);

  return (
    <section
      id="forms-section"
      className={
        embedded
          ? ""
          : "border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16"
      }
    >
      <div className={embedded ? "" : "mx-auto max-w-[1240px] px-4 sm:px-8"}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2
              className={
                embedded
                  ? "font-serif text-2xl font-medium text-[var(--text-primary)] sm:text-[28px]"
                  : "font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]"
              }
            >
              {dict.navForms}
            </h2>
            <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {dict.formsSectionSubtitle}
            </p>
          </div>

          {/* Shared Lineage & Sayadaw Filter Bar */}
          {lineages.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label={dict.filterAllLineages}
                value={selectedLineageId}
                onChange={(e) => {
                  setSelectedLineageId(e.target.value);
                  setSelectedSayadawId("all");
                }}
                className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">{dict.filterAllLineages}</option>
                {lineages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>

              {sayadawOptions.length > 0 && (
                <select
                  aria-label={dict.filterAllSayadaws}
                  value={selectedSayadawId}
                  onChange={(e) => setSelectedSayadawId(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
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
        </div>

        {visibleTabs.length > 0 && (
          <div className="mt-7 flex flex-wrap items-center gap-2">
            {visibleTabs.map((tab) => {
              const active = tab.id === activeTab?.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {visibleTabs.length === 0 ? (
          <div className="mt-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            {dict.formNotConfigured}
          </div>
        ) : (
          activeTab && (
            <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
                <div>
                  {(activeLineageName || activeSayadawName) && (
                    <p className="text-xs font-medium text-[var(--accent)]">
                      {[activeLineageName, activeSayadawName]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  <h3 className="font-serif text-xl font-medium text-[var(--text-primary)]">
                    {activeTab.label}
                  </h3>
                  {activeTab.description && (
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {activeTab.description}
                    </p>
                  )}
                </div>

                {validated?.valid && validated.cleanRawUrl && (
                  <a
                    href={validated.cleanRawUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] whitespace-nowrap"
                  >
                    <span>{dict.openExternalForm}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              {validated?.valid && validated.embedUrl ? (
                <iframe
                  title={activeTab.label}
                  src={validated.embedUrl}
                  width="100%"
                  height={activeTab.heightPx || 720}
                  className="w-full border-0 bg-white"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="px-6 py-16 text-center text-sm text-[var(--text-muted)]">
                  {dict.formNotConfigured}
                </div>
              )}
            </div>
          )
        )}
      </div>
    </section>
  );
}
