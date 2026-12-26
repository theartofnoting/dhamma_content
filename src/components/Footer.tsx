import type { SiteLocale, UiDictionary } from "../data/i18n";
import { resolvePublicUrl } from "../services/catalogClient";
import { BrandLockup } from "./BrandMark";
import { REDISTRIBUTION_POLICY_COPY } from "./RedistributionPolicySection";

interface FooterProps {
  dict: UiDictionary;
  locale: SiteLocale;
  onGoHome: () => void;
  /** Leaves room for the fixed audio dock so it never covers the links. */
  hasAudioDock?: boolean;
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
  hasAudioDock = false,
  onOpenEvents,
  onOpenRedistributionPolicy,
}: FooterProps) {
  const policyLabel = REDISTRIBUTION_POLICY_COPY[locale].navLabel;

  return (
    <footer
      className={`border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pt-3 ${
        hasAudioDock ? "pb-40 sm:pb-28" : "pb-4"
      }`}
    >
      <div className="mx-auto flex max-w-[1240px] flex-col-reverse items-start gap-x-10 px-4 sm:px-8 lg:flex-row lg:items-center">
        <button
          type="button"
          onClick={onGoHome}
          className="group/brand flex min-h-[40px] items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
        >
          <BrandLockup
            brandTitle={dict.brand}
            locale={locale}
            variant="footer"
          />
        </button>

        <div className="flex flex-wrap items-center gap-x-6 max-[380px]:gap-x-4 text-xs text-[var(--text-secondary)]">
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
