import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Download,
  Loader2,
  Play,
  Volume2,
  VolumeX,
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
import { getDiscourseDisplayTitle } from "./ArchiveView";

export type ReadingMode = "single" | "parallel";

interface BilingualReaderProps {
  dict: UiDictionary;
  locale: SiteLocale;
  allDiscourses: DiscourseRecord[];
  discourse: DiscourseRecord;
  transcriptCache: Record<string, LoadedTranscripts>;
  transcripts: LoadedTranscripts | undefined;
  isLoadingTranscript: boolean;
  readingMode: ReadingMode;
  selectedSingleLang: LanguageKey;
  parallelLangs: LanguageKey[];
  onSelectSingleLanguage: (lang: LanguageKey) => void;
  onSelectParallelMode: () => void;
  onToggleParallelColumn: (lang: LanguageKey) => void;
  onBackToIndex: () => void;
  onSelectDiscourse: (discourse: DiscourseRecord) => void;
  onPlayAudio: (discourse: DiscourseRecord, lang: LanguageKey) => void;
  onSeekAudio: (seconds: number) => void;
  activeAudioId: string | null;
  hasActiveAudioForDiscourse: boolean;
}

const ALL_LANGS: LanguageKey[] = ["viet", "eng", "burm"];

export function localeToLangKey(locale: SiteLocale): LanguageKey {
  if (locale === "vi") return "viet";
  if (locale === "my") return "burm";
  return "eng";
}

export function BilingualReader({
  dict,
  locale,
  allDiscourses,
  discourse,
  transcriptCache,
  transcripts,
  isLoadingTranscript,
  readingMode,
  selectedSingleLang,
  parallelLangs,
  onSelectSingleLanguage,
  onSelectParallelMode,
  onToggleParallelColumn,
  onBackToIndex,
  onSelectDiscourse,
  onPlayAudio,
  onSeekAudio,
  activeAudioId,
  hasActiveAudioForDiscourse,
}: BilingualReaderProps) {
  const currentIdx = allDiscourses.findIndex((d) => d.id === discourse.id);
  const prevDiscourse = currentIdx > 0 ? allDiscourses[currentIdx - 1] : null;
  const nextDiscourse =
    currentIdx >= 0 && currentIdx < allDiscourses.length - 1
      ? allDiscourses[currentIdx + 1]
      : null;

  // Put active website language first so stacked/narrow views always lead with the reader's language
  const orderedLangs = useMemo<LanguageKey[]>(() => {
    const preferred = localeToLangKey(locale);
    return [preferred, ...ALL_LANGS.filter((l) => l !== preferred)];
  }, [locale]);

  const availableTextLangs = useMemo(
    () => orderedLangs.filter((l) => Boolean(discourse.textFiles[l])),
    [discourse.textFiles, orderedLangs]
  );

  // Determine exact active single language (guaranteed to exist if any text file exists)
  const resolvedSingleLang: LanguageKey | null = useMemo(() => {
    if (availableTextLangs.length === 0) return null;
    if (availableTextLangs.includes(selectedSingleLang)) {
      return selectedSingleLang;
    }
    const localeKey = localeToLangKey(locale);
    if (availableTextLangs.includes(localeKey)) return localeKey;
    return availableTextLangs[0];
  }, [availableTextLangs, locale, selectedSingleLang]);

  const isUsingFallbackLanguage =
    readingMode === "single" &&
    resolvedSingleLang !== null &&
    resolvedSingleLang !== selectedSingleLang;

  // In Parallel mode, keep only languages that actually have text files (no empty dead columns)
  const effectiveParallelLangs = useMemo(() => {
    if (availableTextLangs.length < 2) return availableTextLangs;
    const active = availableTextLangs.filter((l) => parallelLangs.includes(l));
    return active.length > 0 ? active : availableTextLangs;
  }, [availableTextLangs, parallelLangs]);

  const isParallelActive =
    readingMode === "parallel" && effectiveParallelLangs.length >= 2;
  const colCount = isParallelActive ? effectiveParallelLangs.length : resolvedSingleLang ? 1 : 0;

  const relatedDiscourses = useMemo(() => {
    const others = allDiscourses.filter((d) => d.id !== discourse.id);
    const currentKw = new Set(discourse.keywords.map((k) => k.toLowerCase()));
    return others
      .map((d) => {
        let score = 0;
        if (d.sayadaw === discourse.sayadaw) score += 2;
        if (d.lineage === discourse.lineage) score += 1;
        for (const kw of d.keywords) {
          if (currentKw.has(kw.toLowerCase())) score += 3;
        }
        if (
          discourse.number &&
          d.number &&
          Math.abs(Number(d.number) - Number(discourse.number)) === 1
        ) {
          score += 2;
        }
        return { d, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.d);
  }, [allDiscourses, discourse]);

  const langLabel = (lang: LanguageKey) =>
    lang === "burm"
      ? dict.langBurm
      : lang === "eng"
        ? dict.langEng
        : dict.langViet;

  const audioButtonLabel = (lang: LanguageKey) =>
    lang === "burm"
      ? dict.audioBurm
      : lang === "eng"
        ? dict.audioEng
        : dict.audioViet;

  const langCode = (lang: LanguageKey) =>
    lang === "burm" ? "MY" : lang === "eng" ? "EN" : "VI";

  const htmlLang = (lang: LanguageKey) =>
    lang === "burm" ? "my" : lang === "viet" ? "vi" : "en";

  const { primary: primaryTitle, secondary: secondaryTitle } =
    getDiscourseDisplayTitle(discourse, transcripts, locale);

  const displayDate =
    locale === "vi"
      ? discourse.dateDisplayViet
      : locale === "my"
        ? discourse.dateDisplayMy
        : discourse.dateDisplayEng;

  const displaySayadaw =
    discourse.sayadaw === UNKNOWN_SAYADAW_KEY
      ? dict.unknownSayadaw
      : discourse.sayadaw;

  const rows = transcripts?.rows ?? [];

  return (
    <div
      className={`mx-auto px-5 pb-32 pt-7 sm:px-8 ${
        colCount === 3 ? "max-w-[1440px]" : "max-w-[1320px]"
      }`}
    >
      {/* Back to Index + Prev/Next Discourse Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] pb-5">
        <button
          type="button"
          onClick={onBackToIndex}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] transition-colors hover:text-[#1C1917] whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{dict.allDiscoursesBack}</span>
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {allDiscourses.map((item) => {
            const isActive = item.id === discourse.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDiscourse(item)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-[#1C1917] text-white"
                    : "text-[#57534E] hover:bg-[#EFEAE0] hover:text-[#1C1917]"
                }`}
              >
                {item.number || item.slugTitle.slice(0, 12)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!prevDiscourse}
            onClick={() => prevDiscourse && onSelectDiscourse(prevDiscourse)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5DFD3] bg-white px-2.5 py-1.5 text-xs text-[#57534E] transition-colors hover:text-[#1C1917] disabled:opacity-40 whitespace-nowrap"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dict.prevDiscourse}</span>
          </button>
          <button
            type="button"
            disabled={!nextDiscourse}
            onClick={() => nextDiscourse && onSelectDiscourse(nextDiscourse)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5DFD3] bg-white px-2.5 py-1.5 text-xs text-[#57534E] transition-colors hover:text-[#1C1917] disabled:opacity-40 whitespace-nowrap"
          >
            <span>{dict.nextDiscourse}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Editorial Discourse Header */}
      <header className="mt-8 border-b border-[#E5DFD3] pb-8">
        <p className="text-xs text-[#78716C]">
          <span>{displaySayadaw}</span>
          {discourse.lineage && discourse.lineage !== discourse.sayadaw && (
            <>
              <span aria-hidden="true"> · </span>
              <span>{discourse.lineage}</span>
            </>
          )}
          {discourse.number && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">No. {discourse.number}</span>
            </>
          )}
          {displayDate && (
            <>
              <span aria-hidden="true"> · </span>
              <span>{displayDate}</span>
            </>
          )}
          {rows.length > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">
                {rows.length} {dict.segmentsUnit}
              </span>
            </>
          )}
        </p>

        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
          {primaryTitle}
        </h1>
        {secondaryTitle && secondaryTitle !== primaryTitle && (
          <p className="mt-1 font-serif text-xl italic text-[#57534E]">
            {secondaryTitle}
          </p>
        )}

        {/* Independent Audio Strip + Explicit Single/Parallel Transcript Controls */}
        <div className="mt-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          {/* Independent Audio Buttons */}
          <div>
            <p className="mb-2 text-xs font-medium text-[#78716C]">
              {dict.audioSectionLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {orderedLangs.map((lang) => {
                const audio = discourse.audioFiles[lang];
                const trackId = `${discourse.id}:${lang}`;
                const isPlayingThis = activeAudioId === trackId;

                if (!audio) {
                  return (
                    <div
                      key={lang}
                      className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[#DDD7CC] bg-[#FAF8F4] px-3.5 py-2 text-xs text-[#A8A29E] whitespace-nowrap"
                    >
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {audioButtonLabel(lang)} · {dict.audioComingSoon}
                      </span>
                    </div>
                  );
                }

                return (
                  <div key={lang} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPlayAudio(discourse, lang)}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        isPlayingThis
                          ? "bg-[#1E4D3B] text-white"
                          : "border border-[#1E4D3B]/35 bg-white text-[#1E4D3B] hover:bg-[#1E4D3B]/5"
                      }`}
                    >
                      {isPlayingThis ? (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Play
                          className="h-3.5 w-3.5 translate-x-[0.5px]"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {audioButtonLabel(lang)}
                        {audio.size > 0 && ` · ${formatFileSize(audio.size)}`}
                      </span>
                    </button>

                    <a
                      href={audio.url}
                      download={audio.filename}
                      target="_blank"
                      rel="noreferrer"
                      title={`${dict.downloadAudio}: ${audio.filename}`}
                      aria-label={`${dict.downloadAudio}: ${audio.filename}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5DFD3] bg-white text-[#57534E] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Explicit Transcript Language Selector (Zero Inverted Toggle Trap) */}
          {availableTextLangs.length > 0 && (
            <div className="flex flex-col items-start lg:items-end gap-2">
              <p className="text-xs font-medium text-[#78716C]">
                {dict.readingSectionLabel}
              </p>
              <div
                role="tablist"
                aria-label={dict.readingSectionLabel}
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEAE0] p-1"
              >
                {availableTextLangs.map((lang) => {
                  const isActiveSingle =
                    !isParallelActive && resolvedSingleLang === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      role="tab"
                      aria-selected={isActiveSingle}
                      onClick={() => onSelectSingleLanguage(lang)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isActiveSingle
                          ? "bg-[#1E4D3B] text-white"
                          : "text-[#57534E] hover:bg-white/70 hover:text-[#1C1917]"
                      }`}
                    >
                      <span
                        className={`font-mono text-[10px] ${
                          isActiveSingle ? "text-white/80" : "text-[#78716C]"
                        }`}
                      >
                        {langCode(lang)}
                      </span>
                      <span>{langLabel(lang)}</span>
                    </button>
                  );
                })}

                {availableTextLangs.length >= 2 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isParallelActive}
                    onClick={onSelectParallelMode}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isParallelActive
                        ? "bg-[#1C1917] text-white"
                        : "text-[#57534E] hover:bg-white/70 hover:text-[#1C1917]"
                    }`}
                  >
                    <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {dict.modeParallel} ({availableTextLangs.length})
                    </span>
                  </button>
                )}
              </div>

              {/* Optional Per-Column Toggle when viewing 3-language Parallel Mode */}
              {isParallelActive && availableTextLangs.length === 3 && (
                <div className="flex items-center gap-2 text-[11px] text-[#78716C]">
                  {availableTextLangs.map((lang) => {
                    const checked = effectiveParallelLangs.includes(lang);
                    const disabled =
                      checked && effectiveParallelLangs.length <= 2;
                    return (
                      <label
                        key={lang}
                        className={`inline-flex items-center gap-1 select-none ${
                          disabled ? "opacity-60" : "cursor-pointer hover:text-[#1C1917]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => onToggleParallelColumn(lang)}
                          className="accent-[#1E4D3B]"
                        />
                        <span>{langLabel(lang)}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {isUsingFallbackLanguage && (
          <p className="mt-4 rounded-lg border border-[#E5DFD3] bg-[#F4EFE6] px-4 py-2.5 text-xs text-[#57534E]">
            {dict.fallbackLangNotice}
          </p>
        )}
      </header>

      {/* Manuscript Reading Canvas */}
      {isLoadingTranscript && rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Loader2
            className="h-5 w-5 animate-spin text-[#1E4D3B]"
            aria-hidden="true"
          />
          <p className="mt-3 text-xs text-[#78716C]">{dict.loadingTranscript}</p>
        </div>
      ) : colCount === 0 || rows.length === 0 ? (
        <div className="mx-auto mt-10 max-w-2xl rounded-xl border border-[#E5DFD3] bg-white px-8 py-14 text-center">
          <p className="text-sm leading-relaxed text-[#57534E]">
            {dict.transcriptComingSoon}
          </p>
        </div>
      ) : !isParallelActive && resolvedSingleLang ? (
        /* Single-Language Monograph Mode (strictly renders ONLY resolvedSingleLang) */
        <article className="mx-auto mt-10 max-w-2xl rounded-xl border border-[#E5DFD3] bg-white px-7 py-10 sm:px-12 sm:py-12">
          <p className="text-xs font-medium tracking-wide uppercase text-[#78716C]">
            {langLabel(resolvedSingleLang)}{" "}
            <span className="font-mono text-[11px] text-[#A8A29E]">
              · {langCode(resolvedSingleLang)}
            </span>
          </p>
          <div className="mt-6 space-y-6">
            {rows.map((row) => {
              const seg = row[resolvedSingleLang];
              if (!seg) return null;
              return (
                <div key={row.key}>
                  {row.timestamp && (
                    <button
                      type="button"
                      onClick={() => {
                        if (row.seconds !== null) onSeekAudio(row.seconds);
                      }}
                      className="mb-1.5 inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#78716C] hover:text-[#1E4D3B]"
                    >
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>{row.timestamp}</span>
                    </button>
                  )}
                  <p
                    lang={htmlLang(resolvedSingleLang)}
                    className="text-base leading-[1.85] text-[#1C1917]"
                  >
                    {seg.text}
                  </p>
                </div>
              );
            })}
          </div>
        </article>
      ) : (
        /* Adaptive 2-Column or 3-Column Parallel Timestamp-Aligned Reader */
        <div className="mt-8 overflow-hidden rounded-xl border border-[#E5DFD3] bg-white">
          <div
            className={`hidden border-b border-[#E5DFD3] bg-[#FAF9F6] px-6 py-3 lg:grid ${
              effectiveParallelLangs.length === 3
                ? "lg:grid-cols-3"
                : "lg:grid-cols-2"
            }`}
          >
            {effectiveParallelLangs.map((lang, idx) => (
              <p
                key={lang}
                className={`text-xs font-medium text-[#57534E] ${
                  idx > 0 ? "lg:pl-7" : ""
                }`}
              >
                {langLabel(lang)}{" "}
                <span className="font-mono text-[11px] text-[#A8A29E]">
                  · {langCode(lang)}
                </span>
              </p>
            ))}
          </div>

          <div className="divide-y divide-[#EFEAE0]">
            {rows.map((row, rowIdx) => (
              <div key={row.key} className="px-6 py-5">
                <div className="mb-3 flex items-center gap-2.5 text-[11px] text-[#78716C]">
                  <span className="font-mono tabular-nums text-[#A8A29E]">
                    {String(rowIdx + 1).padStart(2, "0")}
                  </span>
                  {row.timestamp && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (row.seconds !== null) onSeekAudio(row.seconds);
                        }}
                        title={
                          hasActiveAudioForDiscourse
                            ? `Seek audio to ${row.timestamp}`
                            : row.timestamp
                        }
                        className="inline-flex items-center gap-1 font-mono tabular-nums text-[#57534E] transition-colors hover:text-[#1E4D3B]"
                      >
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>{row.timestamp}</span>
                      </button>
                    </>
                  )}
                </div>

                <div
                  className={`grid grid-cols-1 gap-5 lg:gap-0 ${
                    effectiveParallelLangs.length === 3
                      ? "lg:grid-cols-3"
                      : "lg:grid-cols-2"
                  }`}
                >
                  {effectiveParallelLangs.map((lang, colIdx) => {
                    const seg = row[lang];
                    return (
                      <div
                        key={lang}
                        className={`${
                          colIdx > 0
                            ? "border-t border-[#EFEAE0] pt-4 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0"
                            : ""
                        } ${
                          colIdx < effectiveParallelLangs.length - 1
                            ? "lg:pr-7"
                            : ""
                        }`}
                      >
                        <p className="mb-1 text-[11px] font-medium text-[#A8A29E] lg:hidden">
                          {langLabel(lang)}
                        </p>
                        <p
                          lang={htmlLang(lang)}
                          className={`leading-[1.82] text-[#1C1917] ${
                            effectiveParallelLangs.length === 3
                              ? "text-[14.5px]"
                              : "text-[15px]"
                          }`}
                        >
                          {seg?.text ?? (
                            <span className="italic text-[#A8A29E]">—</span>
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Related Discourses Strip for Seamless Casual Exploration */}
      {relatedDiscourses.length > 0 && (
        <section className="mt-14 border-t border-[#E5DFD3] pt-9">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
            {dict.relatedDiscoursesTitle}
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {relatedDiscourses.map((rel) => {
              const relTr = transcriptCache[rel.id];
              const { primary } = getDiscourseDisplayTitle(rel, relTr, locale);
              const excerpt =
                locale === "vi"
                  ? relTr?.previews.viet || relTr?.previews.eng
                  : locale === "my"
                    ? relTr?.previews.burm || relTr?.previews.eng
                    : relTr?.previews.eng || relTr?.previews.viet;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectDiscourse(rel)}
                  className="rounded-xl border border-[#E5DFD3] bg-white p-5 text-left transition-colors hover:border-[#1E4D3B]/50 hover:bg-[#FAF8F4]"
                >
                  <p className="font-mono text-[11px] tabular-nums text-[#78716C]">
                    {rel.number || "—"} ·{" "}
                    {rel.sayadaw === UNKNOWN_SAYADAW_KEY
                      ? dict.unknownSayadaw
                      : rel.sayadaw}
                  </p>
                  <p className="mt-1.5 font-serif text-lg font-semibold text-[#1C1917]">
                    {primary}
                  </p>
                  {excerpt && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#57534E]">
                      {excerpt}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
