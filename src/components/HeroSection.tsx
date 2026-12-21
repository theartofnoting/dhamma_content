import { ArrowUpRight, Compass, Search } from "lucide-react";
import type { UiDictionary } from "../data/i18n";
import { resolvePublicUrl } from "../services/catalogClient";

const MYANMAR_MONASTERY_HERO_IMAGE =
  "/assets/aistudio/939705623_122154095427110394_7672531894338171166_n_83643bd7.jpg";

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
  const archivePillars = [
    {
      id: "discourses",
      count: totalDiscourses,
      label: dict.discoursesUnit,
      onClick: onJumpToDiscourses,
    },
    {
      id: "audio",
      count: totalAudioFiles,
      label: dict.audioReadyUnit,
      onClick: onJumpToDiscourses,
    },
    {
      id: "lineages",
      count: totalLineages,
      label: dict.lineagesUnit,
      onClick: onJumpToLineage,
    },
    {
      id: "events",
      count: totalEvents,
      label: dict.activitiesUnit,
      onClick: onJumpToSchedule,
    },
  ];

  return (
    <section className="bg-[var(--bg-canvas)]">
      {/* Accessible document heading without adding visual clutter above the hero photograph */}
      <h1 className="sr-only">{dict.heroTitle}</h1>

      {/* Full-bleed Architectural Hero Photograph — flush directly under the frozen navigation tabs */}
      <figure className="relative bg-[var(--bg-surface)]">
        <div className="relative overflow-hidden border-b border-[var(--border-subtle)]">
          <img
            src={resolvePublicUrl(MYANMAR_MONASTERY_HERO_IMAGE)}
            alt={dict.heroImageCaption}
            referrerPolicy="no-referrer"
            className="h-[46vh] min-h-[300px] max-h-[540px] w-full object-cover object-[center_48%]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0f1f19]/45 via-[#0f1f19]/10 to-transparent"
          />
        </div>

        {/* Preserved Editorial Caption Bar with delicate warm-gold rule */}
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/65">
          <div className="mx-auto max-w-[1240px] px-4 py-3 sm:px-8">
            <figcaption className="border-l-2 border-[var(--warm-gold)] pl-3 font-serif text-[13px] italic leading-relaxed text-[var(--text-secondary)]">
              {dict.heroImageCaption}
            </figcaption>
          </div>
        </div>
      </figure>

      {/* Refined Asymmetric Sanctuary Band: Search & Subtitle (left) + Architectural Index (right) */}
      <div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-8 sm:py-14">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left: Poetic Editorial Lead + Unified Search Bar */}
          <div className="lg:col-span-7">
            <p className="font-serif text-[18px] leading-[1.7] text-[var(--text-primary)] sm:text-[20px]">
              {dict.heroSubtitle}
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onJumpToDiscourses();
              }}
              className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 flex-col gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1.5 shadow-[0_2px_12px_rgba(20,34,29,0.04)] transition-colors focus-within:border-[var(--accent)] sm:flex-row sm:items-center sm:gap-0 sm:p-1">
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
                className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
              >
                <Compass
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>{dict.navTips}</span>
              </button>
            </form>
          </div>

          {/* Right: Quiet Architectural 2x2 Library Index */}
          <nav
            aria-label="Archive summary"
            className="grid grid-cols-2 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--border-subtle)] gap-px lg:col-span-5"
          >
            {archivePillars.map((pillar) => (
              <button
                key={pillar.id}
                type="button"
                onClick={pillar.onClick}
                className="group flex flex-col justify-between bg-[var(--bg-canvas)] p-5 text-left transition-colors duration-150 hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-serif text-[28px] font-medium leading-none tabular-nums text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)] sm:text-[32px]">
                    {pillar.count}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 text-[var(--text-muted)] opacity-50 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)] group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </div>
                <span className="mt-2.5 text-xs font-medium text-[var(--text-secondary)]">
                  {pillar.label}
                </span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
