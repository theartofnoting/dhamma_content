import { Play, Search } from "lucide-react";
import type { UiDictionary } from "../data/i18n";
import { formatTimecode } from "../data/lectures";
import { resolvePublicUrl } from "../services/catalogClient";

const MYANMAR_MONASTERY_HERO_IMAGE =
  "/assets/aistudio/939705623_122154095427110394_7672531894338171166_n_83643bd7.jpg";

export interface ContinueListeningItem {
  title: string;
  seconds: number;
  duration: number;
}

interface HeroSectionProps {
  dict: UiDictionary;
  totalDiscourses: number;
  totalAudioFiles: number;
  totalLineages: number;
  totalEvents: number;
  quickQuery: string;
  onChangeQuickQuery: (val: string) => void;
  onSearchDiscourses: () => void;
  onJumpToLineage: () => void;
  continueItem: ContinueListeningItem | null;
  onContinueListening: () => void;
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
  onSearchDiscourses,
  onJumpToLineage,
  continueItem,
  onContinueListening,
  onJumpToSchedule,
}: HeroSectionProps) {
  return (
    <section className="bg-gradient-to-b from-[var(--bg-surface)] via-[var(--bg-canvas)] to-[var(--bg-canvas)]">
      <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-8">
        <h1 className="sr-only">{dict.heroTitle}</h1>

        {/* Contained, Proportionally Framed Myanmar Theravāda Monastery Pathway */}
        <figure>
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <img
              src={resolvePublicUrl(MYANMAR_MONASTERY_HERO_IMAGE)}
              alt={dict.heroImageCaption}
              referrerPolicy="no-referrer"
              className="aspect-[16/9] max-h-[440px] w-full object-cover object-[center_48%]"
            />
          </div>
          <figcaption className="mt-3 text-center font-serif text-xs italic text-[var(--text-muted)] sm:text-left">
            {dict.heroImageCaption}
          </figcaption>
        </figure>

        {/* Centered Subtitle, Unified Search Bar & Quiet Inline Archive Summary */}
        <div className="mx-auto mt-8 max-w-[780px] text-center sm:mt-10">
          <p className="mx-auto max-w-[610px] text-[15px] leading-[1.75] text-[var(--text-secondary)] sm:text-base">
            {dict.heroSubtitle}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchDiscourses();
            }}
            className="mx-auto mt-6 max-w-[680px]"
          >
            <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1.5 transition-colors focus-within:border-[var(--accent)] sm:flex-row sm:items-center sm:gap-0 sm:p-1">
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
                className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center rounded-lg bg-[var(--accent-fill)] px-4 py-2 text-sm font-medium text-[var(--on-accent)] transition-colors duration-150 hover:bg-[var(--accent-fill-hover)] whitespace-nowrap sm:min-h-[40px] sm:w-auto"
              >
                {dict.heroBrowseDiscourses}
              </button>
            </div>
          </form>

          {continueItem && (
            <button
              type="button"
              onClick={onContinueListening}
              className="mx-auto mt-3 flex min-h-[52px] w-full max-w-[680px] items-center gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-left transition-colors hover:border-[var(--accent)]"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-fill)] text-[var(--on-accent)]">
                <Play
                  className="h-4 w-4 translate-x-[1px]"
                  aria-hidden="true"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-[var(--text-secondary)]">
                  {dict.continueListening}
                </span>
                <span className="block truncate text-sm font-medium text-[var(--text-primary)]">
                  {continueItem.title}
                </span>
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                {formatTimecode(continueItem.seconds)} /{" "}
                {formatTimecode(continueItem.duration)}
              </span>
            </button>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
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
          </div>
        </div>
      </div>
    </section>
  );
}
