import { ArrowLeft, ArrowRight, Download, Loader2, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { BOOKS_COPY, chapterLabel } from "../data/booksCopy";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { DiscourseRecord, LanguageKey } from "../data/lectures";
import { splitBookText } from "../shared/fileBooks";
import type { TextAssetRef } from "../shared/catalog";
import { LANG_ORDER, type ResolvedBook } from "../utils/audioBooks";
import { getDiscourseDisplayTitle } from "../utils/discourseTitle";
import { isSafePublicDownloadUrl } from "../utils/driveAudioCatalog";
import { localeToLangKey } from "./BilingualReader";
import { BookImages } from "./BookImages";

interface BookTalkReaderProps {
  dict: UiDictionary;
  locale: SiteLocale;
  book: ResolvedBook;
  record: DiscourseRecord;
  preferredReadingLanguage?: LanguageKey;
  onChooseReadingLanguage: (lang: LanguageKey) => void;
  activeAudioId: string | null;
  isAudioPlaying: boolean;
  onLoadText: (ref: TextAssetRef) => Promise<string>;
  onOpenRecord: (record: DiscourseRecord) => void;
  /** Plays from this track to the end of its chapter, in the language being read. */
  onPressPlay: (record: DiscourseRecord, lang: LanguageKey) => void;
}

const HTML_LANG: Record<LanguageKey, SiteLocale> = { viet: "vi", eng: "en", burm: "my" };

/** Fall back for this section only; never overwrite the book's preferred reading language. */
export function resolveBookReadingLanguage(
  available: LanguageKey[], preferred: LanguageKey | undefined, locale: SiteLocale,
): LanguageKey | undefined {
  const localeLang = localeToLangKey(locale);
  return preferred && available.includes(preferred) ? preferred :
    available.includes(localeLang) ? localeLang : available[0];
}

/** One track of a file book. The text is shown exactly as in the source file. */
export function BookTalkReader({
  dict,
  locale,
  book,
  record,
  preferredReadingLanguage,
  onChooseReadingLanguage,
  activeAudioId,
  isAudioPlaying,
  onLoadText,
  onOpenRecord,
  onPressPlay,
}: BookTalkReaderProps) {
  const copy = BOOKS_COPY[locale];
  const langLabels: Record<LanguageKey, string> = {
    viet: dict.langViet,
    eng: dict.langEng,
    burm: dict.langBurm,
  };
  const languages = LANG_ORDER.filter((l) => record.textFiles[l]);
  const lang = resolveBookReadingLanguage(languages, preferredReadingLanguage, locale);
  // Scanner guarantees text for each track; keep an incomplete/invalid record safe.
  const ref = lang ? record.textFiles[lang] : undefined;

  const [loaded, setLoaded] = useState<{ url: string; text: string } | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  useEffect(() => {
    if (!ref) return;
    let cancelled = false;
    setLoaded(null);
    void onLoadText(ref).then((text) => {
      if (!cancelled) setLoaded({ url: ref.url, text });
    });
    return () => {
      cancelled = true;
    };
  }, [onLoadText, ref, retryNonce]);

  // Never display a previous language's text under the newly chosen HTML lang
  // while its fetch is pending.
  const currentLoad = loaded?.url === ref?.url ? loaded : null;
  const content = currentLoad?.text ? splitBookText(currentLoad.text) : null;
  const title =
    content?.title || getDiscourseDisplayTitle(record, undefined, lang ? HTML_LANG[lang] : locale).primary;
  const chapter = book.chapters.find((c) => c.records.some((r) => r.id === record.id));
  const records = book.chapters.flatMap((c) => c.records);
  const index = records.findIndex((r) => r.id === record.id);
  const audioUrl = lang ? record.audioFiles[lang]?.url : undefined;
  const hasAudio = Boolean(audioUrl);
  const canDownloadAudio = isSafePublicDownloadUrl(audioUrl);
  const isPlayingHere = activeAudioId === `${record.id}:${lang}` && isAudioPlaying;
  const PlayIcon = isPlayingHere ? Pause : Play;

  const renderStep = (target: DiscourseRecord | undefined, isNext: boolean) => {
    if (!target) return <span />;
    const Icon = isNext ? ArrowRight : ArrowLeft;
    return (
      <button
        type="button"
        onClick={() => onOpenRecord(target)}
        className={`flex min-h-[44px] min-w-0 flex-1 flex-col justify-center rounded-lg border border-[var(--border-subtle)] px-4 py-2.5 transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] ${
          isNext ? "items-end text-right" : "items-start text-left"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          {!isNext && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
          {isNext ? copy.nextTalk : copy.previousTalk}
          {isNext && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
        </span>
        <span className="mt-0.5 text-sm font-medium leading-snug">
          {getDiscourseDisplayTitle(target, undefined, locale).primary}
        </span>
      </button>
    );
  };

  return (
    <article>
      {chapter && (
        <p className="mt-4 text-sm text-[var(--text-muted)]">
          {chapterLabel(copy, chapter, locale)}
        </p>
      )}
      <h1
        lang={lang ? HTML_LANG[lang] : undefined}
        className="mt-1.5 font-serif text-3xl font-medium leading-tight text-[var(--text-primary)] sm:text-4xl"
      >
        {title}
      </h1>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!hasAudio}
          onClick={() => { if (lang && hasAudio) onPressPlay(record, lang); }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <PlayIcon className="h-4 w-4" aria-hidden="true" />
          <span>{isPlayingHere ? copy.pause : copy.listen}</span>
        </button>
        {canDownloadAudio && audioUrl && (
          <a
            href={audioUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{copy.downloadMp3}</span>
          </a>
        )}
        {languages.length > 1 && (
          <div
            role="group"
            aria-label={copy.readingLanguage}
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          >
            {languages.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={item === lang}
                onClick={() => onChooseReadingLanguage(item)}
                className={`min-h-[40px] rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  item === lang
                    ? "bg-[var(--bg-canvas)] text-[var(--accent)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {langLabels[item]}
              </button>
            ))}
          </div>
        )}
        {!hasAudio && (
          <span className="text-[13px] text-[var(--text-muted)]">{copy.noAudio}</span>
        )}
      </div>

      {record.images && <BookImages images={record.images} title={title} locale={locale} />}

      {content ? (
        <div
          lang={lang ? HTML_LANG[lang] : undefined}
          className="mt-8 max-w-[70ch] whitespace-pre-wrap break-words text-[17px] leading-[1.8] text-[var(--text-primary)]"
        >
          {content.body}
        </div>
      ) : currentLoad || !ref ? (
        <div role="alert" className="mt-8 text-sm text-[var(--text-secondary)]">
          <p>{copy.textFailed}</p>
          <button
            type="button"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="mt-2 min-h-[44px] font-semibold text-[var(--accent)] underline underline-offset-4"
          >
            {dict.retry}
          </button>
        </div>
      ) : (
        <Loader2
          className="mt-10 h-5 w-5 animate-spin text-[var(--accent)]"
          aria-label={dict.loadingArchive}
        />
      )}

      <nav aria-label={copy.trackSteps} className="mt-12 flex gap-3">
        {renderStep(records[index - 1], false)}
        {renderStep(records[index + 1], true)}
      </nav>
    </article>
  );
}
