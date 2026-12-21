import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { PublicSectionId } from "../types/archive";
import { BrandLockup } from "./BrandMark";
import { REDISTRIBUTION_POLICY_COPY } from "./RedistributionPolicySection";

interface FooterProps {
  dict: UiDictionary;
  locale: SiteLocale;
  onGoHome: () => void;
  onNavigateSection: (section: PublicSectionId) => void;
  onOpenRedistributionPolicy?: () => void;
}

export function Footer({
  dict,
  locale,
  onGoHome,
  onNavigateSection,
  onOpenRedistributionPolicy,
}: FooterProps) {
  const policyLabel = REDISTRIBUTION_POLICY_COPY[locale].navLabel;

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-24 pt-12">
      <div className="mx-auto max-w-[1240px] space-y-6 px-4 sm:px-8">
        <div>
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
              onClick={() => onNavigateSection("favorites")}
              className="transition-colors hover:text-[var(--accent)]"
            >
              {dict.navFavorites}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("utilities")}
              className="transition-colors hover:text-[var(--accent)]"
            >
              {dict.navUtilities}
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
