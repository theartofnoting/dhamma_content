import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Heart,
  ListMusic,
  NotebookPen,
  Pause,
  Play,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import {
  formatDiscourseNumberLabel,
  UNKNOWN_SAYADAW_KEY,
} from "../shared/catalog";
import {
  resolveOrderedLibraryIds,
  type MeditatorLibraryState,
} from "../utils/meditatorLibrary";
import { getDiscourseDisplayTitle } from "../utils/discourseTitle";
import { AudioLangButton } from "./AudioLangButton";
import { localeToLangKey } from "./BilingualReader";
import { LibraryBackup } from "./LibraryBackup";

export interface PlaylistQueueItem {
  record: DiscourseRecord;
  lang: LanguageKey;
}

interface FavoritesSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  allRecords: DiscourseRecord[];
  transcriptCache: Record<string, LoadedTranscripts>;
  library: MeditatorLibraryState;
  activeAudioId: string | null;
  isAudioPlaying: boolean;
  onTogglePlayback: () => void;
  onOpenRecord: (record: DiscourseRecord) => void;
  onPlayPlaylistQueue: (queue: PlaylistQueueItem[], startIndex: number) => void;
  onToggleFavorite: (recordId: string) => void;
  onMovePlaylistItem: (recordId: string, direction: "up" | "down") => void;
  onSavePersonalNote: (recordId: string, content: string) => void;
  onClearPersonalNote: (recordId: string) => void;
  onChangeLibrary: (next: MeditatorLibraryState) => void;
  onBrowseDiscourses: () => void;
}

const LANG_KEYS: LanguageKey[] = ["viet", "eng", "burm"];

function resolveTrackAudioLang(
  record: DiscourseRecord,
  preferred: LanguageKey
): LanguageKey | null {
  const order: LanguageKey[] = [
    preferred,
    ...LANG_KEYS.filter((l) => l !== preferred),
  ];
  return order.find((l) => Boolean(record.audioFiles[l])) ?? null;
}

interface SavedItem {
  record: DiscourseRecord;
  isFavorite: boolean;
  noteContent: string;
  noteUpdatedAt: string;
}

export function FavoritesSection({
  dict,
  locale,
  allRecords,
  transcriptCache,
  library,
  activeAudioId,
  isAudioPlaying,
  onTogglePlayback,
  onOpenRecord,
  onPlayPlaylistQueue,
  onToggleFavorite,
  onMovePlaylistItem,
  onSavePersonalNote,
  onClearPersonalNote,
  onChangeLibrary,
  onBrowseDiscourses,
}: FavoritesSectionProps) {
  const [preferredAudioLang, setPreferredAudioLang] = useState<LanguageKey>(
    () => localeToLangKey(locale)
  );
  const savedItems = useMemo(() => {
    const byId = new Map(allRecords.map((r) => [r.id, r]));
    const orderedIds = resolveOrderedLibraryIds(library);

    const list: SavedItem[] = [];

    for (const id of orderedIds) {
      const record = byId.get(id);
      if (!record) continue;
      const note = library.notes[id];
      list.push({
        record,
        isFavorite: Boolean(library.favorites[id]),
        noteContent: note?.content ?? "",
        noteUpdatedAt: note?.updatedAt ?? "",
      });
    }

    return list;
  }, [allRecords, library]);

  // DECISION (ADR-021): only hearted talks form the playlist. Talks that merely carry a note are kept
  // in their own group and never start playing on their own.
  const playlistItems = useMemo(
    () => savedItems.filter((item) => item.isFavorite),
    [savedItems]
  );
  const noteOnlyItems = useMemo(
    () => savedItems.filter((item) => !item.isFavorite),
    [savedItems]
  );

  const withNotesCount = useMemo(
    () =>
      savedItems.filter((item) => item.noteContent.trim().length > 0).length,
    [savedItems]
  );

  const playableQueue = useMemo<PlaylistQueueItem[]>(() => {
    const queue: PlaylistQueueItem[] = [];
    for (const item of playlistItems) {
      const lang = resolveTrackAudioLang(item.record, preferredAudioLang);
      if (lang) {
        queue.push({ record: item.record, lang });
      }
    }
    return queue;
  }, [playlistItems, preferredAudioLang]);

  const isPlaylistLoaded = useMemo(
    () =>
      Boolean(
        activeAudioId &&
        playlistItems.some((item) =>
          LANG_KEYS.some((l) => activeAudioId === `${item.record.id}:${l}`)
        )
      ),
    [activeAudioId, playlistItems]
  );

  const handlePlayAll = () => {
    if (isPlaylistLoaded) {
      onTogglePlayback();
      return;
    }
    onPlayPlaylistQueue(playableQueue, 0);
  };

  const handlePlayTrackInPlaylist = (
    record: DiscourseRecord,
    lang: LanguageKey
  ) => {
    if (!library.favorites[record.id]) {
      onPlayPlaylistQueue([{ record, lang }], 0);
      return;
    }
    const queue: PlaylistQueueItem[] = [];
    let startIndex = 0;

    for (const item of playlistItems) {
      if (item.record.id === record.id) {
        startIndex = queue.length;
        queue.push({ record, lang });
      } else {
        const resolvedLang = resolveTrackAudioLang(
          item.record,
          preferredAudioLang
        );
        if (resolvedLang) {
          queue.push({ record: item.record, lang: resolvedLang });
        }
      }
    }

    if (queue.length > 0) {
      onPlayPlaylistQueue(queue, startIndex);
    }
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

  const formatUpdatedTime = (iso: string) => {
    if (!iso) return "";
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleDateString(
      locale === "vi" ? "vi-VN" : locale === "my" ? "my-MM" : "en-US",
      {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }
    );
  };

  const canReorder = playlistItems.length > 1;

  const renderItem = (item: SavedItem, idx: number) => {
    const { record, isFavorite, noteContent, noteUpdatedAt } = item;
    const tr = transcriptCache[record.id];
    const { primary, secondary } = getDiscourseDisplayTitle(record, tr, locale);
    const availableScripts = LANG_KEYS.filter((l) =>
      Boolean(record.textFiles[l])
    ).map(langShortLabel);
    const availableAudioLangs = LANG_KEYS.filter((l) =>
      Boolean(record.audioFiles[l])
    );
    const displayDate = formatDiscourseDate(record);
    const isPlayingAny = LANG_KEYS.some(
      (l) => activeAudioId === `${record.id}:${l}`
    );
    return (
      <article
        key={record.id}
        className={`grid grid-cols-1 gap-6 rounded-2xl border p-5 transition-colors sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] lg:items-start ${
          isPlayingAny
            ? "border-[var(--accent-border)] bg-[var(--accent-soft)]/50"
            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
        }`}
      >
        {/* Left: Playlist Track Order + Discourse Details + Playback + Share + Favorite */}
        <div className="flex min-w-0 flex-col justify-between gap-5">
          <div>
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    isPlayingAny
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {isFavorite ? String(idx + 1).padStart(2, "0") : "—"}
                </span>
                {isFavorite && canReorder && (
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMovePlaylistItem(record.id, "up")}
                      aria-label={`${dict.playlistMoveUp}: ${primary}`}
                      title={dict.playlistMoveUp}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:opacity-25"
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === playlistItems.length - 1}
                      onClick={() => onMovePlaylistItem(record.id, "down")}
                      aria-label={`${dict.playlistMoveDown}: ${primary}`}
                      title={dict.playlistMoveDown}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:opacity-25"
                    >
                      <ArrowDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <h2 className="font-serif text-[21px] font-medium leading-[1.35] text-[var(--text-primary)] sm:text-[23px]">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(record)}
                    className="text-left transition-colors hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
                  >
                    {primary}
                  </button>
                </h2>
                {secondary && secondary !== primary && (
                  <p className="mt-1 font-serif text-sm italic text-[var(--text-secondary)]">
                    {secondary}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                  {record.number && (
                    <>
                      <span className="font-mono tabular-nums">
                        {formatDiscourseNumberLabel(record.number)}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-medium text-[var(--text-secondary)]">
                    {formatSayadawName(record.sayadaw)}
                  </span>
                  {record.lineage && record.lineage !== record.sayadaw && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{record.lineage}</span>
                    </>
                  )}
                  {record.collection === "practice" && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[var(--accent)]">
                        {dict.navTips}
                      </span>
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
                </div>
                {availableAudioLangs.length === 0 && (
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    {dict.playlistNoAudioHint}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {availableAudioLangs.map((lang) => {
              return (
                <AudioLangButton
                  key={lang}
                  dict={dict}
                  lang={lang}
                  audio={record.audioFiles[lang]!}
                  title={primary}
                  isActive={activeAudioId === `${record.id}:${lang}`}
                  isPlaying={isAudioPlaying}
                  onPress={() => handlePlayTrackInPlaylist(record, lang)}
                />
              );
            })}

            <button
              type="button"
              aria-pressed={isFavorite}
              aria-label={
                isFavorite
                  ? `${dict.favoriteRemove}: ${primary}`
                  : `${dict.favoriteAdd}: ${primary}`
              }
              onClick={() => onToggleFavorite(record.id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
              <span className="sr-only sm:not-sr-only">
                {isFavorite ? dict.favoriteRemove : dict.favoriteAdd}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Side-by-Side Personal Meditation Note */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 p-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`fav-note-${record.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <NotebookPen
                className="h-3.5 w-3.5 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>{dict.personalNoteLabel}</span>
            </label>
            {noteContent.trim() && (
              <button
                type="button"
                onClick={() => onClearPersonalNote(record.id)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-rose-600"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>{dict.personalNoteClear}</span>
              </button>
            )}
          </div>

          <textarea
            id={`fav-note-${record.id}`}
            rows={4}
            value={noteContent}
            onChange={(e) => onSavePersonalNote(record.id, e.target.value)}
            placeholder={dict.personalNotePlaceholder}
            className="mt-2.5 w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          {noteUpdatedAt && noteContent.trim() && (
            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
              {dict.personalNoteSaved} · {formatUpdatedTime(noteUpdatedAt)}
            </p>
          )}
        </div>
      </article>
    );
  };

  return (
    <section
      id="favorites-section"
      className="bg-[var(--bg-canvas)] py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        {/* Clean Editorial Header */}
        <div className="max-w-2xl border-b border-[var(--border-subtle)] pb-7">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[38px]">
              {dict.navMyLibrary}
            </h1>
            <span className="text-sm tabular-nums text-[var(--text-muted)]">
              {playlistItems.length} {dict.favoritesSavedUnit}
              {playableQueue.length > 0 && (
                <>
                  {" "}
                  · {playableQueue.length} {dict.playlistAudioReadyUnit}
                </>
              )}
              {withNotesCount > 0 && (
                <>
                  {" "}
                  · {withNotesCount} {dict.notesUnit}
                </>
              )}
            </span>
          </div>
          <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            {dict.favoritesSectionSubtitle}
          </p>
          <div className="mt-4">
            <LibraryBackup
              dict={dict}
              library={library}
              canExport={savedItems.length > 0}
              onChangeLibrary={onChangeLibrary}
            />
          </div>
        </div>

        {/* Playlist Playback Bar */}
        {playlistItems.length > 0 && (
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={playableQueue.length === 0}
                onClick={handlePlayAll}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--accent-fill)] px-4 py-2 text-xs font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] disabled:opacity-45 whitespace-nowrap"
              >
                {isPlaylistLoaded && isAudioPlaying ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play
                    className="h-4 w-4 translate-x-[0.5px]"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {isPlaylistLoaded && isAudioPlaying
                    ? dict.pauseAudio
                    : dict.playlistPlayAll}
                </span>
                <span className="font-mono text-[11px] tabular-nums opacity-85">
                  ({playableQueue.length})
                </span>
              </button>
            </div>

            {/* Preferred Audio Language for Playlist Playback */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]">
                {dict.playlistPreferredLang}:
              </span>
              <div
                role="group"
                aria-label={dict.playlistPreferredLang}
                className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
              >
                {LANG_KEYS.map((lang) => {
                  const active = preferredAudioLang === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPreferredAudioLang(lang)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {langFullLabel(lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Empty State or Side-by-Side Playlist Track + Personal Note Workspace */}
        {savedItems.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-6 py-16 text-center">
            <ListMusic
              className="mx-auto h-8 w-8 text-[var(--accent)]"
              aria-hidden="true"
            />
            <h2 className="mt-4 font-serif text-2xl font-medium text-[var(--text-primary)]">
              {dict.favoritesEmptyTitle}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              {dict.favoritesEmptyDesc}
            </p>
            <button
              type="button"
              onClick={onBrowseDiscourses}
              className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--accent-fill)] px-5 py-2 text-sm font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)]"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>{dict.favoritesBrowseCta}</span>
            </button>
          </div>
        ) : (
          <div className="mt-7 space-y-5">
            {playlistItems.map(renderItem)}
            {noteOnlyItems.length > 0 && (
              <>
                {playlistItems.length > 0 && (
                  <h2 className="pt-6 font-serif text-2xl font-medium text-[var(--text-primary)]">
                    {dict.notesOnlyHeading}
                  </h2>
                )}
                {noteOnlyItems.map(renderItem)}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
