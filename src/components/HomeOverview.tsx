import {
  ArrowRight,
  BookOpen,
  Check,
  Heart,
  Play,
  Share2,
  Volume2,
} from "lucide-react";
import { useRef, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  formatFileSize,
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
} from "../data/lectures";
import { UNKNOWN_SAYADAW_KEY } from "../shared/catalog";
import type { PublicSectionId } from "../types/archive";
import type { ShareOutcome } from "../utils/shareDiscourse";
import { getDiscourseDisplayTitle } from "./ArchiveView";
import { HeroSection } from "./HeroSection";

interface HomeOverviewProps {
  dict: UiDictionary;
  locale: SiteLocale;
  allDiscourses: DiscourseRecord[];
  totalAudioFiles: number;
  totalLineages: number;
  totalEvents: number;
  favoriteIds?: ReadonlySet<string>;
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  quickQuery: string;
  onChangeQuickQuery: (q: string) => void;
  onNavigateSection: (section: PublicSectionId) => void;
  onOpenDiscourse: (discourse: DiscourseRecord) => void;
  onPlayAudio: (discourse: DiscourseRecord, lang: LanguageKey) => void;
  onToggleFavorite?: (recordId: string) => void;
  onShareDiscourse?: (discourse: DiscourseRecord) => Promise<ShareOutcome>;
}

const LANG_KEYS: LanguageKey[] = ["burm", "eng", "viet"];

export function HomeOverview({
  dict,
  locale,
  allDiscourses,
  totalAudioFiles,
  totalLineages,
  totalEvents,
  favoriteIds,
  transcriptCache,
  activeAudioId,
  quickQuery,
  onChangeQuickQuery,
  onNavigateSection,
  onOpenDiscourse,
  onPlayAudio,
  onToggleFavorite,
  onShareDiscourse,
}: HomeOverviewProps) {
  const [shareFeedback, setShareFeedback] = useState<{
    id: string;
    outcome: "shared" | "copied";
  } | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const handleShareClick = async (discourse: DiscourseRecord) => {
    if (!onShareDiscourse) return;
    const outcome = await onShareDiscourse(discourse);
    if (outcome === "failed") return;
    if (shareTimerRef.current) {
      window.clearTimeout(shareTimerRef.current);
    }
    setShareFeedback({ id: discourse.id, outcome });
    shareTimerRef.current = window.setTimeout(() => {
      setShareFeedback(null);
    }, 2200);
  };

  const latestDiscourses = allDiscourses.slice(0, 4);

  const langShortLabel = (lang: LanguageKey) =>
    lang === "burm" ? "MY" : lang === "eng" ? "EN" : "VI";

  const langFullLabel = (lang: LanguageKey) =>
    lang === "burm"
      ? dict.langBurm
      : lang === "eng"
        ? dict.langEng
        : dict.langViet;

  const formatSayadawName = (name: string) =>
    name === UNKNOWN_SAYADAW_KEY ? dict.unknownSayadaw : name;

  const formatDiscourseDate = (d: DiscourseRecord) =>
    locale === "vi"
      ? d.dateDisplayViet
      : locale === "my"
        ? d.dateDisplayMy
        : d.dateDisplayEng;

  return (
    <>
      <HeroSection
        dict={dict}
        totalDiscourses={allDiscourses.length}
        totalAudioFiles={totalAudioFiles}
        totalLineages={totalLineages}
        totalEvents={totalEvents}
        quickQuery={quickQuery}
        onChangeQuickQuery={onChangeQuickQuery}
        onJumpToDiscourses={() => onNavigateSection("discourses")}
        onJumpToLineage={() => onNavigateSection("lineage")}
        onJumpToPractice={() => onNavigateSection("tips")}
        onJumpToSchedule={() => onNavigateSection("utilities")}
      />

      {/* Latest Discourses Preview (3-4 items) with direct CTA to full Discourses page */}
      {latestDiscourses.length > 0 && (
        <section
          aria-labelledby="home-latest-heading"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 py-14 sm:py-16"
        >
          <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
            <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2
                  id="home-latest-heading"
                  className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[34px]"
                >
                  {dict.homeLatestTitle}
                </h2>
                <span className="text-sm tabular-nums text-[var(--text-muted)]">
                  {allDiscourses.length} {dict.discoursesUnit}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onNavigateSection("discourses")}
                className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg border border-[var(--accent-border)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-white whitespace-nowrap sm:self-auto"
              >
                <span>{dict.homeViewAllDiscourses}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {latestDiscourses.map((discourse) => {
                const tr = transcriptCache[discourse.id];
                const { primary, secondary } = getDiscourseDisplayTitle(
                  discourse,
                  tr,
                  locale
                );
                const availableScripts = LANG_KEYS.filter((l) =>
                  Boolean(discourse.textFiles[l])
                ).map(langShortLabel);
                const availableAudioLangs = LANG_KEYS.filter((l) =>
                  Boolean(discourse.audioFiles[l])
                );
                const displayDate = formatDiscourseDate(discourse);
                const isPlayingAny = LANG_KEYS.some(
                  (l) => activeAudioId === `${discourse.id}:${l}`
                );

                return (
                  <article
                    key={discourse.id}
                    className={`group flex flex-col gap-4 py-6 transition-colors duration-150 lg:flex-row lg:items-center lg:justify-between ${
                      isPlayingAny
                        ? "-mx-4 rounded-xl bg-[var(--accent-soft)]/70 px-4 sm:-mx-5 sm:px-5"
                        : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDiscourse(discourse)}
                      className="flex min-w-0 flex-1 items-start gap-4 text-left sm:gap-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
                    >
                      <span className="mt-1.5 font-mono text-xs font-medium tabular-nums text-[var(--text-muted)] shrink-0">
                        {discourse.number || "—"}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-serif text-[20px] font-medium leading-[1.35] text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)] sm:text-[22px]">
                          {primary}
                        </h3>
                        {secondary && secondary !== primary && (
                          <p className="mt-1 font-serif text-sm italic text-[var(--text-secondary)]">
                            {secondary}
                          </p>
                        )}
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                          <span className="font-medium text-[var(--text-secondary)]">
                            {formatSayadawName(discourse.sayadaw)}
                          </span>
                          {displayDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{displayDate}</span>
                            </>
                          )}
                          {availableScripts.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[11px]">
                                {availableScripts.join(" · ")}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-2 pl-9 sm:pl-11 lg:pl-0 shrink-0">
                      {availableAudioLangs.map((lang) => {
                        const audio = discourse.audioFiles[lang]!;
                        const trackKey = `${discourse.id}:${lang}`;
                        const isPlayingThis = activeAudioId === trackKey;

                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => onPlayAudio(discourse, lang)}
                            title={`${langFullLabel(lang)}${audio.size > 0 ? ` (${formatFileSize(audio.size)})` : ""}`}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              isPlayingThis
                                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            }`}
                          >
                            {isPlayingThis ? (
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Play
                                className="h-3.5 w-3.5 text-[var(--accent)]"
                                aria-hidden="true"
                              />
                            )}
                            <span>{langShortLabel(lang)}</span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => onOpenDiscourse(discourse)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                      >
                        <BookOpen
                          className="h-3.5 w-3.5 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                        <span>{dict.readAndListen}</span>
                      </button>

                      {onToggleFavorite && (
                        <button
                          type="button"
                          aria-pressed={Boolean(favoriteIds?.has(discourse.id))}
                          aria-label={
                            favoriteIds?.has(discourse.id)
                              ? `${dict.favoriteRemove}: ${primary}`
                              : `${dict.favoriteAdd}: ${primary}`
                          }
                          title={
                            favoriteIds?.has(discourse.id)
                              ? dict.favoriteRemove
                              : dict.favoriteAdd
                          }
                          onClick={() => onToggleFavorite(discourse.id)}
                          className={`inline-flex min-h-[38px] w-[38px] items-center justify-center rounded-lg border transition-colors ${
                            favoriteIds?.has(discourse.id)
                              ? "border-rose-200 bg-rose-50 text-rose-600"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-rose-200 hover:text-rose-600"
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              favoriteIds?.has(discourse.id)
                                ? "fill-rose-500 text-rose-600"
                                : ""
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      )}

                      {onShareDiscourse && (
                        <button
                          type="button"
                          onClick={() => void handleShareClick(discourse)}
                          aria-label={`${dict.shareButton}: ${primary}`}
                          title={dict.shareButton}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                        >
                          {shareFeedback?.id === discourse.id ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-[var(--accent)]"
                                aria-hidden="true"
                              />
                              <span className="text-[var(--accent)]">
                                {shareFeedback.outcome === "shared"
                                  ? dict.shareShared
                                  : dict.shareCopied}
                              </span>
                            </>
                          ) : (
                            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
