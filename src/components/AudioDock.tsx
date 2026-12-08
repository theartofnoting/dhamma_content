import { useEffect, useRef, useState } from "react";
import {
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { downloadBlob, formatTimecode } from "../services/ttsClient";

export interface ActiveAudioTrack {
  key: string;
  lectureId?: string;
  label: string;
  subtitle: string;
  sourceKind: "hosted-wav" | "gemini-tts";
  downloadFilename: string;
  url: string;
  blob?: Blob;
}

interface AudioDockProps {
  track: ActiveAudioTrack | null;
  seekRequest: { seconds: number; nonce: number } | null;
  isGenerating: boolean;
  generatingLabel: string;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.25];

export function AudioDock({
  track,
  seekRequest,
  isGenerating,
  generatingLabel,
  onClose,
}: AudioDockProps) {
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
  }, [track?.key, track?.url]);

  // Handle external seek requests from [mm:ss] timestamps in Parallel Reader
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

  if (!track && !isGenerating) {
    return null;
  }

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !track) return;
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
    const currentIndex = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(currentIndex + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
  };

  const progressPct =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      role="region"
      aria-label="Audio playback"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DCD6CB] bg-[#FFFFFF]/95 backdrop-blur-md"
    >
      <audio
        ref={audioRef}
        preload="metadata"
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

      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
        {/* Track Info */}
        <div className="min-w-0 flex-1 sm:max-w-[320px]">
          {isGenerating ? (
            <div className="flex items-center gap-2.5">
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin text-[#1E4D3B]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#1C1917]">
                  Generating speech with Gemini TTS
                </p>
                <p className="truncate font-mono text-[11px] text-[#78716C]">
                  {generatingLabel}
                </p>
              </div>
            </div>
          ) : track ? (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#1C1917]">
                {track.label}
              </p>
              <p className="truncate font-mono text-[11px] text-[#78716C]">
                {track.sourceKind === "hosted-wav"
                  ? "GitHub WAV"
                  : "Gemini TTS"}{" "}
                · {track.subtitle}
              </p>
            </div>
          ) : null}
        </div>

        {/* Transport & Scrubber */}
        <div className="flex flex-1 items-center justify-center gap-3 sm:max-w-[540px]">
          <button
            type="button"
            onClick={() => skipBy(-10)}
            disabled={!track || isGenerating}
            aria-label="Rewind 10 seconds"
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1917] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            disabled={!track || isGenerating}
            aria-label={isPlaying ? "Pause narration" : "Play narration"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E4D3B] text-white transition-colors hover:bg-[#173D2E] disabled:opacity-40"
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
            disabled={!track || isGenerating}
            aria-label="Forward 10 seconds"
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1917] disabled:opacity-40"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <div className="hidden sm:flex flex-1 items-center gap-2.5">
            <span className="font-mono text-[11px] tabular-nums text-[#78716C]">
              {formatTimecode(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              disabled={!track || !duration}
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
                background: `linear-gradient(to right, #1E4D3B ${progressPct}%, #E4E0D8 ${progressPct}%)`,
                borderRadius: "9999px",
              }}
            />
            <span className="font-mono text-[11px] tabular-nums text-[#78716C]">
              {formatTimecode(duration)}
            </span>
          </div>
        </div>

        {/* Utility Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={cycleSpeed}
            disabled={!track}
            title="Change playback speed"
            className="hidden md:inline-flex h-8 items-center rounded-md border border-[#E4E0D8] px-2.5 font-mono text-[11px] tabular-nums text-[#57534E] transition-colors hover:border-[#C9C2B6] hover:text-[#1C1917] disabled:opacity-40 whitespace-nowrap"
          >
            {playbackRate}x
          </button>

          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            disabled={!track}
            aria-label={isMuted ? "Unmute" : "Mute"}
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1917] disabled:opacity-40"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          {track &&
            (track.blob ? (
              <button
                type="button"
                onClick={() => downloadBlob(track.blob!, track.downloadFilename)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E4E0D8] px-3 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFECE6] whitespace-nowrap"
              >
                <Download
                  className="h-3.5 w-3.5 text-[#1E4D3B]"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">WAV</span>
              </button>
            ) : (
              <a
                href={track.url}
                download={track.downloadFilename}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E4E0D8] px-3 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFECE6] whitespace-nowrap"
              >
                <Download
                  className="h-3.5 w-3.5 text-[#1E4D3B]"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">WAV</span>
              </a>
            ))}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio bar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#78716C] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
