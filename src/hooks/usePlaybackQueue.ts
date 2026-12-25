import { useCallback, useState } from "react";
import type { ActiveAudioTrack } from "../components/AudioDock";
import type { PlaylistQueueItem } from "../components/FavoritesSection";
import type { UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import { buildGoogleDrivePreviewEmbedUrl } from "../shared/audioCors";
import { buildBookQueue, type BookScope } from "../utils/audioBooks";
import { buildAutoPlayQueue, getNextQueueIndex } from "../utils/audioQueue";
import {
  loadPlayMode,
  nextPlayMode,
  savePlayMode,
  type PlayMode,
} from "../utils/playbackMemory";
import { primeTransitionBell } from "../utils/transitionBell";

interface PlaybackQueueOptions {
  dict: UiDictionary;
  transcriptCache: Record<string, LoadedTranscripts>;
  allDiscourses: DiscourseRecord[];
  allPracticeGuides: DiscourseRecord[];
}

/** What is loaded in the player, what comes next, and what happens when a talk ends. */
export function usePlaybackQueue({
  dict,
  transcriptCache,
  allDiscourses,
  allPracticeGuides,
}: PlaybackQueueOptions) {
  const [activeTrack, setActiveTrack] = useState<ActiveAudioTrack | null>(null);
  const [playlistQueue, setPlaylistQueue] = useState<PlaylistQueueItem[]>([]);
  const [playlistIndex, setPlaylistIndex] = useState<number>(-1);
  const [playMode, setPlayMode] = useState<PlayMode>(() => loadPlayMode());
  const [bookScope, setBookScope] = useState<BookScope | null>(null);
  const [bookPlayMode, setBookPlayMode] = useState<PlayMode>("next");
  const [isScopeEnded, setIsScopeEnded] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [toggleNonce, setToggleNonce] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{
    seconds: number;
    nonce: number;
  } | null>(null);

  const buildAudioTrack = useCallback(
    (
      discourse: DiscourseRecord,
      lang: LanguageKey
    ): ActiveAudioTrack | null => {
      const audio = discourse.audioFiles[lang];
      if (!audio) return null;

      const tr = transcriptCache[discourse.id];
      const customForLang =
        lang === "viet"
          ? discourse.customTitle?.vi
          : lang === "burm"
            ? discourse.customTitle?.my
            : discourse.customTitle?.en;
      const transcriptTitle =
        lang === "viet"
          ? tr?.titles.viet
          : lang === "burm"
            ? tr?.titles.burm
            : tr?.titles.eng;
      const label =
        customForLang?.trim() ||
        transcriptTitle ||
        `${discourse.number ? `${discourse.number}. ` : ""}${discourse.slugTitle}`;

      const languageLabel =
        lang === "burm"
          ? dict.audioBurm
          : lang === "eng"
            ? dict.audioEng
            : dict.audioViet;

      return {
        id: `${discourse.id}:${lang}`,
        discourseId: discourse.id,
        label,
        languageLabel,
        filename: audio.filename,
        url: audio.url,
      };
    },
    [dict.audioBurm, dict.audioEng, dict.audioViet, transcriptCache]
  );

  const handleCyclePlayMode = useCallback(() => {
    if (bookScope) {
      setBookPlayMode(nextPlayMode);
      return;
    }
    const next = nextPlayMode(playMode);
    savePlayMode(next);
    setPlayMode(next);
  }, [bookScope, playMode]);

  const handlePlayingChange = useCallback((isPlaying: boolean) => {
    setIsAudioPlaying(isPlaying);
    if (isPlaying) setIsScopeEnded(false);
  }, []);

  const handleCloseDock = useCallback(() => {
    setActiveTrack(null);
    setBookScope(null);
    setIsScopeEnded(false);
    setSeekRequest(null);
    setPlaylistQueue([]);
    setPlaylistIndex(-1);
  }, []);

  const handleTogglePlayback = useCallback(() => {
    if (!activeTrack) return;
    // Google Drive's embedded player cannot be paused from outside, so a second press closes it.
    if (buildGoogleDrivePreviewEmbedUrl(activeTrack.url)) {
      handleCloseDock();
      return;
    }
    setToggleNonce((n) => n + 1);
  }, [activeTrack, handleCloseDock]);

  const handlePlayAudio = useCallback(
    (
      discourse: DiscourseRecord,
      lang: LanguageKey,
      contextRecords?: DiscourseRecord[]
    ) => {
      const nextTrack = buildAudioTrack(discourse, lang);
      if (!nextTrack) return;
      if (nextTrack.id === activeTrack?.id) {
        handleTogglePlayback();
        return;
      }

      let sourceRecords: DiscourseRecord[];
      if (contextRecords && contextRecords.length > 0) {
        sourceRecords = contextRecords;
      } else if (discourse.collection === "practice") {
        sourceRecords = allPracticeGuides;
      } else {
        const sameTeacherRecords = allDiscourses.filter(
          (d) =>
            d.sayadaw.toLowerCase() === discourse.sayadaw.toLowerCase() &&
            d.lineage.toLowerCase() === discourse.lineage.toLowerCase()
        );
        const sameTeacherPlayable = sameTeacherRecords.filter(
          (d) => Object.keys(d.audioFiles).length > 0
        );
        sourceRecords =
          sameTeacherPlayable.length >= 2 ? sameTeacherRecords : allDiscourses;
      }

      const { queue, startIndex } = buildAutoPlayQueue({
        records: sourceRecords,
        startRecordId: discourse.id,
        preferredLang: lang,
        matchLanguageOnly: true,
      });

      primeTransitionBell();
      setBookScope(null);
      setIsScopeEnded(false);
      setPlaylistQueue(queue);
      setPlaylistIndex(startIndex);
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [
      activeTrack,
      allDiscourses,
      allPracticeGuides,
      buildAudioTrack,
      handleTogglePlayback,
    ]
  );

  const handlePlayPlaylistQueue = useCallback(
    (queue: PlaylistQueueItem[], startIndex: number) => {
      if (queue.length === 0) return;
      const safeIndex = Math.max(0, Math.min(queue.length - 1, startIndex));
      const target = queue[safeIndex];
      const nextTrack = buildAudioTrack(target.record, target.lang);
      if (!nextTrack) return;
      if (nextTrack.id === activeTrack?.id) {
        handleTogglePlayback();
        return;
      }
      primeTransitionBell();
      setBookScope(null);
      setIsScopeEnded(false);
      setPlaylistQueue(queue);
      setPlaylistIndex(safeIndex);
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [activeTrack, buildAudioTrack, handleTogglePlayback]
  );

  /**
   * DECISION (ADR-022): "play whole chapter / whole book" always runs on to the end of that scope and
   * stops there, whatever end-of-talk mode is saved. The mode button still works meanwhile, but only
   * for this scope, so the listener's saved choice is untouched.
   */
  const handlePlayBook = useCallback(
    (scope: BookScope, startRecordId?: string) => {
      const queue = buildBookQueue(scope);
      const startIndex = startRecordId
        ? queue.findIndex((item) => item.record.id === startRecordId)
        : 0;
      const target = queue[startIndex];
      const nextTrack = target && buildAudioTrack(target.record, target.lang);
      if (!nextTrack) return;
      primeTransitionBell();
      const isSameScope =
        bookScope?.book.id === scope.book.id &&
        bookScope.chapterId === scope.chapterId &&
        bookScope.lang === scope.lang;
      if (!isSameScope) setBookPlayMode("next");
      setBookScope(scope);
      setIsScopeEnded(false);
      setPlaylistQueue(queue);
      setPlaylistIndex(startIndex);
      setSeekRequest(null);
      if (nextTrack.id !== activeTrack?.id) {
        setActiveTrack(nextTrack);
      } else if (!isAudioPlaying) {
        handleTogglePlayback();
      }
    },
    [activeTrack, bookScope, buildAudioTrack, handleTogglePlayback, isAudioPlaying]
  );

  const handlePlayPlaylistStep = useCallback(
    (delta: -1 | 1, allowLoop = false) => {
      const nextIdx = getNextQueueIndex(
        playlistIndex,
        playlistQueue.length,
        delta,
        allowLoop
      );
      if (nextIdx < 0) return;
      const target = playlistQueue[nextIdx];
      if (!target) return;
      const nextTrack = buildAudioTrack(target.record, target.lang);
      if (!nextTrack) return;
      setPlaylistIndex(nextIdx);
      setIsScopeEnded(false);
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [buildAudioTrack, playlistIndex, playlistQueue]
  );

  const effectivePlayMode = bookScope ? bookPlayMode : playMode;

  const handleTrackEnded = useCallback(() => {
    if (effectivePlayMode === "stop") return;
    const isLoop = effectivePlayMode === "loop";
    if (bookScope && !isLoop && playlistIndex >= playlistQueue.length - 1) {
      setIsScopeEnded(true);
      return;
    }
    handlePlayPlaylistStep(1, isLoop);
  }, [
    bookScope,
    effectivePlayMode,
    handlePlayPlaylistStep,
    playlistIndex,
    playlistQueue.length,
  ]);

  return {
    activeTrack,
    setActiveTrack,
    playlistQueue,
    playlistIndex,
    playMode: effectivePlayMode,
    bookScope,
    isScopeEnded,
    isAudioPlaying,
    handlePlayingChange,
    toggleNonce,
    seekRequest,
    setSeekRequest,
    handleCyclePlayMode,
    handleCloseDock,
    handleTogglePlayback,
    handlePlayAudio,
    handlePlayPlaylistQueue,
    handlePlayBook,
    handlePlayPlaylistStep,
    handleTrackEnded,
  };
}
