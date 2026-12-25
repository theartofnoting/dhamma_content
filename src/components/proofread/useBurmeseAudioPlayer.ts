import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DiscourseRecord } from "../../data/lectures";
import { buildRawGitHubUrl, resolvePublicUrl } from "../../services/catalogClient";
import type { EditableBurmeseDocument } from "../../shared/burmeseProofread";
import type { GitHubRepoTarget } from "../../types/archive";
import { resolvePlayableAudioSource } from "../../utils/driveAudio";

interface UseBurmeseAudioPlayerOptions {
  selectedItem: DiscourseRecord | null;
  repoTarget: GitHubRepoTarget;
  editableDoc: EditableBurmeseDocument | null;
  unavailableMessage: string;
}

export function useBurmeseAudioPlayer({
  selectedItem,
  repoTarget,
  editableDoc,
  unavailableMessage,
}: UseBurmeseAudioPlayerOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioAttemptIdx, setAudioAttemptIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Build resilient Burmese audio candidate URLs (same-origin Drive proxy / local -> raw GitHub fallback)
  const burmeseAudioCandidates = useMemo(() => {
    const audioRefMeta = selectedItem?.audioFiles.burm;
    if (!audioRefMeta) return [];
    const candidates: string[] = [];
    if (audioRefMeta.url) {
      const resolved = resolvePlayableAudioSource(audioRefMeta.url);
      candidates.push(resolvePublicUrl(resolved.primaryUrl));
    }
    if (audioRefMeta.path) {
      const rawUrl = buildRawGitHubUrl(repoTarget, audioRefMeta.path, false);
      if (!candidates.includes(rawUrl)) {
        candidates.push(rawUrl);
      }
    }
    return candidates;
  }, [repoTarget, selectedItem]);

  const activeAudioSrc = burmeseAudioCandidates[audioAttemptIdx] ?? "";

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeAudioSrc]);

  const resetAudio = useCallback(() => {
    setAudioAttemptIdx(0);
    setAudioError(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  // Determine which paragraph corresponds to current audio time
  const activePlayingSegmentIndex = useMemo(() => {
    if (!editableDoc || !isPlaying || currentTime <= 0) return -1;
    let matched = -1;
    for (let i = 0; i < editableDoc.segments.length; i += 1) {
      const sec = editableDoc.segments[i].seconds;
      if (sec !== null && sec <= currentTime + 0.5) {
        matched = i;
      }
    }
    return matched;
  }, [currentTime, editableDoc, isPlaying]);

  const handleTogglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !activeAudioSrc) return;
    if (el.paused) {
      void el.play().catch(() => {
        setAudioError(unavailableMessage);
      });
    } else {
      el.pause();
    }
  }, [activeAudioSrc, unavailableMessage]);

  const handleJumpRelative = useCallback(
    (deltaSeconds: number) => {
      const el = audioRef.current;
      if (!el || !activeAudioSrc) return;
      const targetTime = Math.max(
        0,
        Math.min(
          el.duration || Number.MAX_SAFE_INTEGER,
          el.currentTime + deltaSeconds
        )
      );
      el.currentTime = targetTime;
      setCurrentTime(targetTime);
    },
    [activeAudioSrc]
  );

  const handlePlayFromTimestamp = useCallback(
    (seconds: number | null) => {
      const el = audioRef.current;
      if (!el || !activeAudioSrc) return;
      const seekSec = seconds ?? 0;
      const applySeekAndPlay = () => {
        el.currentTime = seekSec;
        setCurrentTime(seekSec);
        el.playbackRate = playbackRate;
        void el.play().catch(() => {
          setAudioError(unavailableMessage);
        });
      };
      if (el.readyState >= 1) {
        applySeekAndPlay();
      } else {
        el.addEventListener("loadedmetadata", applySeekAndPlay, { once: true });
        el.load();
      }
    },
    [activeAudioSrc, playbackRate, unavailableMessage]
  );

  const handleSeek = useCallback((nextTime: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
    }
    setCurrentTime(nextTime);
  }, []);

  const handleAudioError = useCallback(() => {
    if (audioAttemptIdx + 1 < burmeseAudioCandidates.length) {
      setAudioAttemptIdx((i) => i + 1);
    } else {
      setAudioError(unavailableMessage);
    }
  }, [audioAttemptIdx, burmeseAudioCandidates.length, unavailableMessage]);

  return {
    audioRef,
    activeAudioSrc,
    isPlaying,
    currentTime,
    duration,
    playbackRate,
    audioError,
    activePlayingSegmentIndex,
    setPlaybackRate,
    resetAudio,
    handleTogglePlay,
    handleJumpRelative,
    handlePlayFromTimestamp,
    handleSeek,
    handleAudioError,
    audioEventHandlers: {
      onPlay: () => setIsPlaying(true),
      onPause: () => setIsPlaying(false),
      onEnded: () => setIsPlaying(false),
      onLoadedMetadata: (nextDuration: number) => {
        setDuration(nextDuration || 0);
        setAudioError(null);
      },
      onTimeUpdate: (nextCurrentTime: number) => {
        setCurrentTime(nextCurrentTime || 0);
      },
    },
  };
}
