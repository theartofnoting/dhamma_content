import { TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BOOKS_COPY } from "../data/booksCopy";
import type { SiteLocale } from "../data/i18n";
import { warningFingerprint } from "../shared/bookWarnings";
import { pickLocalizedText, type BookWarning } from "../types/archive";

const STORAGE_PREFIX = "theravada_book_warning_accepted:";

function isAccepted(warning: BookWarning): boolean {
  try {
    return (
      window.localStorage.getItem(STORAGE_PREFIX + warning.bookId) ===
      warningFingerprint(warning)
    );
  } catch {
    return false;
  }
}

interface BookWarningGateProps {
  locale: SiteLocale;
  bookTitle: string;
  warning: BookWarning | undefined;
  onDecline: () => void;
  children: ReactNode;
}

/** Shows a book's warning in place of the book until the reader accepts it. */
export function BookWarningGate({
  locale,
  bookTitle,
  warning,
  onDecline,
  children,
}: BookWarningGateProps) {
  // Kept in state too, so accepting works when the browser blocks storage.
  const [acceptedNow, setAcceptedNow] = useState<string | null>(null);
  if (
    !warning ||
    acceptedNow === warningFingerprint(warning) ||
    isAccepted(warning)
  ) {
    return <>{children}</>;
  }

  const copy = BOOKS_COPY[locale];
  const accept = () => {
    const fingerprint = warningFingerprint(warning);
    try {
      window.localStorage.setItem(STORAGE_PREFIX + warning.bookId, fingerprint);
    } catch {
      // Storage is blocked: the choice lasts until the page is left.
    }
    setAcceptedNow(fingerprint);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mt-4">
      <h1 className="font-serif text-3xl font-medium leading-tight text-[var(--text-primary)] sm:text-4xl">
        {bookTitle}
      </h1>
      <div className="mt-6 max-w-[680px] rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-5 sm:p-7">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold text-[var(--text-primary)]">
          <TriangleAlert
            className="h-5 w-5 shrink-0 text-[var(--accent)]"
            aria-hidden="true"
          />
          {copy.warningTitle}
        </h2>
        <p className="mt-4 whitespace-pre-line text-[16px] leading-relaxed text-[var(--text-primary)]">
          {pickLocalizedText(warning.text, locale)}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={accept}
            className="min-h-[44px] rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            {copy.warningAccept}
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[44px] rounded-lg border border-[var(--accent-border)] px-5 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--bg-canvas)]"
          >
            {copy.warningDecline}
          </button>
        </div>
      </div>
    </div>
  );
}
