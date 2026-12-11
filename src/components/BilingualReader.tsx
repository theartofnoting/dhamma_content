import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Loader2,
  Minus,
  Play,
  Plus,
  Volume2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  formatFileSize,
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
} from "../data/lectures";
import { UNKNOWN_SAYADAW_KEY } from "../shared/catalog";
import type { GitHubRepoTarget, VisualGuide } from "../types/archive";
import { getDiscourseDisplayTitle } from "./ArchiveView";
import {
  VisualGuideLightbox,
  VisualSummaryStrip,
} from "./VisualGuideLightbox";

export type ReadingMode = "single" | "parallel";
type ReadingTextScale = "compact" | "comfort" | "large";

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
  backLabel?: string;
  relatedTitle?: string;
  jumpSelectLabel?: string;
  linkedVisualGuides?: VisualGuide[];
  repoTarget?: GitHubRepoTarget;
}

const ALL_LANGS: LanguageKey[] = ["viet", "eng", "burm"];
const TEXT_SCALES: ReadingTextScale[] = ["compact", "comfort", "large"];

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
  backLabel,
  relatedTitle,
  jumpSelectLabel,
  linkedVisualGuides = [],
  repoTarget,
}: BilingualReaderProps) {
  const [textScale, setTextScale] = useState<ReadingTextScale>("comfort");
  const [activeVisualGuide, setActiveVisualGuide] =
    useState<VisualGuide | null>(null);

  const currentIdx = allDiscourses.findIndex((d) => d.id === discourse.id);
  const prevDiscourse = currentIdx > 0 ? allDiscourses[currentIdx - 1] : null;
  const nextDiscourse =
    currentIdx >= 0 && currentIdx < allDiscourses.length - 1
      ? allDiscourses[currentIdx + 1]
      : null;

  const orderedLangs = useMemo<LanguageKey[]>(() => {
    const preferred = localeToLangKey(locale);
    return [preferred, ...ALL_LANGS.filter((l) => l !== preferred)];
  }, [locale]);

  const availableTextLangs = useMemo(
    () => orderedLangs.filter((l) => Boolean(discourse.textFiles[l])),
    [discourse.textFiles, orderedLangs]
  );

  const availableAudioLangs = useMemo(
    () => orderedLangs.filter((l) => Boolean(discourse.audioFiles[l])),
    [discourse.audioFiles, orderedLangs]
  );

  const missingAudioLangs = useMemo(
    () => orderedLangs.filter((l) => !discourse.audioFiles[l]),
    [discourse.audioFiles, orderedLangs]
  );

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

  const effectiveParallelLangs = useMemo(() => {
    if (availableTextLangs.length < 2) return availableTextLangs;
    const active = availableTextLangs.filter((l) => parallelLangs.includes(l));
    return active.length > 0 ? active : availableTextLangs;
  }, [availableTextLangs, parallelLangs]);

  const isParallelActive =
    readingMode === "parallel" && effectiveParallelLangs.length >= 2;
  const colCount = isParallelActive
    ? effectiveParallelLangs.length
    : resolvedSingleLang
      ? 1
      : 0;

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

  const singleProseClass =
    textScale === "compact"
      ? "text-[15.5px] leading-[1.85]"
      : textScale === "large"
        ? "text-[19.5px] leading-[1.95]"
        : "text-[17.5px] leading-[1.9]";

  const parallelProseClass =
    textScale === "compact"
      ? "text-[14.5px] leading-[1.8]"
      : textScale === "large"
        ? "text-[17.5px] leading-[1.9]"
        : "text-[16px] leading-[1.85]";

  const scaleIdx = TEXT_SCALES.indexOf(textScale);

  return (
    <div
      className={`mx-auto pb-28 pt-5 sm:px-8 sm:pb-32 sm:pt-8 ${
        !isParallelActive
          ? "max-w-[900px]"
          : colCount === 3
            ? "max-w-[1380px]"
            : "max-w-[1200px]"
      }`}
    >
      {/* Calm Back + Discourse Jump + Prev/Next Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 pb-4 sm:px-0">
        <button
          type="button"
          onClick={onBackToIndex}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel ?? dict.allDiscoursesBack}</span>
        </button>

        {allDiscourses.length > 1 && (
          <div className="hidden md:block max-w-xs flex-1">
            <select
              aria-label={jumpSelectLabel ?? "Jump to discourse"}
              value={discourse.id}
              onChange={(e) => {
                const found = allDiscourses.find((d) => d.id === e.target.value);
                if (found) onSelectDiscourse(found);
              }}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-canvas)] focus:outline-none"
            >
              {allDiscourses.map((item) => {
                const { primary } = getDiscourseDisplayTitle(
                  item,
                  transcriptCache[item.id],
                  locale
                );
                return (
                  <option key={item.id} value={item.id}>
                    {item.number ? `${item.number} · ` : ""}
                    {primary}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!prevDiscourse}
            onClick={() => prevDiscourse && onSelectDiscourse(prevDiscourse)}
            aria-label={dict.prevDiscourse}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-35 whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{dict.prevDiscourse}</span>
          </button>
          <button
            type="button"
            disabled={!nextDiscourse}
            onClick={() => nextDiscourse && onSelectDiscourse(nextDiscourse)}
            aria-label={dict.nextDiscourse}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-35 whitespace-nowrap"
          >
            <span className="hidden sm:inline">{dict.nextDiscourse}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Serene Discourse Header */}
      <header className="mt-6 px-4 pb-6 sm:mt-10 sm:border-b sm:border-[var(--border-subtle)] sm:px-0 sm:pb-8">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--text-muted)]">
          <span className="font-medium text-[var(--text-secondary)]">
            {displaySayadaw}
          </span>
          {discourse.lineage && discourse.lineage !== discourse.sayadaw && (
            <>
              <span aria-hidden="true">·</span>
              <span>{discourse.lineage}</span>
            </>
          )}
          {discourse.number && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                No. {discourse.number}
              </span>
            </>
          )}
          {displayDate && (
            <>
              <span aria-hidden="true">·</span>
              <span>{displayDate}</span>
            </>
          )}
          {rows.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {rows.length} {dict.segmentsUnit}
              </span>
            </>
          )}
        </p>

        <h1 className="mt-2.5 font-serif text-[26px] font-medium leading-[1.24] text-[var(--text-primary)] sm:mt-3 sm:text-[38px]">
          {primaryTitle}
        </h1>
        {secondaryTitle && secondaryTitle !== primaryTitle && (
          <p className="mt-1.5 font-serif text-base italic leading-snug text-[var(--text-secondary)] sm:text-lg">
            {secondaryTitle}
          </p>
        )}

        {/* Audio + Reading Mode + Text-Size Controls */}
        <div
          className={`mt-5 flex flex-col gap-4 sm:mt-7 sm:gap-5 ${
            isParallelActive
              ? "lg:flex-row lg:items-end lg:justify-between"
              : ""
          }`}
        >
          <div className="min-w-0 space-y-2">
            {availableAudioLangs.length > 0 ? (
              <>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {dict.audioSectionLabel}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {availableAudioLangs.map((lang) => {
                    const audio = discourse.audioFiles[lang]!;
                    const trackId = `${discourse.id}:${lang}`;
                    const isPlayingThis = activeAudioId === trackId;

                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onPlayAudio(discourse, lang)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap sm:min-h-[42px] sm:gap-2 ${
                          isPlayingThis
                            ? "bg-[var(--accent)] text-white"
                            : "border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        }`}
                      >
                        {isPlayingThis ? (
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Play
                            className="h-3.5 w-3.5 translate-x-[0.5px]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="sm:hidden">{langLabel(lang)}</span>
                        <span className="hidden sm:inline">
                          {audioButtonLabel(lang)}
                          {audio.size > 0 && ` · ${formatFileSize(audio.size)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {missingAudioLangs.length > 0 && (
                  <p className="text-xs text-[var(--text-muted)]">
                    {dict.audioComingSoon}:{" "}
                    {missingAudioLangs.map((l) => langLabel(l)).join(", ")}
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                {dict.audioSectionLabel}: {dict.audioComingSoon}
              </p>
            )}
          </div>

          {availableTextLangs.length > 0 && (
            <div
              className={`flex shrink-0 flex-col items-start gap-2 ${
                isParallelActive ? "lg:items-end" : "w-full"
              }`}
            >
              <div
                className={`flex w-full flex-wrap items-center justify-between gap-2 ${
                  isParallelActive ? "lg:w-auto lg:justify-end" : ""
                }`}
              >
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {dict.readingSectionLabel}
                </p>

                <div
                  role="group"
                  aria-label="Text size"
                  className={`inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 ${
                    !isParallelActive ? "sm:hidden" : ""
                  }`}
                >
                  <button
                    type="button"
                    aria-label="Decrease text size"
                    disabled={scaleIdx === 0}
                    onClick={() =>
                      setTextScale(TEXT_SCALES[Math.max(0, scaleIdx - 1)])
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="px-1.5 font-serif text-xs font-medium text-[var(--text-secondary)] select-none">
                    Aa
                  </span>
                  <button
                    type="button"
                    aria-label="Increase text size"
                    disabled={scaleIdx === TEXT_SCALES.length - 1}
                    onClick={() =>
                      setTextScale(
                        TEXT_SCALES[
                          Math.min(TEXT_SCALES.length - 1, scaleIdx + 1)
                        ]
                      )
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                className={`flex w-full flex-wrap items-center gap-3 ${
                  !isParallelActive ? "sm:justify-between" : "lg:justify-end"
                }`}
              >
                <div
                  role="tablist"
                  aria-label={dict.readingSectionLabel}
                  className="flex w-full flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1 sm:inline-flex sm:w-auto sm:flex-nowrap"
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
                        className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap sm:flex-initial ${
                          isActiveSingle
                            ? "bg-[var(--accent)] text-white"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span
                          className={`font-mono text-[10px] ${
                            isActiveSingle
                              ? "text-white/80"
                              : "text-[var(--text-muted)]"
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
                      className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap sm:flex-initial ${
                        isParallelActive
                          ? "bg-[var(--text-primary)] text-white"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {dict.modeParallel} ({availableTextLangs.length})
                      </span>
                    </button>
                  )}
                </div>

                {!isParallelActive && (
                  <div
                    role="group"
                    aria-label="Text size"
                    className="hidden items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 sm:inline-flex"
                  >
                    <button
                      type="button"
                      aria-label="Decrease text size"
                      disabled={scaleIdx === 0}
                      onClick={() =>
                        setTextScale(TEXT_SCALES[Math.max(0, scaleIdx - 1)])
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="px-1.5 font-serif text-xs font-medium text-[var(--text-secondary)] select-none">
                      Aa
                    </span>
                    <button
                      type="button"
                      aria-label="Increase text size"
                      disabled={scaleIdx === TEXT_SCALES.length - 1}
                      onClick={() =>
                        setTextScale(
                          TEXT_SCALES[
                            Math.min(TEXT_SCALES.length - 1, scaleIdx + 1)
                          ]
                        )
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {isParallelActive && availableTextLangs.length === 3 && (
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                  {availableTextLangs.map((lang) => {
                    const checked = effectiveParallelLangs.includes(lang);
                    const disabled =
                      checked && effectiveParallelLangs.length <= 2;
                    return (
                      <label
                        key={lang}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 select-none ${
                          disabled
                            ? "opacity-60"
                            : "cursor-pointer hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => onToggleParallelColumn(lang)}
                          className="h-4 w-4 accent-[var(--accent)]"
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
          <p className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
            {dict.fallbackLangNotice}
          </p>
        )}

        <VisualSummaryStrip
          guides={linkedVisualGuides}
          dict={dict}
          locale={locale}
          repoTarget={repoTarget}
          onOpenGuide={setActiveVisualGuide}
        />
      </header>

      {/* Luminous, Breathable Reading Canvas */}
      {isLoadingTranscript && rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Loader2
            className="h-5 w-5 animate-spin text-[var(--accent)]"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            {dict.loadingTranscript}
          </p>
        </div>
      ) : colCount === 0 || rows.length === 0 ? (
        <div className="mx-4 mt-8 max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center sm:mx-auto sm:mt-10 sm:px-8">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            {dict.transcriptComingSoon}
          </p>
        </div>
      ) : !isParallelActive && resolvedSingleLang ? (
        /* Single-Language Open Book Page — unified edge-to-edge with 900px header frame */
        <article className="bg-[var(--bg-canvas)] px-4 py-7 sm:mt-8 sm:px-0 sm:py-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {langLabel(resolvedSingleLang)}
            <span aria-hidden="true"> · </span>
            <span className="font-mono text-[11px]">
              {langCode(resolvedSingleLang)}
            </span>
          </p>
          <div className="mt-7 space-y-7 sm:space-y-8">
            {rows.map((row) => {
              const seg = row[resolvedSingleLang];
              if (!seg) return null;
              return (
                <div key={row.key}>
                  {row.timestamp &&
                    (availableAudioLangs.length > 0 && row.seconds !== null ? (
                      <button
                        type="button"
                        onClick={() => onSeekAudio(row.seconds!)}
                        title={
                          hasActiveAudioForDiscourse
                            ? `Seek audio to ${row.timestamp}`
                            : `${dict.ctaListen} (${row.timestamp})`
                        }
                        className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
                      >
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{row.timestamp}</span>
                      </button>
                    ) : (
                      <span className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{row.timestamp}</span>
                      </span>
                    ))}
                  <p
                    lang={htmlLang(resolvedSingleLang)}
                    className={`${singleProseClass} text-[var(--text-primary)]`}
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
        <div className="border-y border-[var(--border-subtle)] bg-[var(--bg-canvas)] sm:mt-8 sm:overflow-hidden sm:rounded-2xl sm:border">
          <div
            className={`hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-3.5 lg:grid ${
              effectiveParallelLangs.length === 3
                ? "lg:grid-cols-3"
                : "lg:grid-cols-2"
            }`}
          >
            {effectiveParallelLangs.map((lang, idx) => (
              <p
                key={lang}
                className={`text-xs font-semibold text-[var(--text-secondary)] ${
                  idx > 0 ? "lg:pl-7" : ""
                }`}
              >
                {langLabel(lang)}{" "}
                <span className="font-mono text-[11px] font-normal text-[var(--text-muted)]">
                  · {langCode(lang)}
                </span>
              </p>
            ))}
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {rows.map((row, rowIdx) => (
              <div key={row.key} className="px-5 py-6 sm:px-6">
                <div className="mb-3.5 flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
                  <span className="font-mono tabular-nums">
                    {String(rowIdx + 1).padStart(2, "0")}
                  </span>
                  {row.timestamp && (
                    <>
                      <span aria-hidden="true">·</span>
                      {availableAudioLangs.length > 0 &&
                      row.seconds !== null ? (
                        <button
                          type="button"
                          onClick={() => onSeekAudio(row.seconds!)}
                          title={
                            hasActiveAudioForDiscourse
                              ? `Seek audio to ${row.timestamp}`
                              : `${dict.ctaListen} (${row.timestamp})`
                          }
                          className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{row.timestamp}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text-muted)]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{row.timestamp}</span>
                        </span>
                      )}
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
                            ? "border-t border-[var(--border-subtle)] pt-4 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0"
                            : ""
                        } ${
                          colIdx < effectiveParallelLangs.length - 1
                            ? "lg:pr-7"
                            : ""
                        }`}
                      >
                        <p className="mb-1.5 text-xs font-semibold text-[var(--text-muted)] lg:hidden">
                          {langLabel(lang)}
                        </p>
                        <p
                          lang={htmlLang(lang)}
                          className={`${parallelProseClass} text-[var(--text-primary)]`}
                        >
                          {seg?.text ?? (
                            <span className="italic text-[var(--text-muted)]">
                              —
                            </span>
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

      {/* Related Discourses Strip */}
      {relatedDiscourses.length > 0 && (
        <section className="mt-14 border-t border-[var(--border-subtle)] px-4 pt-10 sm:px-0">
          <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
            {relatedTitle ?? dict.relatedDiscoursesTitle}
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
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-left transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--bg-surface)]"
                >
                  <p className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    {rel.number || "—"} ·{" "}
                    {rel.sayadaw === UNKNOWN_SAYADAW_KEY
                      ? dict.unknownSayadaw
                      : rel.sayadaw}
                  </p>
                  <p className="mt-1.5 font-serif text-lg font-medium text-[var(--text-primary)]">
                    {primary}
                  </p>
                  {excerpt && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {excerpt}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}
      {activeVisualGuide && (
        <VisualGuideLightbox
          guide={activeVisualGuide}
          dict={dict}
          locale={locale}
          repoTarget={repoTarget}
          lineageName={discourse.lineage}
          sayadawName={displaySayadaw}
          onClose={() => setActiveVisualGuide(null)}
        />
      )}
    </div>
  );
}
