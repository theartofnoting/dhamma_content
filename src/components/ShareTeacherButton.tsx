import { Check, Share2 } from "lucide-react";
import { useRef, useState } from "react";
import type { UiDictionary } from "../data/i18n";
import type { ShareOutcome } from "../utils/shareDiscourse";

export function ShareTeacherButton({
  dict,
  onShare,
}: {
  dict: UiDictionary;
  onShare: () => Promise<ShareOutcome>;
}) {
  const [feedback, setFeedback] = useState<"shared" | "copied" | null>(null);
  const timerRef = useRef<number | null>(null);
  const Icon = feedback ? Check : Share2;
  return (
    <button
      type="button"
      onClick={async () => {
        const outcome = await onShare();
        if (outcome === "failed") return;
        if (timerRef.current) window.clearTimeout(timerRef.current);
        setFeedback(outcome);
        timerRef.current = window.setTimeout(() => setFeedback(null), 2200);
      }}
      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--accent)]"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span>
        {feedback === "shared"
          ? dict.shareShared
          : feedback === "copied"
            ? dict.shareCopied
            : dict.shareButton}
      </span>
    </button>
  );
}
