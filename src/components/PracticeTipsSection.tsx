import {
  BookOpen,
  FileDown,
  Image as ImageIcon,
  Maximize2,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  loadMasteredPaliIds,
  PALI_GLOSSARY,
  saveMasteredPaliIds,
} from "../data/paliGlossary";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import {
  getSayadawsForLineage,
  matchesTaxonomyFilter,
  resolveLineageLabel,
  resolveSayadawLabel,
} from "../shared/taxonomy";
import {
  pickLocalizedText,
  type GitHubRepoTarget,
  type LineageProfile,
  type PracticeTip,
  type SayadawProfile,
  type TipCategory,
  type VisualGuide,
  type VisualGuideKind,
} from "../types/archive";
import type { DiscourseSortOption } from "../utils/archiveFilters";
import { ArchiveView, type AvailabilityFilter } from "./ArchiveView";
import { PaliStudyPanel } from "./PaliStudyPanel";
import {
  VisualGuideLightbox,
  VisualImage,
  downloadVisualAsset,
  resolveVisualPanelRawUrl,
} from "./VisualGuideLightbox";

interface PracticeTipsSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  practiceGuides: DiscourseRecord[];
  tips: PracticeTip[];
  visualGuides: VisualGuide[];
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  isAudioPlaying: boolean;
  initialLineageFilter?: string;
  initialSayadawFilter?: string;
  repoTarget?: GitHubRepoTarget;
  favoriteIds?: ReadonlySet<string>;
  noteIds?: ReadonlySet<string>;
  onToggleFavorite?: (recordId: string) => void;
  onOpenPractice: (guide: DiscourseRecord) => void;
  onPlayAudio: (guide: DiscourseRecord, lang: LanguageKey) => void;
}

const CATEGORIES: Array<TipCategory | "All"> = [
  "All",
  "Sitting",
  "Walking",
  "Daily Life",
  "Mindfulness",
  "Abhidhamma",
];

// Filters only help once the gallery no longer fits on one screen.
const SMALL_GALLERY_SIZE = 8;

export function PracticeTipsSection({
  dict,
  locale,
  lineages,
  sayadaws,
  practiceGuides,
  tips,
  visualGuides,
  transcriptCache,
  activeAudioId,
  isAudioPlaying,
  initialLineageFilter = "all",
  initialSayadawFilter = "all",
  repoTarget,
  favoriteIds,
  noteIds,
  onToggleFavorite,
  onOpenPractice,
  onPlayAudio,
}: PracticeTipsSectionProps) {
  const [activeSubTab, setActiveSubTab] = useState<
    "guides" | "visuals" | "pali"
  >("guides");
  const [masteredPaliIds, setMasteredPaliIds] = useState<string[]>(() =>
    loadMasteredPaliIds()
  );

  const masteredPaliSet = useMemo(
    () => new Set(masteredPaliIds),
    [masteredPaliIds]
  );

  const handleToggleMasteredPali = useCallback((termId: string) => {
    setMasteredPaliIds((prev) => {
      const next = prev.includes(termId)
        ? prev.filter((id) => id !== termId)
        : [...prev, termId];
      saveMasteredPaliIds(next);
      return next;
    });
  }, []);

  // Text & Audio Guides filters
  const [query, setQuery] = useState("");
  const [selectedLineage, setSelectedLineage] = useState(initialLineageFilter);
  const [selectedSayadaw, setSelectedSayadaw] = useState(initialSayadawFilter);
  const [selectedTopic, setSelectedTopic] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("all");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<DiscourseSortOption>("recommended");

  // Visual Guides & Notes shared taxonomy filters (by ID)
  const [visualKindFilter, setVisualKindFilter] = useState<
    VisualGuideKind | "all"
  >("all");
  const [visualLineageId, setVisualLineageId] = useState("all");
  const [visualSayadawId, setVisualSayadawId] = useState("all");
  const [activeVisualGuide, setActiveVisualGuide] =
    useState<VisualGuide | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<TipCategory | "All">(
    "All"
  );

  useEffect(() => {
    setSelectedLineage(initialLineageFilter);
    setSelectedSayadaw(initialSayadawFilter);
    setPage(1);
  }, [initialLineageFilter, initialSayadawFilter]);

  const visualSayadawOptions = useMemo(
    () => getSayadawsForLineage(sayadaws, visualLineageId),
    [sayadaws, visualLineageId]
  );

  const filteredVisualGuides = useMemo(
    () =>
      visualGuides.filter((vg) => {
        if (visualKindFilter !== "all" && vg.kind !== visualKindFilter) {
          return false;
        }
        return matchesTaxonomyFilter({
          itemLineageId: vg.lineageId,
          itemSayadawId: vg.sayadawId,
          selectedLineageId: visualLineageId,
          selectedSayadawId: visualSayadawId,
          lineages,
          sayadaws,
        });
      }),
    [
      lineages,
      sayadaws,
      visualGuides,
      visualKindFilter,
      visualLineageId,
      visualSayadawId,
    ]
  );

  const activeCategories = useMemo(() => {
    const present = new Set(tips.map((t) => t.category));
    return CATEGORIES.filter((c) => c === "All" || present.has(c));
  }, [tips]);

  const filteredTips = useMemo(
    () =>
      tips.filter((t) => {
        if (selectedCategory !== "All" && t.category !== selectedCategory) {
          return false;
        }
        if (selectedLineage !== "all") {
          const matchedLineage = lineages.find(
            (l) => l.name.toLowerCase() === selectedLineage.toLowerCase()
          );
          if (
            matchedLineage &&
            t.lineageId &&
            t.lineageId !== matchedLineage.id
          ) {
            return false;
          }
        }
        return true;
      }),
    [lineages, selectedCategory, selectedLineage, tips]
  );

  return (
    <div id="tips-section" className="bg-[var(--bg-canvas)]">
      {/* Serene Top Sub-Tab Switcher: Text & Audio Guides | Infographics & Comics */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/55">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-8 sm:py-4">
          <div
            role="tablist"
            aria-label={dict.navTips}
            className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 no-scrollbar sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === "guides"}
              onClick={() => setActiveSubTab("guides")}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap sm:flex-none sm:gap-2 sm:px-3.5 sm:text-xs ${
                activeSubTab === "guides"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <BookOpen
                className="hidden h-3.5 w-3.5 shrink-0 sm:inline-block"
                aria-hidden="true"
              />
              <span>{dict.practiceTabGuides}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeSubTab === "guides"
                    ? "text-white/80"
                    : "text-[var(--text-muted)]"
                }`}
              >
                ({practiceGuides.length})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === "visuals"}
              onClick={() => setActiveSubTab("visuals")}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap sm:flex-none sm:gap-2 sm:px-3.5 sm:text-xs ${
                activeSubTab === "visuals"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <ImageIcon
                className="hidden h-3.5 w-3.5 shrink-0 sm:inline-block"
                aria-hidden="true"
              />
              <span>{dict.practiceTabVisuals}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeSubTab === "visuals"
                    ? "text-white/80"
                    : "text-[var(--text-muted)]"
                }`}
              >
                ({visualGuides.length})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === "pali"}
              onClick={() => setActiveSubTab("pali")}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap sm:flex-none sm:gap-2 sm:px-3.5 sm:text-xs ${
                activeSubTab === "pali"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Sparkles
                className="hidden h-3.5 w-3.5 shrink-0 sm:inline-block"
                aria-hidden="true"
              />
              <span>{dict.practiceTabPali}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeSubTab === "pali"
                    ? "text-white/80"
                    : "text-[var(--text-muted)]"
                }`}
              >
                ({PALI_GLOSSARY.length})
              </span>
            </button>
          </div>
        </div>
      </div>

      {activeSubTab === "guides" ? (
        <>
          {/* Primary Trilingual Practice Guides Directory (assets/practice/**) */}
          <ArchiveView
            dict={dict}
            locale={locale}
            allDiscourses={practiceGuides}
            transcriptCache={transcriptCache}
            activeAudioId={activeAudioId}
            isAudioPlaying={isAudioPlaying}
            query={query}
            onChangeQuery={setQuery}
            selectedLineage={selectedLineage}
            onSelectLineage={setSelectedLineage}
            selectedSayadaw={selectedSayadaw}
            onSelectSayadaw={setSelectedSayadaw}
            selectedTopic={selectedTopic}
            onSelectTopic={setSelectedTopic}
            availabilityFilter={availabilityFilter}
            onChangeAvailabilityFilter={setAvailabilityFilter}
            page={page}
            onChangePage={setPage}
            sortBy={sortBy}
            onChangeSortBy={setSortBy}
            onOpenDiscourse={onOpenPractice}
            onPlayAudio={onPlayAudio}
            favoriteIds={favoriteIds}
            noteIds={noteIds}
            onToggleFavorite={onToggleFavorite}
            sectionId="practice-guides-section"
            heading={dict.navTips}
            unitLabel={dict.practiceGuidesUnit}
            emptyCatalogLabel={dict.practiceEmptyCatalog}
            pageSize={10}
            isStandalonePage
          />

          {/* Secondary Quick Practice Notes (archive.tips preserved intact) */}
          {tips.length > 0 && (
            <section
              aria-labelledby="practice-notes-heading"
              className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 py-14 sm:py-16"
            >
              <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="max-w-2xl">
                    <h2
                      id="practice-notes-heading"
                      className="font-serif text-2xl font-medium text-[var(--text-primary)] sm:text-[30px]"
                    >
                      {dict.practiceNotesHeading}
                    </h2>
                  </div>

                  {activeCategories.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            selectedCategory === cat
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {cat === "All" ? dict.allFilter : cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                  {filteredTips.map((tip) => {
                    const tipLineage = resolveLineageLabel(
                      lineages,
                      tip.lineageId
                    );
                    const tipSayadaw = resolveSayadawLabel(
                      sayadaws,
                      tip.sayadawId
                    );
                    return (
                      <article
                        key={tip.id}
                        className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 sm:p-7"
                      >
                        <div>
                          <p className="text-xs font-medium text-[var(--accent)]">
                            {tip.category}
                            {tipLineage && (
                              <span className="font-normal text-[var(--text-muted)]">
                                {" "}
                                · {tipLineage}
                              </span>
                            )}
                            {tipSayadaw && (
                              <span className="font-normal text-[var(--text-muted)]">
                                {" "}
                                · {tipSayadaw}
                              </span>
                            )}
                          </p>
                          <h3 className="mt-2 font-serif text-xl font-medium leading-snug text-[var(--text-primary)]">
                            {pickLocalizedText(tip.title, locale)}
                          </h3>
                          <p className="mt-3 text-sm leading-[1.8] text-[var(--text-secondary)]">
                            {pickLocalizedText(tip.body, locale)}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
        </>
      ) : activeSubTab === "pali" ? (
        <PaliStudyPanel
          locale={locale}
          mode="embedded"
          initialTab="flashcard"
          masteredIds={masteredPaliSet}
          onToggleMastered={handleToggleMasteredPali}
        />
      ) : (
        /* Spacious, Low-Clutter Infographics & Short Comics Gallery */
        <section
          aria-labelledby="visual-guides-heading"
          className="mx-auto max-w-[1240px] px-4 py-12 sm:px-8 sm:py-14"
        >
          <div className="max-w-2xl">
            <h1
              id="visual-guides-heading"
              className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[38px]"
            >
              {dict.practiceTabVisuals}
            </h1>
          </div>

          {/* Unified Filter Bar: Kind + Shared Lineage & Sayadaw */}
          {visualGuides.length > SMALL_GALLERY_SIZE && (
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              {(["all", "infographic", "comic"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={visualKindFilter === kind}
                  onClick={() => setVisualKindFilter(kind)}
                  className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    visualKindFilter === kind
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {kind === "all"
                    ? dict.allFilter
                    : kind === "infographic"
                      ? dict.visualKindInfographic
                      : dict.visualKindComic}
                </button>
              ))}

              {lineages.length > 0 && (
                <select
                  aria-label={dict.filterAllLineages}
                  value={visualLineageId}
                  onChange={(e) => {
                    setVisualLineageId(e.target.value);
                    setVisualSayadawId("all");
                  }}
                  className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="all">{dict.filterAllLineages}</option>
                  {lineages.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              )}

              {visualSayadawOptions.length > 0 && (
                <select
                  aria-label={dict.filterAllSayadaws}
                  value={visualSayadawId}
                  onChange={(e) => setVisualSayadawId(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="all">{dict.filterAllSayadaws}</option>
                  {visualSayadawOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {filteredVisualGuides.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-6 py-16 text-center text-sm text-[var(--text-secondary)]">
              {dict.visualEmptyGallery}
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVisualGuides.map((guide) => {
                const coverPanel = guide.panels[0];
                if (!coverPanel) return null;
                const coverRawUrl = resolveVisualPanelRawUrl(
                  coverPanel,
                  locale
                );
                const title = pickLocalizedText(guide.title, locale);
                const summary = pickLocalizedText(guide.summary, locale);
                const linName = resolveLineageLabel(lineages, guide.lineageId);
                const sayName = resolveSayadawLabel(sayadaws, guide.sayadawId);

                return (
                  <article
                    key={guide.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition-colors hover:border-[var(--accent-border)]"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveVisualGuide(guide)}
                      className="relative aspect-[4/5] w-full overflow-hidden bg-[var(--bg-surface)] text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                      aria-label={`${dict.visualOpenViewer}: ${title}`}
                    >
                      <VisualImage
                        rawUrl={coverRawUrl}
                        alt={title}
                        repoTarget={repoTarget}
                        placeholderLabel={dict.visualImageUnavailable}
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <p className="text-xs text-[var(--text-muted)]">
                          <span className="font-medium text-[var(--accent)]">
                            {guide.kind === "comic"
                              ? `${dict.visualKindComic} · ${guide.panels.length} ${dict.visualPanelUnit}`
                              : dict.visualKindInfographic}
                          </span>
                          {linName && ` · ${linName}`}
                          {sayName && ` · ${sayName}`}
                        </p>
                        <h2 className="mt-1.5 font-serif text-xl font-medium leading-snug text-[var(--text-primary)]">
                          <button
                            type="button"
                            onClick={() => setActiveVisualGuide(guide)}
                            className="text-left transition-colors hover:text-[var(--accent)]"
                          >
                            {title}
                          </button>
                        </h2>
                        {summary && (
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {summary}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
                        <button
                          type="button"
                          onClick={() => setActiveVisualGuide(guide)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline underline-offset-4"
                        >
                          <Maximize2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>{dict.visualOpenViewer}</span>
                        </button>

                        {guide.pdfUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              void downloadVisualAsset(
                                guide.pdfUrl!,
                                repoTarget,
                                `${guide.id}.pdf`
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                          >
                            <FileDown
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>{dict.visualDownloadPdf}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeVisualGuide && (
        <VisualGuideLightbox
          guide={activeVisualGuide}
          dict={dict}
          locale={locale}
          repoTarget={repoTarget}
          lineageName={resolveLineageLabel(
            lineages,
            activeVisualGuide.lineageId
          )}
          sayadawName={resolveSayadawLabel(
            sayadaws,
            activeVisualGuide.sayadawId
          )}
          onClose={() => setActiveVisualGuide(null)}
        />
      )}
    </div>
  );
}
