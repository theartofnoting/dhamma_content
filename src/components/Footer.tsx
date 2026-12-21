import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { PublicSectionId } from "../types/archive";
import { BrandLockup } from "./BrandMark";
import { REDISTRIBUTION_POLICY_COPY } from "./RedistributionPolicySection";

interface FooterProps {
  dict: UiDictionary;
  locale: SiteLocale;
  onGoHome: () => void;
  onChangeLocale: (locale: SiteLocale) => void;
  onNavigateSection: (section: PublicSectionId) => void;
  onOpenRedistributionPolicy?: () => void;
}

export function Footer({
  dict,
  locale,
  onGoHome,
  onChangeLocale,
  onNavigateSection,
  onOpenRedistributionPolicy,
}: FooterProps) {
  const policyLabel = REDISTRIBUTION_POLICY_COPY[locale].navLabel;

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-24 pt-12">
      <div className="mx-auto max-w-[1240px] space-y-8 px-4 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-lg">
            <button
              type="button"
              onClick={onGoHome}
              className="group/brand rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
            >
              <BrandLockup
                brandTitle={dict.brand}
                locale={locale}
                variant="footer"
              />
            </button>
          </div>

          <div className="inline-flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            {(
              [
                { id: "vi", label: "Tiếng Việt" },
                { id: "en", label: "English" },
                { id: "my", label: "မြန်မာ" },
              ] as { id: SiteLocale; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={locale === opt.id}
                onClick={() => onChangeLocale(opt.id)}
                className={
                  locale === opt.id
                    ? "font-semibold text-[var(--accent)]"
                    : "transition-colors hover:text-[var(--text-primary)]"
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigateSection("discourses")}
              className="transition-colors hover:text-[var(--accent)]"
            >
              {dict.navDiscourses}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("lineage")}
              className="transition-colors hover:text-[var(--accent)]"
            >
              {dict.navLineage}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("tips")}
              className="transition-colors hover:text-[var(--accent)]"
            >
              {dict.navTips}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("events")}
              className="transition-colors hover:text-[var(--accent)]"
            >
              {dict.navEvents}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("forms")}
              className="transition-colors hover:text-[var(--accent)]"
            >
              {dict.navForms}
            </button>
          </div>

          {onOpenRedistributionPolicy && (
            <button
              type="button"
              onClick={onOpenRedistributionPolicy}
              className="text-[var(--text-muted)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--accent)]"
            >
              {policyLabel}
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
