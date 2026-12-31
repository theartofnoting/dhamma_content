import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Heart,
  Loader2,
  Minus,
  NotebookPen,
  Pause,
  PencilLine,
  Play,
  Plus,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveVerifiedReaderCues } from "../data/verifiedReaderCues";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  formatFileSize,
  formatTimecode,
  type DiscourseRecord,
  type LanguageKey,
  type LoadedTranscripts,
} from "../data/lectures";
import {
  extractPaliTermsFromText,
  loadMasteredPaliIds,
  loadPaliHighlightEnabled,
  saveMasteredPaliIds,
  savePaliHighlightEnabled,
  type PaliTerm,
} from "../data/paliGlossary";
import {
  formatDiscourseNumberLabel,
  isDatedTeacherNumber,
  UNKNOWN_SAYADAW_KEY,
} from "../shared/catalog";
import type { GitHubRepoTarget, VisualGuide } from "../types/archive";
import { buildCreditLine, type ShareOutcome } from "../utils/shareDiscourse";
import { CopyCreditButton } from "./CopyCreditButton";
import { isCondensedText } from "../utils/condensedText";
import { getDiscourseDisplayTitle } from "../utils/discourseTitle";
import { PaliHighlightedText, PaliTermQuickModal } from "./PaliHighlightedText";
import { PaliStudyPanel, type PaliStudyTab } from "./PaliStudyPanel";
import { REDISTRIBUTION_POLICY_COPY } from "./RedistributionPolicySection";
import { VisualGuideLightbox, VisualSummaryStrip } from "./VisualGuideLightbox";
import { OriginalRecordingPlayer } from "./OriginalRecordingPlayer";
import { ReaderCatalogLinks } from "./ReaderCatalogLinks";
import { parseIndexedReadingRange, isIndexedReadingExcerptValid } from "../shared/transcriptPolicy";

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
  onBrowseCatalog?: (lineage: string, sayadaw: string) => void;
  onSelectDiscourse: (discourse: DiscourseRecord) => void;
  onPlayAudio: (discourse: DiscourseRecord, lang: LanguageKey) => void;
  onSeekAudio: (seconds: number, lang?: LanguageKey) => void;
  activeAudioId: string | null;
  isAudioPlaying: boolean;
  isFavorite?: boolean;
  personalNote?: string;
  onToggleFavorite?: (recordId: string) => void;
  onSavePersonalNote?: (recordId: string, content: string) => void;
  onShareDiscourse?: (discourse: DiscourseRecord) => Promise<ShareOutcome>;
  onClearPersonalNote?: (recordId: string) => void;
  backLabel?: string;
  relatedTitle?: string;
  jumpSelectLabel?: string;
  linkedVisualGuides?: VisualGuide[];
  repoTarget?: GitHubRepoTarget;
  onOpenBurmeseProofread?: (record: DiscourseRecord) => void;
  onOpenRedistributionPolicy?: () => void;
}

const ALL_LANGS: LanguageKey[] = ["viet", "eng", "burm"];
const TEXT_SCALES: ReadingTextScale[] = ["compact", "comfort", "large"];
const TEXT_SCALE_STORAGE_KEY = "vb_reader_text_scale";

function loadTextScale(): ReadingTextScale {
  try {
    const saved = window.localStorage.getItem(TEXT_SCALE_STORAGE_KEY);
    return TEXT_SCALES.find((scale) => scale === saved) ?? "comfort";
  } catch {
    return "comfort";
  }
}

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
  readingMode: requestedReadingMode,
  selectedSingleLang,
  parallelLangs,
  onSelectSingleLanguage,
  onSelectParallelMode,
  onToggleParallelColumn,
  onBackToIndex,
  onBrowseCatalog,
  onSelectDiscourse,
  onPlayAudio,
  onSeekAudio,
  activeAudioId,
  isAudioPlaying,
  isFavorite = false,
  personalNote = "",
  onToggleFavorite,
  onSavePersonalNote,
  onShareDiscourse,
  onClearPersonalNote,
  backLabel,
  relatedTitle,
  jumpSelectLabel,
  linkedVisualGuides = [],
  repoTarget,
  onOpenBurmeseProofread,
  onOpenRedistributionPolicy,
}: BilingualReaderProps) {
  // Separate original-language streams are not sentence-aligned translations.
  const indexedRange = parseIndexedReadingRange(discourse.indexedReadingRange, discourse.readingCoverage);
  const rangeTime = (seconds: number) => formatTimecode(Math.round(seconds));
  const indexedRangeNotice = indexedRange ? dict.indexedReadingRangeNotice
    .replace("{start}", rangeTime(indexedRange.startSeconds))
    .replace("{end}", rangeTime(indexedRange.endSeconds))
    .replace("{duration}", rangeTime(indexedRange.durationSeconds))
    .replace("{before}", rangeTime(indexedRange.startSeconds))
    .replace("{after}", rangeTime(indexedRange.durationSeconds - indexedRange.endSeconds)) : null;
  const indexedExcerptNotice = discourse.indexedReadingExcerpt === true && isIndexedReadingExcerptValid(discourse) ? dict.indexedReadingExcerptNotice : null;
  const independent = discourse.transcriptAlignment === "independent";
  const readingMode = independent ? "single" : requestedReadingMode;
  const [textScale, setTextScale] = useState<ReadingTextScale>(() =>
    loadTextScale()
  );
  const changeTextScale = (next: ReadingTextScale) => {
    setTextScale(next);
    try {
      window.localStorage.setItem(TEXT_SCALE_STORAGE_KEY, next);
    } catch {
      // Private mode: the size still applies until the page is closed.
    }
  };
  const [activeVisualGuide, setActiveVisualGuide] =
    useState<VisualGuide | null>(null);
  const [paliHighlightEnabled, setPaliHighlightEnabled] = useState<boolean>(
    () => loadPaliHighlightEnabled()
  );
  const [masteredPaliIds, setMasteredPaliIds] = useState<string[]>(() =>
    loadMasteredPaliIds()
  );
  const [selectedPaliTerm, setSelectedPaliTerm] = useState<PaliTerm | null>(
    null
  );
  const [paliStudyInitialTab, setPaliStudyInitialTab] =
    useState<PaliStudyTab | null>(null);
  const [shareState, setShareState] = useState<"shared" | "copied" | null>(
    null
  );
  const [isMobileNoteOpen, setIsMobileNoteOpen] = useState(false);
  const shareTimerRef = useRef<number | null>(null);

  const handleShareClick = useCallback(async () => {
    if (!onShareDiscourse) return;
    const outcome = await onShareDiscourse(discourse);
    if (outcome === "failed") return;
    if (shareTimerRef.current) {
      window.clearTimeout(shareTimerRef.current);
    }
    setShareState(outcome);
    shareTimerRef.current = window.setTimeout(() => {
      setShareState(null);
    }, 2200);
  }, [discourse, onShareDiscourse]);

  const masteredPaliSet = useMemo(
    () => new Set(masteredPaliIds),
    [masteredPaliIds]
  );

  const handleTogglePaliHighlight = useCallback(() => {
    setPaliHighlightEnabled((prev) => {
      const next = !prev;
      savePaliHighlightEnabled(next);
      return next;
    });
  }, []);

  const handleToggleMasteredPali = useCallback((termId: string) => {
    setMasteredPaliIds((prev) => {
      const next = prev.includes(termId)
        ? prev.filter((id) => id !== termId)
        : [...prev, termId];
      saveMasteredPaliIds(next);
      return next;
    });
  }, []);

  // Talk numbers restart for every teacher, so stepping and jumping stay within one teacher.
  const teacherDiscourses = useMemo(
    () =>
      allDiscourses.filter(
        (d) =>
          d.sayadaw === discourse.sayadaw && d.lineage === discourse.lineage
      ),
    [allDiscourses, discourse.lineage, discourse.sayadaw]
  );
  const currentIdx = teacherDiscourses.findIndex((d) => d.id === discourse.id);
  const prevDiscourse =
    currentIdx > 0 ? teacherDiscourses[currentIdx - 1] : null;
  const nextDiscourse =
    currentIdx >= 0 && currentIdx < teacherDiscourses.length - 1
      ? teacherDiscourses[currentIdx + 1]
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
  const [verifiedCueState, setVerifiedCueState] = useState<{
    record: DiscourseRecord;
    raw: LoadedTranscripts["raw"];
    byLanguage: Partial<Record<LanguageKey, ReadonlyMap<string, number>>>;
  } | null>(null);
  useEffect(() => {
    if (!transcripts?.raw) return;
    const raw = transcripts.raw;
    let cancelled = false;
    void Promise.all((["eng", "viet"] as const).map(async (lang) =>
      [lang, await resolveVerifiedReaderCues(discourse, lang, raw[lang])] as const
    )).then(entries => {
      if (!cancelled) setVerifiedCueState({ record: discourse, raw, byLanguage: Object.fromEntries(entries) });
    });
    return () => { cancelled = true; };
  }, [discourse, transcripts]);
  const verifiedCues = verifiedCueState?.record === discourse &&
    verifiedCueState.raw === transcripts?.raw ? verifiedCueState.byLanguage : undefined;
  const renderVerifiedCue = (lang: LanguageKey, seconds: number) => (
    <button type="button" onClick={() => onSeekAudio(seconds, lang)}
      title={`${langLabel(lang)} · ${formatTimecode(seconds)}`} aria-label={`${langLabel(lang)} · ${formatTimecode(seconds)}`}
      className="inline-flex items-center gap-1 font-mono text-[11.5px] tabular-nums text-[var(--text-muted)] hover:text-[var(--accent)]">
      <Clock className="h-3 w-3" aria-hidden="true" />
      <span>{formatTimecode(seconds)}</span>
    </button>
  );
  // Independent streams are displayed one language at a time, so report the
  // selected stream's paragraph count rather than the sum of all languages.
  const displayedSegmentCount = independent && resolvedSingleLang
    ? rows.filter(row => Boolean(row[resolvedSingleLang])).length
    : rows.length;
  const hasAnyTimestamp = useMemo(
    () => rows.some((r) => Boolean(r.timestamp)),
    [rows]
  );

  // ADR-021 fallback: unverified/source times still refer only to Burmese. The verified
  // reading buttons above explicitly select their matching language audio.
  const isOtherReadingLoaded = (["viet", "eng"] as LanguageKey[]).some(
    (l) => activeAudioId === `${discourse.id}:${l}`
  );
  const canSeek = Boolean(discourse.audioFiles.burm) && !isOtherReadingLoaded;
  const isCondensed = useMemo(
    () =>
      (isParallelActive
        ? effectiveParallelLangs
        : resolvedSingleLang
          ? [resolvedSingleLang]
          : []
      ).some((l) => isCondensedText(rows, l)),
    [effectiveParallelLangs, isParallelActive, resolvedSingleLang, rows]
  );

  const discoursePaliTerms = useMemo(() => {
    if (rows.length === 0) return [];
    const combined = rows
      .map((row) =>
        [row.viet?.text, row.eng?.text, row.burm?.text]
          .filter(Boolean)
          .join(" ")
      )
      .join("\n");
    return extractPaliTermsFromText(combined);
  }, [rows]);

  const masteredInDiscourseCount = useMemo(
    () => discoursePaliTerms.filter((t) => masteredPaliSet.has(t.id)).length,
    [discoursePaliTerms, masteredPaliSet]
  );

  const paliUi = useMemo(
    () =>
      locale === "vi"
        ? {
            sectionTitle: "Từ vựng Pāli",
            highlightToggle: "Đánh dấu từ Pāli",
            studyCta: "Ôn Flashcard & Trắc nghiệm",
            termsInTalkHeading: "Từ vựng Pāli trong bài này",
            termsInTalkHint:
              "Chạm vào bất kỳ từ Pāli gạch chân trong bài để xem cách đọc và ý nghĩa, hoặc ôn nhanh bằng Flashcard & Trắc nghiệm.",
            flashcards: "Flashcard",
            quiz: "Trắc nghiệm",
          }
        : locale === "my"
          ? {
              sectionTitle: "ပါဠိဝေါဟာရ",
              highlightToggle: "ပါဠိစကားလုံး အမှတ်အသား",
              studyCta: "Flashcard နှင့် မေးခွန်းလေ့ကျင့်ရန်",
              termsInTalkHeading: "ဤတရားတော်မှ ပါဠိဝေါဟာရများ",
              termsInTalkHint:
                "စာသားအတွင်းရှိ မျဉ်းစက်တားထားသော ပါဠိစကားလုံးများကို နှိပ်၍ အဓိပ္ပာယ်ကြည့်ရှုနိုင်ပါသည်။",
              flashcards: "Flashcard",
              quiz: "အမြန်မေးခွန်း",
            }
          : {
              sectionTitle: "Pāli Study",
              highlightToggle: "Highlight Pāli terms",
              studyCta: "Practice Flashcards & Quiz",
              termsInTalkHeading: "Pāli terms in this talk",
              termsInTalkHint:
                "Click any dotted-underlined Pāli term while reading for pronunciation and meaning, or reinforce them with flashcards and a quick quiz.",
              flashcards: "Flashcards",
              quiz: "Quick Quiz",
            },
    [locale]
  );

  const singleProseClass =
    textScale === "compact"
      ? "text-[15.5px] leading-[1.8]"
      : textScale === "large"
        ? "text-[19.5px] leading-[1.9]"
        : "text-[17.5px] leading-[1.85]";

  const parallelProseClass =
    textScale === "compact"
      ? "text-[14.5px] leading-[1.8]"
      : textScale === "large"
        ? "text-[17.5px] leading-[1.9]"
        : "text-[16px] leading-[1.85]";

  const scaleIdx = TEXT_SCALES.indexOf(textScale);
  const canProofreadBurmese = Boolean(
    resolvedSingleLang === "burm" && onOpenBurmeseProofread
  );
  const proofreadBurmeseLabel =
    locale === "my"
      ? "မြန်မာစာသားပြင်ရန်"
      : locale === "vi"
        ? "Hiệu đính bản tiếng Miến"
        : "Proofread Burmese text";

  const renderTextSizeControl = () => (
    <div
      role="group"
      aria-label="Text size"
      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
    >
      <button
        type="button"
        aria-label="Decrease text size"
        disabled={scaleIdx === 0}
        onClick={() => changeTextScale(TEXT_SCALES[Math.max(0, scaleIdx - 1)])}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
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
          changeTextScale(
            TEXT_SCALES[Math.min(TEXT_SCALES.length - 1, scaleIdx + 1)]
          )
        }
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] disabled:opacity-35"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );

  const renderTranscriptNotes = () => {
    const showTimeNote =
      hasAnyTimestamp && Boolean(discourse.audioFiles.burm) && rows.length > 0;
    const showReadingNote = Object.values(verifiedCues ?? {}).some(map => map && map.size > 0);
    if (!showTimeNote && !isCondensed && !showReadingNote) return null;
    return (
      <div className="mt-4 space-y-1 text-xs leading-relaxed text-[var(--text-muted)]">
        {isCondensed && <p>{dict.condensedNotice}</p>}
        {showReadingNote && <p>{dict.timestampReadingHint}</p>}
        {showTimeNote && (
          <p>{canSeek ? dict.timestampHint : dict.timestampLocked}</p>
        )}
      </div>
    );
  };

  const renderTitleBlock = () => (
    <>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--text-muted)]">
        <ReaderCatalogLinks lineage={discourse.lineage} sayadaw={discourse.sayadaw}
          displaySayadaw={displaySayadaw} onBrowse={onBrowseCatalog} />
        {discourse.number && !isDatedTeacherNumber(discourse.number) && (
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
        {displayedSegmentCount > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {displayedSegmentCount} {dict.segmentsUnit}
            </span>
          </>
        )}
      </p>

      <h1 className="mt-2 font-serif text-[24px] font-medium leading-[1.24] text-[var(--text-primary)] [text-wrap:balance] sm:text-[32px]">
        {primaryTitle}
      </h1>
      {secondaryTitle && secondaryTitle !== primaryTitle && (
        <p className="mt-1.5 font-serif text-[15px] italic leading-snug text-[var(--text-secondary)] sm:text-[16.5px]">
          {secondaryTitle}
        </p>
      )}
      {discourse.readingCoverage === "indexed-review" && (
        <p role="note" className="mt-3 rounded-lg border border-[var(--border-color)] p-3 text-sm text-[var(--text-secondary)]">
          {dict.indexedReadingNotice}
          {indexedExcerptNotice && <span className="mt-2 block">{indexedExcerptNotice}</span>}
          {indexedRangeNotice && <span className="mt-2 block">{indexedRangeNotice}</span>}
        </p>
      )}
      {discourse.readingCoverage === "indexed-review-text-only" && (
        <p role="note" className="mt-3 rounded-lg border border-[var(--border-color)] p-3 text-sm text-[var(--text-secondary)]">
          {dict.indexedReadingTextOnlyNotice}
          {indexedExcerptNotice && <span className="mt-2 block">{indexedExcerptNotice}</span>}
          {indexedRangeNotice && <span className="mt-2 block">{indexedRangeNotice}</span>}
        </p>
      )}
      {discourse.originalRecording && (
        <section className="mt-4 space-y-2 rounded-xl border border-[var(--border-color)] p-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {dict.originalRecording} ({discourse.originalRecording.languages.map(langLabel).join(" – ")})
          </h2>
          <p className="text-xs text-[var(--text-muted)]">{dict.originalRecordingNote}</p>
          <OriginalRecordingPlayer key={discourse.id + discourse.originalRecording.url}
            url={discourse.originalRecording.url} label={dict.originalRecording}
            dockPlaying={isAudioPlaying} />
          <a className="text-xs underline" href={discourse.originalRecording.url} target="_blank" rel="noopener noreferrer">
            {dict.originalRecordingOpen}
          </a>
        </section>
      )}
    </>
  );

  return (
    <div
      className={`mx-auto px-4 pb-28 pt-5 sm:px-8 sm:pb-32 sm:pt-7 ${
        isParallelActive && colCount === 3 ? "max-w-[1380px]" : "max-w-[1240px]"
      }`}
    >
      {/* Calm Back + Discourse Jump + Prev/Next Bar — aligned 1:1 with TopBar */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
        <button
          type="button"
          onClick={onBackToIndex}
          className="inline-flex min-h-[38px] items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel ?? dict.allDiscoursesBack}</span>
        </button>

        {teacherDiscourses.length > 1 && (
          <div className="hidden md:block max-w-sm flex-1">
            <select
              aria-label={jumpSelectLabel ?? "Jump to discourse"}
              value={discourse.id}
              onChange={(e) => {
                const found = teacherDiscourses.find(
                  (d) => d.id === e.target.value
                );
                if (found) onSelectDiscourse(found);
              }}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-canvas)] focus:outline-none"
            >
              {teacherDiscourses.map((item) => {
                const { primary } = getDiscourseDisplayTitle(
                  item,
                  transcriptCache[item.id],
                  locale
                );
                const badge = formatDiscourseNumberLabel(item.number);
                return (
                  <option key={item.id} value={item.id}>
                    {badge && !isDatedTeacherNumber(item.number)
                      ? `${badge} · `
                      : ""}
                    {primary}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleFavorite && (
            <button
              type="button"
              aria-pressed={isFavorite}
              aria-label={
                isFavorite
                  ? `${dict.favoriteRemove}: ${primaryTitle}`
                  : `${dict.favoriteAdd}: ${primaryTitle}`
              }
              title={isFavorite ? dict.favoriteRemove : dict.favoriteAdd}
              onClick={() => onToggleFavorite(discourse.id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isFavorite
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-rose-200 hover:text-rose-600"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  isFavorite ? "fill-rose-500 text-rose-600" : ""
                }`}
                aria-hidden="true"
              />
              <span className="hidden xl:inline">{dict.navFavorites}</span>
            </button>
          )}

          {onShareDiscourse && (
            <button
              type="button"
              onClick={() => void handleShareClick()}
              aria-label={`${dict.shareButton}: ${primaryTitle}`}
              title={dict.shareButton}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
            >
              {shareState ? (
                <>
                  <Check
                    className="h-3.5 w-3.5 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <span className="text-[var(--accent)]">
                    {shareState === "shared"
                      ? dict.shareShared
                      : dict.shareCopied}
                  </span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xl:inline">{dict.shareButton}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={!prevDiscourse}
            onClick={() => prevDiscourse && onSelectDiscourse(prevDiscourse)}
            aria-label={dict.prevDiscourse}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-35 whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{dict.prevDiscourse}</span>
          </button>
          <button
            type="button"
            disabled={!nextDiscourse}
            onClick={() => nextDiscourse && onSelectDiscourse(nextDiscourse)}
            aria-label={dict.nextDiscourse}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-35 whitespace-nowrap"
          >
            <span className="hidden sm:inline">{dict.nextDiscourse}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!isParallelActive ? (
        /* Unified 1240px Asymmetric Reading Sanctuary: Main Prose (Left) + Quiet Sticky Study Rail (Right) */
        <div className="mt-6 lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-12">
          {/* Left Column: Title + Immediate Breathable Prose */}
          <div className="min-w-0">
            <header className="border-b border-[var(--border-subtle)] pb-5">
              {renderTitleBlock()}

              {/* Mobile / Tablet Compact Controls (hidden on desktop where sticky right rail serves them) */}
              <div className="mt-4 space-y-3 lg:hidden">
                {availableTextLangs.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        {dict.readingSectionLabel}
                      </p>
                      {renderTextSizeControl()}
                    </div>
                    <div
                      role="tablist"
                      aria-label={dict.readingSectionLabel}
                      className="flex w-full flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1 sm:inline-flex sm:w-auto sm:flex-nowrap"
                    >
                      {availableTextLangs.map((lang) => {
                        const isActiveSingle = resolvedSingleLang === lang;
                        return (
                          <button
                            key={lang}
                            type="button"
                            role="tab"
                            aria-selected={isActiveSingle}
                            onClick={() => onSelectSingleLanguage(lang)}
                            className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap sm:flex-initial ${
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
                      {!independent && availableTextLangs.length >= 2 && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={false}
                          onClick={onSelectParallelMode}
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)] whitespace-nowrap sm:flex-initial"
                        >
                          <Columns3
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>
                            {dict.modeParallel} ({availableTextLangs.length})
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {availableAudioLangs.length > 0 && (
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
                          aria-label={`${isPlayingThis && isAudioPlaying ? dict.pauseAudio : dict.playAudio}: ${audioButtonLabel(lang)}`}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isPlayingThis
                              ? "bg-[var(--accent)] text-white"
                              : "border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                          }`}
                        >
                          {isPlayingThis && isAudioPlaying ? (
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Play
                              className="h-3 w-3 translate-x-[0.5px]"
                              aria-hidden="true"
                            />
                          )}
                          <span>{langLabel(lang)}</span>
                          {audio.size > 0 && (
                            <span className="hidden font-mono text-[11px] opacity-80 sm:inline">
                              · {formatFileSize(audio.size)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {linkedVisualGuides.length > 0 && (
                  <VisualSummaryStrip
                    guides={linkedVisualGuides}
                    dict={dict}
                    locale={locale}
                    repoTarget={repoTarget}
                    onOpenGuide={setActiveVisualGuide}
                  />
                )}

                {discoursePaliTerms.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      aria-pressed={paliHighlightEnabled}
                      onClick={handleTogglePaliHighlight}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        paliHighlightEnabled
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft)]/60 text-[var(--accent)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <span className="underline decoration-dotted underline-offset-2">
                        Pāli
                      </span>
                      <span>{paliUi.highlightToggle}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaliStudyInitialTab("flashcard")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] whitespace-nowrap"
                    >
                      <Sparkles
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        {paliUi.flashcards} &amp; {paliUi.quiz} (
                        {discoursePaliTerms.length})
                      </span>
                    </button>
                  </div>
                )}

                {onSavePersonalNote && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      aria-expanded={isMobileNoteOpen}
                      onClick={() => setIsMobileNoteOpen((v) => !v)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        isMobileNoteOpen || personalNote.trim()
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft)]/60 text-[var(--accent)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{dict.personalNoteLabel}</span>
                    </button>
                    {isMobileNoteOpen && (
                      <div className="mt-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-3.5">
                        <textarea
                          rows={3}
                          value={personalNote}
                          onChange={(e) =>
                            onSavePersonalNote(discourse.id, e.target.value)
                          }
                          placeholder={dict.personalNotePlaceholder}
                          aria-label={dict.personalNoteLabel}
                          className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                          <span>
                            {personalNote.trim() ? dict.personalNoteSaved : ""}
                          </span>
                          <div className="flex items-center gap-3">
                            {personalNote.trim() && (
                              <button
                                type="button"
                                onClick={() =>
                                  onClearPersonalNote?.(discourse.id)
                                }
                                className="inline-flex items-center gap-1 hover:text-rose-600"
                              >
                                <Trash2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>{dict.personalNoteClear}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {canProofreadBurmese && onOpenBurmeseProofread && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenBurmeseProofread(discourse)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
                    >
                      <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{proofreadBurmeseLabel}</span>
                    </button>
                  </div>
                )}
              </div>

              {isUsingFallbackLanguage && (
                <p className="mt-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
                  {dict.fallbackLangNotice}
                </p>
              )}
              {renderTranscriptNotes()}
            </header>

            {/* Immediate Seamless Book-Like Reading Canvas */}
            {isLoadingTranscript && rows.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Loader2
                  className="h-5 w-5 animate-spin text-[var(--accent)]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm text-[var(--text-muted)]">
                  {dict.loadingTranscript}
                </p>
              </div>
            ) : colCount === 0 || rows.length === 0 || !resolvedSingleLang ? (
              <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {dict.transcriptComingSoon}
                </p>
              </div>
            ) : (
              <article className="py-6 sm:py-7">
                <div className="space-y-4 sm:space-y-5">
                  {rows.map((row) => {
                    const seg = row[resolvedSingleLang];
                    if (!seg) return null;
                    const readingSeconds = verifiedCues?.[resolvedSingleLang]?.get(seg.text);
                    return (
                      <div
                        key={row.key}
                        className={
                          hasAnyTimestamp || readingSeconds !== undefined
                            ? "sm:grid sm:grid-cols-[54px_minmax(0,1fr)] sm:items-baseline sm:gap-x-4"
                            : ""
                        }
                      >
                        {(hasAnyTimestamp || readingSeconds !== undefined) && (
                          <div className="mb-1 sm:mb-0">
                            {readingSeconds !== undefined ? renderVerifiedCue(resolvedSingleLang, readingSeconds) : row.timestamp ? (
                              canSeek && row.seconds !== null ? (
                                <button
                                  type="button"
                                  onClick={() => onSeekAudio(row.seconds!)}
                                  title={`${dict.audioBurm} · ${row.timestamp}`}
                                  className="inline-flex items-center gap-1 font-mono text-[11.5px] tabular-nums text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
                                >
                                  <Clock
                                    className="h-3 w-3 sm:hidden"
                                    aria-hidden="true"
                                  />
                                  <span>{row.timestamp}</span>
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-mono text-[11.5px] tabular-nums text-[var(--text-muted)]">
                                  <Clock
                                    className="h-3 w-3 sm:hidden"
                                    aria-hidden="true"
                                  />
                                  <span>{row.timestamp}</span>
                                </span>
                              )
                            ) : null}
                          </div>
                        )}
                        <p
                          lang={htmlLang(resolvedSingleLang)}
                          className={`${singleProseClass} max-w-[74ch] text-[var(--text-primary)]`}
                        >
                          <PaliHighlightedText
                            text={seg.text}
                            enabled={paliHighlightEnabled}
                            masteredIds={masteredPaliSet}
                            onSelectTerm={setSelectedPaliTerm}
                          />
                        </p>
                      </div>
                    );
                  })}
                </div>
              </article>
            )}
          </div>

          {/* Right Column: Quiet Sticky Study Rail (Desktop lg+) */}
          <aside
            aria-label={dict.readingSectionLabel}
            className="hidden lg:block lg:sticky lg:top-24"
          >
            <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-5">
              {/* 1. Language Switcher + Text Size */}
              {availableTextLangs.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {dict.readingSectionLabel}
                    </p>
                    {renderTextSizeControl()}
                  </div>

                  <div
                    role="tablist"
                    aria-label={dict.readingSectionLabel}
                    className="grid grid-cols-2 gap-1.5"
                  >
                    {availableTextLangs.map((lang) => {
                      const isActiveSingle = resolvedSingleLang === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          role="tab"
                          aria-selected={isActiveSingle}
                          onClick={() => onSelectSingleLanguage(lang)}
                          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isActiveSingle
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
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

                    {!independent && availableTextLangs.length >= 2 && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={false}
                        onClick={onSelectParallelMode}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] whitespace-nowrap"
                      >
                        <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {dict.modeParallel} ({availableTextLangs.length})
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 2. Audio Tracks */}
              <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {dict.audioSectionLabel}
                </p>
                {availableAudioLangs.length > 0 ? (
                  <>
                    <div className="flex flex-col gap-2">
                      {availableAudioLangs.map((lang) => {
                        const audio = discourse.audioFiles[lang]!;
                        const trackId = `${discourse.id}:${lang}`;
                        const isPlayingThis = activeAudioId === trackId;

                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => onPlayAudio(discourse, lang)}
                            aria-label={`${isPlayingThis && isAudioPlaying ? dict.pauseAudio : dict.playAudio}: ${audioButtonLabel(lang)}`}
                            className={`inline-flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                              isPlayingThis
                                ? "bg-[var(--accent)] text-white"
                                : "border border-[var(--accent-border)] bg-[var(--bg-canvas)] text-[var(--accent)] hover:bg-[var(--accent-soft)]/70"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              {isPlayingThis && isAudioPlaying ? (
                                <Pause
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Play
                                  className="h-3.5 w-3.5 shrink-0 translate-x-[0.5px]"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate">
                                {audioButtonLabel(lang)}
                              </span>
                            </span>
                            {audio.size > 0 && (
                              <span
                                className={`font-mono text-[11px] tabular-nums shrink-0 ${
                                  isPlayingThis
                                    ? "text-white/80"
                                    : "text-[var(--text-muted)]"
                                }`}
                              >
                                {formatFileSize(audio.size)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {missingAudioLangs.length > 0 && (
                      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                        {dict.audioComingSoon}:{" "}
                        {missingAudioLangs.map((l) => langLabel(l)).join(", ")}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    {dict.audioComingSoon}
                  </p>
                )}
              </div>

              {/* 3. Compact 1-Row Visual Guides Trigger (Infographic / Comic) */}
              {linkedVisualGuides.length > 0 && (
                <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {dict.visualSummaryLabel}{" "}
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      ({linkedVisualGuides.length})
                    </span>
                  </p>
                  <VisualSummaryStrip
                    guides={linkedVisualGuides}
                    dict={dict}
                    locale={locale}
                    repoTarget={repoTarget}
                    onOpenGuide={setActiveVisualGuide}
                  />
                </div>
              )}

              {/* 4. Pāli Study Rail Module (Contextual Highlight + Active Recall) */}
              {discoursePaliTerms.length > 0 && (
                <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {paliUi.sectionTitle}{" "}
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                        ({masteredInDiscourseCount}/{discoursePaliTerms.length})
                      </span>
                    </p>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={paliHighlightEnabled}
                      onClick={handleTogglePaliHighlight}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        paliHighlightEnabled
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft)]/70 text-[var(--accent)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]"
                      }`}
                    >
                      <span className="underline decoration-dotted underline-offset-2">
                        Pāli
                      </span>
                      <span>{paliHighlightEnabled ? "ON" : "OFF"}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaliStudyInitialTab("flashcard")}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                  >
                    <Sparkles
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <span>{paliUi.studyCta}</span>
                  </button>
                </div>
              )}

              {/* 5. Personal Meditation Note Pad (Side-by-Side Study Rail) */}
              {onSavePersonalNote && (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`reader-note-${discourse.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]"
                    >
                      <NotebookPen
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>{dict.personalNoteLabel}</span>
                    </label>
                    {personalNote.trim() && (
                      <button
                        type="button"
                        onClick={() => onClearPersonalNote?.(discourse.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] transition-colors hover:text-rose-600"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>{dict.personalNoteClear}</span>
                      </button>
                    )}
                  </div>
                  <textarea
                    id={`reader-note-${discourse.id}`}
                    rows={4}
                    value={personalNote}
                    onChange={(e) =>
                      onSavePersonalNote(discourse.id, e.target.value)
                    }
                    placeholder={dict.personalNotePlaceholder}
                    className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>
                      {personalNote.trim() ? dict.personalNoteSaved : ""}
                    </span>
                  </div>
                </div>
              )}

              {/* 6. Discreet Burmese Proofreading Link (only while the Burmese text is on screen) */}
              {canProofreadBurmese && onOpenBurmeseProofread && (
                <div className="border-t border-[var(--border-subtle)] pt-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenBurmeseProofread(discourse)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
                  >
                    <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{proofreadBurmeseLabel}</span>
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      ) : (
        /* Full-Width Parallel Mode (2-column 1240px / 3-column 1380px) */
        <>
          <header className="mt-6 border-b border-[var(--border-subtle)] pb-6 sm:mt-8">
            {renderTitleBlock()}

            {/* Slim Horizontal Study Bar for Parallel Comparison */}
            <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0 space-y-2.5">
                {availableAudioLangs.length > 0 && (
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
                          aria-label={`${isPlayingThis && isAudioPlaying ? dict.pauseAudio : dict.playAudio}: ${audioButtonLabel(lang)}`}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isPlayingThis
                              ? "bg-[var(--accent)] text-white"
                              : "border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                          }`}
                        >
                          {isPlayingThis && isAudioPlaying ? (
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Play
                              className="h-3 w-3 translate-x-[0.5px]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="sm:hidden">{langLabel(lang)}</span>
                          <span className="hidden sm:inline">
                            {audioButtonLabel(lang)}
                            {audio.size > 0 &&
                              ` · ${formatFileSize(audio.size)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {linkedVisualGuides.length > 0 && (
                  <VisualSummaryStrip
                    guides={linkedVisualGuides}
                    dict={dict}
                    locale={locale}
                    repoTarget={repoTarget}
                    onOpenGuide={setActiveVisualGuide}
                  />
                )}
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
                <div className="flex w-full flex-wrap items-center justify-between gap-2 lg:w-auto lg:justify-end">
                  <div
                    role="tablist"
                    aria-label={dict.readingSectionLabel}
                    className="flex w-full flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1 sm:inline-flex sm:w-auto sm:flex-nowrap"
                  >
                    {availableTextLangs.map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        role="tab"
                        aria-selected={false}
                        onClick={() => onSelectSingleLanguage(lang)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)] whitespace-nowrap sm:flex-initial"
                      >
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {langCode(lang)}
                        </span>
                        <span>{langLabel(lang)}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={true}
                      onClick={onSelectParallelMode}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--text-primary)] px-2.5 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap sm:flex-initial"
                    >
                      <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {dict.modeParallel} ({availableTextLangs.length})
                      </span>
                    </button>
                  </div>

                  {renderTextSizeControl()}
                  {discoursePaliTerms.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPaliStudyInitialTab("flashcard")}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap"
                    >
                      <Sparkles
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>Pāli ({discoursePaliTerms.length})</span>
                    </button>
                  )}
                </div>

                {availableTextLangs.length === 3 && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                    {availableTextLangs.map((lang) => {
                      const checked = effectiveParallelLangs.includes(lang);
                      const disabled =
                        checked && effectiveParallelLangs.length <= 2;
                      return (
                        <label
                          key={lang}
                          className={`inline-flex min-h-[30px] items-center gap-1.5 select-none ${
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
            </div>
            {renderTranscriptNotes()}
          </header>

          {/* Adaptive 2-Column or 3-Column Parallel Timestamp-Aligned Reader */}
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
          ) : (
            <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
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
                  <div key={row.key} className="px-5 py-5 sm:px-6">
                    <div className="mb-3 flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
                      <span className="font-mono tabular-nums">
                        {String(rowIdx + 1).padStart(2, "0")}
                      </span>
                      {row.timestamp && (
                        <>
                          <span aria-hidden="true">·</span>
                          {canSeek && row.seconds !== null ? (
                            <button
                              type="button"
                              onClick={() => onSeekAudio(row.seconds!)}
                              title={`${dict.audioBurm} · ${row.timestamp}`}
                              className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
                            >
                              <Clock
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>{row.timestamp}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text-muted)]">
                              <Clock
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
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
                        const readingSeconds = seg ? verifiedCues?.[lang]?.get(seg.text) : undefined;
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
                            {readingSeconds !== undefined && <div className="mb-1">{renderVerifiedCue(lang, readingSeconds)}</div>}
                            <p
                              lang={htmlLang(lang)}
                              className={`${parallelProseClass} text-[var(--text-primary)]`}
                            >
                              {seg?.text ? (
                                <PaliHighlightedText
                                  text={seg.text}
                                  enabled={paliHighlightEnabled}
                                  masteredIds={masteredPaliSet}
                                  onSelectTerm={setSelectedPaliTerm}
                                />
                              ) : (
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
        </>
      )}

      {/* Contextual Pāli Study Strip for This Talk */}
      {discoursePaliTerms.length > 0 && (
        <section className="mt-12 border-t border-[var(--border-subtle)] pt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-serif text-xl font-medium text-[var(--text-primary)] sm:text-2xl">
                {paliUi.termsInTalkHeading}{" "}
                <span className="font-mono text-sm font-normal tabular-nums text-[var(--text-muted)]">
                  ({masteredInDiscourseCount}/{discoursePaliTerms.length})
                </span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {paliUi.termsInTalkHint}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {discoursePaliTerms.map((term) => {
              const isMastered = masteredPaliSet.has(term.id);
              return (
                <button
                  key={term.id}
                  type="button"
                  onClick={() => setSelectedPaliTerm(term)}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${
                    isMastered
                      ? "border-[var(--accent-border)] bg-[var(--accent-soft)]/45 text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:bg-[var(--bg-surface)]"
                  }`}
                >
                  <span className="font-serif text-[14px] font-medium">
                    {term.pali}
                  </span>
                  <span
                    lang="my"
                    className="text-[12px] text-[var(--text-muted)]"
                  >
                    {term.burmese}
                  </span>
                  {isMastered && (
                    <Check
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Quiet Dhamma-dāna redistribution whisper (zero visual clutter) */}
      {onOpenRedistributionPolicy && (
        <div className="mt-10 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--text-muted)]">
          <span>{REDISTRIBUTION_POLICY_COPY[locale].readerWhisperPrefix}</span>{" "}
          <button
            type="button"
            onClick={onOpenRedistributionPolicy}
            className="font-medium text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-4 transition-colors hover:text-[var(--accent-hover)]"
          >
            {REDISTRIBUTION_POLICY_COPY[locale].navLabel}
          </button>
          <CopyCreditButton
            locale={locale}
            credit={buildCreditLine({
              record: discourse,
              title: primaryTitle,
              sayadaw:
                discourse.sayadaw === UNKNOWN_SAYADAW_KEY
                  ? undefined
                  : discourse.sayadaw,
              date: discourse.dateRaw ? displayDate : undefined,
              locale,
            })}
          />
        </div>
      )}

      {/* Related Discourses Strip */}
      {relatedDiscourses.length > 0 && (
        <section className="mt-14 border-t border-[var(--border-subtle)] pt-10">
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
                    {formatDiscourseNumberLabel(rel.number) || "—"} ·{" "}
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

      {selectedPaliTerm && (
        <PaliTermQuickModal
          term={selectedPaliTerm}
          locale={locale}
          isMastered={masteredPaliSet.has(selectedPaliTerm.id)}
          onToggleMastered={handleToggleMasteredPali}
          onOpenStudy={(tab) => {
            setSelectedPaliTerm(null);
            setPaliStudyInitialTab(tab);
          }}
          onClose={() => setSelectedPaliTerm(null)}
        />
      )}

      {paliStudyInitialTab && (
        <PaliStudyPanel
          locale={locale}
          mode="modal"
          scopedTerms={discoursePaliTerms}
          contextTitle={primaryTitle}
          initialTab={paliStudyInitialTab}
          masteredIds={masteredPaliSet}
          onToggleMastered={handleToggleMasteredPali}
          onClose={() => setPaliStudyInitialTab(null)}
        />
      )}
    </div>
  );
}
