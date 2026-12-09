import {
  BookOpen,
  Play,
  RefreshCw,
  Search,
  Volume2,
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
      Array.from(
        new Set(allDiscourses.map((d) => d.lineage).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [allDiscourses]
  );

  const availableSayadaws = useMemo(
    () =>
      Array.from(
        new Set(allDiscourses.map((d) => d.sayadaw).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [allDiscourses]
  );

  const availableTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of allDiscourses) {
      for (const kw of d.keywords) {
        const clean = kw.trim();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
      if (
        d.slugTitle &&
        /^[a-zA-Z\s]+$/.test(d.slugTitle) &&
        d.slugTitle.length <= 28
      ) {
        counts.set(d.slugTitle, (counts.get(d.slugTitle) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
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
      if (
        availabilityFilter === "audio" &&
        Object.keys(d.audioFiles).length === 0
      ) {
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
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        {/* Clean Natural-Case Section Header — No All-Caps Eyebrows */}
        <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]">
              {dict.navDiscourses}
            </h2>
            <span className="text-sm tabular-nums text-[var(--text-muted)]">
              {filteredDiscourses.length} / {allDiscourses.length}{" "}
              {dict.discoursesUnit}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.clearFilters}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[var(--accent)] ${
                  isRefreshing ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              />
              <span>{dict.syncAssets}</span>
            </button>
          </div>
        </div>

        {/* Light, Breathable Discovery Toolbar */}
        <div className="space-y-3.5 border-b border-[var(--border-subtle)] pb-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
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
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent)] focus:bg-[var(--bg-canvas)] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label={dict.lineageLabel}
                value={selectedLineage}
                onChange={(e) => onSelectLineage(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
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
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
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
                  className={`min-h-[36px] rounded-lg border px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}

            {availableTopics.length > 0 && (
              <span
                className="mx-1 text-[var(--border-strong)]"
                aria-hidden="true"
              >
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
                  className={`min-h-[36px] rounded-lg border px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-white"
                      : "border-transparent bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {topic}
                </button>
              );
            })}
          </div>
        </div>

        {/* Open, Airy Editorial Reading List (No Heavy Card Box!) */}
        <div className="divide-y divide-[var(--border-subtle)]">
          {allDiscourses.length === 0 ? (
            <div className="px-4 py-16 text-center text-sm text-[var(--text-muted)]">
              {dict.emptyCatalog}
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
                      {discourse.number || "—"}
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
                      </div>
                    </div>
                  </button>

                  {/* Calm Audio Controls (Only Available Languages) + Open Reader */}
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
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] whitespace-nowrap"
                    >
                      <BookOpen
                        className="h-3.5 w-3.5 text-[var(--accent)]"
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
