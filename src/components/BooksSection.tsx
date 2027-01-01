import { ArrowLeft, Download, Pause, Play } from "lucide-react";
import { useState } from "react";
import {
  BOOKS_COPY,
  chapterLabel,
  describeAttribution,
} from "../data/booksCopy";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import {
  formatDiscourseNumberLabel,
  type TextAssetRef,
} from "../shared/catalog";
import {
  pickLocalizedText,
  type BookWarning,
  type SayadawProfile,
} from "../types/archive";
import {
  buildBookQueue,
  getBookLanguages,
  type BookScope,
  type ResolvedBook,
} from "../utils/audioBooks";
import { getDiscourseDisplayTitle } from "../utils/discourseTitle";
import { isSafePublicDownloadUrl } from "../utils/driveAudioCatalog";
import { localeToLangKey } from "./BilingualReader";
import { BookTalkReader } from "./BookTalkReader";
import { BookWarningGate } from "./BookWarningGate";

interface BooksSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  books: ResolvedBook[];
  warnings: BookWarning[];
  sayadaws: SayadawProfile[];
  /** `<book>` or `<book>/<chapter>/<track>` from the address, or null for the list of books. */
  activeBookPath: string | null;
  transcriptCache: Record<string, LoadedTranscripts>;
  activeAudioId: string | null;
  isAudioPlaying: boolean;
  /** The chapter or book being heard, if playback was started from here. */
  bookScope: BookScope | null;
  isScopeEnded: boolean;
  onOpenBook: (bookId: string | null) => void;
  onOpenDiscourse: (record: DiscourseRecord) => void;
  onPlayBook: (scope: BookScope, startRecordId?: string) => void;
  onTogglePlayback: () => void;
  onLoadText: (ref: TextAssetRef) => Promise<string>;
}

export function BooksSection(props: BooksSectionProps) {
  const { books, activeBookPath, locale, sayadaws, onOpenBook } = props;
  const copy = BOOKS_COPY[locale];
  // Reading language belongs to the book, not the keyed section reader.
  // Keep audio/continuous-listening choices entirely separate.
  const [readingLanguageByBook, setReadingLanguageByBook] =
    useState<ReadonlyMap<string, LanguageKey>>(() => new Map());
  const book = books.find((b) => b.id === activeBookPath?.split("/")[0]);
  const record =
    activeBookPath && activeBookPath !== book?.id
      ? findBookRecord(book, activeBookPath)
      : null;

  if (activeBookPath) {
    return (
      <section className="mx-auto max-w-[960px] px-4 py-8 sm:px-8 sm:py-12">
        <button
          type="button"
          onClick={() => onOpenBook(record && book ? book.id : null)}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>
            {record && book ? pickLocalizedText(book.title, locale) : copy.back}
          </span>
        </button>
        <BookWarningGate
          key={book?.id}
          locale={locale}
          bookTitle={pickLocalizedText(book?.title, locale)}
          warning={props.warnings.find((w) => w.bookId === book?.id)}
          onDecline={() => onOpenBook(null)}
        >
          {book && record ? (
            <BookTalkReader
              key={record.id}
              dict={props.dict}
              locale={locale}
              book={book}
              record={record}
              preferredReadingLanguage={readingLanguageByBook.get(book.id)}
              onChooseReadingLanguage={(lang)=>setReadingLanguageByBook(previous =>
                new Map(previous).set(book.id, lang))}
              activeAudioId={props.activeAudioId}
              isAudioPlaying={props.isAudioPlaying}
              onLoadText={props.onLoadText}
              onOpenRecord={props.onOpenDiscourse}
              onPressPlay={(target, lang) => pressTalk(props, book, target, lang)}
            />
          ) : book && activeBookPath === book.id ? (
            <BookDetail key={book.id} {...props} book={book} />
          ) : (
            <p className="mt-8 text-sm text-[var(--text-secondary)]">
              {copy.notFound}
            </p>
          )}
        </BookWarningGate>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[960px] px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
        {copy.title}
      </h1>
      <p className="mt-3 text-[15px] text-[var(--text-secondary)]">
        {copy.subtitle}
      </p>
      <ul className="mt-8 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
        {books.map((item) => {
          const teacher = bookAuthor(item, sayadaws);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onOpenBook(item.id)}
                className="group block w-full py-6 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
              >
                <span className="block font-serif text-[22px] font-medium leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                  {pickLocalizedText(item.title, locale)}
                </span>
                <span className="mt-1.5 block text-sm text-[var(--text-muted)]">
                  {[teacher, describeSize(item, locale)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function bookAuthor(
  book: ResolvedBook,
  sayadaws: SayadawProfile[]
): string | undefined {
  return (
    sayadaws.find((s) => s.id === book.sayadawId)?.name ??
    book.attribution?.author
  );
}

/** The track of a file book at `<book>/<chapter>/<track>`. */
export function findBookRecord(
  book: ResolvedBook | undefined,
  path: string
): DiscourseRecord | null {
  return (
    book?.chapters
      .flatMap((c) => c.records)
      .find((r) => r.collection === "books" && r.urlSlug === path) ?? null
  );
}

function pressTalk(
  {
    activeAudioId,
    bookScope,
    onPlayBook,
    onTogglePlayback,
  }: Pick<
    BooksSectionProps,
    "activeAudioId" | "bookScope" | "onPlayBook" | "onTogglePlayback"
  >,
  book: ResolvedBook,
  record: DiscourseRecord,
  lang: LanguageKey
): void {
  if (activeAudioId === `${record.id}:${lang}`) {
    onTogglePlayback();
    return;
  }
  const chapter = book.chapters.find((c) =>
    c.records.some((r) => r.id === record.id)
  );
  if (!chapter) return;
  // Inside "whole book" the listener keeps that choice when jumping to another talk.
  const keepsWholeBook =
    bookScope?.book.id === book.id &&
    bookScope.chapterId === null &&
    bookScope.lang === lang;
  onPlayBook(
    { book, chapterId: keepsWholeBook ? null : chapter.id, lang },
    record.id
  );
}

function describeSize(book: ResolvedBook, locale: SiteLocale): string {
  const copy = BOOKS_COPY[locale];
  const numbered = book.chapters.filter((c) => c.number !== null).length;
  const talks = book.chapters.reduce((sum, c) => sum + c.talks.length, 0);
  return [
    ...(numbered > 1 ? [copy.chapters(numbered)] : []),
    copy.talks(talks),
  ].join(" · ");
}

function BookDetail({
  dict,
  locale,
  book,
  sayadaws,
  transcriptCache,
  activeAudioId,
  isAudioPlaying,
  bookScope,
  isScopeEnded,
  onOpenDiscourse,
  onPlayBook,
  onTogglePlayback,
}: BooksSectionProps & { book: ResolvedBook }) {
  const copy = BOOKS_COPY[locale];
  const languages = getBookLanguages(book);
  const [chosenLang, setChosenLang] = useState<LanguageKey | null>(
    bookScope?.book.id === book.id ? bookScope.lang : null
  );
  const localeLang = localeToLangKey(locale);
  const lang =
    chosenLang ??
    (languages.includes(localeLang) ? localeLang : languages[0]) ??
    localeLang;
  const langLabels: Record<LanguageKey, string> = {
    viet: dict.langViet,
    eng: dict.langEng,
    burm: dict.langBurm,
  };
  const teacher = bookAuthor(book, sayadaws);
  const description = pickLocalizedText(book.description, locale);
  // A book that is not divided has nothing to offer beyond "play whole book".
  const hasChapters = book.chapters.length > 1;

  const renderScopeButton = (chapterId: string | null, contextLabel: string) => {
    const scope: BookScope = { book, chapterId, lang };
    const isCurrent =
      !isScopeEnded &&
      bookScope?.book.id === book.id &&
      bookScope.chapterId === chapterId &&
      bookScope.lang === lang;
    const isPlayingHere = isCurrent && isAudioPlaying;
    const Icon = isPlayingHere ? Pause : Play;
    const label = isPlayingHere
      ? copy.pause
      : isCurrent
        ? copy.resume
        : chapterId === null
          ? copy.playBook
          : copy.playChapter;
    const isPrimary = chapterId === null;
    return (
      <button
        type="button"
        disabled={buildBookQueue(scope).length === 0}
        onClick={() => (isCurrent ? onTogglePlayback() : onPlayBook(scope))}
        aria-label={`${label}: ${contextLabel}`}
        className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
          isPrimary || isCurrent
            ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
            : "border border-[var(--accent-border)] text-[var(--accent)] hover:bg-[var(--accent-soft)]"
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  };

  const bookTitle = pickLocalizedText(book.title, locale);

  return (
    <>
      <h1 className="mt-4 font-serif text-3xl font-medium leading-tight text-[var(--text-primary)] sm:text-4xl">
        {bookTitle}
      </h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        {[teacher, describeSize(book, locale)].filter(Boolean).join(" · ")}
      </p>
      {description && (
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {renderScopeButton(null, bookTitle)}
        {languages.length > 1 && (
          <div
            role="group"
            aria-label={copy.language}
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          >
            {languages.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={item === lang}
                onClick={() => setChosenLang(item)}
                className={`min-h-[40px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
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
      </div>
      {(hasChapters || languages.length === 0) && (
        <p className="mt-3 text-[13px] text-[var(--text-muted)]">
          {languages.length === 0 ? copy.textOnly : copy.stopsHint}
        </p>
      )}

      {book.chapters.map((chapter) => {
        const title = chapterLabel(copy, chapter, locale);
        const total = chapter.talks.length;
        const ready = chapter.records.filter((r) => r.audioFiles[lang]).length;
        const availability =
          ready === 0
            ? copy.noAudio
            : ready < total
              ? copy.someAudio(ready, total)
              : copy.talks(total);
        return (
          <section key={chapter.id} className="mt-10">
            {!hasChapters && ready < total && (
              <p className="text-[13px] text-[var(--text-muted)]">
                {availability}
              </p>
            )}
            {hasChapters && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-[22px] font-medium text-[var(--text-primary)]">
                    {title}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                    {availability}
                  </p>
                </div>
                {renderScopeButton(chapter.id, title)}
              </div>
            )}
            <ol className="mt-4 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {chapter.talks.map(({ id, number, title: talkTitle, record }) => {
                const primary = record
                  ? getDiscourseDisplayTitle(
                      record,
                      transcriptCache[record.id],
                      locale
                    ).primary
                  : pickLocalizedText(talkTitle, locale);
                const hasAudio = Boolean(record?.audioFiles[lang]);
                // The chapter line already says so when none of its talks can be heard.
                const missingNote = !hasAudio && ready > 0 && (
                  <span className="block text-xs font-normal text-[var(--text-muted)]">
                    {copy.noAudio}
                  </span>
                );
                const isActive = activeAudioId === `${id}:${lang}`;
                const isPlayingRow = isActive && isAudioPlaying;
                const RowIcon = isPlayingRow ? Pause : Play;
                const audioUrl = record?.audioFiles[lang]?.url;
                const canDownload = isSafePublicDownloadUrl(audioUrl);
                return (
                  <li
                    key={id}
                    aria-current={isActive ? "true" : undefined}
                    className={`flex items-center gap-3 py-2.5 ${
                      isActive ? "bg-[var(--accent-soft)]" : ""
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!hasAudio}
                      onClick={() =>
                        record &&
                        pressTalk(
                          { activeAudioId, bookScope, onPlayBook, onTogglePlayback },
                          book,
                          record,
                          lang
                        )
                      }
                      aria-label={`${isPlayingRow ? dict.pauseAudio : dict.playAudio}: ${primary}`}
                      title={hasAudio ? undefined : copy.noAudio}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] disabled:cursor-not-allowed disabled:text-[var(--text-muted)] disabled:opacity-40"
                    >
                      <RowIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="w-12 shrink-0 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                      {formatDiscourseNumberLabel(number)}
                    </span>
                    {record ? (
                      <button
                        type="button"
                        onClick={() => onOpenDiscourse(record)}
                        className={`min-h-[44px] min-w-0 flex-1 pr-2 text-left text-[15px] leading-snug transition-colors hover:text-[var(--accent)] ${
                          isActive
                            ? "font-semibold text-[var(--accent)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {primary}
                        {missingNote}
                      </button>
                    ) : (
                      <div className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center pr-2 text-[15px] leading-snug text-[var(--text-secondary)]">
                        {primary}
                        {missingNote}
                      </div>
                    )}
                    {canDownload && audioUrl && (
                      <a
                        href={audioUrl}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${copy.downloadMp3}: ${primary}`}
                        title={copy.downloadMp3}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--accent)]"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      {book.attribution && (
        <div className="mt-10 space-y-1 text-[13px] leading-relaxed text-[var(--text-muted)]">
          {describeAttribution(copy, book.attribution, locale).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
    </>
  );
}
