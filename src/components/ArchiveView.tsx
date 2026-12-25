import { ArrowLeft, Pause, Play, Search, X } from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { DISCOURSES_COPY } from "../data/discoursesCopy";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
} from "../data/lectures";
import { LISTENING_TOPICS, type ListeningTopic } from "../data/listeningTopics";
import { isDatedTeacherNumber, UNKNOWN_SAYADAW_KEY } from "../shared/catalog";
import {
  matchesAvailabilityFilter,
  matchesDiscourseBaseFilters,
  sortDiscourses,
  type AvailabilityFilter,
  type DiscourseSortOption,
} from "../utils/archiveFilters";
import {
  findExcerpt,
  matchTopics,
  pickPlayAllStart,
  pickRowLanguage,
  rankByMatch,
  sortForTopic,
} from "../utils/discourseList";
import { getDiscourseDisplayTitle } from "../utils/discourseTitle";
import { paginateItems } from "../utils/pagination";
import { loadPlaybackMemory } from "../utils/playbackMemory";
import type { ShareOutcome } from "../utils/shareDiscourse";
import { ContinueStrip, type ContinueItem } from "./ContinueStrip";
import { DiscourseFilters } from "./DiscourseFilters";
import { DiscourseRow } from "./DiscourseRow";
import { PaginationBar } from "./PaginationBar";
import { ShareButton } from "./ShareButton";
import { TopicGrid, TopicSuggestions } from "./TopicGrid";

export type { AvailabilityFilter };

interface ArchiveViewProps {
  dict: UiDictionary;
  locale: SiteLocale;
  allDiscourses: DiscourseRecord[];
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  isAudioPlaying: boolean;
  heardIds: ReadonlySet<string>;
  query: string;
  onChangeQuery: (q: string) => void;
  selectedLineage: string;
  onSelectLineage: (lineage: string) => void;
  selectedSayadaw: string;
  onSelectSayadaw: (sayadaw: string) => void;
  selectedTopic: string;
  /** Opens a topic as its own page, or all talks again with "all". */
  onOpenTopic: (topicId: string) => void;
  availabilityFilter: AvailabilityFilter;
  onChangeAvailabilityFilter: (filter: AvailabilityFilter) => void;
  page: number;
  onChangePage: (page: number) => void;
  sortBy: DiscourseSortOption;
  onChangeSortBy: (sort: DiscourseSortOption) => void;
  onClearFilters: () => void;
  searchProgress?: { loaded: number; total: number };
  continueItem: ContinueItem | null;
  onContinueListening: () => void;
  onOpenDiscourse: (discourse: DiscourseRecord) => void;
  onPlayAudio: (
    discourse: DiscourseRecord,
    lang: LanguageKey,
    queueContext?: DiscourseRecord[]
  ) => void;
  favoriteIds?: ReadonlySet<string>;
  noteIds?: ReadonlySet<string>;
  onToggleFavorite?: (recordId: string) => void;
  onShareDiscourse: (discourse: DiscourseRecord) => Promise<ShareOutcome>;
  onShareTeacherPlaylist?: (
    sayadawName: string,
    lineageName?: string
  ) => Promise<ShareOutcome>;
}

const PAGE_SIZE = 30;
const LOCALE_LANG: Record<SiteLocale, LanguageKey> = {
  vi: "viet",
  en: "eng",
  my: "burm",
};
const EXCERPT_LANGS: Record<SiteLocale, LanguageKey[]> = {
  vi: ["viet", "eng", "burm"],
  en: ["eng", "viet", "burm"],
  my: ["burm", "eng", "viet"],
};

export function ArchiveView({
  dict,
  locale,
  allDiscourses,
  transcriptCache,
  activeAudioId,
  isAudioPlaying,
  heardIds,
  query,
  onChangeQuery,
  selectedLineage,
  onSelectLineage,
  selectedSayadaw,
  onSelectSayadaw,
  selectedTopic,
  onOpenTopic,
  availabilityFilter,
  onChangeAvailabilityFilter,
  page,
  onChangePage,
  sortBy,
  onChangeSortBy,
  onClearFilters,
  searchProgress,
  continueItem,
  onContinueListening,
  onOpenDiscourse,
  onPlayAudio,
  favoriteIds,
  noteIds,
  onToggleFavorite,
  onShareDiscourse,
  onShareTeacherPlaylist,
}: ArchiveViewProps) {
  const copy = DISCOURSES_COPY[locale];
  const localeLang = LOCALE_LANG[locale];
  const chosenLang: LanguageKey | null =
    availabilityFilter === "all" || availabilityFilter === "audio"
      ? null
      : availabilityFilter;
  const listTopRef = useRef<HTMLDivElement | null>(null);
  // Typing stays quick while long transcripts are being searched.
  const deferredQuery = useDeferredValue(query);
  const trimmedQuery = deferredQuery.trim();
  const topic = LISTENING_TOPICS.find((t) => t.id === selectedTopic);

  // A new search, filter or order starts again from the first page.
  const fromFirstPage =
    <T,>(change: (value: T) => void) =>
    (value: T) => {
      change(value);
      onChangePage(1);
    };
  const changeQuery = fromFirstPage(onChangeQuery);
  const changeAvailability = fromFirstPage(onChangeAvailabilityFilter);
  const changeSortBy = fromFirstPage(onChangeSortBy);
  const changeLineage = (next: string) => {
    onSelectLineage(next);
    onChangePage(1);
    const stillValid =
      next === "all" ||
      allDiscourses.some(
        (d) => d.lineage === next && d.sayadaw === selectedSayadaw
      );
    if (selectedSayadaw !== "all" && !stillValid) onSelectSayadaw("all");
  };
  const changeSayadaw = (next: string) => {
    // The lineage follows from the teacher, so it must not stay behind once the teacher is cleared.
    onSelectLineage("all");
    onSelectSayadaw(next);
    onChangePage(1);
  };

  const recommended = useMemo(
    () => sortDiscourses(allDiscourses, "recommended", undefined, locale),
    [allDiscourses, locale]
  );
  const talksByTopic = useMemo(
    () =>
      new Map(
        LISTENING_TOPICS.map((t) => [
          t.id,
          sortForTopic(
            recommended.filter((d) => d.topics?.includes(t.id)),
            t.id,
            localeLang
          ),
        ])
      ),
    [localeLang, recommended]
  );

  const shownDiscourses = useMemo(() => {
    const matching = allDiscourses.filter(
      (d) =>
        matchesAvailabilityFilter(d, availabilityFilter) &&
        matchesDiscourseBaseFilters(d, transcriptCache[d.id], {
          query: deferredQuery,
          selectedLineage,
          selectedSayadaw,
          selectedTopic,
        })
    );
    const sorted = sortDiscourses(
      matching,
      sortBy,
      (d) => getDiscourseDisplayTitle(d, transcriptCache[d.id], locale).primary,
      locale
    );
    if (sortBy !== "recommended") return sorted;
    return rankByMatch(
      topic ? sortForTopic(sorted, topic.id, chosenLang ?? localeLang) : sorted,
      deferredQuery,
      transcriptCache
    );
  }, [
    allDiscourses,
    availabilityFilter,
    chosenLang,
    deferredQuery,
    locale,
    localeLang,
    selectedLineage,
    selectedSayadaw,
    selectedTopic,
    sortBy,
    topic,
    transcriptCache,
  ]);

  const pagination = useMemo(
    () => paginateItems(shownDiscourses, page, PAGE_SIZE),
    [page, shownDiscourses]
  );

  // DECISION (ADR-024): the queue spans every page of the list. When it moves on to a talk of the next
  // page, a visitor who was looking at the playing talk is taken along.
  const previousTalkIdRef = useRef<string | null>(null);
  useEffect(() => {
    const talkId = activeAudioId?.slice(0, activeAudioId.lastIndexOf(":")) ?? null;
    const previousId = previousTalkIdRef.current;
    previousTalkIdRef.current = talkId;
    if (!talkId || !previousId || talkId === previousId) return;
    if (!pagination.items.some((d) => d.id === previousId)) return;
    const index = shownDiscourses.findIndex((d) => d.id === talkId);
    const nextPage = Math.floor(index / PAGE_SIZE) + 1;
    if (index >= 0 && nextPage !== pagination.currentPage) onChangePage(nextPage);
    // Only a change of talk moves the page; turning pages by hand must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAudioId]);

  // Places are saved while a talk plays, so they are read again whenever playback starts or stops.
  const playbackMemory = useMemo(
    () => loadPlaybackMemory(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeAudioId, isAudioPlaying]
  );

  const activeInList = shownDiscourses.find((d) =>
    activeAudioId?.startsWith(`${d.id}:`)
  );
  const playList = (records: DiscourseRecord[]) => {
    const active = records.find((d) => activeAudioId?.startsWith(`${d.id}:`));
    if (active) {
      onPlayAudio(
        active,
        activeAudioId!.slice(active.id.length + 1) as LanguageKey,
        records
      );
      return;
    }
    const start = pickPlayAllStart(records, chosenLang, localeLang);
    if (start) onPlayAudio(start.record, start.lang, records);
  };
  const countOfTopic = (target: ListeningTopic) =>
    talksByTopic.get(target.id)?.length ?? 0;
  const playTopic = (target: ListeningTopic) =>
    playList(talksByTopic.get(target.id) ?? []);
  const isTopicPlaying = (target: ListeningTopic) =>
    isAudioPlaying &&
    Boolean(
      talksByTopic
        .get(target.id)
        ?.some((d) => activeAudioId?.startsWith(`${d.id}:`))
    );

  const formatSayadawName = (name: string) =>
    name === UNKNOWN_SAYADAW_KEY ? dict.unknownSayadaw : name;
  const isTeacherPage = selectedSayadaw !== "all";
  const isHome =
    !query.trim() &&
    !topic &&
    !isTeacherPage &&
    selectedLineage === "all" &&
    availabilityFilter === "all" &&
    sortBy === "recommended";
  const heading = topic
    ? topic.label[locale]
    : isTeacherPage
      ? formatSayadawName(selectedSayadaw)
      : selectedLineage !== "all"
        ? selectedLineage
        : copy.title;
  const suggestedTopics = matchTopics(LISTENING_TOPICS, deferredQuery).filter(
    (t) => t.id !== topic?.id && countOfTopic(t) > 0
  );
  const playAllStart = pickPlayAllStart(shownDiscourses, chosenLang, localeLang);
  const playLang = playAllStart?.lang ?? chosenLang ?? localeLang;
  const audioCount = shownDiscourses.filter((d) => d.audioFiles[playLang]).length;
  const heardCount = shownDiscourses.filter((d) => heardIds.has(d.id)).length;
  const isSearchIncomplete =
    Boolean(trimmedQuery) &&
    searchProgress !== undefined &&
    searchProgress.loaded < searchProgress.total;
  const PlayAllIcon = activeInList && isAudioPlaying ? Pause : Play;

  return (
    <section id="discourses-section" className="pb-8 sm:pb-12">
      <div className="border-b border-[var(--band-line)] bg-[var(--band)]">
        <div className="mx-auto max-w-[1040px] px-4 pb-5 pt-7 sm:px-8 sm:pb-8 sm:pt-12">
          {topic && (
            <button
              type="button"
              onClick={() => onOpenTopic("all")}
              className="mb-1 inline-flex min-h-[40px] items-center gap-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{copy.allTopics}</span>
            </button>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-serif text-[30px] font-medium leading-[1.2] text-[var(--text-primary)] sm:text-[42px]">
              {heading}
            </h1>
            {isTeacherPage && onShareTeacherPlaylist && (
              <ShareButton
                dict={dict}
                subject={heading}
                onShare={() =>
                  onShareTeacherPlaylist(
                    selectedSayadaw,
                    selectedLineage !== "all" ? selectedLineage : undefined
                  )
                }
              />
            )}
          </div>

          <div className="relative mt-5 sm:mt-6">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              role="searchbox"
              enterKeyHint="search"
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="h-[52px] w-full rounded-xl border border-[var(--band-line)] bg-[var(--field)] pl-11 pr-12 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => changeQuery("")}
                aria-label={copy.clearSearch}
                className="absolute right-0.5 top-0.5 inline-flex h-[46px] w-[46px] items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <DiscourseFilters
            dict={dict}
            locale={locale}
            allDiscourses={allDiscourses}
            selectedLineage={selectedLineage}
            onSelectLineage={changeLineage}
            selectedSayadaw={selectedSayadaw}
            onSelectSayadaw={changeSayadaw}
            chosenLang={chosenLang}
            onChangeAvailabilityFilter={changeAvailability}
            sortBy={sortBy}
            onChangeSortBy={changeSortBy}
          />
        </div>
      </div>

      <div className="mx-auto max-w-[1040px] px-4 sm:px-8">

        <TopicSuggestions
          locale={locale}
          copy={copy}
          topics={suggestedTopics.slice(0, 2)}
          countOf={countOfTopic}
          isTopicPlaying={isTopicPlaying}
          onPlayTopic={playTopic}
          onOpenTopic={(t) => onOpenTopic(t.id)}
        />

        {allDiscourses.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              disabled={!playAllStart}
              onClick={() => playList(shownDiscourses)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent-fill)] px-5 text-sm font-semibold whitespace-nowrap text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <PlayAllIcon className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>
                {!activeInList
                  ? copy.playAll
                  : isAudioPlaying
                    ? copy.pauseAll
                    : copy.resumeAll}
              </span>
            </button>
            <p role="status" className="min-w-0 flex-1 text-[13px] text-[var(--text-muted)]">
              <span className="block font-medium text-[var(--text-secondary)]">
                {trimmedQuery
                  ? copy.found(shownDiscourses.length)
                  : copy.talks(shownDiscourses.length)}
                {heardCount > 0 &&
                  ` · ${copy.heardCount(heardCount, shownDiscourses.length)}`}
              </span>
              <span className="block">
                {isSearchIncomplete
                  ? `${dict.searchLoading} (${searchProgress.loaded}/${searchProgress.total})`
                  : copy.withAudio(audioCount, copy.languages[playLang])}
              </span>
            </p>
            {!isHome && (
              <button
                type="button"
                onClick={onClearFilters}
                className="min-h-[44px] text-sm font-medium text-[var(--accent)] underline-offset-4 hover:underline"
              >
                {dict.clearFilters}
              </button>
            )}
          </div>
        )}

        {isHome && continueItem && (
          <ContinueStrip
            copy={copy}
            item={continueItem}
            isPlaying={isAudioPlaying && continueItem.trackId === activeAudioId}
            onContinue={onContinueListening}
          />
        )}

        {isHome && (
          <>
            <TopicGrid
              locale={locale}
              copy={copy}
              countOf={countOfTopic}
              isTopicPlaying={isTopicPlaying}
              onPlayTopic={playTopic}
              onOpenTopic={(t) => onOpenTopic(t.id)}
            />
            <h2 className="mt-12 font-serif text-[26px] font-medium text-[var(--text-primary)]">
              {copy.allTalks}
            </h2>
          </>
        )}

        <div ref={listTopRef} className="mt-4 scroll-mt-28">
          {allDiscourses.length === 0 ? (
            <p className="py-16 text-center text-sm text-[var(--text-muted)]">
              {dict.emptyCatalog}
            </p>
          ) : shownDiscourses.length === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--text-muted)]">
              {dict.emptySearch}
            </p>
          ) : (
            <ol className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
              {pagination.items.map((discourse) => {
                const tr = transcriptCache[discourse.id];
                const title = getDiscourseDisplayTitle(discourse, tr, locale).primary;
                const lang = pickRowLanguage(discourse, chosenLang, localeLang);
                const isActive = Boolean(
                  activeAudioId?.startsWith(`${discourse.id}:`)
                );
                const activeLang = isActive
                  ? (activeAudioId!.slice(discourse.id.length + 1) as LanguageKey)
                  : null;
                const date =
                  locale === "vi"
                    ? discourse.dateDisplayViet
                    : locale === "my"
                      ? discourse.dateDisplayMy
                      : discourse.dateDisplayEng;
                return (
                  <DiscourseRow
                    key={discourse.id}
                    dict={dict}
                    copy={copy}
                    discourse={discourse}
                    title={title}
                    excerpt={
                      trimmedQuery
                        ? findExcerpt(tr, trimmedQuery, EXCERPT_LANGS[locale])
                        : null
                    }
                    summary={discourse.summary?.[locale]}
                    facts={[
                      isTeacherPage ? "" : formatSayadawName(discourse.sayadaw),
                      isDatedTeacherNumber(discourse.number) ? "" : date,
                      lang && lang !== localeLang ? copy.languages[lang] : "",
                    ].filter(Boolean)}
                    canPlay={lang !== null}
                    isActive={isActive}
                    isPlaying={isAudioPlaying}
                    isHeard={heardIds.has(discourse.id)}
                    resumeAt={
                      lang ? playbackMemory[`${discourse.id}:${lang}`] : undefined
                    }
                    hasNote={Boolean(noteIds?.has(discourse.id))}
                    isFavorite={Boolean(favoriteIds?.has(discourse.id))}
                    onPlay={() => {
                      const playIn = activeLang ?? lang;
                      if (playIn) onPlayAudio(discourse, playIn, shownDiscourses);
                    }}
                    onOpen={() => onOpenDiscourse(discourse)}
                    onToggleFavorite={
                      onToggleFavorite && (() => onToggleFavorite(discourse.id))
                    }
                    onShare={() => onShareDiscourse(discourse)}
                  />
                );
              })}
            </ol>
          )}
        </div>

        <PaginationBar
          dict={dict}
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          unitLabel={dict.discoursesUnit}
          onPageChange={(nextPage) => {
            onChangePage(nextPage);
            requestAnimationFrame(() =>
              listTopRef.current?.scrollIntoView({ block: "start" })
            );
          }}
        />
      </div>
    </section>
  );
}
