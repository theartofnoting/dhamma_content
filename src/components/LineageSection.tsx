import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  Share2,
  Volume2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import lineageBodhiSkyImg from "../assets/images/lineage_bodhi_sky_1796803542077.jpg";
import lineageLotusMinimalImg from "../assets/images/lineage_lotus_minimal_1796803541643.jpg";
import lineageStupaMistImg from "../assets/images/lineage_stupa_mist_1796803545097.jpg";
import theravadaAlmsBowlImg from "../assets/images/theravada_alms_bowl_1796801786785.jpg";
import theravadaBodhiMorningImg from "../assets/images/theravada_bodhi_morning_1796801786519.jpg";
import theravadaForestWalkwayImg from "../assets/images/theravada_forest_walkway_1796801784899.jpg";
import theravadaPaliStudyImg from "../assets/images/theravada_pali_study_1796801788149.jpg";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import { resolvePublicUrl } from "../services/catalogClient";
import {
  buildTeacherUrlSlug,
  formatDiscourseNumberLabel,
  UNKNOWN_SAYADAW_KEY,
} from "../shared/catalog";
import { matchesTaxonomyFilter } from "../shared/taxonomy";
import {
  pickLocalizedText,
  type ActivityEvent,
  type GoogleFormTab,
  type LineageProfile,
  type SayadawProfile,
} from "../types/archive";
import { isSafeHttpUrl } from "../utils/helpers";
import {
  assignLineagePortraits,
  resolveLineageCardAction,
  type LineageArtworkKey,
} from "../utils/lineageHelpers";
import type { ShareOutcome } from "../utils/shareDiscourse";
import { getDiscourseDisplayTitle } from "./ArchiveView";

interface LineageSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  allDiscourses: DiscourseRecord[];
  allPracticeGuides?: DiscourseRecord[];
  events?: ActivityEvent[];
  formTabs?: GoogleFormTab[];
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  onOpenDiscourse: (d: DiscourseRecord) => void;
  onPlayAudio: (d: DiscourseRecord, lang: LanguageKey) => void;
  onFilterBySayadaw: (lineageName: string, sayadawName: string) => void;
  onShareTeacherPlaylist?: (
    sayadawName: string,
    lineageName?: string
  ) => Promise<ShareOutcome>;
  onFilterPracticeBySayadaw?: (lineageName: string, sayadawName: string) => void;
  onFilterEventsByLineage?: (lineageId: string, sayadawId: string) => void;
  onFilterFormsByLineage?: (lineageId: string, sayadawId: string) => void;
}

const DAYLIGHT_LINEAGE_ARTWORK: Record<LineageArtworkKey, string> = {
  "bodhi-sky": lineageBodhiSkyImg,
  "forest-walkway": theravadaForestWalkwayImg,
  "stupa-mist": lineageStupaMistImg,
  "lotus-minimal": lineageLotusMinimalImg,
  "alms-bowl": theravadaAlmsBowlImg,
  "pali-study": theravadaPaliStudyImg,
  "bodhi-morning": theravadaBodhiMorningImg,
};

function buildFullSayadawTitle(
  sayadaw: SayadawProfile,
  unknownLabel: string
): string {
  const displayName =
    sayadaw.name === UNKNOWN_SAYADAW_KEY ? unknownLabel : sayadaw.name;
  const hon = (sayadaw.honorific || "").trim();
  if (!hon || sayadaw.name === UNKNOWN_SAYADAW_KEY) {
    return displayName;
  }
  const honWords = hon.split(/\s+/);
  const nameWords = displayName.trim().split(/\s+/);
  const lastHon = honWords[honWords.length - 1]?.toLowerCase();
  const firstName = nameWords[0]?.toLowerCase();
  if (lastHon && firstName && lastHon === firstName) {
    return `${honWords.slice(0, -1).join(" ")} ${displayName}`.trim();
  }
  if (displayName.toLowerCase().startsWith(hon.toLowerCase())) {
    return displayName;
  }
  return `${hon} ${displayName}`;
}

export function LineageSection({
  dict,
  locale,
  lineages,
  sayadaws,
  allDiscourses,
  allPracticeGuides = [],
  events = [],
  formTabs = [],
  transcriptCache,
  activeAudioId,
  onOpenDiscourse,
  onPlayAudio,
  onFilterBySayadaw,
  onShareTeacherPlaylist,
  onFilterPracticeBySayadaw,
  onFilterEventsByLineage,
  onFilterFormsByLineage,
}: LineageSectionProps) {
  const [selectedSayadawId, setSelectedSayadawId] = useState<string | null>(
    null
  );
  const [shareFeedback, setShareFeedback] = useState<{
    id: string;
    outcome: "shared" | "copied";
  } | null>(null);
  const [scrollPos, setScrollPos] = useState(0);
  const [maxScroll, setMaxScroll] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const spotlightRef = useRef<HTMLElement | null>(null);
  const shareTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const handleShareSayadaw = async (
    sayadawId: string,
    sayadawName: string,
    lineageName: string
  ) => {
    if (!onShareTeacherPlaylist) return;
    const outcome = await onShareTeacherPlaylist(sayadawName, lineageName);
    if (outcome === "failed") return;
    if (shareTimerRef.current) {
      window.clearTimeout(shareTimerRef.current);
    }
    setShareFeedback({ id: sayadawId, outcome });
    shareTimerRef.current = window.setTimeout(() => {
      setShareFeedback(null);
    }, 2200);
  };

  // Merge configured lineages with any additional lineages auto-discovered from catalog
  const mergedLineages = useMemo(() => {
    const map = new Map<string, LineageProfile>();
    for (const l of lineages) {
      map.set(l.name.toLowerCase(), l);
    }
    for (const d of allDiscourses) {
      if (!d.lineage) continue;
      const key = d.lineage.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: `auto-${key.replace(/\s+/g, "-")}`,
          name: d.lineage,
          description: {},
          coverImage: "",
        });
      }
    }
    return Array.from(map.values());
  }, [allDiscourses, lineages]);

  // Merge configured Sayadaws with any auto-discovered speakers and prioritize teachers with content
  const visibleEntries = useMemo(() => {
    const baseList: Array<SayadawProfile & { lineageName: string }> =
      sayadaws.map((s) => {
        const lin = mergedLineages.find((l) => l.id === s.lineageId);
        return { ...s, lineageName: lin?.name || "" };
      });

    const existingKey = new Set(
      baseList.map(
        (s) => `${s.lineageName.toLowerCase()}::${s.name.toLowerCase()}`
      )
    );

    for (const d of allDiscourses) {
      const key = `${d.lineage.toLowerCase()}::${d.sayadaw.toLowerCase()}`;
      if (!existingKey.has(key)) {
        existingKey.add(key);
        const matchedLineage = mergedLineages.find(
          (l) => l.name.toLowerCase() === d.lineage.toLowerCase()
        );
        baseList.push({
          id: `auto-sayadaw-${key.replace(/[^a-z0-9]+/g, "-")}`,
          lineageId: matchedLineage?.id || "auto",
          lineageName: d.lineage,
          name: d.sayadaw,
          honorific: d.sayadaw === UNKNOWN_SAYADAW_KEY ? "" : dict.sayadawLabel,
          monastery: d.lineage,
          bio: {},
          portraitImage: matchedLineage?.coverImage || "",
          books: [],
        });
      }
    }

    const portraitMap = assignLineagePortraits(
      baseList,
      DAYLIGHT_LINEAGE_ARTWORK,
      resolvePublicUrl
    );

    const enriched = baseList.map((sayadaw, originalIdx) => {
      const matchedDiscourses = allDiscourses.filter(
        (d) =>
          d.sayadaw.toLowerCase() === sayadaw.name.toLowerCase() &&
          (!sayadaw.lineageName ||
            d.lineage.toLowerCase() === sayadaw.lineageName.toLowerCase())
      );
      const matchedPracticeGuides = allPracticeGuides.filter(
        (g) =>
          g.sayadaw.toLowerCase() === sayadaw.name.toLowerCase() &&
          (!sayadaw.lineageName ||
            g.lineage.toLowerCase() === sayadaw.lineageName.toLowerCase())
      );
      const matchedEvents = events.filter((ev) =>
        matchesTaxonomyFilter({
          itemLineageId: ev.lineageId,
          itemSayadawId: ev.sayadawId,
          itemSayadawName: ev.teacher,
          selectedLineageId: sayadaw.lineageId || "all",
          selectedSayadawId: sayadaw.id,
          lineages,
          sayadaws,
        })
      );
      const matchedForms = formTabs.filter((ft) =>
        matchesTaxonomyFilter({
          itemLineageId: ft.lineageId,
          itemSayadawId: ft.sayadawId,
          selectedLineageId: sayadaw.lineageId || "all",
          selectedSayadawId: sayadaw.id,
          lineages,
          sayadaws,
        })
      );
      const audioCount = matchedDiscourses.reduce(
        (sum, d) =>
          sum +
          (["viet", "eng", "burm"] as LanguageKey[]).filter((l) =>
            Boolean(d.audioFiles[l])
          ).length,
        0
      );

      return {
        sayadaw,
        originalIdx,
        fullTitle: buildFullSayadawTitle(sayadaw, dict.unknownSayadaw),
        portrait:
          portraitMap.get(sayadaw.id) ?? DAYLIGHT_LINEAGE_ARTWORK["bodhi-sky"],
        matchedDiscourses,
        matchedPracticeGuides,
        matchedEvents,
        matchedForms,
        audioCount,
      };
    });

    return enriched.sort((a, b) => {
      const scoreA =
        a.matchedDiscourses.length * 10 +
        a.sayadaw.books.length * 5 +
        a.matchedPracticeGuides.length * 3;
      const scoreB =
        b.matchedDiscourses.length * 10 +
        b.sayadaw.books.length * 5 +
        b.matchedPracticeGuides.length * 3;
      if (scoreA !== scoreB) return scoreB - scoreA;
      return a.originalIdx - b.originalIdx;
    });
  }, [
    allDiscourses,
    allPracticeGuides,
    dict.sayadawLabel,
    dict.unknownSayadaw,
    events,
    formTabs,
    lineages,
    mergedLineages,
    sayadaws,
  ]);

  const activeEntry = useMemo(() => {
    if (visibleEntries.length === 0) return null;
    if (selectedSayadawId) {
      const found = visibleEntries.find(
        (e) => e.sayadaw.id === selectedSayadawId
      );
      if (found) return found;
    }
    return visibleEntries[0];
  }, [selectedSayadawId, visibleEntries]);

  const syncScrollMetrics = useCallback(() => {
    const el = sliderRef.current;
    if (!el) return;
    const max = Math.max(0, Math.round(el.scrollWidth - el.clientWidth));
    setMaxScroll(max);
    setScrollPos(Math.min(max, Math.round(el.scrollLeft)));
  }, []);

  useEffect(() => {
    syncScrollMetrics();
    const timer = window.setTimeout(syncScrollMetrics, 120);
    window.addEventListener("resize", syncScrollMetrics);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", syncScrollMetrics);
    };
  }, [syncScrollMetrics, visibleEntries.length]);

  const scrollSliderBy = (direction: -1 | 1) => {
    const el = sliderRef.current;
    if (!el) return;
    const step = Math.max(250, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const handleRangeChange = (nextLeft: number) => {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollLeft = nextLeft;
    setScrollPos(nextLeft);
  };

  // Mouse click-and-drag support on the horizontal card gallery
  const handleTrackPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = sliderRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };
  };

  const handleTrackPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = sliderRef.current;
    if (!drag.active || !el) return;
    const dx = e.clientX - drag.startX;
    if (!drag.didDrag && Math.abs(dx) > 6) {
      drag.didDrag = true;
      setIsDragging(true);
      try {
        el.setPointerCapture(drag.pointerId);
      } catch {
        // Ignore capture failure in non-supporting environments
      }
    }
    if (drag.didDrag) {
      el.scrollLeft = drag.startScrollLeft - dx;
      syncScrollMetrics();
    }
  };

  const handleTrackPointerEnd = () => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    const el = sliderRef.current;
    if (el && drag.didDrag) {
      try {
        el.releasePointerCapture(drag.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    drag.active = false;
    setIsDragging(false);
    // Keep didDrag true for the current click tick, then reset
    window.setTimeout(() => {
      dragStateRef.current.didDrag = false;
    }, 0);
  };

  const preferredLangOrder: LanguageKey[] =
    locale === "vi"
      ? ["viet", "eng", "burm"]
      : locale === "my"
        ? ["burm", "eng", "viet"]
        : ["eng", "viet", "burm"];

  const activeTeacherHref = activeEntry
    ? resolvePublicUrl(
        `/teacher/${buildTeacherUrlSlug(activeEntry.sayadaw.name)}`
      )
    : "";

  const handleTeacherLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    lineageName: string,
    sayadawName: string
  ) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onFilterBySayadaw(lineageName, sayadawName);
  };

  const formatCardSummary = (entry: (typeof visibleEntries)[number]) => {
    const parts: string[] = [];
    if (entry.matchedDiscourses.length > 0) {
      parts.push(`${entry.matchedDiscourses.length} ${dict.discoursesUnit}`);
    }
    if (entry.audioCount > 0) {
      parts.push(`${entry.audioCount} ${dict.audioReadyUnit}`);
    }
    if (entry.sayadaw.books.length > 0) {
      parts.push(
        `${entry.sayadaw.books.length} ${dict.booksLabel.toLowerCase()}`
      );
    }
    return parts.length > 0 ? parts.join(" · ") : dict.lineageComingSoon;
  };

  const canScrollLeft = scrollPos > 6;
  const canScrollRight = maxScroll - scrollPos > 6;

  return (
    <section
      id="lineage-section"
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        {/* Clean, Uncluttered Header — No Redundant Lineage Tab Row */}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[38px]">
            {dict.navLineage}
          </h1>
          <span className="text-sm tabular-nums text-[var(--text-muted)]">
            {mergedLineages.length} {dict.lineagesUnit} ·{" "}
            {visibleEntries.length} {dict.sayadawLabel}
          </span>
        </div>

        {/* Horizontal Slanted Editorial Card Slider (Pure CSS + Drag + Interactive Slider Bar) */}
        <div className="relative mt-2">
          <div
            ref={sliderRef}
            onScroll={syncScrollMetrics}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={handleTrackPointerEnd}
            onPointerCancel={handleTrackPointerEnd}
            className={`flex gap-5 overflow-x-auto px-1 py-8 no-scrollbar select-none ${
              isDragging
                ? "cursor-grabbing"
                : "cursor-grab snap-x snap-mandatory scroll-smooth"
            }`}
          >
            {visibleEntries.map((entry) => {
              const isSelected = activeEntry?.sayadaw.id === entry.sayadaw.id;
              const summaryLine = formatCardSummary(entry);
              const hasContent =
                entry.matchedDiscourses.length > 0 ||
                entry.sayadaw.books.length > 0;
              const cardAction = resolveLineageCardAction({
                discourseCount: entry.matchedDiscourses.length,
                practiceGuideCount: entry.matchedPracticeGuides.length,
                hasPracticeHandler: Boolean(onFilterPracticeBySayadaw),
              });
              const teacherHref = resolvePublicUrl(
                `/teacher/${buildTeacherUrlSlug(entry.sayadaw.name)}`
              );

              const cardInner = (
                <div
                  className={`relative h-[304px] w-full origin-center skew-y-[5deg] overflow-hidden rounded-[22px] bg-[var(--bg-surface)] transition-all duration-300 ease-out sm:h-[332px] ${
                    isSelected
                      ? "-translate-y-2 ring-2 ring-[var(--accent)] ring-offset-4 ring-offset-[var(--bg-canvas)] shadow-[0_22px_38px_-18px_rgba(20,34,29,0.34)]"
                      : "shadow-[0_12px_26px_-16px_rgba(20,34,29,0.22)] group-hover:-translate-y-1 group-hover:shadow-[0_18px_32px_-16px_rgba(20,34,29,0.28)]"
                  }`}
                >
                  <img
                    src={entry.portrait}
                    alt={entry.fullTitle}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-full w-full -skew-y-[5deg] scale-[1.18] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.22]"
                  />

                  {/* Deep editorial bottom scrim for WCAG AA contrast */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1d18]/92 via-[#0d1d18]/38 to-transparent"
                  />

                  {/* Upright Counter-Skewed Card Typography */}
                  <div className="absolute inset-x-0 bottom-0 -skew-y-[5deg] px-5 pb-7 pt-10">
                    <p className="line-clamp-1 text-[11px] font-medium tracking-wide text-white/80">
                      {entry.sayadaw.lineageName || dict.lineageLabel}
                    </p>
                    <h2 className="mt-1 line-clamp-2 font-serif text-[20px] font-medium leading-[1.25] text-white">
                      {entry.fullTitle}
                    </h2>
                    <p
                      className={`mt-2 flex items-center justify-between gap-2 text-xs tabular-nums ${
                        hasContent ? "text-white/90" : "text-white/65"
                      }`}
                    >
                      <span className="truncate">{summaryLine}</span>
                      {cardAction !== "scroll-spotlight" && (
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-white/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
                          aria-hidden="true"
                        />
                      )}
                    </p>
                  </div>
                </div>
              );

              if (cardAction === "open-teacher") {
                return (
                  <a
                    key={entry.sayadaw.id}
                    href={teacherHref}
                    draggable={false}
                    onMouseEnter={() => setSelectedSayadawId(entry.sayadaw.id)}
                    onFocus={() => setSelectedSayadawId(entry.sayadaw.id)}
                    onClick={(event) => {
                      if (dragStateRef.current.didDrag) {
                        event.preventDefault();
                        return;
                      }
                      handleTeacherLinkClick(
                        event,
                        entry.sayadaw.lineageName,
                        entry.sayadaw.name
                      );
                    }}
                    className="group relative block w-[216px] shrink-0 snap-start text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] sm:w-[236px] lg:w-[244px]"
                  >
                    {cardInner}
                  </a>
                );
              }

              return (
                <button
                  key={entry.sayadaw.id}
                  type="button"
                  onMouseEnter={() => setSelectedSayadawId(entry.sayadaw.id)}
                  onFocus={() => setSelectedSayadawId(entry.sayadaw.id)}
                  onClick={() => {
                    if (dragStateRef.current.didDrag) return;
                    setSelectedSayadawId(entry.sayadaw.id);
                    if (
                      cardAction === "open-practice" &&
                      onFilterPracticeBySayadaw
                    ) {
                      onFilterPracticeBySayadaw(
                        entry.sayadaw.lineageName,
                        entry.sayadaw.name
                      );
                      return;
                    }
                    window.requestAnimationFrame(() => {
                      spotlightRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    });
                  }}
                  aria-pressed={isSelected}
                  className="group relative w-[216px] shrink-0 snap-start text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] sm:w-[236px] lg:w-[244px]"
                >
                  {cardInner}
                </button>
              );
            })}
          </div>

          {/* Clear, Prominent Draggable Slider Bar + Bold Prev/Next Buttons */}
          {maxScroll > 0 && (
            <div className="mt-1 flex items-center gap-3 pb-4 sm:gap-4">
              <button
                type="button"
                onClick={() => scrollSliderBy(-1)}
                disabled={!canScrollLeft}
                aria-label={dict.sliderPrev}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-sm transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>

              <input
                type="range"
                min={0}
                max={maxScroll}
                value={scrollPos}
                onChange={(e) => handleRangeChange(Number(e.target.value))}
                aria-label={dict.navLineage}
                className="lineage-slider h-6 flex-1"
              />

              <button
                type="button"
                onClick={() => scrollSliderBy(1)}
                disabled={!canScrollRight}
                aria-label={dict.sliderNext}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-sm transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Focused Spotlight Detail Panel — Only Real, Non-Empty Content */}
        {activeEntry && (
          <article
            ref={spotlightRef}
            className="mt-2 scroll-mt-24 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-6 sm:p-8"
          >
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {activeEntry.sayadaw.lineageName || dict.lineageLabel}
                  {activeEntry.sayadaw.monastery &&
                    activeEntry.sayadaw.monastery !==
                      activeEntry.sayadaw.lineageName && (
                      <> · {activeEntry.sayadaw.monastery}</>
                    )}
                </p>

                <h3 className="mt-1 font-serif text-2xl font-medium text-[var(--text-primary)] sm:text-[28px]">
                  {activeEntry.matchedDiscourses.length > 0 ? (
                    <a
                      href={activeTeacherHref}
                      onClick={(e) =>
                        handleTeacherLinkClick(
                          e,
                          activeEntry.sayadaw.lineageName,
                          activeEntry.sayadaw.name
                        )
                      }
                      className="transition-colors hover:text-[var(--accent)]"
                    >
                      {activeEntry.fullTitle}
                    </a>
                  ) : (
                    activeEntry.fullTitle
                  )}
                </h3>

                {(() => {
                  const bioText = pickLocalizedText(
                    activeEntry.sayadaw.bio,
                    locale
                  );
                  if (!bioText) return null;
                  return (
                    <p className="mt-2.5 text-[14.5px] leading-[1.75] text-[var(--text-secondary)]">
                      {bioText}
                    </p>
                  );
                })()}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeEntry.matchedDiscourses.length > 0 && (
                  <>
                    <a
                      href={activeTeacherHref}
                      onClick={(e) =>
                        handleTeacherLinkClick(
                          e,
                          activeEntry.sayadaw.lineageName,
                          activeEntry.sayadaw.name
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                    >
                      <span>
                        {dict.viewAllBySayadaw} (
                        {activeEntry.matchedDiscourses.length})
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>

                    {onShareTeacherPlaylist && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleShareSayadaw(
                            activeEntry.sayadaw.id,
                            activeEntry.sayadaw.name,
                            activeEntry.sayadaw.lineageName
                          )
                        }
                        aria-label={`${dict.shareButton}: ${activeEntry.fullTitle}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                      >
                        {shareFeedback?.id === activeEntry.sayadaw.id ? (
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
                  </>
                )}

                {activeEntry.matchedPracticeGuides.length > 0 &&
                  onFilterPracticeBySayadaw && (
                    <button
                      type="button"
                      onClick={() =>
                        onFilterPracticeBySayadaw(
                          activeEntry.sayadaw.lineageName,
                          activeEntry.sayadaw.name
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                    >
                      <span>
                        {dict.viewPracticeBySayadaw} (
                        {activeEntry.matchedPracticeGuides.length})
                      </span>
                    </button>
                  )}

                {activeEntry.matchedEvents.length > 0 &&
                  onFilterEventsByLineage && (
                    <button
                      type="button"
                      onClick={() =>
                        onFilterEventsByLineage(
                          activeEntry.sayadaw.lineageId,
                          activeEntry.sayadaw.id
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                    >
                      <span>
                        {dict.viewEventsByLineage} (
                        {activeEntry.matchedEvents.length})
                      </span>
                    </button>
                  )}

                {activeEntry.matchedForms.length > 0 &&
                  onFilterFormsByLineage && (
                    <button
                      type="button"
                      onClick={() =>
                        onFilterFormsByLineage(
                          activeEntry.sayadaw.lineageId,
                          activeEntry.sayadaw.id
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                    >
                      <span>
                        {dict.viewFormsByLineage} (
                        {activeEntry.matchedForms.length})
                      </span>
                    </button>
                  )}
              </div>
            </div>

            {/* Real Works Only: Representative Discourses and/or Books */}
            {activeEntry.matchedDiscourses.length > 0 ||
            activeEntry.sayadaw.books.length > 0 ? (
              <div
                className={`mt-6 grid grid-cols-1 gap-6 border-t border-[var(--border-subtle)] pt-6 ${
                  activeEntry.matchedDiscourses.length > 0 &&
                  activeEntry.sayadaw.books.length > 0
                    ? "lg:grid-cols-12"
                    : ""
                }`}
              >
                {activeEntry.matchedDiscourses.length > 0 && (
                  <div
                    className={
                      activeEntry.sayadaw.books.length > 0 ? "lg:col-span-8" : ""
                    }
                  >
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <BookOpen
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>{dict.navDiscourses}</span>
                    </h4>

                    <ul className="mt-3 divide-y divide-[var(--border-subtle)]/80">
                      {activeEntry.matchedDiscourses.slice(0, 4).map((d) => {
                        const { primary } = getDiscourseDisplayTitle(
                          d,
                          transcriptCache[d.id],
                          locale
                        );
                        const bestAudioLang = preferredLangOrder.find((l) =>
                          Boolean(d.audioFiles[l])
                        );
                        const isPlayingThis = bestAudioLang
                          ? activeAudioId === `${d.id}:${bestAudioLang}`
                          : false;

                        return (
                          <li
                            key={d.id}
                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenDiscourse(d)}
                              className="flex min-w-0 flex-1 items-baseline gap-3 text-left transition-colors hover:text-[var(--accent)]"
                            >
                              <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">
                                {formatDiscourseNumberLabel(d.number) || "—"}
                              </span>
                              <span className="line-clamp-1 font-serif text-[15px] text-[var(--text-primary)] hover:text-[var(--accent)]">
                                {primary}
                              </span>
                            </button>

                            {bestAudioLang && (
                              <button
                                type="button"
                                onClick={() => onPlayAudio(d, bestAudioLang)}
                                aria-label={`${dict.ctaListen}: ${primary}`}
                                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                                  isPlayingThis
                                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                                }`}
                              >
                                {isPlayingThis ? (
                                  <Volume2
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Play
                                    className="h-3 w-3 text-[var(--accent)]"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>
                                  {bestAudioLang === "burm"
                                    ? "MY"
                                    : bestAudioLang === "eng"
                                      ? "EN"
                                      : "VI"}
                                </span>
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {activeEntry.sayadaw.books.length > 0 && (
                  <div
                    className={
                      activeEntry.matchedDiscourses.length > 0
                        ? "lg:col-span-4"
                        : ""
                    }
                  >
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <BookMarked
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>{dict.booksLabel}</span>
                    </h4>
                    <ul className="mt-3 space-y-2">
                      {activeEntry.sayadaw.books.map((book) => (
                        <li key={book.id}>
                          {isSafeHttpUrl(book.url) ? (
                            <a
                              href={book.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
                            >
                              <span>{book.title}</span>
                              <ExternalLink
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            </a>
                          ) : (
                            <span className="text-sm text-[var(--text-primary)]">
                              {book.title}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)]">
                {dict.lineageComingSoon}
              </p>
            )}
          </article>
        )}
      </div>
    </section>
  );
}
