import { Check, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BURMESE_ERROR_TYPES,
  MAX_PATCH_NOTE_LENGTH,
  MAX_PATCH_RIGHT_LENGTH,
  type BurmeseErrorType,
} from "../../shared/burmeseProofread";
import type { ProofreadCopy } from "./proofreadCopy";

export interface ActiveHighlightSelection {
  /** -1 targets the Burmese title; >= 0 targets segment index */
  segmentIndex: number;
  timestamp: string;
  wrongText: string;
  contextSnippet: string;
}

interface HighlightFixBarProps {
  selection: ActiveHighlightSelection;
  copy: ProofreadCopy;
  isSaving: boolean;
  onSubmit: (payload: {
    rightText: string;
    errorType: BurmeseErrorType;
    note: string;
  }) => Promise<void>;
  onCancel: () => void;
}

/**
 * Calm inline highlight-to-fix editor panel (ADR-009).
 * Pre-fills the correction input with the highlighted Burmese phrase so Sayadaw
 * only has to adjust a single syllable/character and press Enter to publish live.
 */
export function HighlightFixBar({
  selection,
  copy,
  isSaving,
  onSubmit,
  onCancel,
}: HighlightFixBarProps) {
  const [rightText, setRightText] = useState(selection.wrongText);
  const [errorType, setErrorType] = useState<BurmeseErrorType>("spelling");
  const [note, setNote] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setRightText(selection.wrongText);
    setErrorType("spelling");
    setNote("");
    // Focus and place cursor at end so Sayadaw can immediately edit the word
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [selection.wrongText, selection.segmentIndex]);

  const trimmedRight = rightText.trim();
  const canSubmit =
    !isSaving &&
    trimmedRight.length > 0 &&
    trimmedRight !== selection.wrongText.trim();

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    await onSubmit({
      rightText: trimmedRight,
      errorType,
      note: note.trim(),
    });
  };

  return (
    <form
      onSubmit={(e) => void handleFormSubmit(e)}
      className="mt-3 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            {copy.wrongWordLabel}
          </p>
          <p
            lang="my"
            className="mt-1 inline-block rounded-md bg-[#FEF2F2] px-2 py-0.5 text-[16px] leading-[1.85] text-[#991B1B] line-through"
          >
            {selection.wrongText}
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label={copy.cancelFix}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 space-y-3">
        <div>
          <label
            htmlFor={`fix-right-${selection.segmentIndex}`}
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            {copy.rightWordLabel}
          </label>
          <input
            ref={inputRef}
            id={`fix-right-${selection.segmentIndex}`}
            type="text"
            lang="my"
            maxLength={MAX_PATCH_RIGHT_LENGTH}
            value={rightText}
            onChange={(e) => setRightText(e.target.value)}
            placeholder={copy.rightWordPlaceholder}
            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[17px] leading-[1.85] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`fix-type-${selection.segmentIndex}`}
              className="block text-[11px] font-medium text-[var(--text-muted)]"
            >
              {copy.errorTypeLabel}
            </label>
            <select
              id={`fix-type-${selection.segmentIndex}`}
              value={errorType}
              onChange={(e) => setErrorType(e.target.value as BurmeseErrorType)}
              className="mt-1 min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {BURMESE_ERROR_TYPES.map((et) => (
                <option key={et} value={et}>
                  {copy.errorTypes[et]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={`fix-note-${selection.segmentIndex}`}
              className="block text-[11px] font-medium text-[var(--text-muted)]"
            >
              {copy.optionalNoteLabel}
            </label>
            <input
              id={`fix-note-${selection.segmentIndex}`}
              type="text"
              maxLength={MAX_PATCH_NOTE_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={copy.optionalNotePlaceholder}
              className="mt-1 min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            {copy.cancelFix}
          </button>

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isSaving ? copy.applyingLive : copy.applyLiveButton}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
