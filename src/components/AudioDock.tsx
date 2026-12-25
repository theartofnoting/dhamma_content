import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  AlertCircle,
  ExternalLink,
  ListEnd,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Square,
  X,
} from "lucide-react";
import { formatTimecode } from "../data/lectures";
import {
  buildGoogleDriveFallbackOpenUrl,
  buildGoogleDrivePreviewEmbedUrl,
  resolveAudioCrossOrigin,
} from "../shared/audioCors";
import {
  loadPlaybackMemory,
  loadPlaybackSpeed,
  rememberPlaybackPosition,
  savePlaybackSpeed,
  SPEED_OPTIONS,
  type PlayMode,
} from "../utils/playbackMemory";
import type { UiDictionary } from "../data/i18n";
import {
  fadeOutTransitionBell,
  MEDITATION_BELL_CONFIG,
  playTransitionBell,
  primeTransitionBell,
} from "../utils/transitionBell";

export interface ActiveAudioTrack {
  id: string; // "<discourseId>:<lang>"
  discourseId: string;
  label: string;
  languageLabel: string;
  filename: string;
  url: string;
  blob?: Blob;
  downloadFilename?: string;
}

interface AudioDockProps {
  dict: UiDictionary;
  track: ActiveAudioTrack | null;
  seekRequest: { seconds: number; nonce: number } | null;
  /** Bumped when the visitor presses the play button of the track that is already loaded. */
  toggleNonce: number;
  onPlayingChange: (isPlaying: boolean) => void;
  onClose: () => void;
  playlistPosition?: { index: number; total: number } | null;
  canPrevTrack?: boolean;
  canNextTrack?: boolean;
  playMode: PlayMode;
  onPrevTrack?: () => void;
  onNextTrack?: () => void;
  onCyclePlayMode: () => void;
  onTrackEnded?: () => void;
  onOpenTrackDiscourse?: () => void;
  /** Chapter or book being heard, shown beside the track position. */
  scopeLabel?: string | null;
  /** Shown once a chapter or book has been heard to its end. */
  endNotice?: { text: string; actionLabel?: string; onAction?: () => void } | null;
}

const POSITION_SAVE_INTERVAL_MS = 5000;
const TRANSPORT_BUTTON_CLASS =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:opacity-35 sm:h-8 sm:w-8";

export function AudioDock({
  dict,
  track,
  seekRequest,
  toggleNonce,
  onPlayingChange,
  onClose,
  playlistPosition = null,
  canPrevTrack = false,
  canNextTrack = false,
  playMode,
  onPrevTrack,
  onNextTrack,
  onCyclePlayMode,
  onTrackEnded,
  onOpenTrackDiscourse,
  scopeLabel = null,
  endNotice = null,
}: AudioDockProps) {
  const retryLabel = dict.retry;
  const openExternalLabel = dict.audioOpenOnDrive;
  const prevTrackLabel = dict.playlistPrevTrack;
  const nextTrackLabel = dict.playlistNextTrack;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // A place asked for before the file's length is known; applied once metadata arrives.
  const pendingSeekRef = useRef<number | null>(null);
  // Set while the loaded file's clock can be trusted, so a track switch never saves 0:00.
  const positionReadyRef = useRef(false);
  const lastSavedAtRef = useRef(0);
  const needsBlendInRef = useRef(false);
  const volumeFadeRafRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(() => loadPlaybackSpeed());
  const [audioError, setAudioError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [driveSeekBadge, setDriveSeekBadge] = useState<{
    trackId: string;
    nonce: number;
    seconds: number;
  } | null>(null);

  const drivePreviewUrl = track
    ? buildGoogleDrivePreviewEmbedUrl(track.url)
    : null;
  const crossOriginMode = track
    ? resolveAudioCrossOrigin(track.url)
    : undefined;
  const fallbackOpenUrl = track
    ? buildGoogleDriveFallbackOpenUrl(track.url)
    : null;

  const trackId = track?.id ?? null;

  const savePosition = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !trackId || !positionReadyRef.current) return;
    lastSavedAtRef.current = Date.now();
    rememberPlaybackPosition(trackId, audio.currentTime, audio.duration);
  }, [trackId]);

  useEffect(() => {
    window.addEventListener("pagehide", savePosition);
    return () => window.removeEventListener("pagehide", savePosition);
  }, [savePosition]);

  const isDriveTrack = Boolean(drivePreviewUrl);
  useEffect(() => {
    onPlayingChange(Boolean(trackId) && (isDriveTrack || isPlaying));
  }, [isDriveTrack, isPlaying, onPlayingChange, trackId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track || drivePreviewUrl) return;

    // DECISION (ADR-011): Native <audio> handles non-Drive hosts in default no-cors mode so
    // GitHub Raw / CDN hosts never fail `OPTIONS`+`Range` preflight.
    if (crossOriginMode) {
      audio.crossOrigin = crossOriginMode;
    } else {
      audio.removeAttribute("crossorigin");
    }

    const cancelVolumeFade = () => {
      if (volumeFadeRafRef.current !== null) {
        window.cancelAnimationFrame(volumeFadeRafRef.current);
        volumeFadeRafRef.current = null;
      }
    };

    cancelVolumeFade();
    setAudioError(null);
    setCurrentTime(0);
    setDuration(0);
    setIsBuffering(true);

    // Ring one gentle, extended bronze meditation bell right from Track 1 and on every track switch
    // to softly fill Archive.org loading gaps, then smoothly crossfade as the talk begins.
    primeTransitionBell();
    playTransitionBell({ muted: false });
    needsBlendInRef.current = true;
    audio.volume = 0.08;

    // Every language keeps its own place, because the readings have different lengths.
    positionReadyRef.current = false;
    pendingSeekRef.current = loadPlaybackMemory()[track.id]?.seconds ?? null;

    audio.src = track.url;
    // load() resets playbackRate to defaultPlaybackRate, so both are set.
    audio.defaultPlaybackRate = playbackRate;
    audio.playbackRate = playbackRate;
    audio.load();

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setAudioError(null);
        })
        .catch((err) => {
          if (
            err &&
            typeof err === "object" &&
            "name" in err &&
            err.name === "AbortError"
          ) {
            return;
          }
          needsBlendInRef.current = false;
          audio.volume = 1;
          setIsPlaying(false);
          setIsBuffering(false);
        });
    }

    return () => {
      cancelVolumeFade();
      savePosition();
    };
  }, [track?.id, track?.url, drivePreviewUrl, crossOriginMode, retryNonce]);

  useEffect(() => {
    return () => {
      if (volumeFadeRafRef.current !== null) {
        window.cancelAnimationFrame(volumeFadeRafRef.current);
        volumeFadeRafRef.current = null;
      }
      fadeOutTransitionBell(0.18);
    };
  }, []);

  useEffect(() => {
    if (!seekRequest || !track) {
      setDriveSeekBadge(null);
      return;
    }
    if (drivePreviewUrl) {
      setDriveSeekBadge({
        trackId: track.id,
        nonce: seekRequest.nonce,
        seconds: seekRequest.seconds,
      });
      return;
    }
    if (!audioRef.current) return;
    const audio = audioRef.current;
    const target = Math.max(0, seekRequest.seconds);
    if (!positionReadyRef.current) {
      pendingSeekRef.current = target;
    } else if (target < audio.duration) {
      // DECISION (ADR-021): never clamp to the end. A time past the end would finish the talk
      // and auto-play would jump to a different one.
      audio.currentTime = target;
      setCurrentTime(target);
    }
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
  }, [seekRequest?.nonce, drivePreviewUrl, track?.id]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.defaultPlaybackRate = playbackRate;
      audioRef.current.playbackRate = playbackRate;
    }
    savePlaybackSpeed(playbackRate);
  }, [playbackRate]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      primeTransitionBell();
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      fadeOutTransitionBell(0.2);
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, seconds));
    setCurrentTime(audio.currentTime);
  }, []);

  const skipBy = useCallback(
    (delta: number) => seekTo((audioRef.current?.currentTime ?? 0) + delta),
    [seekTo]
  );

  useEffect(() => {
    if (toggleNonce > 0) togglePlay();
  }, [toggleNonce, togglePlay]);

  useEffect(() => {
    if (
      !track ||
      drivePreviewUrl ||
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator)
    ) {
      return;
    }
    try {
      if (typeof MediaMetadata !== "undefined") {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.label,
          artist: track.languageLabel,
          album: "Vipassanā Bhāvanā",
        });
      }
      const handlers: Array<
        [MediaSessionAction, MediaSessionActionHandler | null]
      > = [
        [
          "previoustrack",
          canPrevTrack && onPrevTrack ? () => onPrevTrack() : null,
        ],
        ["nexttrack", canNextTrack && onNextTrack ? () => onNextTrack() : null],
        ["seekbackward", () => skipBy(-10)],
        ["seekforward", () => skipBy(10)],
      ];
      for (const [action, handler] of handlers) {
        navigator.mediaSession.setActionHandler(action, handler);
      }
    } catch {
      // ignore unsupported Media Session actions
    }
    return () => {
      try {
        for (const action of [
          "previoustrack",
          "nexttrack",
          "seekbackward",
          "seekforward",
        ] as const) {
          navigator.mediaSession.setActionHandler(action, null);
        }
      } catch {
        // ignore
      }
    };
  }, [
    canNextTrack,
    canPrevTrack,
    drivePreviewUrl,
    onNextTrack,
    onPrevTrack,
    skipBy,
    track,
  ]);

  const handleClose = () => {
    savePosition();
    onClose();
  };

  if (!track) return null;

  if (drivePreviewUrl) {
    const visibleDriveSeekSeconds =
      driveSeekBadge && driveSeekBadge.trackId === track.id
        ? driveSeekBadge.seconds
        : null;
    return (
      <div
        role="region"
        aria-label="Audio playback"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-[1240px] flex-col gap-2 px-4 py-2 sm:flex-row sm:items-center sm:gap-4 sm:py-2.5 sm:px-8">
          <div className="flex items-center justify-between gap-2 min-w-0 sm:w-[270px] sm:shrink-0">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {track.label}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="truncate">{track.languageLabel}</span>
                {playlistPosition && playlistPosition.total > 1 && (
                  <span className="font-mono tabular-nums text-[var(--accent)] shrink-0">
                    · {playlistPosition.index + 1}/{playlistPosition.total}
                  </span>
                )}
                {visibleDriveSeekSeconds !== null && (
                  <span
                    className="inline-flex shrink-0 items-center rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--text-primary)]"
                    title="Target transcript timestamp"
                  >
                    ⏱ {formatTimecode(visibleDriveSeekSeconds)}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label={dict.closePlayer}
              className="sm:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <iframe
            key={drivePreviewUrl}
            src={drivePreviewUrl}
            title={`${track.label} (${track.languageLabel})`}
            allow="autoplay; encrypted-media"
            className="h-[96px] w-full flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          />

          <div className="flex items-center justify-end gap-2 shrink-0">
            {playlistPosition && playlistPosition.total > 1 && (
              <>
                <button
                  type="button"
                  disabled={!canPrevTrack}
                  onClick={() => onPrevTrack?.()}
                  aria-label={prevTrackLabel}
                  title={prevTrackLabel}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-35"
                >
                  <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!canNextTrack}
                  onClick={() => onNextTrack?.()}
                  aria-label={nextTrackLabel}
                  title={nextTrackLabel}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-35"
                >
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}
            {fallbackOpenUrl && (
              <a
                href={fallbackOpenUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                <span>{openExternalLabel}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label={dict.closePlayer}
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    setPlaybackRate(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
  };

  const playModeLabel =
    playMode === "loop"
      ? dict.playModeLoop
      : playMode === "next"
        ? dict.playModeNext
        : dict.playModeStop;

  const progressPct =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      role="region"
      aria-label="Audio playback"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md"
    >
      <audio
        key={crossOriginMode ?? "default"}
        ref={audioRef}
        crossOrigin={crossOriginMode}
        preload="metadata"
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
          if (Date.now() - lastSavedAtRef.current > POSITION_SAVE_INTERVAL_MS) {
            savePosition();
          }
        }}
        onLoadedMetadata={(e) => {
          const audio = e.currentTarget;
          const pending = pendingSeekRef.current;
          pendingSeekRef.current = null;
          if (pending !== null && pending < audio.duration) {
            audio.currentTime = pending;
            setCurrentTime(pending);
          }
          positionReadyRef.current = true;
          setDuration(audio.duration);
          setIsBuffering(false);
          setAudioError(null);
        }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => {
          setIsBuffering(false);
          setAudioError(null);
        }}
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
          setAudioError(null);
          fadeOutTransitionBell(MEDITATION_BELL_CONFIG.blendOutSeconds);

          const audio = audioRef.current;
          if (audio && needsBlendInRef.current) {
            needsBlendInRef.current = false;
            if (volumeFadeRafRef.current !== null) {
              window.cancelAnimationFrame(volumeFadeRafRef.current);
              volumeFadeRafRef.current = null;
            }
            const startVolume = 0.08;
            const durationMs = 780;
            const startedAt = performance.now();
            audio.volume = startVolume;
            const step = (now: number) => {
              const t = Math.min(1, (now - startedAt) / durationMs);
              // Gentle ease-out curve for seamless vocal blend-in
              const eased = 1 - Math.pow(1 - t, 2.2);
              audio.volume = startVolume + (1 - startVolume) * eased;
              if (t < 1) {
                volumeFadeRafRef.current = window.requestAnimationFrame(step);
              } else {
                audio.volume = 1;
                volumeFadeRafRef.current = null;
              }
            };
            volumeFadeRafRef.current = window.requestAnimationFrame(step);
          } else if (audio) {
            audio.volume = 1;
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          savePosition();
          onTrackEnded?.();
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => {
          setIsPlaying(false);
          savePosition();
        }}
        onError={() => {
          if (volumeFadeRafRef.current !== null) {
            window.cancelAnimationFrame(volumeFadeRafRef.current);
            volumeFadeRafRef.current = null;
          }
          needsBlendInRef.current = false;
          if (audioRef.current) {
            audioRef.current.volume = 1;
          }
          setIsPlaying(false);
          setIsBuffering(false);
          fadeOutTransitionBell(0.2);
          setAudioError(dict.audioLoadError);
        }}
      />

      {audioError && (
        <div
          role="alert"
          className="border-b border-amber-500/30 bg-amber-50/95 px-4 py-1.5 text-xs text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 sm:px-4">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{audioError}</span>
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="font-medium underline underline-offset-2 hover:opacity-80"
              >
                {retryLabel}
              </button>
              {fallbackOpenUrl && (
                <a
                  href={fallbackOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:opacity-80"
                >
                  <span>{openExternalLabel}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {endNotice && (
        <div
          role="status"
          className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft)] px-4 py-1.5 text-xs text-[var(--text-primary)]"
        >
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-4 gap-y-1 sm:px-4">
            <span className="font-medium">{endNotice.text}</span>
            {endNotice.actionLabel && (
              <button
                type="button"
                onClick={endNotice.onAction}
                className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[var(--accent)] underline underline-offset-4 hover:opacity-80"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{endNotice.actionLabel}</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2 sm:flex sm:justify-between sm:gap-4 sm:px-8 sm:py-2.5">
        {/* Track Info */}
        <div className="min-w-0 sm:max-w-[320px] sm:flex-1">
          {onOpenTrackDiscourse ? (
            <button
              type="button"
              onClick={onOpenTrackDiscourse}
              title={dict.openCurrentDiscourseHint}
              className="block max-w-full truncate text-left text-xs font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--accent)]"
            >
              {track.label}
            </button>
          ) : (
            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
              {track.label}
            </p>
          )}
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            {track.languageLabel}
            {scopeLabel && ` · ${scopeLabel}`}
            {playlistPosition && playlistPosition.total > 1 && (
              <span className="font-mono tabular-nums text-[var(--accent)]">
                {" "}
                · {playlistPosition.index + 1}/{playlistPosition.total}
              </span>
            )}
          </p>
        </div>

        {/* Transport & Scrubber: a full-width scrubber row, then the buttons, on phones */}
        <div className="col-span-2 row-start-2 flex flex-wrap items-center justify-center gap-x-3 sm:flex-1 sm:max-w-[560px] sm:flex-nowrap sm:gap-2.5">
          <div className="flex w-full items-center gap-2.5 sm:order-last sm:w-auto sm:flex-1">
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {formatTimecode(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              disabled={!duration}
              aria-label={dict.seekPosition}
              aria-valuetext={`${formatTimecode(currentTime)} / ${formatTimecode(duration)}`}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="audio-scrubber h-8 min-w-0 flex-1 sm:h-6"
              style={{ "--progress": `${progressPct}%` } as CSSProperties}
            />
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {formatTimecode(duration)}
            </span>
          </div>

          {playlistPosition && playlistPosition.total > 1 && (
            <button
              type="button"
              disabled={!canPrevTrack}
              onClick={() => onPrevTrack?.()}
              aria-label={prevTrackLabel}
              title={prevTrackLabel}
              className={TRANSPORT_BUTTON_CLASS}
            >
              <SkipBack
                className="h-4 w-4 sm:h-3.5 sm:w-3.5"
                aria-hidden="true"
              />
            </button>
          )}

          <button
            type="button"
            onClick={() => skipBy(-10)}
            aria-label={dict.rewindTen}
            title={dict.rewindTen}
            className={TRANSPORT_BUTTON_CLASS}
          >
            <RotateCcw
              className="h-4 w-4 sm:h-3.5 sm:w-3.5"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? dict.pauseAudio : dict.playAudio}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] sm:h-10 sm:w-10"
          >
            {isBuffering && isPlaying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => skipBy(10)}
            aria-label={dict.forwardTen}
            title={dict.forwardTen}
            className={TRANSPORT_BUTTON_CLASS}
          >
            <RotateCw
              className="h-4 w-4 sm:h-3.5 sm:w-3.5"
              aria-hidden="true"
            />
          </button>

          {playlistPosition && playlistPosition.total > 1 && (
            <button
              type="button"
              disabled={!canNextTrack}
              onClick={() => onNextTrack?.()}
              aria-label={nextTrackLabel}
              title={nextTrackLabel}
              className={TRANSPORT_BUTTON_CLASS}
            >
              <SkipForward
                className="h-4 w-4 sm:h-3.5 sm:w-3.5"
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {/* Utility Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {playlistPosition && playlistPosition.total > 1 && (
            <button
              type="button"
              onClick={onCyclePlayMode}
              aria-label={playModeLabel}
              title={playModeLabel}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-md border transition-colors sm:h-8 sm:w-8 ${
                playMode === "stop"
                  ? "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  : "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
              }`}
            >
              {playMode === "loop" ? (
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              ) : playMode === "next" ? (
                <ListEnd className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Square className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={`${dict.playbackSpeed}: ${playbackRate}x`}
            title={dict.playbackSpeed}
            className="inline-flex h-10 min-w-10 items-center justify-center rounded-md border border-[var(--border-subtle)] px-2.5 font-mono text-[11px] tabular-nums text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] whitespace-nowrap sm:h-8"
          >
            {playbackRate}x
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label={dict.closePlayer}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
