import { ArrowDown, Calendar, Search } from "lucide-react";
import heroSanctuaryImg from "../assets/images/hero_daylight_sanctuary_1796797165498.jpg";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { SiteThemeId } from "../data/themes";
import { ThemeSwitcher } from "./ThemeSwitcher";

interface HeroSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  theme: SiteThemeId;
  onChangeTheme: (theme: SiteThemeId) => void;
  totalDiscourses: number;
  totalAudioFiles: number;
  totalLineages: number;
  totalEvents: number;
  quickQuery: string;
  onChangeQuickQuery: (val: string) => void;
  onJumpToDiscourses: () => void;
  onJumpToSchedule: () => void;
}

export function HeroSection({
  dict,
  locale,
  theme,
  onChangeTheme,
  totalDiscourses,
  totalAudioFiles,
  totalLineages,
  totalEvents,
  quickQuery,
  onChangeQuickQuery,
  onJumpToDiscourses,
  onJumpToSchedule,
}: HeroSectionProps) {
  return (
    <section className="bg-gradient-to-b from-[var(--bg-surface)] via-[var(--bg-canvas)] to-[var(--bg-canvas)] transition-colors duration-300">
      <div className="mx-auto max-w-[1240px] px-4 pb-10 pt-9 sm:px-8 sm:pb-14 sm:pt-14">
        {/* Open, Centered Serene Literary Opening — Zero Eyebrows, Generous Whitespace */}
        <div className="mx-auto max-w-[760px] text-center">
          <h1 className="font-serif text-[32px] font-medium leading-[1.2] tracking-[-0.015em] text-[var(--text-primary)] sm:text-[46px]">
            {dict.heroTitle}
          </h1>

          <p className="mx-auto mt-4 max-w-[600px] text-[15px] leading-[1.75] text-[var(--text-secondary)] sm:text-base">
            {dict.heroSubtitle}
          </p>

          {/* Clean, Uncluttered Search & Quiet Secondary Action */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onJumpToDiscourses();
            }}
            className="mx-auto mt-7 flex max-w-[640px] flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => onChangeQuickQuery(e.target.value)}
                placeholder={dict.searchPlaceholder}
                aria-label={dict.searchPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2.5 pl-11 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-center gap-2 shrink-0">
              <button
                type="submit"
                className="inline-flex min-h-[48px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
              >
                <span>{dict.heroBrowseDiscourses}</span>
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onJumpToSchedule}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap"
              >
                <Calendar
                  className="h-3.5 w-3.5 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>{dict.heroViewSchedule}</span>
              </button>
            </div>
          </form>

          {/* Quiet Inline Archive Summary */}
          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
            <span className="tabular-nums">
              <strong className="font-medium text-[var(--text-secondary)]">
                {totalDiscourses}
              </strong>{" "}
              {dict.discoursesUnit}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="font-medium text-[var(--text-secondary)]">
                {totalAudioFiles}
              </strong>{" "}
              {dict.audioReadyUnit}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="font-medium text-[var(--text-secondary)]">
                {totalLineages}
              </strong>{" "}
              {dict.lineagesUnit}
            </span>
            {totalEvents > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <strong className="font-medium text-[var(--text-secondary)]">
                    {totalEvents}
                  </strong>{" "}
                  {dict.activitiesUnit}
                </span>
              </>
            )}
          </p>

          {/* 3 Live Luminous Daylight Template Samples — Immediately Visible Above the Fold */}
          <div className="mt-5 flex justify-center">
            <ThemeSwitcher
              locale={locale}
              theme={theme}
              onChangeTheme={onChangeTheme}
              compact
            />
          </div>
        </div>

        {/* Bright Sunlit Daylight Sanctuary Visual */}
        <figure className="mt-7 sm:mt-9">
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <img
              src={heroSanctuaryImg}
              alt={dict.heroImageCaption}
              className="aspect-[16/9] max-h-[420px] w-full object-cover object-center"
            />
          </div>
          <figcaption className="mt-3 text-center font-serif text-xs italic text-[var(--text-muted)] sm:text-left">
            {dict.heroImageCaption}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
