import { Compass, Search } from "lucide-react";
import type { UiDictionary } from "../data/i18n";
import { resolvePublicUrl } from "../services/catalogClient";

const MYANMAR_MONASTERY_HERO_IMAGE =
  "/assets/aistudio/939650762_122154095133110394_851284189023134808_n_34067edc.jpg";

interface HeroSectionProps {
  dict: UiDictionary;
  totalDiscourses: number;
  totalAudioFiles: number;
  totalLineages: number;
  totalEvents: number;
  quickQuery: string;
  onChangeQuickQuery: (val: string) => void;
  onJumpToDiscourses: () => void;
  onJumpToLineage: () => void;
  onJumpToPractice: () => void;
  onJumpToSchedule: () => void;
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
  onJumpToLineage,
  onJumpToPractice,
  onJumpToSchedule,
}: HeroSectionProps) {
  return (
    <section className="bg-gradient-to-b from-[var(--bg-surface)] via-[var(--bg-canvas)] to-[var(--bg-canvas)]">
      <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-16">
        {/* Serene Editorial Opening — Polished Sương Trúc, Zero Clutter */}
        <div className="mx-auto max-w-[780px] text-center">
          <h1 className="font-serif text-[32px] font-medium leading-[1.2] tracking-[-0.015em] text-[var(--text-primary)] sm:text-[46px]">
            {dict.heroTitle}
          </h1>

          <p className="mx-auto mt-4 max-w-[610px] text-[15px] leading-[1.75] text-[var(--text-secondary)] sm:text-base">
            {dict.heroSubtitle}
          </p>

          {/* Refined Unified Search Bar + Purposeful Action Controls */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onJumpToDiscourses();
            }}
            className="mx-auto mt-8 flex max-w-[680px] flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 flex-col gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1.5 transition-colors focus-within:border-[var(--accent)] sm:flex-row sm:items-center sm:gap-0 sm:p-1">
              <div className="flex flex-1 items-center">
                <Search
                  className="ml-2.5 h-4 w-4 shrink-0 text-[var(--text-muted)] sm:ml-3"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => onChangeQuickQuery(e.target.value)}
                  placeholder={dict.searchPlaceholder}
                  aria-label={dict.searchPlaceholder}
                  className="min-h-[42px] w-full bg-transparent px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:min-h-[40px]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[var(--accent-hover)] whitespace-nowrap sm:min-h-[40px] sm:w-auto"
              >
                {dict.heroBrowseDiscourses}
              </button>
            </div>

            <button
              type="button"
              onClick={onJumpToPractice}
              className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent-border)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent)] whitespace-nowrap"
            >
              <Compass
                className="h-4 w-4 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>{dict.navTips}</span>
            </button>
          </form>

          {/* Quiet Clickable Inline Archive Summary */}
          <nav
            aria-label="Archive summary"
            className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]"
          >
            <button
              type="button"
              onClick={onJumpToDiscourses}
              className="tabular-nums transition-colors hover:text-[var(--accent)] hover:underline underline-offset-4"
            >
              <strong className="font-medium text-[var(--text-secondary)]">
                {totalDiscourses}
              </strong>{" "}
              {dict.discoursesUnit}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onJumpToDiscourses}
              className="tabular-nums transition-colors hover:text-[var(--accent)] hover:underline underline-offset-4"
            >
              <strong className="font-medium text-[var(--text-secondary)]">
                {totalAudioFiles}
              </strong>{" "}
              {dict.audioReadyUnit}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onJumpToLineage}
              className="tabular-nums transition-colors hover:text-[var(--accent)] hover:underline underline-offset-4"
            >
              <strong className="font-medium text-[var(--text-secondary)]">
                {totalLineages}
              </strong>{" "}
              {dict.lineagesUnit}
            </button>
            {totalEvents > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onJumpToSchedule}
                  className="tabular-nums transition-colors hover:text-[var(--accent)] hover:underline underline-offset-4"
                >
                  <strong className="font-medium text-[var(--text-secondary)]">
                    {totalEvents}
                  </strong>{" "}
                  {dict.activitiesUnit}
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Authentic Myanmar Theravāda Monastery Palm-Lined Lakeside Pathway */}
        <figure className="mt-9 sm:mt-11">
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <img
              src={resolvePublicUrl(MYANMAR_MONASTERY_HERO_IMAGE)}
              alt={dict.heroImageCaption}
              referrerPolicy="no-referrer"
              className="aspect-[16/9] max-h-[440px] w-full object-cover object-[center_68%]"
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
