import { ArrowDown, Calendar, Search } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import { resolvePublicUrl } from "../services/catalogClient";

interface HeroSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  totalDiscourses: number;
  totalAudioFiles: number;
  totalLineages: number;
  totalEvents: number;
  quickQuery: string;
  onChangeQuickQuery: (val: string) => void;
  onJumpToDiscourses: () => void;
  onJumpToSchedule: () => void;
  onChangeLocale: (locale: SiteLocale) => void;
}

const LOCALE_BUTTONS: { id: SiteLocale; label: string }[] = [
  { id: "vi", label: "Tiếng Việt" },
  { id: "en", label: "English" },
  { id: "my", label: "မြန်မာ" },
];

export function HeroSection({
  dict,
  locale,
  totalDiscourses,
  totalAudioFiles,
  totalLineages,
  totalEvents,
  quickQuery,
  onChangeQuickQuery,
  onJumpToDiscourses,
  onJumpToSchedule,
  onChangeLocale,
}: HeroSectionProps) {
  const heroImageUrl = resolvePublicUrl(
    "/assets/images/hero_monastery_library_1795114132971.jpg"
  );

  return (
    <section className="border-b border-[#E5DFD3] bg-[#FBF9F5]">
      <div className="mx-auto max-w-[1320px] px-5 py-10 sm:px-8 lg:py-12">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium tracking-wider uppercase text-[#78716C]">
                {dict.heroKicker}
              </p>
              <div className="flex items-center gap-1.5 text-xs">
                {LOCALE_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => onChangeLocale(btn.id)}
                    className={`rounded-md px-2 py-1 transition-colors whitespace-nowrap ${
                      locale === btn.id
                        ? "bg-[#EFEAE0] font-semibold text-[#1E4D3B]"
                        : "text-[#78716C] hover:text-[#1C1917]"
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-[#1C1917] sm:text-5xl">
              {dict.heroTitle}
            </h1>

            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#57534E]">
              {dict.heroSubtitle}
            </p>

            {/* Instant Search Bar for Casual Browsers */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onJumpToDiscourses();
              }}
              className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => onChangeQuickQuery(e.target.value)}
                  placeholder={dict.searchPlaceholder}
                  aria-label={dict.searchPlaceholder}
                  className="w-full rounded-lg border border-[#D6CEBE] bg-white py-2.5 pl-10 pr-4 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#173D2E] whitespace-nowrap"
                >
                  <span>{dict.heroBrowseDiscourses}</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onJumpToSchedule}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F4EFE6] whitespace-nowrap"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
                  <span>{dict.heroViewSchedule}</span>
                </button>
              </div>
            </form>

            {/* Quiet Archival Stats Line */}
            <dl className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-[#E5DFD3] pt-5 text-xs text-[#57534E]">
              <div className="flex items-baseline gap-1.5">
                <dt className="font-mono text-base font-medium tabular-nums text-[#1C1917]">
                  {totalDiscourses}
                </dt>
                <dd>{dict.discoursesUnit}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="font-mono text-base font-medium tabular-nums text-[#1C1917]">
                  {totalAudioFiles}
                </dt>
                <dd>{dict.audioReadyUnit}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="font-mono text-base font-medium tabular-nums text-[#1C1917]">
                  {totalLineages}
                </dt>
                <dd>{dict.lineagesUnit}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="font-mono text-base font-medium tabular-nums text-[#1C1917]">
                  {totalEvents}
                </dt>
                <dd>{dict.activitiesUnit}</dd>
              </div>
            </dl>
          </div>

          {/* Right Restored Monastery Editorial Image */}
          <figure className="lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-[#E5DFD3] bg-[#F4EFE6]">
              <img
                src={heroImageUrl}
                alt={dict.heroImageCaption}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <figcaption className="mt-2 font-serif text-xs italic text-[#78716C]">
              {dict.heroImageCaption}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
