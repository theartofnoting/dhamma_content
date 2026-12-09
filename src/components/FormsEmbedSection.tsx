import { ExternalLink, FileSpreadsheet } from "lucide-react";
import type { UiDictionary } from "../data/i18n";
import type { GoogleFormTab } from "../types/archive";
import { normalizeGoogleFormUrl } from "../utils/helpers";

interface FormsEmbedSectionProps {
  dict: UiDictionary;
  formTabs: GoogleFormTab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
}

export function FormsEmbedSection({
  dict,
  formTabs,
  activeTabId,
  onSelectTab,
}: FormsEmbedSectionProps) {
  const activeTab =
    formTabs.find((t) => t.id === activeTabId) ?? formTabs[0] ?? null;

  const validated = activeTab
    ? normalizeGoogleFormUrl(activeTab.embedUrl || activeTab.rawUrl)
    : null;

  return (
    <section
      id="forms-section"
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="max-w-2xl">
          <h2 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]">
            {dict.navForms}
          </h2>
          <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            {dict.formsSectionSubtitle}
          </p>
        </div>

        {formTabs.length > 0 && (
          <div className="mt-7 flex flex-wrap items-center gap-2">
            {formTabs.map((tab) => {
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

        {activeTab && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
              <div>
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
        )}
      </div>
    </section>
  );
}
