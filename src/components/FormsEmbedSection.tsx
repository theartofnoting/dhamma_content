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
      className="border-t border-[#E5DFD3] bg-[#FBF9F5] py-14"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#78716C]">
            {dict.navForms}
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
            {dict.navForms}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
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
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                      : "border-[#E5DFD3] bg-white text-[#57534E] hover:text-[#1C1917]"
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
          <div className="mt-6 overflow-hidden rounded-xl border border-[#E5DFD3] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] bg-[#FAF9F6] px-6 py-4">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                  {activeTab.label}
                </h3>
                {activeTab.description && (
                  <p className="mt-1 text-xs text-[#57534E]">
                    {activeTab.description}
                  </p>
                )}
              </div>

              {validated?.valid && validated.cleanRawUrl && (
                <a
                  href={validated.cleanRawUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1E4D3B] hover:bg-[#F4EFE6] whitespace-nowrap"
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
              <div className="px-6 py-16 text-center text-sm text-[#78716C]">
                {dict.formNotConfigured}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
