import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatTimecode } from "../data/lectures";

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
}

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.25];

export function AudioDock({ track, seekRequest, onClose }: AudioDockProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;

    audio.src = track.url;
    audio.playbackRate = playbackRate;
    audio.muted = isMuted;
    setCurrentTime(0);
    setDuration(0);
    setIsBuffering(true);

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setIsBuffering(false);
        });
    }
  }, [track?.id, track?.url]);

  useEffect(() => {
    if (!seekRequest || !audioRef.current || !track) return;
    const audio = audioRef.current;
    const target = Number.isFinite(audio.duration)
      ? Math.min(audio.duration, Math.max(0, seekRequest.seconds))
      : Math.max(0, seekRequest.seconds);
    audio.currentTime = target;
    setCurrentTime(target);
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [seekRequest?.nonce]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  if (!track) return null;

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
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
        ref={audioRef}
        preload="metadata"
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          setIsBuffering(false);
        }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
        }}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
      />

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
          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {track.label}
          </p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            {track.languageLabel}
            <span className="sm:hidden font-mono tabular-nums">
              {" "}
              · {formatTimecode(currentTime)}/{formatTimecode(duration)}
            </span>
          </p>
        </div>

        {/* Transport & Scrubber */}
        <div className="flex items-center justify-center gap-2 sm:flex-1 sm:gap-3 sm:max-w-[540px]">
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
        <div className="flex items-center gap-2 shrink-0">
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
