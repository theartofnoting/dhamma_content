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

/** One talk: number, title and what it is about. Press the text to read it, the circle to hear it. */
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
  const isPlayingRow = isActive && isPlaying;
  const PlayIcon = isPlayingRow ? Pause : Play;
  const label = formatDiscourseNumberLabel(discourse.number);
  // DECISION (ADR-025): the number leads the title, because listeners find talks by it. A dated
  // recording has its date in that place, in a quieter colour.
  const isDated = isDatedTeacherNumber(discourse.number);
  // A talk without a title of its own falls back to "3.001. Name"; do not say the number twice.
  const shownTitle =
    label && title.startsWith(`${label}. `)
      ? title.slice(label.length + 2)
      : title;

  return (
    <li
      aria-current={isActive ? "true" : undefined}
      className={`py-5 sm:flex sm:items-start sm:gap-6 sm:py-6 ${
        isActive ? "-mx-4 rounded-2xl bg-[var(--accent-soft)] px-4" : ""
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="group block w-full min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 sm:grid sm:flex-1 sm:grid-cols-[4.5rem_minmax(0,1fr)]"
      >
        {label && (
          <span
            className={`mr-1.5 font-serif text-[19px] leading-snug tabular-nums sm:mr-0 ${
              isDated
                ? "text-[var(--text-muted)] sm:text-base sm:leading-[1.7]"
                : "font-semibold text-[var(--warm-gold)]"
            }`}
          >
            {label}
          </span>
        )}
        {/* The space keeps number and title apart when read aloud or copied. */}
        {label && " "}
        <span className="sm:col-start-2 sm:block">
          <span
            className={`font-serif text-[19px] font-medium leading-snug transition-colors group-hover:text-[var(--accent)] sm:block sm:text-pretty ${
              isActive ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
            }`}
          >
            {shownTitle}
          </span>
          {excerpt ? (
            <span className="mt-1.5 block max-w-[68ch] text-[15px] leading-relaxed text-[var(--text-secondary)]">
              {excerpt.before}
              <mark className="rounded-sm bg-[var(--highlight)] px-0.5 text-inherit">
                {excerpt.match}
              </mark>
              {excerpt.after}
            </span>
          ) : (
            summary && (
              <span className="mt-1.5 block max-w-[68ch] text-pretty text-[15px] leading-relaxed text-[var(--text-secondary)]">
                {summary}
              </span>
            )
          )}
          <span className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-[var(--text-muted)]">
            {isHeard && (
              <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.heard}
              </span>
            )}
            {facts.length > 0 && <span>{facts.join(" · ")}</span>}
            {resumeAt && (
              <span className="tabular-nums text-[var(--accent)]">
                {copy.placeInTalk(
                  formatTimecode(resumeAt.seconds),
                  formatTimecode(resumeAt.duration)
                )}
              </span>
            )}
            {!canPlay && <span>{copy.noAudio}</span>}
            {hasNote && (
              <span className="inline-flex items-center gap-1">
                <NotebookPen className="h-3 w-3" aria-hidden="true" />
                {dict.personalNoteHasNote}
              </span>
            )}
          </span>
        </span>
      </button>

      {/* On a phone the controls sit under the text, so the title keeps the full width. */}
      <div className="mt-2 flex shrink-0 items-center gap-1 sm:mt-0">
        <button
          type="button"
          disabled={!canPlay}
          onClick={onPlay}
          aria-label={`${isPlayingRow ? dict.pauseAudio : dict.playAudio}: ${title}`}
          title={canPlay ? undefined : copy.noAudio}
          className={`mr-auto inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:order-last sm:ml-2 sm:mr-0 sm:w-11 sm:px-0 ${
            isActive
              ? "bg-[var(--accent-fill)] text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)]"
              : "bg-[var(--accent-soft)] text-[var(--accent)] enabled:hover:bg-[var(--accent-fill)] enabled:hover:text-[var(--on-accent)]"
          }`}
        >
          <PlayIcon className="h-4 w-4 fill-current" aria-hidden="true" />
          <span className="sm:hidden">{isPlayingRow ? copy.pauseAll : copy.play}</span>
        </button>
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
              className={`h-[18px] w-[18px] ${isFavorite ? "fill-rose-500" : ""}`}
              aria-hidden="true"
            />
          </button>
        )}
        <ShareButton dict={dict} subject={title} onShare={onShare} iconOnly />
      </div>
    </li>
  );
}
