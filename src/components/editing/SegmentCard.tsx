import { PencilLine, Play } from "lucide-react";
import { memo, type ReactNode } from "react";
import { getSegmentAnchorTag, type DraftSegment } from "../../shared/burmeseEditingPortal";
import { buildRuns, type LocatedSuggestion } from "../../shared/burmeseSuggestions";
import type { EditingPortalCopy } from "./editingCopy";

interface SegmentCardProps {
  copy: EditingPortalCopy;
  segment: DraftSegment;
  located: readonly LocatedSuggestion[] | undefined;
  cleanView: boolean;
  focusedId: string;
  hasAudio: boolean;
  /** The paragraph is being typed in below, so showing it twice would only confuse. */
  hideText: boolean;
  onFocus: (id: string) => void;
  onEditParagraph: (segmentIndex: number) => void;
  onPlay: (seconds: number) => void;
  children?: ReactNode;
}

const NONE: readonly LocatedSuggestion[] = [];

/**
 * One paragraph. Every text node sits in an element with `data-start` (its offset in
 * the source paragraph) so a selection maps back exactly, even for repeated phrases.
 */
export const SegmentCard = memo(function SegmentCard({
  copy,
  segment,
  located = NONE,
  cleanView,
  focusedId,
  hasAudio,
  hideText,
  onFocus,
  onEditParagraph,
  onPlay,
  children,
}: SegmentCardProps) {
  const anchor = getSegmentAnchorTag(segment);
  const speaker =
    segment.speakerTag?.toLowerCase() === "uncertain" ? copy.uncertainSpeaker : segment.speakerTag;

  return (
    <article id={`seg-${segment.index}`} className="scroll-mt-32 border-b border-[var(--border-subtle)] py-5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-[11px] text-[var(--text-muted)]">
          {segment.seconds !== null && hasAudio ? (
            <button
              type="button"
              onClick={() => onPlay(segment.seconds!)}
              aria-label={copy.playFromHere(anchor)}
              className="-ml-2 inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 font-mono font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              {anchor}
            </button>
          ) : (
            <span className="font-mono font-medium">{anchor}</span>
          )}
          {speaker && <span className="truncate">{speaker}</span>}
        </div>
        {!hideText && (
          <button
            type="button"
            onClick={() => onEditParagraph(segment.index)}
            className="-mr-2 inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.editParagraphBtn}
          </button>
        )}
      </div>

      <p
        lang="my"
        data-segment={segment.index}
        hidden={hideText}
        className="cursor-text text-[17.5px] leading-[2.1] break-words text-[var(--text-primary)] selection:bg-[var(--accent-fill)] selection:text-[var(--on-accent)]"
      >
        {buildRuns(segment.text, located).map((run) => {
          if (run.kind === "plain") {
            return (
              <span key={run.start} data-start={run.start}>
                {run.text}
              </span>
            );
          }
          const accepted = run.items.find((l) => l.suggestion.status === "accepted")?.suggestion;
          if (cleanView) {
            // Accepted fixes replace the text; selecting one selects the whole original phrase.
            const acceptedItem = run.items.find((l) => l.suggestion === accepted);
            if (!accepted || !acceptedItem) {
              return (
                <span key={run.start} data-start={run.start}>
                  {run.text}
                </span>
              );
            }
            const from = acceptedItem.start - run.start;
            const to = acceptedItem.end - run.start;
            return (
              <span key={run.start}>
                {from > 0 && <span data-start={run.start}>{run.text.slice(0, from)}</span>}
                <span data-start={acceptedItem.start} data-whole={acceptedItem.end - acceptedItem.start}>
                  {accepted.rightText}
                </span>
                {to < run.text.length && (
                  <span data-start={run.start + to}>{run.text.slice(to)}</span>
                )}
              </span>
            );
          }
          const pending = run.items.filter((l) => l.suggestion.status === "pending");
          const lead = accepted ?? pending[0].suggestion;
          const single = run.items.length === 1;
          const isFocused = run.items.some((l) => l.suggestion.id === focusedId);
          return (
            <span
              key={run.start}
              className={`rounded box-decoration-clone px-0.5 py-0.5 ${
                isFocused ? "bg-amber-200/70" : accepted ? "bg-[var(--accent-soft)]" : "bg-amber-50"
              }`}
            >
              <span
                data-start={run.start}
                className={
                  single
                    ? "text-red-800 line-through decoration-red-800/60"
                    : "underline decoration-amber-700 decoration-dotted decoration-2 underline-offset-[7px]"
                }
              >
                {run.text}
              </span>
              <button
                type="button"
                onClick={() => onFocus(lead.id)}
                className="ml-1 rounded px-1 text-left font-medium text-[var(--accent)] select-none hover:underline"
              >
                {single ? (
                  lead.rightText || <span className="text-xs">{copy.deletedText}</span>
                ) : (
                  <span className="text-xs text-amber-900">{copy.spotCount(run.items.length)}</span>
                )}
              </button>
            </span>
          );
        })}
      </p>
      {children}
    </article>
  );
});
