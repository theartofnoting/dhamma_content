import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GitPullRequest,
  Loader2,
  Trash2,
  XCircle,
} from "lucide-react";
import { useMemo } from "react";
import type { BurmeseRevisionRecord } from "../../../services/proofreadStore";
import { computeRawTranscriptDiffs } from "../../../shared/burmeseProofread";

interface RevisionProposalCardProps {
  revision: BurmeseRevisionRecord;
  isExpanded: boolean;
  isBusy: boolean;
  isSelectedForBatch: boolean;
  isConfirmingDelete: boolean;
  canCreatePr: boolean;
  reviewerNote: string;
  onToggleExpand: () => void;
  onToggleSelectForBatch: () => void;
  onReviewerNoteChange: (nextNote: string) => void;
  onCreatePr: () => void;
  onReject: () => void;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}

function formatDateTime(ms: number): string {
  if (!ms) return "Just now";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export function RevisionProposalCard({
  revision: rev,
  isExpanded,
  isBusy,
  isSelectedForBatch,
  isConfirmingDelete,
  canCreatePr,
  reviewerNote,
  onToggleExpand,
  onToggleSelectForBatch,
  onReviewerNoteChange,
  onCreatePr,
  onReject,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: RevisionProposalCardProps) {
  const diffs = useMemo(
    () =>
      isExpanded
        ? computeRawTranscriptDiffs(rev.originalText, rev.proposedText)
        : [],
    [isExpanded, rev.originalText, rev.proposedText]
  );

  return (
    <article className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
      {/* Revision Header */}
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {rev.status === "pending" && (
            <input
              type="checkbox"
              aria-label={`Select revision for ${rev.itemTitle} into combined PR`}
              checked={isSelectedForBatch}
              onChange={onToggleSelectForBatch}
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--border-strong)] accent-[var(--accent)]"
            />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                {rev.collection === "practice" ? "Practice" : "Discourse"}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  rev.status === "pending"
                    ? "bg-[#FFFBEB] text-[#92400E]"
                    : rev.status === "pr_created"
                      ? "bg-[#ECFDF5] text-[#065F46]"
                      : "bg-red-50 text-red-800"
                }`}
              >
                {rev.status === "pending"
                  ? "Pending Review"
                  : rev.status === "pr_created"
                    ? `PR #${rev.prNumber || ""}`
                    : "Rejected"}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {rev.changedSegmentCount} edit
                {rev.changedSegmentCount === 1 ? "" : "s"} ·{" "}
                {formatDateTime(rev.createdAtMs)}
              </span>
            </div>

            <h3 className="mt-1.5 font-serif text-lg font-medium text-[var(--text-primary)]">
              {rev.itemTitle}
            </h3>

            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Proposed by{" "}
              <strong className="font-medium text-[var(--text-primary)]">
                {rev.authorName}
              </strong>{" "}
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                ({rev.authorEmail})
              </span>
            </p>

            <p className="mt-1 break-all font-mono text-[11px] text-[var(--text-muted)]">
              {rev.targetFilePath}
            </p>

            {rev.proofreaderNote && (
              <p className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-3 py-2 text-xs text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">
                  Note:{" "}
                </span>
                {rev.proofreaderNote}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {rev.status === "pr_created" && rev.prUrl && (
            <a
              href={rev.prUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-3 py-1.5 text-xs font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-fill-hover)]"
            >
              <GitPullRequest className="h-3.5 w-3.5" />
              <span>Open PR #{rev.prNumber}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
          >
            <span>{isExpanded ? "Hide Diff" : "Inspect Diff"}</span>
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Diff & Review Controls */}
      {isExpanded && (
        <div className="space-y-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/40 p-4">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              Changed Burmese Segments ({diffs.length})
            </p>
            {diffs.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No text differences detected between original and proposed
                content.
              </p>
            ) : (
              diffs.map((diff, diffIdx) => (
                <div
                  key={`${rev.id}-${diff.kind}-${diff.label}-${diffIdx}`}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-3.5 py-2 font-mono text-[11px] text-[var(--text-muted)]">
                    <span>
                      {diff.kind === "title"
                        ? "Title"
                        : `Segment ${diff.label}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                    <div className="bg-red-50/60 p-3.5">
                      <p className="text-[11px] font-semibold text-red-800">
                        Before (Current)
                      </p>
                      <p
                        lang="my"
                        className="mt-1.5 whitespace-pre-wrap text-[15px] leading-[1.85] text-[var(--text-primary)]"
                      >
                        {diff.before || "—"}
                      </p>
                    </div>
                    <div className="bg-[#ECFDF5]/60 p-3.5">
                      <p className="text-[11px] font-semibold text-[#065F46]">
                        After (Proposed)
                      </p>
                      <p
                        lang="my"
                        className="mt-1.5 whitespace-pre-wrap text-[15px] leading-[1.85] text-[var(--text-primary)]"
                      >
                        {diff.after || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Review Actions */}
          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-end sm:justify-between">
            {rev.status === "pending" ? (
              <div className="flex-1">
                <label
                  htmlFor={`reviewer-note-${rev.id}`}
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Reviewer Note (optional)
                </label>
                <input
                  id={`reviewer-note-${rev.id}`}
                  type="text"
                  value={reviewerNote}
                  onChange={(e) => onReviewerNoteChange(e.target.value)}
                  placeholder="Optional note for history..."
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            ) : (
              <div className="text-xs text-[var(--text-muted)]">
                {rev.prBranch && (
                  <p className="font-mono">Branch: {rev.prBranch}</p>
                )}
                {rev.reviewerNote && (
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    Reviewer note: {rev.reviewerNote}
                  </p>
                )}
              </div>
            )}

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {rev.status === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={isBusy || !canCreatePr}
                    onClick={onCreatePr}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-4 py-2 text-xs font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <GitPullRequest className="h-3.5 w-3.5" />
                    )}
                    <span>Create GitHub Pull Request</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onReject}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[#DC2626]/40 hover:text-[#DC2626] disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </>
              )}

              {isConfirmingDelete ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onConfirmDelete}
                    className="inline-flex min-h-[36px] items-center rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={onCancelDelete}
                    className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onRequestDelete}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:text-[#DC2626] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
