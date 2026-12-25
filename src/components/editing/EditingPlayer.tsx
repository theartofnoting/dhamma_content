import { Pause, Play, RotateCcw, RotateCw, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from "react";
import { formatDuration } from "./formatDuration";
import type { EditingPortalCopy } from "./editingCopy";

export interface EditingPlayerHandle {
  playFrom: (seconds: number) => void;
  /** Current position, or -1 when the yogi has not listened to anything. */
  position: () => number;
}

interface EditingPlayerProps {
  copy: EditingPortalCopy;
  audioUrl: string | null;
  handleRef: RefObject<EditingPlayerHandle | null>;
}

const SPEEDS = [1, 0.75, 1.25, 1.5];
const iconBtn =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--accent)]";

/** One slim bar that stays on screen, so listening and fixing never need scrolling. */
export function EditingPlayer({ copy, audioUrl, handleRef }: EditingPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const src = localUrl ?? audioUrl ?? "";

  useEffect(() => () => {
    if (localUrl) URL.revokeObjectURL(localUrl);
  }, [localUrl]);

  useEffect(() => {
    handleRef.current = {
      playFrom: (seconds) => {
        const el = audioRef.current;
        if (!el) return;
        el.currentTime = Math.max(0, seconds);
        void el.play().catch(() => setFailed(true));
      },
      position: () => {
        const at = audioRef.current?.currentTime ?? 0;
        return at > 0 ? Math.round(at) : -1;
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef]);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) return el.pause();
    setFailed(false);
    void el.play().catch(() => setFailed(true));
  };

  const skip = (delta: number) => {
    const el = audioRef.current;
    if (el) el.currentTime = Math.max(0, Math.min(el.duration || Infinity, el.currentTime + delta));
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFailed(false);
    setLocalUrl(URL.createObjectURL(file));
  };

  const filePicker = (
    <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)] hover:bg-[var(--accent-soft)]">
      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
      {copy.audioLoadLocalBtn}
      <input type="file" accept="audio/*" onChange={pickFile} className="sr-only" />
    </label>
  );

  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <section
      aria-label={copy.audioTitle}
      className="sticky top-[60px] z-20 -mx-4 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] px-3 py-1.5 backdrop-blur-md sm:mx-0 sm:rounded-b-2xl sm:border-x sm:px-4"
    >
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
            e.currentTarget.playbackRate = speed;
          }}
          onError={() => setFailed(true)}
        />
      )}
      {src ? (
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={toggle}
            aria-label={isPlaying ? copy.audioPauseAria : copy.audioPlayAria}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-fill)] text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)]"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5 translate-x-px" aria-hidden="true" />
            )}
          </button>
          <button type="button" onClick={() => skip(-5)} aria-label={copy.audioSkipBackAria} className={iconBtn}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => skip(5)} aria-label={copy.audioSkipForwardAria} className={iconBtn}>
            <RotateCw className="h-4 w-4" aria-hidden="true" />
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.1}
            value={Math.min(time, Math.max(1, duration))}
            onChange={(e) => {
              const next = Number(e.target.value);
              setTime(next);
              if (audioRef.current) audioRef.current.currentTime = next;
            }}
            aria-label={copy.audioScrubberAria}
            className="audio-scrubber mx-1 min-w-0 flex-1"
            style={{
              background: `linear-gradient(to right, var(--accent) ${progress}%, var(--border-subtle) ${progress}%)`,
              borderRadius: "9999px",
            }}
          />
          <span className="shrink-0 px-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
            {formatDuration(time)}
            <span className="hidden text-[var(--text-muted)] sm:inline"> / {formatDuration(duration)}</span>
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={`${copy.audioSpeedLabel}: ${speed}x`}
            className="h-11 min-w-[44px] shrink-0 rounded-lg font-mono text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent)]"
          >
            {speed}x
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span className="px-1">{copy.audioMissing}</span>
          {filePicker}
        </div>
      )}
      {failed && src && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-xs text-red-700">
          <span className="px-1">{copy.audioPlayError}</span>
          {filePicker}
        </div>
      )}
    </section>
  );
}
