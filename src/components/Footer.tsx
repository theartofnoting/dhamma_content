import { ShieldCheck } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { SiteThemeId } from "../data/themes";
import type { PublicSectionId } from "../types/archive";
import { ThemeSwitcher } from "./ThemeSwitcher";

interface FooterProps {
  dict: UiDictionary;
  locale: SiteLocale;
  theme: SiteThemeId;
  onChangeTheme: (theme: SiteThemeId) => void;
  onChangeLocale: (locale: SiteLocale) => void;
  onNavigateSection: (section: PublicSectionId) => void;
  onOpenAdmin: () => void;
}

export function Footer({
  dict,
  locale,
  theme,
  onChangeTheme,
  onChangeLocale,
  onNavigateSection,
  onOpenAdmin,
}: FooterProps) {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-24 pt-12">
      <div className="mx-auto max-w-[1240px] space-y-8 px-4 sm:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-lg space-y-2">
            <p className="font-serif text-xl font-medium text-[var(--text-primary)]">
              {dict.brand}
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {dict.footerLicense}
            </p>
          </div>

          <ThemeSwitcher
            locale={locale}
            theme={theme}
            onChangeTheme={onChangeTheme}
            compact
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigateSection("discourses")}
              className="hover:text-[var(--text-primary)]"
            >
              {dict.navDiscourses}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("lineage")}
              className="hover:text-[var(--text-primary)]"
            >
              {dict.navLineage}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("tips")}
              className="hover:text-[var(--text-primary)]"
            >
              {dict.navTips}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("events")}
              className="hover:text-[var(--text-primary)]"
            >
              {dict.navEvents}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection("forms")}
              className="hover:text-[var(--text-primary)]"
            >
              {dict.navForms}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center gap-2.5">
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
                  onClick={() => onChangeLocale(opt.id)}
                  className={
                    locale === opt.id
                      ? "font-semibold text-[var(--accent)]"
                      : "hover:text-[var(--text-primary)]"
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <span className="text-[var(--border-strong)]" aria-hidden="true">
              |
            </span>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>{dict.footerAdminLink}</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
