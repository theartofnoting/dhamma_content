import { Menu, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { AdminSession, PublicSectionId } from "../types/archive";

interface TopBarProps {
  dict: UiDictionary;
  locale: SiteLocale;
  viewMode: "public" | "reader" | "admin";
  activeSection: PublicSectionId | "admin";
  adminSession: AdminSession;
  hasPendingAdminChanges: boolean;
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
  adminSession,
  hasPendingAdminChanges,
  onChangeLocale,
  onGoHome,
  onNavigateSection,
  onOpenAdmin,
  onLogoutAdmin,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: PublicSectionId; label: string }[] = [
    { id: "discourses", label: dict.navDiscourses },
    { id: "lineage", label: dict.navLineage },
    { id: "tips", label: dict.navTips },
    { id: "events", label: dict.navEvents },
    { id: "forms", label: dict.navForms },
  ];

  const handleSelectNav = (section: PublicSectionId) => {
    setMobileMenuOpen(false);
    onNavigateSection(section);
  };

  const handleBrandClick = () => {
    setMobileMenuOpen(false);
    onGoHome();
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
        {adminSession.isAuthenticated && viewMode !== "admin" && (
          <div className="bg-[var(--accent)] text-white">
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
                  <span className="hidden sm:inline font-mono text-[11px] text-white/85">
                    · Unpublished edits
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="font-medium underline decoration-white/60 underline-offset-4 hover:decoration-white whitespace-nowrap"
                >
                  {dict.adminBannerOpen}
                </button>
                <button
                  type="button"
                  onClick={onLogoutAdmin}
                  className="text-white/80 hover:text-white whitespace-nowrap"
                >
                  {dict.adminBannerLogout}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-8">
          {/* Zone 1: Single-line calm serif brand wordmark -> returns to top of Home */}
          <button
            type="button"
            onClick={handleBrandClick}
            className="font-serif text-xl font-medium tracking-tight text-[var(--text-primary)] transition-colors hover:text-[var(--accent)] sm:text-[22px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            {dict.brand}
          </button>

          {/* Zone 2: Clear, high-contrast 5-link primary navigation (desktop) */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex h-full items-center gap-8"
          >
            {navItems.map((item) => {
              const isActive =
                viewMode === "public" && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => handleSelectNav(item.id)}
                  className={`relative inline-flex h-full items-center text-[15px] whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] ${
                    isActive
                      ? "font-semibold text-[var(--accent)]"
                      : "font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{item.label}</span>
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

          {/* Zone 3: Language Switcher + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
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
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-[var(--bg-canvas)] text-[var(--accent)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="hidden sm:inline">{item.native}</span>
                    <span className="sm:hidden font-mono">{item.short}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label={
                mobileMenuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile menu"
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 shadow-sm lg:hidden"
          >
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {navItems.map((item) => {
                const isActive =
                  viewMode === "public" && activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => handleSelectNav(item.id)}
                    className={`flex min-h-[48px] w-full items-center justify-between px-2 text-left text-base transition-colors ${
                      isActive
                        ? "font-semibold text-[var(--accent)]"
                        : "font-normal text-[var(--text-primary)] hover:text-[var(--accent)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-[var(--accent)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Non-sticky legible section tabs on mobile/tablet (public browse view only) */}
      {viewMode === "public" && (
        <nav
          aria-label="Section tabs"
          className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] lg:hidden"
        >
          <div className="flex items-center gap-1 overflow-x-auto px-3 sm:px-6 no-scrollbar">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => handleSelectNav(item.id)}
                  className={`relative inline-flex min-h-[46px] items-center px-3.5 text-[15px] whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? "font-semibold text-[var(--accent)]"
                      : "font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{item.label}</span>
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
    </>
  );
}
