import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ExternalLink,
  Play,
  Share2,
  Volume2,
} from "lucide-react";
import { useMemo, useRef, useState, type MouseEvent } from "react";
import lineageBodhiSkyImg from "../assets/images/lineage_bodhi_sky_1796803542077.jpg";
import lineageLotusMinimalImg from "../assets/images/lineage_lotus_minimal_1796803541643.jpg";
import lineageStupaMistImg from "../assets/images/lineage_stupa_mist_1796803545097.jpg";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import { resolvePublicUrl } from "../services/catalogClient";
import { buildTeacherUrlSlug, UNKNOWN_SAYADAW_KEY } from "../shared/catalog";
import { matchesTaxonomyFilter } from "../shared/taxonomy";
import type { ShareOutcome } from "../utils/shareDiscourse";
import {
  pickLocalizedText,
  type ActivityEvent,
  type GoogleFormTab,
  type LineageProfile,
  type SayadawProfile,
} from "../types/archive";
import { isSafeHttpUrl } from "../utils/helpers";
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

const DAYLIGHT_LINEAGE_IMAGES = [
  lineageLotusMinimalImg,
  lineageBodhiSkyImg,
  lineageStupaMistImg,
];

/**
 * Maps legacy dark monastery placeholder filenames from archive.json to the
 * new bright, serene daylight sanctuary photographs while preserving any custom
 * external or newly uploaded portrait URLs.
 */
function resolveDaylightPortrait(
  rawImage: string | undefined,
  index: number
): string {
  const fallback = DAYLIGHT_LINEAGE_IMAGES[index % DAYLIGHT_LINEAGE_IMAGES.length];
  if (!rawImage || !rawImage.trim()) return fallback;
  if (
    rawImage.includes("sayadaw_vipassana_hall_") ||
    rawImage.includes("sayadaw_abhidhamma_manuscript_") ||
    rawImage.includes("sayadaw_nikaya_scrolls_") ||
    rawImage.includes("hero_monastery_library_")
  ) {
    return fallback;
  }
  return resolvePublicUrl(rawImage);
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
  const [selectedLineageId, setSelectedLineageId] = useState<string>("all");
  const [expandedSayadawId, setExpandedSayadawId] = useState<string | null>(
    null
  );
  const [shareFeedback, setShareFeedback] = useState<{
    id: string;
    outcome: "shared" | "copied";
  } | null>(null);
  const shareTimerRef = useRef<number | null>(null);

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

  // Merge configured lineages with any additional lineages auto-discovered from public/assets/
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

  // Merge configured Sayadaws with any auto-discovered speakers (including Unknown)
  const mergedSayadaws = useMemo(() => {
    const list: Array<SayadawProfile & { lineageName: string }> = sayadaws.map(
      (s) => {
        const lin = mergedLineages.find((l) => l.id === s.lineageId);
        return { ...s, lineageName: lin?.name || "" };
      }
    );

    const existingKey = new Set(
      list.map((s) => `${s.lineageName.toLowerCase()}::${s.name.toLowerCase()}`)
    );

    for (const d of allDiscourses) {
      const key = `${d.lineage.toLowerCase()}::${d.sayadaw.toLowerCase()}`;
      if (!existingKey.has(key)) {
        existingKey.add(key);
        const matchedLineage = mergedLineages.find(
          (l) => l.name.toLowerCase() === d.lineage.toLowerCase()
        );
        list.push({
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

    return list;
  }, [allDiscourses, dict.sayadawLabel, mergedLineages, sayadaws]);

  const visibleSayadaws = useMemo(() => {
    if (selectedLineageId === "all") return mergedSayadaws;
    const activeLin = mergedLineages.find((l) => l.id === selectedLineageId);
    if (!activeLin) return mergedSayadaws;
    return mergedSayadaws.filter(
      (s) =>
        s.lineageId === activeLin.id ||
        s.lineageName.toLowerCase() === activeLin.name.toLowerCase()
    );
  }, [mergedLineages, mergedSayadaws, selectedLineageId]);

  return (
    <section
      id="lineage-section"
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        {/* Clean Natural-Case Header */}
        <div className="max-w-2xl">
          <h2 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]">
            {dict.navLineage}
          </h2>
          <p className="mt-2.5 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            {dict.lineageSectionSubtitle}
          </p>
        </div>

        {/* Lineage Filter Tabs */}
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedLineageId("all")}
            className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              selectedLineageId === "all"
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {dict.allFilter} ({mergedLineages.length})
          </button>

          {mergedLineages.map((lin) => {
            const active = selectedLineageId === lin.id;
            return (
              <button
                key={lin.id}
                type="button"
                onClick={() => setSelectedLineageId(lin.id)}
                className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {lin.name}
              </button>
            );
          })}
        </div>

        {/* Active Lineage Editorial Note */}
        {selectedLineageId !== "all" &&
          (() => {
            const lin = mergedLineages.find((l) => l.id === selectedLineageId);
            const desc = lin ? pickLocalizedText(lin.description, locale) : "";
            if (!desc) return null;
            return (
              <p className="mt-5 max-w-3xl text-sm leading-[1.75] text-[var(--text-secondary)]">
                {desc}
              </p>
            );
          })()}

        {/* Bright Serene Sayadaw Cards */}
        <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {visibleSayadaws.map((sayadaw, idx) => {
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
            const audioItems = matchedDiscourses.flatMap((d) =>
              (["viet", "eng", "burm"] as LanguageKey[])
                .filter((lang) => Boolean(d.audioFiles[lang]))
                .map((lang) => ({ discourse: d, lang }))
            );

            const isExpanded = expandedSayadawId === sayadaw.id;
            const displayName =
              sayadaw.name === UNKNOWN_SAYADAW_KEY
                ? dict.unknownSayadaw
                : sayadaw.name;
            const bioText = pickLocalizedText(sayadaw.bio, locale);
            const portrait = resolveDaylightPortrait(sayadaw.portraitImage, idx);

            const fullSayadawTitle = (() => {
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
              if (
                displayName.toLowerCase().startsWith(hon.toLowerCase())
              ) {
                return displayName;
              }
              return `${hon} ${displayName}`;
            })();

            const teacherHref = resolvePublicUrl(
              `/teacher/${buildTeacherUrlSlug(sayadaw.name)}`
            );

            const handleTeacherLinkClick = (
              event: MouseEvent<HTMLAnchorElement>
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
              onFilterBySayadaw(sayadaw.lineageName, sayadaw.name);
            };

            const cardActionLabel =
              matchedDiscourses.length > 0
                ? `${dict.viewAllBySayadaw}: ${fullSayadawTitle}`
                : `${fullSayadawTitle} — ${dict.booksLabel} · ${dict.audioLabel} · ${dict.articlesLabel}`;

            return (
              <article
                key={sayadaw.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="grid flex-1 grid-cols-1 sm:grid-cols-12">
                  {matchedDiscourses.length > 0 ? (
                    <a
                      href={teacherHref}
                      onClick={handleTeacherLinkClick}
                      aria-label={cardActionLabel}
                      title={cardActionLabel}
                      className="group/photo relative block min-h-[196px] overflow-hidden bg-[var(--bg-surface)] text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] sm:col-span-4"
                    >
                      <img
                        src={portrait}
                        alt={fullSayadawTitle}
                        referrerPolicy="no-referrer"
                        className="h-52 w-full object-cover transition-transform duration-300 ease-out group-hover/photo:scale-[1.03] sm:h-full"
                      />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSayadawId(isExpanded ? null : sayadaw.id)
                      }
                      aria-label={cardActionLabel}
                      title={cardActionLabel}
                      className="group/photo relative min-h-[196px] overflow-hidden bg-[var(--bg-surface)] text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] sm:col-span-4"
                    >
                      <img
                        src={portrait}
                        alt={fullSayadawTitle}
                        referrerPolicy="no-referrer"
                        className="h-52 w-full object-cover transition-transform duration-300 ease-out group-hover/photo:scale-[1.03] sm:h-full"
                      />
                    </button>
                  )}
                  <div className="flex flex-col justify-between p-6 sm:col-span-8">
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {sayadaw.lineageName || dict.lineageLabel}
                        {sayadaw.monastery &&
                          sayadaw.monastery !== sayadaw.lineageName && (
                            <> · {sayadaw.monastery}</>
                          )}
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-medium text-[var(--text-primary)]">
                        {matchedDiscourses.length > 0 ? (
                          <a
                            href={teacherHref}
                            onClick={handleTeacherLinkClick}
                            className="inline-block text-left transition-colors hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                          >
                            {fullSayadawTitle}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSayadawId(isExpanded ? null : sayadaw.id)
                            }
                            className="text-left transition-colors hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                          >
                            {fullSayadawTitle}
                          </button>
                        )}
                      </h3>
                      {bioText && (
                        <p className="mt-2.5 text-sm leading-[1.7] text-[var(--text-secondary)]">
                          {bioText}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs">
                      <div className="flex items-center gap-2.5 text-[var(--text-muted)] tabular-nums">
                        <span>
                          {sayadaw.books.length} {dict.booksLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {audioItems.length} {dict.audioLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {matchedDiscourses.length} {dict.articlesLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedSayadawId(isExpanded ? null : sayadaw.id)
                          }
                          className="font-medium text-[var(--accent)] hover:underline underline-offset-4"
                        >
                          {isExpanded
                            ? dict.hideDetails
                            : `${dict.booksLabel} · ${dict.audioLabel} · ${dict.articlesLabel}`}
                        </button>
                        {matchedDiscourses.length > 0 && (
                          <>
                            <a
                              href={teacherHref}
                              onClick={handleTeacherLinkClick}
                              className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                            >
                              <span>{dict.viewAllBySayadaw}</span>
                              <ArrowRight
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </a>
                            {onShareTeacherPlaylist && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleShareSayadaw(
                                    sayadaw.id,
                                    sayadaw.name,
                                    sayadaw.lineageName
                                  )
                                }
                                aria-label={`${dict.shareButton}: ${fullSayadawTitle}`}
                                title={dict.shareButton}
                                className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                              >
                                {shareFeedback?.id === sayadaw.id ? (
                                  <>
                                    <Check
                                      className="h-3 w-3 text-[var(--accent)]"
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
                                    <Share2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    <span>{dict.shareButton}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </>
                        )}
                        {matchedPracticeGuides.length > 0 &&
                          onFilterPracticeBySayadaw && (
                            <button
                              type="button"
                              onClick={() =>
                                onFilterPracticeBySayadaw(
                                  sayadaw.lineageName,
                                  sayadaw.name
                                )
                              }
                              className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                            >
                              <span>
                                {dict.viewPracticeBySayadaw} (
                                {matchedPracticeGuides.length})
                              </span>
                            </button>
                          )}
                        {matchedEvents.length > 0 && onFilterEventsByLineage && (
                          <button
                            type="button"
                            onClick={() =>
                              onFilterEventsByLineage(
                                sayadaw.lineageId,
                                sayadaw.id
                              )
                            }
                            className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                          >
                            <span>
                              {dict.viewEventsByLineage} ({matchedEvents.length})
                            </span>
                          </button>
                        )}
                        {matchedForms.length > 0 && onFilterFormsByLineage && (
                          <button
                            type="button"
                            onClick={() =>
                              onFilterFormsByLineage(
                                sayadaw.lineageId,
                                sayadaw.id
                              )
                            }
                            className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                          >
                            <span>
                              {dict.viewFormsByLineage} ({matchedForms.length})
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded Dhamma Works: Books · Audio · Articles */}
                {isExpanded && (
                  <div className="grid grid-cols-1 gap-6 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-6 md:grid-cols-3">
                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                        <BookMarked className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{dict.booksLabel}</span>
                      </h4>
                      {sayadaw.books.length === 0 ? (
                        <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                          {dict.noBooksYet}
                        </p>
                      ) : (
                        <ul className="mt-2.5 space-y-2">
                          {sayadaw.books.map((book) => (
                            <li key={book.id}>
                              {isSafeHttpUrl(book.url) ? (
                                <a
                                  href={book.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                                >
                                  <span>{book.title}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                <span className="text-xs text-[var(--text-primary)]">
                                  {book.title}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                        <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{dict.audioLabel}</span>
                      </h4>
                      {audioItems.length === 0 ? (
                        <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                          {dict.audioComingSoon}
                        </p>
                      ) : (
                        <ul className="mt-2.5 space-y-2">
                          {audioItems.slice(0, 6).map(({ discourse, lang }) => {
                            const playing =
                              activeAudioId === `${discourse.id}:${lang}`;
                            const code =
                              lang === "burm"
                                ? "MY"
                                : lang === "eng"
                                  ? "EN"
                                  : "VI";
                            return (
                              <li key={`${discourse.id}-${lang}`}>
                                <button
                                  type="button"
                                  onClick={() => onPlayAudio(discourse, lang)}
                                  className={`inline-flex items-center gap-1.5 text-left text-xs transition-colors ${
                                    playing
                                      ? "font-semibold text-[var(--accent)]"
                                      : "text-[var(--text-primary)] hover:text-[var(--accent)]"
                                  }`}
                                >
                                  <Play className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                    [{code}]
                                  </span>
                                  <span className="line-clamp-1">
                                    {
                                      getDiscourseDisplayTitle(
                                        discourse,
                                        transcriptCache[discourse.id],
                                        locale
                                      ).primary
                                    }
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>

                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                        <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>{dict.articlesLabel}</span>
                      </h4>
                      {matchedDiscourses.length === 0 ? (
                        <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                          {dict.emptyCatalog}
                        </p>
                      ) : (
                        <ul className="mt-2.5 space-y-2">
                          {matchedDiscourses.slice(0, 6).map((d) => {
                            const { primary } = getDiscourseDisplayTitle(
                              d,
                              transcriptCache[d.id],
                              locale
                            );
                            return (
                              <li key={d.id}>
                                <button
                                  type="button"
                                  onClick={() => onOpenDiscourse(d)}
                                  className="text-left text-xs text-[var(--text-primary)] hover:text-[var(--accent)] hover:underline line-clamp-1"
                                >
                                  {primary}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
