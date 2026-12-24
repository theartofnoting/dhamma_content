import {
  FileAudio,
  Headphones,
  Link2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Upload,
  Volume2,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { SuggestionStatus } from "../../shared/burmeseEditingPortal";
import { formatDuration } from "../proofread/proofreadCopy";
import type { EditingPortalCopy } from "./editingCopy";

interface EditingAudioRailProps {
  copy: EditingPortalCopy;
  title: string;
  initialAudioUrl?: string | null;
  pendingCount: number;
  acceptedCount: number;
  rejectedCount: number;
  autoFixReadyCount: number;
  repeatDetectedCount: number;
  statusFilter: "all" | SuggestionStatus;
  onChangeStatusFilter: (filter: "all" | SuggestionStatus) => void;
  onOpenAutoFix: () => void;
  activeAnchorTag: string | null;
  seekRequest?: { seconds: number; nonce: number } | null;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

export function EditingAudioRail({
  copy,
  title,
  initialAudioUrl = null,
  pendingCount,
  acceptedCount,
  rejectedCount,
  autoFixReadyCount,
  repeatDetectedCount,
  statusFilter,
  onChangeStatusFilter,
  onOpenAutoFix,
  activeAnchorTag,
  seekRequest,
}: EditingAudioRailProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);

  const resolveSourceLabel = (url: string | null | undefined) => {
    if (!url) return "";
    if (url.includes("archive.org/download/theartofnoting-myay-zin/")) {
      const filePart = decodeURIComponent(url.split("/").pop() || "");
      return filePart ? `Archive.org · ${filePart}` : copy.audioSourceArchiveMyayZin;
    }
    return copy.audioSourceLibrary;
  };

  const [audioSrc, setAudioSrc] = useState<string>(initialAudioUrl || "");
  const [customAudioLabel, setCustomAudioLabel] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioLabel = customAudioLabel ?? resolveSourceLabel(audioSrc);

  useEffect(() => {
    setAudioSrc(initialAudioUrl || "");
    setCustomAudioLabel(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
  }, [initialAudioUrl, title]);

  useEffect(() => {
    return () => {
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!seekRequest || !audioRef.current || !audioSrc) return;
    audioRef.current.currentTime = Math.max(0, seekRequest.seconds);
    void audioRef.current.play().catch(() => {});
  }, [audioSrc, seekRequest]);

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    if (el.paused) {
      setAudioError(null);
      void el.play().catch(() => {
        setAudioError(copy.audioPlayError);
      });
    } else {
      el.pause();
    }
  };

  const handleSkip = (deltaSeconds: number) => {
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    el.currentTime = Math.max(
      0,
      Math.min(el.duration || Infinity, el.currentTime + deltaSeconds)
    );
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackRate(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  const handleLocalFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localObjectUrlRef.current) {
      URL.revokeObjectURL(localObjectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    localObjectUrlRef.current = nextUrl;
    setAudioSrc(nextUrl);
    setCustomAudioLabel(file.name);
    setAudioError(null);
    setIsPlaying(false);
    setCurrentTime(0);
    e.target.value = "";
  };

  const handleAttachUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
      setAudioError(copy.audioUrlInvalidError);
      return;
    }
    setAudioSrc(trimmed);
    setCustomAudioLabel(copy.audioSourceCustom);
    setAudioError(null);
    setShowUrlInput(false);
    setUrlDraft("");
  };

  const totalSuggestions = pendingCount + acceptedCount + rejectedCount;
  const totalAutoOpportunity = autoFixReadyCount + repeatDetectedCount;

  return (
    <aside className="space-y-4 lg:sticky lg:top-20">
      {/* Audio Player Card */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Headphones className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2>{copy.audioRailTitle}</h2>
          </div>
          {activeAnchorTag && (
            <span className="font-mono text-[11px] font-medium text-[var(--accent)]">
              [{activeAnchorTag}]
            </span>
          )}
        </div>

        {audioSrc ? (
          <div className="mt-4 space-y-3">
            <audio
              ref={audioRef}
              src={audioSrc}
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration || 0);
                e.currentTarget.playbackRate = playbackRate;
              }}
              onError={() => setAudioError(copy.audioStreamError)}
            />

            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <FileAudio className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="truncate" title={audioLabel}>
                {audioLabel}
              </span>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.1}
                value={Math.min(currentTime, Math.max(1, duration))}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) audioRef.current.currentTime = val;
                }}
                aria-label={copy.audioScrubberAria}
                className="audio-scrubber w-full"
                style={{
                  background: `linear-gradient(to right, var(--accent) ${
                    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
                  }%, var(--border-subtle) ${
                    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
                  }%)`,
                  borderRadius: "9999px",
                }}
              />
              <div className="flex justify-between font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                <span>{formatDuration(currentTime)}</span>
                <span>{formatDuration(duration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => handleSkip(-5)}
                aria-label={copy.audioSkipBackAria}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>5s</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? copy.audioPauseAria : copy.audioPlayAria}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-white transition-colors hover:bg-[var(--accent-hover)]"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Play className="h-5 w-5 translate-x-[1px]" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSkip(5)}
                aria-label={copy.audioSkipForwardAria}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
              >
                <span>5s</span>
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {copy.audioSpeedLabel}
              </span>
              <div className="flex items-center gap-1">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleSpeedChange(spd)}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                      playbackRate === spd
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]/70 p-4 text-center">
            <Volume2
              className="mx-auto h-6 w-6 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {copy.audioMissingNotice}
            </p>
          </div>
        )}

        {audioError && (
          <p className="mt-2.5 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {audioError}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleLocalFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.audioLoadLocalBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.audioPasteLinkBtn}</span>
          </button>
        </div>

        {showUrlInput && (
          <div className="mt-2.5 flex gap-1.5">
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://archive.org/download/..."
              className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAttachUrl}
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              {copy.audioAttachBtn}
            </button>
          </div>
        )}
      </section>

      {/* Suggestion Summary Filter Card */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
        <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
          {copy.summaryTitle}
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { id: "all" as const, label: copy.summaryAll, count: totalSuggestions },
            { id: "pending" as const, label: copy.summaryPending, count: pendingCount },
            { id: "accepted" as const, label: copy.summaryAccepted, count: acceptedCount },
            { id: "rejected" as const, label: copy.summaryRejected, count: rejectedCount },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeStatusFilter(item.id)}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors ${
                statusFilter === item.id
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <span className="truncate">{item.label}</span>
              <span className="font-mono tabular-nums">{item.count}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Auto-Fix Entry Card */}
      <section className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/55 p-4">
        <div className="flex items-start gap-2.5">
          <Sparkles
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              {copy.autoFixCardTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {totalAutoOpportunity > 0
                ? copy.autoFixCardSummary(autoFixReadyCount, repeatDetectedCount)
                : copy.autoFixCardEmpty}
            </p>
            <button
              type="button"
              onClick={onOpenAutoFix}
              className="mt-3 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              <span>{copy.autoFixCardBtn}</span>
              {totalAutoOpportunity > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                  {totalAutoOpportunity}
                </span>
              )}
            </button>
          </div>
        </div>
      </section>
    </aside>
  );
}
