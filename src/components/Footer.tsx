import type { SiteLocale, UiDictionary } from "../data/i18n";
import { resolvePublicUrl } from "../services/catalogClient";
import { BrandLockup } from "./BrandMark";
import { REDISTRIBUTION_POLICY_COPY } from "./RedistributionPolicySection";

interface FooterProps {
  dict: UiDictionary;
  locale: SiteLocale;
  onGoHome: () => void;
  /** Set while activities are left out of the main menu. */
  onOpenEvents?: () => void;
  onOpenRedistributionPolicy?: () => void;
}

const LINK_CLASS =
  "inline-flex min-h-[40px] items-center transition-colors hover:text-[var(--accent)]";

export function Footer({
  dict,
  locale,
  onGoHome,
  onOpenEvents,
  onOpenRedistributionPolicy,
}: FooterProps) {
  const policyLabel = REDISTRIBUTION_POLICY_COPY[locale].navLabel;

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-24 pt-16">
      <div className="mx-auto max-w-[1240px] space-y-6 px-4 sm:px-8">
        <div className="flex justify-center pb-5">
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

        <div className="flex flex-wrap items-center justify-center gap-x-6 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
          {onOpenRedistributionPolicy && (
            <button
              type="button"
              onClick={onOpenRedistributionPolicy}
              className={LINK_CLASS}
            >
              {policyLabel}
            </button>
          )}
          <a href={resolvePublicUrl("/privacy/")} className={LINK_CLASS}>
            {dict.navPrivacy}
          </a>
          {onOpenEvents && (
            <button type="button" onClick={onOpenEvents} className={LINK_CLASS}>
              {dict.navEvents}
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
