import { Heart, NotebookPen } from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import {
  formatDiscourseNumberLabel,
  UNKNOWN_SAYADAW_KEY,
} from "../shared/catalog";
import { sortDiscourses } from "../utils/archiveFilters";
import { getDiscourseDisplayTitle } from "../utils/discourseTitle";
import { AudioLangButton } from "./AudioLangButton";

interface PracticeGuideListProps {
  dict: UiDictionary;
  locale: SiteLocale;
  guides: DiscourseRecord[];
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  isAudioPlaying: boolean;
  /** Set when the visitor came from a lineage or teacher. */
  isFiltered: boolean;
  onClearFilters: () => void;
  onOpenGuide: (guide: DiscourseRecord) => void;
  onPlayAudio: (guide: DiscourseRecord, lang: LanguageKey) => void;
  favoriteIds?: ReadonlySet<string>;
  noteIds?: ReadonlySet<string>;
  onToggleFavorite?: (recordId: string) => void;
}

const LANG_KEYS: LanguageKey[] = ["burm", "eng", "viet"];

const langShortLabel = (lang: LanguageKey) =>
  lang === "burm" ? "MY" : lang === "eng" ? "EN" : "VI";

/** The practice guides: few enough to show whole, with every language one press away. */
export function PracticeGuideList({
  dict,
  locale,
  guides,
  transcriptCache,
  activeAudioId,
  isAudioPlaying,
  isFiltered,
  onClearFilters,
  onOpenGuide,
  onPlayAudio,
  favoriteIds,
  noteIds,
  onToggleFavorite,
}: PracticeGuideListProps) {
  return (
    <section
      id="practice-guides-section"
      className="bg-[var(--bg-canvas)] py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pb-6">
          <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[38px]">
            {dict.navTips}
          </h1>
          <span className="text-sm tabular-nums text-[var(--text-muted)]">
            {guides.length} {dict.practiceGuidesUnit}
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={onClearFilters}
              className="min-h-[40px] text-sm font-medium text-[var(--accent)] underline-offset-4 hover:underline"
            >
              {dict.clearFilters}
            </button>
          )}
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {guides.length === 0 ? (
            <div className="px-4 py-16 text-center text-sm text-[var(--text-muted)]">
              {isFiltered ? dict.emptySearch : dict.practiceEmptyCatalog}
            </div>
          ) : (
            sortDiscourses(guides, "recommended", undefined, locale).map((guide) => {
              const tr = transcriptCache[guide.id];
              const { primary, secondary } = getDiscourseDisplayTitle(
                guide,
                tr,
                locale
              );
              const availableScripts = LANG_KEYS.filter((l) =>
                Boolean(guide.textFiles[l])
              ).map(langShortLabel);

              const availableAudioLangs = LANG_KEYS.filter((l) =>
                Boolean(guide.audioFiles[l])
              );

              const previewText =
                locale === "vi"
                  ? tr?.previews.viet || tr?.previews.eng || tr?.previews.burm
                  : locale === "my"
                    ? tr?.previews.burm || tr?.previews.eng || tr?.previews.viet
                    : tr?.previews.eng ||
                      tr?.previews.viet ||
                      tr?.previews.burm;

              const isPlayingAny = LANG_KEYS.some(
                (l) => activeAudioId === `${guide.id}:${l}`
              );
              const displayDate = 
                locale === "vi"
                  ? guide.dateDisplayViet
                  : locale === "my"
                    ? guide.dateDisplayMy
                    : guide.dateDisplayEng;

              return (
                <article
                  key={guide.id}
                  className={`group flex flex-col gap-4 py-6 transition-colors duration-150 sm:py-7 lg:flex-row lg:items-center lg:justify-between ${
                    isPlayingAny
                      ? "-mx-4 rounded-xl bg-[var(--accent-soft)]/70 px-4 sm:-mx-5 sm:px-5"
                      : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenGuide(guide)}
                    className="flex min-w-0 flex-1 items-start gap-4 text-left sm:gap-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
                  >
                    <span className="mt-1.5 font-mono text-xs font-medium tabular-nums text-[var(--text-muted)] shrink-0">
                      {formatDiscourseNumberLabel(guide.number) || "—"}
                    </span>

                    <div className="min-w-0">
                      <h3 className="font-serif text-[21px] font-medium leading-[1.35] text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)] sm:text-[23px]">
                        {primary}
                      </h3>
                      {secondary && secondary !== primary && (
                        <p className="mt-1 font-serif text-[14.5px] italic text-[var(--text-secondary)]">
                          {secondary}
                        </p>
                      )}

                      {previewText && (
                        <p className="mt-2.5 line-clamp-2 max-w-[66ch] text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                          {previewText}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                        <span className="font-medium text-[var(--text-secondary)]">
                          {guide.sayadaw === UNKNOWN_SAYADAW_KEY
                            ? dict.unknownSayadaw
                            : guide.sayadaw}
                        </span>
                        {guide.lineage &&
                          guide.lineage !== guide.sayadaw && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{guide.lineage}</span>
                            </>
                          )}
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
                        {tr && tr.rows.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {tr.rows.length} {dict.segmentsUnit}
                            </span>
                          </>
                        )}
                        {noteIds?.has(guide.id) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                              <NotebookPen
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>{dict.personalNoteHasNote}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Calm Audio Controls + Favorite */}
                  <div className="flex flex-wrap items-center gap-2 pl-9 sm:pl-11 lg:pl-0 shrink-0">
                    {availableAudioLangs.map((lang) => {
                      const isActive =
                        activeAudioId === `${guide.id}:${lang}`;
                      return (
                        <AudioLangButton
                          key={lang}
                          dict={dict}
                          lang={lang}
                          audio={guide.audioFiles[lang]!}
                          title={primary}
                          isActive={isActive}
                          isPlaying={isAudioPlaying}
                          onPress={() =>
                            onPlayAudio(guide, lang)
                          }
                        />
                      );
                    })}

                    {onToggleFavorite && (
                      <button
                        type="button"
                        aria-pressed={Boolean(favoriteIds?.has(guide.id))}
                        aria-label={
                          favoriteIds?.has(guide.id)
                            ? `${dict.favoriteRemove}: ${primary}`
                            : `${dict.favoriteAdd}: ${primary}`
                        }
                        title={
                          favoriteIds?.has(guide.id)
                            ? dict.favoriteRemove
                            : dict.favoriteAdd
                        }
                        onClick={() => onToggleFavorite(guide.id)}
                        className={`inline-flex min-h-[40px] w-10 items-center justify-center rounded-lg border transition-colors ${
                          favoriteIds?.has(guide.id)
                            ? "border-rose-200 bg-rose-50 text-rose-600"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-rose-200 hover:text-rose-600"
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            favoriteIds?.has(guide.id)
                              ? "fill-rose-500 text-rose-600"
                              : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
