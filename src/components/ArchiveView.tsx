import {
  ArrowUpDown,
  BookOpen,
  Check,
  Heart,
  NotebookPen,
  Play,
  Search,
  Share2,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  formatFileSize,
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
} from "../data/lectures";
import {
  formatDiscourseNumberLabel,
  isDatedTeacherNumber,
  UNKNOWN_SAYADAW_KEY,
} from "../shared/catalog";
import {
  matchesAvailabilityFilter,
  matchesDiscourseBaseFilters,
  sortDiscourses,
  type AvailabilityFilter,
  type DiscourseSortOption,
} from "../utils/archiveFilters";
import { paginateItems } from "../utils/pagination";
import type { ShareOutcome } from "../utils/shareDiscourse";
import { PaginationBar } from "./PaginationBar";

export type { AvailabilityFilter };

interface ArchiveViewProps {
  dict: UiDictionary;
  locale: SiteLocale;
  allDiscourses: DiscourseRecord[];
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  isRefreshing: boolean;
  query: string;
  onChangeQuery: (q: string) => void;
  selectedLineage: string;
  onSelectLineage: (lineage: string) => void;
  selectedSayadaw: string;
  onSelectSayadaw: (sayadaw: string) => void;
  selectedTopic: string;
  onSelectTopic: (topic: string) => void;
  availabilityFilter: AvailabilityFilter;
  onChangeAvailabilityFilter: (filter: AvailabilityFilter) => void;
  onRefresh: () => void;
  onOpenDiscourse: (discourse: DiscourseRecord) => void;
  onPlayAudio: (
    discourse: DiscourseRecord,
    lang: LanguageKey,
    queueContext?: DiscourseRecord[]
  ) => void;
  favoriteIds?: ReadonlySet<string>;
  noteIds?: ReadonlySet<string>;
  onToggleFavorite?: (recordId: string) => void;
  onShareDiscourse?: (discourse: DiscourseRecord) => Promise<ShareOutcome>;
  onShareTeacherPlaylist?: (
    sayadawName: string,
    lineageName?: string
  ) => Promise<ShareOutcome>;
  sectionId?: string;
  heading?: string;
  subtitle?: string;
  unitLabel?: string;
  emptyCatalogLabel?: string;
  pageSize?: number;
  isStandalonePage?: boolean;
}

const LANG_KEYS: LanguageKey[] = ["burm", "eng", "viet"];

export function getDiscourseDisplayTitle(
  discourse: DiscourseRecord,
  transcripts: LoadedTranscripts | undefined,
  locale: SiteLocale
): { primary: string; secondary: string } {
  const titleViet = discourse.customTitle?.vi || transcripts?.titles.viet;
  const titleEng = discourse.customTitle?.en || transcripts?.titles.eng;
  const titleBurm = discourse.customTitle?.my || transcripts?.titles.burm;

  const fallback =
    discourse.number && !isDatedTeacherNumber(discourse.number)
      ? `${discourse.number}. ${discourse.slugTitle}`
      : discourse.slugTitle;

  if (locale === "vi") {
    return {
      primary: titleViet || titleEng || titleBurm || fallback,
      secondary: titleEng && titleEng !== titleViet ? titleEng : titleBurm || "",
    };
  }
  if (locale === "my") {
    return {
      primary: titleBurm || titleEng || titleViet || fallback,
      secondary: titleEng || titleViet || "",
    };
  }
  return {
    primary: titleEng || titleViet || titleBurm || fallback,
    secondary: titleViet && titleViet !== titleEng ? titleViet : titleBurm || "",
  };
}

export function ArchiveView({
  dict,
  locale,
  allDiscourses,
  transcriptCache,
  activeAudioId,
  isRefreshing,
  query,
  onChangeQuery,
  selectedLineage,
  onSelectLineage,
  selectedSayadaw,
  onSelectSayadaw,
  selectedTopic,
  onSelectTopic,
  availabilityFilter,
  onChangeAvailabilityFilter,
  onOpenDiscourse,
  onPlayAudio,
  favoriteIds,
  noteIds,
  onToggleFavorite,
  onShareDiscourse,
  onShareTeacherPlaylist,
  sectionId = "discourses-section",
  heading,
  subtitle,
  unitLabel,
  emptyCatalogLabel,
  pageSize = 10,
  isStandalonePage = false,
}: ArchiveViewProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState<DiscourseSortOption>("number-asc");
  const [shareFeedback, setShareFeedback] = useState<{
    id: string;
    outcome: "shared" | "copied";
  } | null>(null);
  const listTopRef = useRef<HTMLDivElement | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const showShareFeedback = (id: string, outcome: "shared" | "copied") => {
    if (shareTimerRef.current) {
      window.clearTimeout(shareTimerRef.current);
    }
    setShareFeedback({ id, outcome });
    shareTimerRef.current = window.setTimeout(() => {
      setShareFeedback(null);
    }, 2200);
  };

  const handleShareClick = async (discourse: DiscourseRecord) => {
    if (!onShareDiscourse) return;
    const outcome = await onShareDiscourse(discourse);
    if (outcome === "failed") return;
    showShareFeedback(discourse.id, outcome);
  };

  const handleShareTeacherClick = async () => {
    if (!onShareTeacherPlaylist || selectedSayadaw === "all") return;
    const outcome = await onShareTeacherPlaylist(
      selectedSayadaw,
      selectedLineage !== "all" ? selectedLineage : undefined
    );
    if (outcome === "failed") return;
    showShareFeedback("__teacher_playlist__", outcome);
  };
  const availableLineages = useMemo(
    () =>
      Array.from(
        new Set(allDiscourses.map((d) => d.lineage).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [allDiscourses]
  );

  const availableSayadaws = useMemo(() => {
    const scoped =
      selectedLineage === "all"
        ? allDiscourses
        : allDiscourses.filter((d) => d.lineage === selectedLineage);
    return Array.from(
      new Set(scoped.map((d) => d.sayadaw).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));
  }, [allDiscourses, selectedLineage]);

  const baseMatchedDiscourses = useMemo(
    () =>
      allDiscourses.filter((d) =>
        matchesDiscourseBaseFilters(d, transcriptCache[d.id], {
          query,
          selectedLineage,
          selectedSayadaw,
          selectedTopic,
        })
      ),
    [
      allDiscourses,
      query,
      selectedLineage,
      selectedSayadaw,
      selectedTopic,
      transcriptCache,
    ]
  );

  const filteredDiscourses = useMemo(
    () =>
      baseMatchedDiscourses.filter((d) =>
        matchesAvailabilityFilter(d, availabilityFilter)
      ),
    [availabilityFilter, baseMatchedDiscourses]
  );

  const sortedDiscourses = useMemo(
    () =>
      sortDiscourses(
        filteredDiscourses,
        sortBy,
        (d) => getDiscourseDisplayTitle(d, transcriptCache[d.id], locale).primary,
        locale
      ),
    [filteredDiscourses, locale, sortBy, transcriptCache]
  );

  const continuousPlayTarget = useMemo(() => {
    const preferredOrder: LanguageKey[] =
      availabilityFilter === "viet"
        ? ["viet", "eng", "burm"]
        : availabilityFilter === "eng"
          ? ["eng", "viet", "burm"]
          : availabilityFilter === "burm"
            ? ["burm", "eng", "viet"]
            : locale === "vi"
              ? ["viet", "eng", "burm"]
              : locale === "my"
                ? ["burm", "eng", "viet"]
                : ["eng", "viet", "burm"];
    let playableCount = 0;
    let first: { discourse: DiscourseRecord; lang: LanguageKey } | null = null;
    for (const d of sortedDiscourses) {
      const lang = preferredOrder.find((l) => Boolean(d.audioFiles[l]));
      if (lang) {
        playableCount++;
        if (!first) {
          first = { discourse: d, lang };
        }
      }
    }
    return playableCount >= 2 && first ? { ...first, playableCount } : null;
  }, [availabilityFilter, locale, sortedDiscourses]);

  // Reset to page 1 whenever search, filters, or sort order change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    query,
    selectedLineage,
    selectedSayadaw,
    selectedTopic,
    availabilityFilter,
    sortBy,
  ]);

  const pagination = useMemo(
    () => paginateItems(sortedDiscourses, currentPage, pageSize),
    [currentPage, pageSize, sortedDiscourses]
  );

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    requestAnimationFrame(() => {
      listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const clearAllFilters = () => {
    onChangeQuery("");
    onSelectLineage("all");
    onSelectSayadaw("all");
    onSelectTopic("all");
    onChangeAvailabilityFilter("all");
    setSortBy("number-asc");
  };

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

  const isTeacherPlaylistView = !heading && selectedSayadaw !== "all";
  const effectiveHeading =
    heading ??
    (isTeacherPlaylistView ? formatSayadawName(selectedSayadaw) : dict.navDiscourses);
  const effectiveSubtitle =
    subtitle ??
    (isTeacherPlaylistView &&
    selectedLineage !== "all" &&
    selectedLineage !== selectedSayadaw
      ? `${dict.navDiscourses} · ${selectedLineage}`
      : isTeacherPlaylistView
        ? dict.navDiscourses
        : undefined);
  const effectiveUnitLabel = unitLabel ?? dict.discoursesUnit;
  const effectiveEmptyCatalog = emptyCatalogLabel ?? dict.emptyCatalog;

  return (
    <section
      id={sectionId}
      className={`${
        isStandalonePage ? "py-10 sm:py-14" : "border-t border-[var(--border-subtle)] py-14 sm:py-16"
      } bg-[var(--bg-canvas)]`}
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        {/* Clean Natural-Case Section Header — No All-Caps Eyebrows */}
        <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {isStandalonePage ? (
                <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[38px]">
                  {effectiveHeading}
                </h1>
              ) : (
                <h2 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]">
                  {effectiveHeading}
                </h2>
              )}
              <span className="text-sm tabular-nums text-[var(--text-muted)]">
                {filteredDiscourses.length} / {allDiscourses.length}{" "}
                {effectiveUnitLabel}
              </span>
            </div>
            {effectiveSubtitle && (
              <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                {effectiveSubtitle}
              </p>
            )}
          </div>

          {(allDiscourses.length > 1 ||
            continuousPlayTarget ||
            (isTeacherPlaylistView && onShareTeacherPlaylist)) && (
            <div className="flex flex-wrap items-center gap-2">
              {allDiscourses.length > 1 && (
                <div className="relative">
                  <ArrowUpDown
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <select
                    aria-label={dict.sortLabel}
                    title={dict.sortLabel}
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as DiscourseSortOption)
                    }
                    className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pl-8 pr-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="number-asc">{dict.sortNumberAsc}</option>
                    <option value="number-desc">{dict.sortNumberDesc}</option>
                    <option value="date-desc">{dict.sortDateDesc}</option>
                    <option value="date-asc">{dict.sortDateAsc}</option>
                    <option value="title-asc">{dict.sortTitleAsc}</option>
                  </select>
                </div>
              )}
              {isTeacherPlaylistView && onShareTeacherPlaylist && (
                <button
                  type="button"
                  onClick={() => void handleShareTeacherClick()}
                  aria-label={`${dict.shareButton}: ${effectiveHeading}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                >
                  {shareFeedback?.id === "__teacher_playlist__" ? (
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
                    <>
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{dict.shareButton}</span>
                    </>
                  )}
                </button>
              )}
              {continuousPlayTarget && (
                <button
                  type="button"
                  onClick={() =>
                    onPlayAudio(
                      continuousPlayTarget.discourse,
                      continuousPlayTarget.lang,
                      sortedDiscourses
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{dict.playFilteredContinuous}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Unified Single-Row Discovery Bar: Search + Lineage, Sayadaw, Language */}
        <div className="border-b border-[var(--border-subtle)] pb-5">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-0 md:divide-x md:divide-[var(--border-subtle)] md:rounded-xl md:border md:border-[var(--border-subtle)] md:bg-[var(--bg-canvas)] md:transition-colors md:focus-within:border-[var(--accent)]">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => onChangeQuery(e.target.value)}
                placeholder={dict.searchPlaceholder}
                aria-label={dict.searchPlaceholder}
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 py-2 pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent)] focus:bg-[var(--bg-canvas)] focus:outline-none md:rounded-none md:border-0 md:bg-transparent md:focus:bg-transparent"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 md:flex md:shrink-0 md:items-center md:gap-0 md:divide-x md:divide-[var(--border-subtle)]">
              <select
                aria-label={dict.lineageLabel}
                value={selectedLineage}
                onChange={(e) => {
                  const nextLineage = e.target.value;
                  onSelectLineage(nextLineage);
                  if (nextLineage !== "all" && selectedSayadaw !== "all") {
                    const stillValid = allDiscourses.some(
                      (d) =>
                        d.lineage === nextLineage &&
                        d.sayadaw === selectedSayadaw
                    );
                    if (!stillValid) onSelectSayadaw("all");
                  }
                }}
                className="min-h-[40px] w-full truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none sm:text-[13px] md:min-h-[42px] md:w-[152px] md:rounded-none md:border-0 md:bg-transparent md:px-3 lg:w-[184px]"
              >
                <option value="all">{dict.filterAllLineages}</option>
                {availableLineages.map((lin) => (
                  <option key={lin} value={lin}>
                    {lin}
                  </option>
                ))}
              </select>

              <select
                aria-label={dict.sayadawLabel}
                value={selectedSayadaw}
                onChange={(e) => onSelectSayadaw(e.target.value)}
                className="min-h-[40px] w-full truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none sm:text-[13px] md:min-h-[42px] md:w-[140px] md:rounded-none md:border-0 md:bg-transparent md:px-3 lg:w-[168px]"
              >
                <option value="all">{dict.filterAllSayadaws}</option>
                {availableSayadaws.map((s) => (
                  <option key={s} value={s}>
                    {formatSayadawName(s)}
                  </option>
                ))}
              </select>

              <select
                aria-label={dict.filterAllLanguages}
                value={
                  availabilityFilter === "viet" ||
                  availabilityFilter === "eng" ||
                  availabilityFilter === "burm"
                    ? availabilityFilter
                    : "all"
                }
                onChange={(e) =>
                  onChangeAvailabilityFilter(
                    e.target.value as AvailabilityFilter
                  )
                }
                className="min-h-[40px] w-full truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none sm:text-[13px] md:min-h-[42px] md:w-[126px] md:rounded-none md:border-0 md:bg-transparent md:px-3 lg:w-[144px]"
              >
                <option value="all">{dict.filterAllLanguages}</option>
                <option value="viet">{dict.langViet}</option>
                <option value="eng">{dict.langEng}</option>
                <option value="burm">{dict.langBurm}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Open, Airy Editorial Reading List (No Heavy Card Box!) */}
        <div ref={listTopRef} className="scroll-mt-24 divide-y divide-[var(--border-subtle)]">
          {allDiscourses.length === 0 ? (
            <div className="px-4 py-16 text-center text-sm text-[var(--text-muted)]">
              {effectiveEmptyCatalog}
            </div>
          ) : filteredDiscourses.length === 0 ? (
            <div className="px-4 py-16 text-center">
              <p className="text-sm text-[var(--text-muted)]">
                {dict.emptySearch}
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
              >
                {dict.clearFilters}
              </button>
            </div>
          ) : (
            pagination.items.map((discourse) => {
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

              const previewText =
                locale === "vi"
                  ? tr?.previews.viet || tr?.previews.eng || tr?.previews.burm
                  : locale === "my"
                    ? tr?.previews.burm || tr?.previews.eng || tr?.previews.viet
                    : tr?.previews.eng || tr?.previews.viet || tr?.previews.burm;

              const isPlayingAny = LANG_KEYS.some(
                (l) => activeAudioId === `${discourse.id}:${l}`
              );
              const displayDate = formatDiscourseDate(discourse);

              return (
                <article
                  key={discourse.id}
                  className={`group flex flex-col gap-4 py-6 transition-colors duration-150 sm:py-7 lg:flex-row lg:items-center lg:justify-between ${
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
                      {formatDiscourseNumberLabel(discourse.number) || "—"}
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
                          {formatSayadawName(discourse.sayadaw)}
                        </span>
                        {discourse.lineage &&
                          discourse.lineage !== discourse.sayadaw && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{discourse.lineage}</span>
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
                        {noteIds?.has(discourse.id) && (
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

                  {/* Calm Audio Controls + Open Reader + Favorite + Share */}
                  <div className="flex flex-wrap items-center gap-2 pl-9 sm:pl-11 lg:pl-0 shrink-0">
                    {availableAudioLangs.map((lang) => {
                      const audio = discourse.audioFiles[lang]!;
                      const trackKey = `${discourse.id}:${lang}`;
                      const isPlayingThis = activeAudioId === trackKey;

                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() =>
                            onPlayAudio(discourse, lang, sortedDiscourses)
                          }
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
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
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
            })
          )}
        </div>

        <PaginationBar
          dict={dict}
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          unitLabel={effectiveUnitLabel}
          onPageChange={handlePageChange}
        />
      </div>
    </section>
  );
}
