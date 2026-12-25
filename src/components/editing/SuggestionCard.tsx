import { Check, Play } from "lucide-react";
import { useState } from "react";
import type { TextSuggestion } from "../../shared/burmeseSuggestions";
import { formatDuration } from "./formatDuration";
import type { EditingPortalCopy } from "./editingCopy";

export type CardAction = "edit" | "withdraw" | "support" | "alternative" | "accept" | "reject" | "reopen";

interface SuggestionCardProps {
  copy: EditingPortalCopy;
  suggestion: TextSuggestion;
  isMine: boolean;
  isUnsent: boolean;
  canSupport: boolean;
  supported: boolean;
  canReview: boolean;
  /** The phrase is no longer in the transcript, so it can only be closed. */
  isStale?: boolean;
  isFocused?: boolean;
  disabled: boolean;
  onAction: (action: CardAction, suggestion: TextSuggestion) => void;
  onListen: (seconds: number) => void;
}

export const quietBtn =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] disabled:opacity-50";
export const solidBtn =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-4 text-xs font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] disabled:cursor-not-allowed disabled:opacity-45";

export function ChangeText({ copy, wrong, right }: { copy: EditingPortalCopy; wrong: string; right: string }) {
  return (
    <p lang="my" className="text-[15px] leading-[1.95] break-words">
      <del className="text-red-800 decoration-red-800/60">{wrong}</del>
      <span aria-hidden="true" className="mx-1.5 text-xs text-[var(--text-muted)]">→</span>
      {right ? (
        <ins className="font-medium text-[var(--accent)] no-underline">{right}</ins>
      ) : (
        <span className="text-xs text-[var(--text-muted)]">{copy.deletedText}</span>
      )}
    </p>
  );
}

export function SuggestionCard({
  copy,
  suggestion: s,
  isMine,
  isUnsent,
  canSupport,
  supported,
  canReview,
  isStale = false,
  isFocused = false,
  disabled,
  onAction,
  onListen,
}: SuggestionCardProps) {
  const [confirming, setConfirming] = useState(false);
  const pending = s.status === "pending";
  const status = isUnsent && pending
    ? copy.statusUnsent
    : pending
      ? copy.statusPending
      : s.status === "accepted"
        ? copy.statusAccepted
        : s.status === "withdrawn"
          ? copy.statusWithdrawn
          : s.resolvedById
            ? copy.statusSuperseded
            : copy.statusRejected;
  const act = (action: CardAction) => () => onAction(action, s);

  return (
    <div
      className={`rounded-xl px-3.5 py-3 text-xs ${
        isFocused ? "bg-[var(--accent-soft)]" : "bg-[var(--bg-surface)]"
      } ${pending || s.status === "accepted" ? "" : "opacity-80"}`}
    >
      <p className="flex flex-wrap items-center gap-x-1.5 text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">
          {isMine ? copy.you : s.authorName}
        </span>
        <span>· {copy.errorCategories[s.errorType]} ·</span>
        <span className={pending ? "font-medium text-amber-800" : s.status === "accepted" ? "font-medium text-[var(--accent)]" : ""}>
          {status}
        </span>
        {(isMine || !canSupport) && s.supporterUids.length > 0 && (
          <span>· {copy.agreeCount(s.supporterUids.length)}</span>
        )}
      </p>
      <ChangeText copy={copy} wrong={s.wrongText} right={s.rightText} />
      {s.comment && <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">{s.comment}</p>}

      {confirming ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="mr-1 font-medium text-[var(--text-primary)]">{copy.withdrawConfirm}</span>
          <button type="button" autoFocus disabled={disabled} onClick={act("withdraw")} className={quietBtn}>
            {isUnsent ? copy.deleteDraftBtn : copy.withdrawBtn}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={quietBtn}>
            {copy.keepBtn}
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2 empty:hidden">
          {canReview && pending && (
            <>
              {!isStale && (
                <button type="button" disabled={disabled} onClick={act("accept")} className={solidBtn}>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {copy.acceptBtn}
                </button>
              )}
              <button type="button" disabled={disabled} onClick={act("reject")} className={quietBtn}>
                {copy.rejectBtn}
              </button>
            </>
          )}
          {canReview && !isStale && (s.status === "accepted" || (s.status === "rejected" && !s.resolvedById)) && (
            <button type="button" disabled={disabled} onClick={act("reopen")} className={quietBtn}>
              {copy.reopenBtn}
            </button>
          )}
          {isMine && pending && (
            <>
              {!isStale && (
                <button type="button" disabled={disabled} onClick={act("edit")} className={quietBtn}>
                  {copy.editBtn}
                </button>
              )}
              <button type="button" disabled={disabled} onClick={() => setConfirming(true)} className={quietBtn}>
                {isUnsent ? copy.deleteDraftBtn : copy.withdrawBtn}
              </button>
            </>
          )}
          {!isMine && pending && !isStale && !canReview && canSupport && (
            <button
              type="button"
              disabled={disabled}
              aria-pressed={supported}
              onClick={act("support")}
              className={supported ? `${quietBtn} border-[var(--accent)] text-[var(--accent)]` : quietBtn}
            >
              {supported && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              {copy.agreeBtn(s.supporterUids.length)}
            </button>
          )}
          {!isMine && pending && !isStale && (
            <button type="button" onClick={act("alternative")} className={quietBtn}>
              {copy.otherWayBtn}
            </button>
          )}
          {s.audioSeconds >= 0 && (
            <button
              type="button"
              onClick={() => onListen(Math.max(0, s.audioSeconds - 4))}
              className={quietBtn}
              aria-label={copy.listenAt(formatDuration(s.audioSeconds))}
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              {formatDuration(s.audioSeconds)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
