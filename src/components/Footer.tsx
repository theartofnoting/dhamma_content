import { ShieldCheck } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { PublicSectionId } from "../types/archive";

interface FooterProps {
  dict: UiDictionary;
  locale: SiteLocale;
  repoDisplay: string;
  onChangeLocale: (locale: SiteLocale) => void;
  onNavigateSection: (section: PublicSectionId) => void;
  onOpenAdmin: () => void;
}

export function Footer({
  dict,
  locale,
  repoDisplay,
  onChangeLocale,
  onNavigateSection,
  onOpenAdmin,
}: FooterProps) {
  return (
    <footer className="border-t border-[#E5DFD3] bg-[#F4EFE6]/60 pb-24 pt-12">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-8 px-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-lg space-y-2">
          <p className="font-serif text-xl font-semibold text-[#1C1917]">
            {dict.brand}
          </p>
          <p className="text-xs leading-relaxed text-[#57534E]">
            {dict.footerLicense}
            {repoDisplay && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-mono text-[11px]">{repoDisplay}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-[#57534E]">
          <button
            type="button"
            onClick={() => onNavigateSection("discourses")}
            className="hover:text-[#1C1917]"
          >
            {dict.navDiscourses}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("lineage")}
            className="hover:text-[#1C1917]"
          >
            {dict.navLineage}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("tips")}
            className="hover:text-[#1C1917]"
          >
            {dict.navTips}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("events")}
            className="hover:text-[#1C1917]"
          >
            {dict.navEvents}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection("forms")}
            className="hover:text-[#1C1917]"
          >
            {dict.navForms}
          </button>

          <span className="text-[#D6CEBE]" aria-hidden="true">
            |
          </span>

          <div className="inline-flex items-center gap-2">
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
                    ? "font-semibold text-[#1E4D3B]"
                    : "hover:text-[#1C1917]"
                }
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-[#D6CEBE]" aria-hidden="true">
            |
          </span>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1 font-medium text-[#1C1917] hover:text-[#1E4D3B]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#1E4D3B]" />
            <span>{dict.footerAdminLink}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
