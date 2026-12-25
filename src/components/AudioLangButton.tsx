import { Pause, Play } from "lucide-react";
import type { UiDictionary } from "../data/i18n";
import {
  formatFileSize,
  type AudioAssetRef,
  type LanguageKey,
} from "../data/lectures";

interface AudioLangButtonProps {
  dict: UiDictionary;
  lang: LanguageKey;
  audio: AudioAssetRef;
  title: string;
  /** This talk and language is the one loaded in the player, playing or paused. */
  isActive: boolean;
  isPlaying: boolean;
  onPress: () => void;
}

/** Play button for one language of a talk. Pressing the active one pauses or resumes it. */
export function AudioLangButton({
  dict,
  lang,
  audio,
  title,
  isActive,
  isPlaying,
  onPress,
}: AudioLangButtonProps) {
  const langLabel =
    lang === "burm"
      ? dict.langBurm
      : lang === "eng"
        ? dict.langEng
        : dict.langViet;
  const shortLabel = lang === "burm" ? "MY" : lang === "eng" ? "EN" : "VI";
  const isPauseButton = isActive && isPlaying;
  const Icon = isPauseButton ? Pause : Play;

  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={`${isPauseButton ? dict.pauseAudio : dict.playAudio} ${langLabel}: ${title}`}
      title={`${langLabel}${audio.size > 0 ? ` (${formatFileSize(audio.size)})` : ""}`}
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
        isActive
          ? "border-[var(--accent-fill)] bg-[var(--accent-fill)] text-[var(--on-accent)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
      }`}
    >
      <Icon
        className={`h-3.5 w-3.5 ${isActive ? "" : "text-[var(--accent)]"}`}
        aria-hidden="true"
      />
      <span>{shortLabel}</span>
    </button>
  );
}
