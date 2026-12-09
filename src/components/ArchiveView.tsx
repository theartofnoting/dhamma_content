import {
  BookOpen,
  Play,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useMemo } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  formatFileSize,
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
} from "../data/lectures";
import { UNKNOWN_SAYADAW_KEY } from "../shared/catalog";

export type AvailabilityFilter = "all" | "viet" | "eng" | "burm" | "audio";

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
  onPlayAudio: (discourse: DiscourseRecord, lang: LanguageKey) => void;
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

  const fallback = discourse.number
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
  onRefresh,
  onOpenDiscourse,
  onPlayAudio,
}: ArchiveViewProps) {
  const availableLineages = useMemo(
    () =>
      Array.from(new Set(allDiscourses.map((d) => d.lineage).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b)
      ),
    [allDiscourses]
  );

  const availableSayadaws = useMemo(
    () =>
      Array.from(new Set(allDiscourses.map((d) => d.sayadaw).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b)
      ),
    [allDiscourses]
  );

  const availableTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of allDiscourses) {
      for (const kw of d.keywords) {
        const clean = kw.trim();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
      if (d.slugTitle && /^[a-zA-Z\s]+$/.test(d.slugTitle) && d.slugTitle.length <= 28) {
        counts.set(d.slugTitle, (counts.get(d.slugTitle) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([topic]) => topic);
  }, [allDiscourses]);

  const filteredDiscourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allDiscourses.filter((d) => {
      if (selectedLineage !== "all" && d.lineage !== selectedLineage) {
        return false;
      }
      if (selectedSayadaw !== "all" && d.sayadaw !== selectedSayadaw) {
        return false;
      }
      if (availabilityFilter === "viet" && !d.textFiles.viet) return false;
      if (availabilityFilter === "eng" && !d.textFiles.eng) return false;
      if (availabilityFilter === "burm" && !d.textFiles.burm) return false;
      if (availabilityFilter === "audio" && Object.keys(d.audioFiles).length === 0) {
        return false;
      }

      const tr = transcriptCache[d.id];
      if (selectedTopic !== "all") {
        const tLower = selectedTopic.toLowerCase();
        const matchesTopic =
          d.keywords.some((k) => k.toLowerCase() === tLower) ||
          d.slugTitle.toLowerCase().includes(tLower) ||
          (tr?.titles.eng ?? "").toLowerCase().includes(tLower) ||
          (tr?.titles.viet ?? "").toLowerCase().includes(tLower);
        if (!matchesTopic) return false;
      }

      if (!q) return true;
      return (
        d.number.toLowerCase().includes(q) ||
        d.lineage.toLowerCase().includes(q) ||
        d.sayadaw.toLowerCase().includes(q) ||
        d.slugTitle.toLowerCase().includes(q) ||
        d.dateRaw.toLowerCase().includes(q) ||
        d.dateDisplayEng.toLowerCase().includes(q) ||
        d.dateDisplayViet.toLowerCase().includes(q) ||
        d.keywords.some((k) => k.toLowerCase().includes(q)) ||
        (tr?.titles.burm ?? "").toLowerCase().includes(q) ||
        (tr?.titles.eng ?? "").toLowerCase().includes(q) ||
        (tr?.titles.viet ?? "").toLowerCase().includes(q) ||
        (tr?.raw.burm ?? "").toLowerCase().includes(q) ||
        (tr?.raw.eng ?? "").toLowerCase().includes(q) ||
        (tr?.raw.viet ?? "").toLowerCase().includes(q)
      );
    });
  }, [
    allDiscourses,
    availabilityFilter,
    query,
    selectedLineage,
    selectedSayadaw,
    selectedTopic,
    transcriptCache,
  ]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    selectedLineage !== "all" ||
    selectedSayadaw !== "all" ||
    selectedTopic !== "all" ||
    availabilityFilter !== "all";

  const clearAllFilters = () => {
    onChangeQuery("");
    onSelectLineage("all");
    onSelectSayadaw("all");
    onSelectTopic("all");
    onChangeAvailabilityFilter("all");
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

  return (
    <section
      id="discourses-section"
      className="mx-auto max-w-[1320px] px-5 py-12 sm:px-8"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-4 border-b border-[#E5DFD3] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wider uppercase text-[#78716C]">
            {dict.navDiscourses}
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">{filteredDiscourses.length}</span> /{" "}
            <span className="tabular-nums">{allDiscourses.length}</span>{" "}
            {dict.discoursesUnit}
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
            {dict.navDiscourses}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-white px-3 py-2 text-xs text-[#57534E] hover:text-[#1C1917]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.clearFilters}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F4EFE6] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#1E4D3B] ${
                isRefreshing ? "animate-spin" : ""
              }`}
              aria-hidden="true"
            />
            <span>{dict.syncAssets}</span>
          </button>
        </div>
      </div>

      {/* Seamless Casual Discovery Toolbar (All Discourses Visible by Default) */}
      <div className="mt-6 space-y-3.5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder={dict.searchPlaceholder}
              aria-label={dict.searchPlaceholder}
              className="w-full rounded-lg border border-[#E5DFD3] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label={dict.lineageLabel}
              value={selectedLineage}
              onChange={(e) => onSelectLineage(e.target.value)}
              className="w-full rounded-lg border border-[#E5DFD3] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
            >
              <option value="all">{dict.filterAllLineages}</option>
              {availableLineages.map((lin) => (
                <option key={lin} value={lin}>
                  {lin}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label={dict.sayadawLabel}
              value={selectedSayadaw}
              onChange={(e) => onSelectSayadaw(e.target.value)}
              className="w-full rounded-lg border border-[#E5DFD3] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
            >
              <option value="all">{dict.filterAllSayadaws}</option>
              {availableSayadaws.map((s) => (
                <option key={s} value={s}>
                  {formatSayadawName(s)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* One-Click Language Availability & Topic Filters */}
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          {(
            [
              { id: "all", label: dict.allFilter },
              { id: "viet", label: dict.filterHasViet },
              { id: "eng", label: dict.filterHasEng },
              { id: "burm", label: dict.filterHasBurm },
              { id: "audio", label: dict.filterHasAudio },
            ] as { id: AvailabilityFilter; label: string }[]
          ).map((f) => {
            const active = availabilityFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeAvailabilityFilter(f.id)}
                className={`min-h-[38px] rounded-md border px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                    : "border-[#E5DFD3] bg-white text-[#44403C] hover:border-[#1E4D3B]/40 hover:text-[#1C1917]"
                }`}
              >
                {f.label}
              </button>
            );
          })}

          {availableTopics.length > 0 && (
            <span className="mx-1 text-[#D6CEBE]" aria-hidden="true">
              |
            </span>
          )}

          {availableTopics.map((topic) => {
            const active = selectedTopic === topic;
            return (
              <button
                key={topic}
                type="button"
                onClick={() => onSelectTopic(active ? "all" : topic)}
                className={`min-h-[38px] rounded-md border px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "border-[#1C1917] bg-[#1C1917] text-white"
                    : "border-[#E5DFD3] bg-[#F4EFE6]/70 text-[#44403C] hover:text-[#1C1917]"
                }`}
              >
                {topic}
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Discourse Feed */}
      <div className="mt-6 overflow-hidden rounded-xl border border-[#E5DFD3] bg-white">
        <div className="divide-y divide-[#EFEAE0]">
          {allDiscourses.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-[#78716C]">
              {dict.emptyCatalog}
            </div>
          ) : filteredDiscourses.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-[#78716C]">{dict.emptySearch}</p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F4EFE6]"
              >
                {dict.clearFilters}
              </button>
            </div>
          ) : (
            filteredDiscourses.map((discourse) => {
              const tr = transcriptCache[discourse.id];
              const { primary, secondary } = getDiscourseDisplayTitle(
                discourse,
                tr,
                locale
              );
              const availableScripts = LANG_KEYS.filter((l) =>
                Boolean(discourse.textFiles[l])
              ).map(langShortLabel);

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
                  className={`group flex flex-col gap-4 px-4 py-5 transition-colors duration-150 sm:px-7 sm:py-6 lg:flex-row lg:items-center lg:justify-between ${
                    isPlayingAny ? "bg-[#F4EFE6]/80" : "hover:bg-[#FBF9F5]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenDiscourse(discourse)}
                    className="flex min-w-0 flex-1 items-start gap-3.5 text-left sm:gap-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D3B]"
                  >
                    <span className="mt-1 font-mono text-sm font-medium tabular-nums text-[#78716C] shrink-0">
                      {discourse.number || "—"}
                    </span>

                    <div className="min-w-0">
                      <h3 className="font-serif text-[22px] font-semibold leading-snug text-[#1C1917] group-hover:text-[#1E4D3B] transition-colors sm:text-2xl">
                        {primary}
                      </h3>
                      {secondary && secondary !== primary && (
                        <p className="mt-0.5 font-serif text-[15px] italic text-[#57534E]">
                          {secondary}
                        </p>
                      )}

                      {previewText && (
                        <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-[#57534E]">
                          {previewText}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#78716C]">
                        <span className="font-medium text-[#57534E]">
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
                            <span className="font-mono text-xs">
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
                      </div>
                    </div>
                  </button>

                  {/* Independent MY / EN / VI Audio Controls + Read Action */}
                  <div className="flex flex-wrap items-center gap-2 pl-8 sm:pl-10 lg:pl-0 shrink-0">
                    {LANG_KEYS.map((lang) => {
                      const audio = discourse.audioFiles[lang];
                      const trackKey = `${discourse.id}:${lang}`;
                      const isPlayingThis = activeAudioId === trackKey;

                      if (!audio) {
                        return (
                          <span
                            key={lang}
                            title={`${langFullLabel(lang)}: ${dict.audioComingSoon}`}
                            className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-dashed border-[#E5DFD3] px-2.5 py-1.5 text-xs text-[#A8A29E] whitespace-nowrap select-none"
                          >
                            <VolumeX className="h-3 w-3" aria-hidden="true" />
                            <span>{langShortLabel(lang)}</span>
                          </span>
                        );
                      }

                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => onPlayAudio(discourse, lang)}
                          title={`${langFullLabel(lang)}${audio.size > 0 ? ` (${formatFileSize(audio.size)})` : ""}`}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isPlayingThis
                              ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                              : "border-[#E5DFD3] bg-white text-[#1C1917] hover:border-[#1E4D3B] hover:text-[#1E4D3B]"
                          }`}
                        >
                          {isPlayingThis ? (
                            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Play
                              className="h-3.5 w-3.5 text-[#1E4D3B]"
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
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#F4EFE6] px-3.5 py-1.5 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E5DFD3] whitespace-nowrap"
                    >
                      <BookOpen
                        className="h-3.5 w-3.5 text-[#1E4D3B]"
                        aria-hidden="true"
                      />
                      <span>{dict.readAndListen}</span>
                    </button>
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
