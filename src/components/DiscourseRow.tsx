import { Check, Heart, NotebookPen, Pause, Play } from "lucide-react";
import type { UiDictionary } from "../data/i18n";
import { formatTimecode, type DiscourseRecord } from "../data/lectures";
import type { DISCOURSES_COPY } from "../data/discoursesCopy";
import {
  formatDiscourseNumberLabel,
  isDatedTeacherNumber,
} from "../shared/catalog";
import type { TextExcerpt } from "../utils/discourseList";
import type { ShareOutcome } from "../utils/shareDiscourse";
import { ShareButton } from "./ShareButton";

interface DiscourseRowProps {
  dict: UiDictionary;
  copy: (typeof DISCOURSES_COPY)["vi"];
  discourse: DiscourseRecord;
  title: string;
  /** Searched passage; replaces the summary when present. */
  excerpt: TextExcerpt | null;
  summary?: string;
  /** Teacher, date and similar facts. */
  facts: string[];
  canPlay: boolean;
  isActive: boolean;
  isPlaying: boolean;
  isHeard: boolean;
  resumeAt?: { seconds: number; duration: number };
  hasNote: boolean;
  isFavorite: boolean;
  onPlay: () => void;
  onOpen: () => void;
  onToggleFavorite?: () => void;
  onShare: () => Promise<ShareOutcome>;
}

/** One talk: press the circle to hear it, press the text to read it. */
export function DiscourseRow({
  dict,
  copy,
  discourse,
  title,
  excerpt,
  summary,
  facts,
  canPlay,
  isActive,
  isPlaying,
  isHeard,
  resumeAt,
  hasNote,
  isFavorite,
  onPlay,
  onOpen,
  onToggleFavorite,
  onShare,
}: DiscourseRowProps) {
  // Mixed originals are discoverable audio, but must never masquerade as a language-specific
  // track or enter Play All. Open the real reader/player instead.
  const openOriginal = !canPlay && Boolean(discourse.originalRecording);
  const canOpenAudio = canPlay || openOriginal;
  const isPlayingRow = isActive && isPlaying;
  const PlayIcon = isPlayingRow ? Pause : Play;
  const label = formatDiscourseNumberLabel(discourse.number);
  // DECISION (ADR-025): series numbers such as 3.001 lead the title, because listeners find talks
  // by them. A dated number is only the recording date, so it stays with the facts below.
  const isDated = isDatedTeacherNumber(discourse.number);
  const seriesNumber = isDated ? "" : label;
  // A talk without a title of its own falls back to "3.001. Name"; do not say the number twice.
  const shownTitle =
    seriesNumber && title.startsWith(`${seriesNumber}. `)
      ? title.slice(seriesNumber.length + 2)
      : title;

  return (
    <li
      aria-current={isActive ? "true" : undefined}
      className={`flex items-start gap-3 py-3.5 sm:gap-4 ${
        isActive ? "bg-[var(--accent-soft)]" : ""
      }`}
    >
      <button
        type="button"
        disabled={!canOpenAudio}
        onClick={openOriginal ? onOpen : onPlay}
        aria-label={`${openOriginal ? dict.originalRecordingOpen : isPlayingRow ? dict.pauseAudio : dict.playAudio}: ${title}`}
        title={openOriginal ? dict.originalRecordingOpen : canPlay ? undefined : copy.noAudio}
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
          isActive
            ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
            : "bg-[var(--accent-soft)] text-[var(--accent)] enabled:hover:bg-[var(--accent)] enabled:hover:text-white"
        }`}
      >
        <PlayIcon className="h-4 w-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onOpen}
        className="group min-h-[44px] min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
      >
        <span
          className={`block text-base font-medium leading-snug transition-colors group-hover:text-[var(--accent)] ${
            isActive ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
          }`}
        >
          {seriesNumber && (
            <span className="mr-1 font-mono text-[15px] font-semibold tabular-nums text-[var(--talk-number)]">
              {seriesNumber}
            </span>
          )}
          {/* The space keeps number and title apart when read aloud or copied. */}
          {seriesNumber && " "}
          {shownTitle}
        </span>
        {excerpt ? (
          <span className="mt-1 block text-sm leading-relaxed text-[var(--text-secondary)]">
            {excerpt.before}
            <mark className="rounded-sm bg-[#ecd9b4] px-0.5 text-inherit">
              {excerpt.match}
            </mark>
            {excerpt.after}
          </span>
        ) : (
          summary && (
            <span className="mt-1 block text-sm leading-relaxed text-[var(--text-secondary)]">
              {summary}
            </span>
          )
        )}
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[var(--text-muted)]">
          {isHeard && (
            <span className="inline-flex items-center gap-1 text-[var(--accent)]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.heard}
            </span>
          )}
          <span>{[isDated ? label : "", ...facts].filter(Boolean).join(" · ")}</span>
          {resumeAt && (
            <span className="tabular-nums text-[var(--accent)]">
              {copy.placeInTalk(
                formatTimecode(resumeAt.seconds),
                formatTimecode(resumeAt.duration)
              )}
            </span>
          )}
          {openOriginal ? <span>{dict.originalRecording}</span> : !canPlay && <span>{copy.noAudio}</span>}
          {hasNote && (
            <span className="inline-flex items-center gap-1">
              <NotebookPen className="h-3 w-3" aria-hidden="true" />
              {dict.personalNoteHasNote}
            </span>
          )}
        </span>
      </button>

      <div className="flex shrink-0 flex-col sm:flex-row">
        {onToggleFavorite && (
          <button
            type="button"
            aria-pressed={isFavorite}
            aria-label={`${isFavorite ? dict.favoriteRemove : dict.favoriteAdd}: ${title}`}
            title={isFavorite ? dict.favoriteRemove : dict.favoriteAdd}
            onClick={onToggleFavorite}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:text-rose-600 ${
              isFavorite ? "text-rose-600" : "text-[var(--text-muted)]"
            }`}
          >
            <Heart
              className={`h-4 w-4 ${isFavorite ? "fill-rose-500" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
        <ShareButton dict={dict} subject={title} onShare={onShare} iconOnly />
      </div>
    </li>
  );
}
