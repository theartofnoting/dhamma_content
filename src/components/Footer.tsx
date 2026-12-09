import { ShieldCheck } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { PublicSectionId } from "../types/archive";

interface FooterProps {
  dict: UiDictionary;
  locale: SiteLocale;
  onGoHome: () => void;
  onChangeLocale: (locale: SiteLocale) => void;
  onNavigateSection: (section: PublicSectionId) => void;
  onOpenAdmin: () => void;
}

export function Footer({
  dict,
  locale,
  onGoHome,
  onChangeLocale,
  onNavigateSection,
  onOpenAdmin,
}: FooterProps) {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-24 pt-12">
      <div className="mx-auto max-w-[1240px] space-y-8 px-4 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-lg space-y-1.5">
            <button
              type="button"
              onClick={onGoHome}
              className="font-serif text-xl font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
            >
              {dict.brand}
            </button>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {dict.footerLicense}
            </p>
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

          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent)]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>{dict.footerAdminLink}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
