import { Moon, ShieldCheck, Sun } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { AdminSession, PublicSectionId } from "../types/archive";
import type { ThemeMode } from "../utils/theme";
import { BrandLockup } from "./BrandMark";

interface TopBarProps {
  dict: UiDictionary;
  locale: SiteLocale;
  viewMode: "public" | "reader" | "admin";
  activeSection: PublicSectionId | "home" | "admin";
  favoritesCount?: number;
  /** Omitted while there is no current activity or form to show. */
  utilitiesLabel?: string;
  /** Omitted while no listening book is published. */
  booksLabel?: string;
  adminSession: AdminSession;
  hasPendingAdminChanges: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onChangeLocale: (locale: SiteLocale) => void;
  onGoHome: () => void;
  onNavigateSection: (section: PublicSectionId) => void;
  onOpenAdmin: () => void;
  onLogoutAdmin: () => void;
}

const LOCALE_OPTIONS: { id: SiteLocale; short: string; native: string }[] = [
  { id: "vi", short: "VI", native: "Tiếng Việt" },
  { id: "en", short: "EN", native: "English" },
  { id: "my", short: "MY", native: "မြန်မာ" },
];

export function TopBar({
  dict,
  locale,
  viewMode,
  activeSection,
  favoritesCount = 0,
  utilitiesLabel,
  booksLabel,
  adminSession,
  hasPendingAdminChanges,
  theme,
  onToggleTheme,
  onChangeLocale,
  onGoHome,
  onNavigateSection,
  onOpenAdmin,
  onLogoutAdmin,
}: TopBarProps) {
  const navItems: { id: PublicSectionId; label: string; count?: number }[] = [
    { id: "discourses", label: dict.navDiscourses },
    ...(booksLabel ? [{ id: "books" as const, label: booksLabel }] : []),
    { id: "lineage", label: dict.navLineage },
    { id: "tips", label: dict.navTips },
    {
      id: "favorites",
      label: dict.navMyLibrary,
      count: favoritesCount > 0 ? favoritesCount : undefined,
    },
    ...(utilitiesLabel
      ? [{ id: "utilities" as const, label: utilitiesLabel }]
      : []),
  ];

  const ThemeIcon = theme === "dark" ? Sun : Moon;
  const themeLabel = theme === "dark" ? dict.themeToLight : dict.themeToDark;

  const isNavActive = (itemId: PublicSectionId) => {
    if (viewMode === "admin") return false;
    if (itemId === "utilities") {
      return (
        activeSection === "utilities" ||
        activeSection === "events" ||
        activeSection === "forms"
      );
    }
    return activeSection === itemId;
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
        {adminSession.isAuthenticated && viewMode !== "admin" && (
          <div className="bg-[var(--accent)] font-medium text-white">
            <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-1.5 text-xs sm:px-8">
              <div className="flex min-w-0 items-center gap-2 truncate">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {dict.adminBannerSignedIn}
                  {adminSession.user?.login && (
                    <>
                      {" "}
                      <span className="font-mono opacity-90">
                        @{adminSession.user.login}
                      </span>
                    </>
                  )}
                </span>
                {hasPendingAdminChanges && (
                  <span className="hidden sm:inline font-mono text-[11px] opacity-85">
                    · Unpublished edits
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="font-semibold underline decoration-current/60 underline-offset-4 hover:decoration-current whitespace-nowrap"
                >
                  {dict.adminBannerOpen}
                </button>
                <button
                  type="button"
                  onClick={onLogoutAdmin}
                  className="opacity-80 hover:opacity-100 whitespace-nowrap"
                >
                  {dict.adminBannerLogout}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-2 px-4 sm:gap-8 sm:px-8 lg:h-[76px]">
          {/* Zone 1: Brand emblem & wordmark -> returns to Home overview */}
          <button
            type="button"
            aria-current={activeSection === "home" ? "page" : undefined}
            onClick={onGoHome}
            className="group/brand rounded-xl shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            <BrandLockup
              brandTitle={dict.brand}
              locale={locale}
              variant="topbar"
            />
          </button>

          {/* Zone 2: Clear, high-contrast primary navigation (desktop) */}
          <nav
            aria-label="Primary"
            className="hidden xl:flex h-full items-center gap-6 xl:gap-7"
          >
            {navItems.map((item) => {
              const isActive = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onNavigateSection(item.id)}
                  className={`relative inline-flex h-full items-center gap-1.5 text-[14.5px] whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] ${
                    isActive
                      ? "font-semibold text-[var(--accent)]"
                      : "font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className="font-mono text-[11px] tabular-nums text-[var(--accent)]">
                      ({item.count})
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Light/dark switch & language switcher */}
          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="inline-flex h-10 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] sm:w-10 transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              <ThemeIcon className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <div
              role="group"
              aria-label="Website language"
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
            >
              {LOCALE_OPTIONS.map((item) => {
                const isActive = locale === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onChangeLocale(item.id)}
                    title={item.native}
                    className={`rounded-md px-2 py-1.5 text-xs max-[359px]:px-1.5 sm:px-2.5 font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-[var(--bg-canvas)] text-[var(--accent)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="hidden sm:inline">{item.native}</span>
                    <span className="sm:hidden font-mono">{item.short}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Frozen section tabs on mobile/tablet so Pháp thoại, Dòng thiền, etc. never disappear on scroll */}
        {viewMode !== "admin" && (
          <nav
            aria-label="Section tabs"
            className="border-t border-[var(--border-subtle)]/80 bg-[var(--bg-header)] xl:hidden"
          >
            <div className="mx-auto flex max-w-[1240px] items-center gap-1 overflow-x-auto px-3 sm:px-6 no-scrollbar">
              {navItems.map((item) => {
                const isActive = isNavActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => onNavigateSection(item.id)}
                    className={`relative inline-flex min-h-[42px] items-center gap-1.5 px-3 text-[14px] whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? "font-semibold text-[var(--accent)]"
                        : "font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.count !== undefined && (
                      <span className="font-mono text-[11px] tabular-nums text-[var(--accent)]">
                        ({item.count})
                      </span>
                    )}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 bottom-0 h-[2px] bg-[var(--accent)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
