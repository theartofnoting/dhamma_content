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
    const next = nextPlayMode(playMode);
    savePlayMode(next);
    setPlayMode(next);
  }, [playMode]);

  const handleCloseDock = useCallback(() => {
    setActiveTrack(null);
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
      setPlaylistQueue(queue);
      setPlaylistIndex(safeIndex);
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [activeTrack, buildAudioTrack, handleTogglePlayback]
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
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [buildAudioTrack, playlistIndex, playlistQueue]
  );

  return {
    activeTrack,
    setActiveTrack,
    playlistQueue,
    playlistIndex,
    playMode,
    isAudioPlaying,
    setIsAudioPlaying,
    toggleNonce,
    seekRequest,
    setSeekRequest,
    handleCyclePlayMode,
    handleCloseDock,
    handleTogglePlayback,
    handlePlayAudio,
    handlePlayPlaylistQueue,
    handlePlayPlaylistStep,
  };
}
