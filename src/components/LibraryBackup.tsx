import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { UiDictionary } from "../data/i18n";
import {
  exportMeditatorLibraryJson,
  mergeImportedMeditatorLibrary,
  type MeditatorLibraryState,
} from "../utils/meditatorLibrary";
import { todayKey } from "../utils/publicContent";

interface LibraryBackupProps {
  dict: UiDictionary;
  library: MeditatorLibraryState;
  canExport: boolean;
  onChangeLibrary: (next: MeditatorLibraryState) => void;
}

const BUTTON_CLASS =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] whitespace-nowrap";

/** Favorites and notes live only in this browser, so visitors can keep a copy or move devices. */
export function LibraryBackup({
  dict,
  library,
  canExport,
  onChangeLibrary,
}: LibraryBackupProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleExport = () => {
    const url = URL.createObjectURL(
      new Blob([exportMeditatorLibraryJson(library)], {
        type: "application/json",
      })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `theartofnoting-${todayKey()}.json`;
    link.click();
    // Some browsers start the download after click() returns.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text().catch(() => "");
    const result = mergeImportedMeditatorLibrary(library, text);
    if (result.ok) onChangeLibrary(result.state);
    setMessage(result.ok ? dict.notesBackupImported : dict.notesBackupInvalid);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canExport && (
        <button type="button" onClick={handleExport} className={BUTTON_CLASS}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{dict.notesBackupExport}</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className={BUTTON_CLASS}
      >
        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{dict.notesBackupImport}</span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        aria-label={dict.notesBackupImport}
        className="hidden"
        onChange={(e) => {
          void handleImport(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <p role="status" className="text-xs text-[var(--text-secondary)]">
        {message}
      </p>
    </div>
  );
}
