import { Check, Copy } from "lucide-react";
import { useState } from "react";
import type { SiteLocale } from "../data/i18n";
import { copyTextToClipboard } from "../utils/shareDiscourse";
import { REDISTRIBUTION_POLICY_COPY } from "./RedistributionPolicySection";

/** Copies the credit line that a repost must carry. */
export function CopyCreditButton({ credit, locale }: { credit: string; locale: SiteLocale }) {
  const copy = REDISTRIBUTION_POLICY_COPY[locale];
  const [copied, setCopied] = useState(false);
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      title={credit}
      onClick={async () => {
        if (!(await copyTextToClipboard(credit))) return;
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }}
      className="mt-2 flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span aria-live="polite">{copied ? copy.copiedLabel : copy.copyCreditLabel}</span>
    </button>
  );
}
