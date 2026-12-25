import { Undo2 } from "lucide-react";
import { useEffect } from "react";
import type { UiDictionary } from "../data/i18n";

export interface DeletedNote {
  recordId: string;
  content: string;
  at: number;
}

interface NoteUndoToastProps {
  dict: UiDictionary;
  hasAudioDock: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}

const VISIBLE_MS = 10_000;

export function NoteUndoToast({
  dict,
  hasAudioDock,
  onUndo,
  onDismiss,
}: NoteUndoToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div
      role="status"
      className={`fixed left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[var(--text-primary)] py-1.5 pl-4 pr-2 text-sm text-[var(--bg-canvas)] shadow-lg whitespace-nowrap ${
        hasAudioDock ? "bottom-[9.5rem] sm:bottom-24" : "bottom-6"
      }`}
    >
      <span>{dict.noteDeleted}</span>
      <button
        type="button"
        onClick={onUndo}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 font-semibold text-[var(--bg-canvas)] underline-offset-4 hover:underline"
      >
        <Undo2 className="h-4 w-4" aria-hidden="true" />
        <span>{dict.undo}</span>
      </button>
    </div>
  );
}
