import type { SiteLocale } from "../data/i18n";
import { SITE_THEMES, type SiteThemeId } from "../data/themes";

interface ThemeSwitcherProps {
  locale: SiteLocale;
  theme: SiteThemeId;
  onChangeTheme: (theme: SiteThemeId) => void;
  compact?: boolean;
}

export function ThemeSwitcher({
  locale,
  theme,
  onChangeTheme,
  compact = false,
}: ThemeSwitcherProps) {
  const heading =
    locale === "vi"
      ? "Mẫu giao diện"
      : locale === "my"
        ? "အပြင်အဆင်"
        : "Theme sample";

  return (
    <div
      role="group"
      aria-label={heading}
      className={`flex flex-wrap items-center gap-2 ${compact ? "" : "justify-center"}`}
    >
      <span className="text-xs text-[var(--text-muted)]">{heading}:</span>
      <div className="inline-flex flex-wrap items-center gap-1.5">
        {SITE_THEMES.map((item) => {
          const active = item.id === theme;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChangeTheme(item.id)}
              title={item.note[locale]}
              className={`inline-flex min-h-[34px] items-center gap-2 rounded-lg border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.swatch }}
              />
              <span>{item.label[locale]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
