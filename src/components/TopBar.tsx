import { Loader2, Volume2 } from "lucide-react";
import type { UiDictionary } from "../data/i18n";

export type AppSection = "archive" | "reader" | "code-blocks" | "studio";

interface TopBarProps {
  dict: UiDictionary;
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onListenActive: () => void;
  isGeneratingActive: boolean;
}

export function TopBar({
  dict,
  activeSection,
  onSelectSection,
  onListenActive,
  isGeneratingActive,
}: TopBarProps) {
  const navItems: { id: AppSection; label: string }[] = [
    { id: "archive", label: dict.navDiscourses },
    { id: "reader", label: dict.navReader },
    { id: "code-blocks", label: dict.navCodeBlocks },
    { id: "studio", label: dict.navStudio },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E0D8] bg-[#F8F7F4]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection("archive")}
          className="font-serif text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D3B]"
        >
          {dict.brand}
        </button>

        {/* Zone 2: Clean single-line localized navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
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

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onListenActive}
            disabled={isGeneratingActive}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#173D2E] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B]"
          >
            {isGeneratingActive ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isGeneratingActive ? dict.ctaSynthesizing : dict.ctaListen}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#E4E0D8]/70 px-5 py-2 text-xs font-medium"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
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
