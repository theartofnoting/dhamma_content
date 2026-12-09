import { ShieldCheck } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { AdminSession, PublicSectionId } from "../types/archive";

interface TopBarProps {
  dict: UiDictionary;
  locale: SiteLocale;
  activeSection: PublicSectionId | "admin";
  adminSession: AdminSession;
  hasPendingAdminChanges: boolean;
  onChangeLocale: (locale: SiteLocale) => void;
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
  activeSection,
  adminSession,
  hasPendingAdminChanges,
  onChangeLocale,
  onNavigateSection,
  onOpenAdmin,
  onLogoutAdmin,
}: TopBarProps) {
  const navItems: { id: PublicSectionId; label: string }[] = [
    { id: "discourses", label: dict.navDiscourses },
    { id: "lineage", label: dict.navLineage },
    { id: "tips", label: dict.navTips },
    { id: "events", label: dict.navEvents },
    { id: "forms", label: dict.navForms },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DFD3] bg-[#FBF9F5]/95 backdrop-blur-sm">
      {adminSession.isAuthenticated && (
        <div className="border-b border-[#E5DFD3] bg-[#1E4D3B] text-white">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-2 text-xs sm:px-8">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {dict.adminBannerSignedIn}
                {adminSession.user?.login && (
                  <>
                    :{" "}
                    <span className="font-mono">
                      @{adminSession.user.login}
                    </span>
                  </>
                )}
              </span>
              {hasPendingAdminChanges && (
                <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px]">
                  Unpublished edits
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="underline decoration-white/60 underline-offset-4 hover:decoration-white"
              >
                {dict.adminBannerOpen}
              </button>
              <button
                type="button"
                onClick={onLogoutAdmin}
                className="text-white/80 hover:text-white"
              >
                {dict.adminBannerLogout}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-6 px-5 sm:px-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigateSection("discourses")}
          className="font-serif text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D3B]"
        >
          {dict.brand}
        </button>

        {/* Zone 2: Clean 5-link primary navigation */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateSection(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D3B] ${
                  isActive
                    ? "text-[#1C1917]"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#1E4D3B]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Explicit Trilingual Website Switcher (Tiếng Việt / English / မြန်မာ) */}
        <div
          role="group"
          aria-label="Website language"
          className="inline-flex items-center rounded-lg border border-[#E5DFD3] bg-[#F4EFE6] p-0.5 shrink-0"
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
                    ? "bg-[#1E4D3B] text-white"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <span className="hidden sm:inline">{item.native}</span>
                <span className="sm:hidden font-mono">{item.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile horizontal navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex lg:hidden items-center gap-5 overflow-x-auto border-t border-[#E5DFD3]/80 px-5 py-2.5 text-xs font-medium"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateSection(item.id)}
              className={`whitespace-nowrap shrink-0 py-0.5 transition-colors ${
                isActive
                  ? "text-[#1E4D3B] font-semibold"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
