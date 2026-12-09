import {
  ArrowRight,
  BookMarked,
  BookOpen,
  ExternalLink,
  Play,
  Volume2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import { resolvePublicUrl } from "../services/catalogClient";
import { UNKNOWN_SAYADAW_KEY } from "../shared/catalog";
import {
  pickLocalizedText,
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
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  onOpenDiscourse: (d: DiscourseRecord) => void;
  onPlayAudio: (d: DiscourseRecord, lang: LanguageKey) => void;
  onFilterBySayadaw: (lineageName: string, sayadawName: string) => void;
}

const FALLBACK_IMAGES = [
  "/assets/images/sayadaw_vipassana_hall_1795114134497.jpg",
  "/assets/images/sayadaw_abhidhamma_manuscript_1795114132795.jpg",
  "/assets/images/sayadaw_nikaya_scrolls_1795114133168.jpg",
];

export function LineageSection({
  dict,
  locale,
  lineages,
  sayadaws,
  allDiscourses,
  transcriptCache,
  activeAudioId,
  onOpenDiscourse,
  onPlayAudio,
  onFilterBySayadaw,
}: LineageSectionProps) {
  const [selectedLineageId, setSelectedLineageId] = useState<string>("all");
  const [expandedSayadawId, setExpandedSayadawId] = useState<string | null>(
    null
  );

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
          coverImage: FALLBACK_IMAGES[map.size % FALLBACK_IMAGES.length],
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
          portraitImage:
            matchedLineage?.coverImage ||
            FALLBACK_IMAGES[list.length % FALLBACK_IMAGES.length],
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
      className="border-t border-[#E5DFD3] bg-[#F4EFE6]/45 py-14"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        {/* Header */}
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#78716C]">
            {dict.navLineage}
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
            {dict.navLineage}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#57534E]">
            {dict.lineageSectionSubtitle}
          </p>
        </div>

        {/* Lineage Filter Tabs */}
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedLineageId("all")}
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
              selectedLineageId === "all"
                ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                : "border-[#E5DFD3] bg-white text-[#57534E] hover:text-[#1C1917]"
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
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                    : "border-[#E5DFD3] bg-white text-[#57534E] hover:text-[#1C1917]"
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
              <p className="mt-5 max-w-3xl text-sm leading-relaxed text-[#57534E]">
                {desc}
              </p>
            );
          })()}

        {/* Sayadaw Profile Cards with Direct Links to Books / Audio / Articles */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {visibleSayadaws.map((sayadaw, idx) => {
            const matchedDiscourses = allDiscourses.filter(
              (d) =>
                d.sayadaw.toLowerCase() === sayadaw.name.toLowerCase() &&
                (!sayadaw.lineageName ||
                  d.lineage.toLowerCase() === sayadaw.lineageName.toLowerCase())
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
            const portrait = resolvePublicUrl(
              sayadaw.portraitImage ||
                FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length]
            );

            return (
              <article
                key={sayadaw.id}
                className="overflow-hidden rounded-xl border border-[#E5DFD3] bg-white"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  <div className="sm:col-span-4 bg-[#F4EFE6]">
                    <img
                      src={portrait}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="h-48 w-full object-cover sm:h-full"
                    />
                  </div>
                  <div className="flex flex-col justify-between p-6 sm:col-span-8">
                    <div>
                      <p className="text-[11px] font-medium tracking-wider uppercase text-[#78716C]">
                        {sayadaw.lineageName || dict.lineageLabel}
                        {sayadaw.monastery &&
                          sayadaw.monastery !== sayadaw.lineageName && (
                            <> · {sayadaw.monastery}</>
                          )}
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]">
                        {sayadaw.honorific &&
                        sayadaw.name !== UNKNOWN_SAYADAW_KEY
                          ? `${sayadaw.honorific} ${displayName}`
                          : displayName}
                      </h3>
                      {bioText && (
                        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                          {bioText}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE0] pt-4 text-xs">
                      <div className="flex items-center gap-3 text-[#78716C] tabular-nums">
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

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSayadawId(isExpanded ? null : sayadaw.id)
                          }
                          className="font-medium text-[#1E4D3B] hover:underline underline-offset-4"
                        >
                          {isExpanded
                            ? "Hide"
                            : `${dict.booksLabel} · ${dict.audioLabel} · ${dict.articlesLabel}`}
                        </button>
                        {matchedDiscourses.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onFilterBySayadaw(
                                sayadaw.lineageName,
                                sayadaw.name
                              )
                            }
                            className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1C1917]"
                          >
                            <span>{dict.viewAllBySayadaw}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded Dhamma Works: Books · Audio · Articles */}
                {isExpanded && (
                  <div className="border-t border-[#E5DFD3] bg-[#FBF9F5] p-6 grid grid-cols-1 gap-6 md:grid-cols-3">
                    {/* Books */}
                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                        <BookMarked className="h-3.5 w-3.5 text-[#1E4D3B]" />
                        <span>{dict.booksLabel}</span>
                      </h4>
                      {sayadaw.books.length === 0 ? (
                        <p className="mt-2.5 text-xs text-[#78716C]">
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
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E4D3B] hover:underline"
                                >
                                  <span>{book.title}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                <span className="text-xs text-[#1C1917]">
                                  {book.title}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Audio */}
                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                        <Volume2 className="h-3.5 w-3.5 text-[#1E4D3B]" />
                        <span>{dict.audioLabel}</span>
                      </h4>
                      {audioItems.length === 0 ? (
                        <p className="mt-2.5 text-xs text-[#78716C]">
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
                                      ? "font-semibold text-[#1E4D3B]"
                                      : "text-[#1C1917] hover:text-[#1E4D3B]"
                                  }`}
                                >
                                  <Play className="h-3 w-3 shrink-0 text-[#1E4D3B]" />
                                  <span className="font-mono text-[10px] text-[#78716C]">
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

                    {/* Articles / Discourses */}
                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                        <BookOpen className="h-3.5 w-3.5 text-[#1E4D3B]" />
                        <span>{dict.articlesLabel}</span>
                      </h4>
                      {matchedDiscourses.length === 0 ? (
                        <p className="mt-2.5 text-xs text-[#78716C]">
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
                                  className="text-left text-xs text-[#1C1917] hover:text-[#1E4D3B] hover:underline line-clamp-1"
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
