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
  onChangeLocale?: (locale: SiteLocale) => void;
}

export function HeroSection({
  dict,
  totalDiscourses,
  totalAudioFiles,
  totalLineages,
  totalEvents,
  quickQuery,
  onChangeQuickQuery,
  onJumpToDiscourses,
  onJumpToSchedule,
}: HeroSectionProps) {
  const heroImageUrl = resolvePublicUrl(
    "/assets/images/hero_monastery_library_1795114132971.jpg"
  );

  return (
    <section className="border-b border-[#E5DFD3] bg-[#FBF9F5]">
      <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8 sm:py-10 lg:py-12">
        <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#78716C]">
              {dict.heroKicker}
            </p>

            <h1 className="mt-3 font-serif text-3xl font-semibold leading-[1.12] tracking-tight text-[#1C1917] sm:text-5xl">
              {dict.heroTitle}
            </h1>

            <p className="mt-3.5 max-w-2xl text-[15px] leading-relaxed text-[#57534E]">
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
                  className="min-h-[44px] w-full rounded-lg border border-[#D6CEBE] bg-white py-2.5 pl-10 pr-4 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E] whitespace-nowrap"
                >
                  <span>{dict.heroBrowseDiscourses}</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onJumpToSchedule}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F4EFE6] whitespace-nowrap"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
                  <span>{dict.heroViewSchedule}</span>
                </button>
              </div>
            </form>

            {/* Quiet Archival Stats Line */}
            <dl className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#E5DFD3] pt-5 text-xs text-[#57534E]">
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
                referrerPolicy="no-referrer"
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
