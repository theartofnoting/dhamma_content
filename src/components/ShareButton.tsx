import { Check, Share2 } from "lucide-react";
import { useRef, useState } from "react";
import type { UiDictionary } from "../data/i18n";
import type { ShareOutcome } from "../utils/shareDiscourse";

export function ShareButton({
  dict,
  subject,
  onShare,
  iconOnly = false,
}: {
  dict: UiDictionary;
  /** What is shared, for screen readers. */
  subject: string;
  onShare: () => Promise<ShareOutcome>;
  iconOnly?: boolean;
}) {
  const [feedback, setFeedback] = useState<"shared" | "copied" | null>(null);
  const timerRef = useRef<number | null>(null);
  const Icon = feedback ? Check : Share2;
  const text =
    feedback === "shared"
      ? dict.shareShared
      : feedback === "copied"
        ? dict.shareCopied
        : dict.shareButton;
  return (
    <button
      type="button"
      aria-label={`${text}: ${subject}`}
      title={text}
      onClick={async () => {
        const outcome = await onShare();
        if (outcome === "failed") return;
        if (timerRef.current) window.clearTimeout(timerRef.current);
        setFeedback(outcome);
        timerRef.current = window.setTimeout(() => setFeedback(null), 2200);
      }}
      className={
        iconOnly
          ? `relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:text-[var(--accent)] ${
              feedback ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
            }`
          : "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 text-sm font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
      }
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {!iconOnly && <span>{text}</span>}
      {iconOnly && feedback && (
        <span
          role="status"
          className="absolute right-full top-1/2 mr-1 -translate-y-1/2 rounded-md bg-[var(--accent-fill)] px-2 py-1 text-xs font-medium whitespace-nowrap text-[var(--on-accent)]"
        >
          {text}
        </span>
      )}
    </button>
  );
}
