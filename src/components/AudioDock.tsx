import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatTimecode } from "../data/lectures";
import {
  buildGoogleDriveFallbackOpenUrl,
  buildGoogleDrivePreviewEmbedUrl,
  resolveAudioCrossOrigin,
} from "../shared/audioCors";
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
  track: ActiveAudioTrack | null;
  seekRequest: { seconds: number; nonce: number } | null;
  onClose: () => void;
  errorMessage?: string;
  retryLabel?: string;
  openExternalLabel?: string;
  playlistPosition?: { index: number; total: number } | null;
  canPrevTrack?: boolean;
  canNextTrack?: boolean;
  isLoopEnabled?: boolean;
  isAutoPlayEnabled?: boolean;
  onPrevTrack?: () => void;
  onNextTrack?: () => void;
  onToggleLoop?: () => void;
  onToggleAutoPlay?: () => void;
  onTrackEnded?: () => void;
  onOpenTrackDiscourse?: () => void;
  prevTrackLabel?: string;
  nextTrackLabel?: string;
  loopLabel?: string;
  autoPlayLabel?: string;
  autoPlayHint?: string;
  openTrackHint?: string;
}

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.25];

export function AudioDock({
  track,
  seekRequest,
  onClose,
  errorMessage,
  retryLabel = "Retry",
  openExternalLabel = "Open on Google Drive",
  playlistPosition = null,
  canPrevTrack = false,
  canNextTrack = false,
  isLoopEnabled = false,
  isAutoPlayEnabled = true,
  onPrevTrack,
  onNextTrack,
  onToggleLoop,
  onToggleAutoPlay,
  onTrackEnded,
  onOpenTrackDiscourse,
  prevTrackLabel = "Previous track",
  nextTrackLabel = "Next track",
  loopLabel = "Repeat playlist",
  autoPlayLabel = "Auto-play",
  autoPlayHint = "Automatically play the next discourse",
  openTrackHint = "Open currently playing discourse",
}: AudioDockProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isMutedRef = useRef(false);
  const needsBlendInRef = useRef(false);
  const volumeFadeRafRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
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
  const crossOriginMode = track ? resolveAudioCrossOrigin(track.url) : undefined;
  const fallbackOpenUrl = track
    ? buildGoogleDriveFallbackOpenUrl(track.url)
    : null;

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
    if (!isMutedRef.current) {
      playTransitionBell({ muted: false });
      needsBlendInRef.current = true;
      audio.volume = 0.08;
    } else {
      needsBlendInRef.current = false;
      audio.volume = 1;
    }

    audio.src = track.url;
    audio.playbackRate = playbackRate;
    audio.muted = isMuted;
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
    const target = Number.isFinite(audio.duration)
      ? Math.min(audio.duration, Math.max(0, seekRequest.seconds))
      : Math.max(0, seekRequest.seconds);
    audio.currentTime = target;
    setCurrentTime(target);
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [seekRequest?.nonce, drivePreviewUrl, track?.id]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
    if (isMuted) {
      fadeOutTransitionBell(0.18);
    }
  }, [isMuted]);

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
          album: "Vipassana Bhavana",
        });
      }
      navigator.mediaSession.setActionHandler(
        "previoustrack",
        canPrevTrack && onPrevTrack ? () => onPrevTrack() : null
      );
      navigator.mediaSession.setActionHandler(
        "nexttrack",
        canNextTrack && onNextTrack ? () => onNextTrack() : null
      );
    } catch {
      // ignore unsupported Media Session actions
    }
    return () => {
      try {
        navigator.mediaSession.setActionHandler("previoustrack", null);
        navigator.mediaSession.setActionHandler("nexttrack", null);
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
    track,
  ]);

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
              onClick={onClose}
              aria-label="Close audio bar"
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
              onClick={onClose}
              aria-label="Close audio bar"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      primeTransitionBell();
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      fadeOutTransitionBell(0.2);
      audio.pause();
      setIsPlaying(false);
    }
  };

  const skipBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(
      0,
      Math.min(audio.duration, audio.currentTime + delta)
    );
    setCurrentTime(audio.currentTime);
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    setPlaybackRate(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
  };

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
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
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
          onTrackEnded?.();
        }}
        onPause={() => setIsPlaying(false)}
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
          setAudioError(
            errorMessage ||
              "Unable to stream this audio directly in the browser."
          );
        }}
      />

      {audioError && (
        <div
          role="alert"
          className="border-b border-amber-500/30 bg-amber-50/95 px-4 py-1.5 text-xs text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 sm:px-4">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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

      {/* Mobile thin top progress bar */}
      <div className="h-1 w-full bg-[var(--bg-subtle)] sm:hidden">
        <div
          className="h-full bg-[var(--accent)] transition-[width] duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-2 sm:gap-4 sm:py-2.5 sm:px-8">
        {/* Track Info */}
        <div className="min-w-0 flex-1 sm:max-w-[320px]">
          {onOpenTrackDiscourse ? (
            <button
              type="button"
              onClick={onOpenTrackDiscourse}
              title={openTrackHint}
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
            {playlistPosition && playlistPosition.total > 1 && (
              <span className="font-mono tabular-nums text-[var(--accent)]">
                {" "}
                · {playlistPosition.index + 1}/{playlistPosition.total}
              </span>
            )}
            <span className="sm:hidden font-mono tabular-nums">
              {" "}
              · {formatTimecode(currentTime)}/{formatTimecode(duration)}
            </span>
          </p>
        </div>

        {/* Transport & Scrubber */}
        <div className="flex items-center justify-center gap-1.5 sm:flex-1 sm:gap-2.5 sm:max-w-[560px]">
          {playlistPosition && playlistPosition.total > 1 && (
            <button
              type="button"
              disabled={!canPrevTrack}
              onClick={() => onPrevTrack?.()}
              aria-label={prevTrackLabel}
              title={prevTrackLabel}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:opacity-35"
            >
              <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => skipBy(-10)}
            aria-label="Rewind 10 seconds"
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause audio" : "Play audio"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white transition-colors hover:bg-[var(--accent-hover)]"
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
            aria-label="Forward 10 seconds"
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          {playlistPosition && playlistPosition.total > 1 && (
            <button
              type="button"
              disabled={!canNextTrack}
              onClick={() => onNextTrack?.()}
              aria-label={nextTrackLabel}
              title={nextTrackLabel}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] disabled:opacity-35"
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <div className="hidden sm:flex flex-1 items-center gap-2.5">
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
              aria-label="Seek audio position"
              onChange={(e) => {
                const nextTime = Number(e.target.value);
                if (audioRef.current) {
                  audioRef.current.currentTime = nextTime;
                }
                setCurrentTime(nextTime);
              }}
              className="audio-scrubber h-2 w-full"
              style={{
                background: `linear-gradient(to right, var(--accent) ${progressPct}%, var(--border-subtle) ${progressPct}%)`,
                borderRadius: "9999px",
              }}
            />
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {formatTimecode(duration)}
            </span>
          </div>
        </div>

        {/* Utility Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {playlistPosition && playlistPosition.total > 1 && onToggleAutoPlay && (
            <button
              type="button"
              aria-pressed={isAutoPlayEnabled}
              onClick={onToggleAutoPlay}
              aria-label={autoPlayHint}
              title={autoPlayHint}
              className={`inline-flex h-8 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                isAutoPlayEnabled
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              }`}
            >
              <ListMusic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">{autoPlayLabel}</span>
            </button>
          )}

          {playlistPosition && playlistPosition.total > 1 && onToggleLoop && (
            <button
              type="button"
              aria-pressed={isLoopEnabled}
              onClick={onToggleLoop}
              aria-label={loopLabel}
              title={loopLabel}
              className={`hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                isLoopEnabled
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={cycleSpeed}
            title="Playback speed"
            className="hidden md:inline-flex h-8 items-center rounded-md border border-[var(--border-subtle)] px-2.5 font-mono text-[11px] tabular-nums text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            {playbackRate}x
          </button>

          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            aria-label={isMuted ? "Unmute" : "Mute"}
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio bar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
