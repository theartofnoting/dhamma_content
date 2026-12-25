import { Pause, Play } from "lucide-react";
import type { DISCOURSES_COPY } from "../data/discoursesCopy";
import { formatTimecode } from "../data/lectures";

export interface ContinueItem {
  trackId: string;
  title: string;
  seconds: number;
  duration: number;
}

interface ContinueStripProps {
  copy: (typeof DISCOURSES_COPY)["vi"];
  item: ContinueItem;
  isPlaying: boolean;
  onContinue: () => void;
}

/** The talk last left unfinished, one press from where it stopped. */
export function ContinueStrip({
  copy,
  item,
  isPlaying,
  onContinue,
}: ContinueStripProps) {
  const Icon = isPlaying ? Pause : Play;
  return (
    <button
      type="button"
      onClick={onContinue}
      className="mt-4 flex w-full items-center gap-3.5 rounded-xl bg-[var(--accent-soft)] px-3.5 py-3 text-left"
    >
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-fill)] text-[var(--on-accent)]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-snug text-[var(--text-primary)]">
          {copy.continueLabel}: {item.title}
        </span>
        <span className="mt-0.5 block text-[13px] tabular-nums text-[var(--text-muted)]">
          {copy.placeInTalk(
            formatTimecode(item.seconds),
            formatTimecode(item.duration)
          )}
        </span>
        <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[var(--border-strong)]">
          <span
            className="block h-full bg-[var(--accent)]"
            style={{
              width: `${(item.seconds / item.duration) * 100}%`,
            }}
          />
        </span>
      </span>
    </button>
  );
}
