import { Check, Copy, Download, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import type { BurmeseRevisionRecord } from "../../../services/proofreadStore";
import type { BurmeseLivePatchRecord } from "../../../shared/burmeseProofread";
import {
  buildCombinedBurmeseCorrectionEntries,
  buildGeminiBurmeseCorrectionGuideMarkdown,
  extractRecurringMistakePatterns,
  GEMINI_CORRECTIONS_GUIDE_PATH,
  GEMINI_CORRECTIONS_JSONL_PATH,
  mergeBurmeseCorrectionsJsonl,
} from "../../../shared/burmeseCorrectionLog";

interface GeminiCorrectionDatasetCardProps {
  revisions: BurmeseRevisionRecord[];
  livePatches?: BurmeseLivePatchRecord[];
  onNotify: (kind: "success" | "error", message: string) => void;
}

function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function GeminiCorrectionDatasetCard({
  revisions,
  livePatches = [],
  onNotify,
}: GeminiCorrectionDatasetCardProps) {
  const [copiedGeminiPrompt, setCopiedGeminiPrompt] = useState(false);

  const allCorrectionEntries = useMemo(
    () => buildCombinedBurmeseCorrectionEntries(revisions, livePatches),
    [revisions, livePatches]
  );

  const recurringMistakes = useMemo(
    () => extractRecurringMistakePatterns(allCorrectionEntries),
    [allCorrectionEntries]
  );

  const handleCopyGeminiPrompt = async () => {
    const markdown =
      buildGeminiBurmeseCorrectionGuideMarkdown(allCorrectionEntries);
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedGeminiPrompt(true);
      window.setTimeout(() => setCopiedGeminiPrompt(false), 2200);
    } catch {
      onNotify(
        "error",
        "Clipboard access was blocked. Use Download .md Guide instead."
      );
    }
  };

  const handleDownloadGeminiMarkdown = () => {
    const markdown =
      buildGeminiBurmeseCorrectionGuideMarkdown(allCorrectionEntries);
    downloadTextFile(
      "gemini_burmese_correction_guide.md",
      markdown,
      "text/markdown;charset=utf-8"
    );
  };

  const handleDownloadGeminiJsonl = () => {
    const jsonl = mergeBurmeseCorrectionsJsonl(null, allCorrectionEntries);
    downloadTextFile(
      "burmese_corrections.jsonl",
      jsonl,
      "application/x-ndjson;charset=utf-8"
    );
  };

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
            Gemini Burmese Transcription Correction Log
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            Automatically captures every verified before/after Burmese edit from
            Sayadaw &amp; yogis (with zero emails or personal IDs) so you can
            feed the glossary and examples directly into Gemini when
            transcribing new talks.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={allCorrectionEntries.length === 0}
            onClick={() => void handleCopyGeminiPrompt()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-3.5 py-2 text-xs font-semibold text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)] disabled:opacity-50"
          >
            {copiedGeminiPrompt ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied Gemini Prompt</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Gemini Prompt</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={allCorrectionEntries.length === 0}
            onClick={handleDownloadGeminiMarkdown}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span>Download .md Guide</span>
          </button>

          <button
            type="button"
            disabled={allCorrectionEntries.length === 0}
            onClick={handleDownloadGeminiJsonl}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span>Download .jsonl</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics & Repo Paths */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-4 py-3">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            Captured Segment Corrections
          </p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--text-primary)]">
            {allCorrectionEntries.length}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-4 py-3">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            Unique Burmese / Pāli Mistake Pairs
          </p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--text-primary)]">
            {recurringMistakes.length}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-4 py-3">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            Auto-Updated GitHub Files (on PR)
          </p>
          <p className="mt-1 truncate font-mono text-[11px] text-[var(--text-secondary)]">
            {GEMINI_CORRECTIONS_GUIDE_PATH}
          </p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
            {GEMINI_CORRECTIONS_JSONL_PATH}
          </p>
        </div>
      </div>

      {/* Top Recurring Burmese / Pali Mistakes Preview Table */}
      <div className="mt-4">
        {recurringMistakes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
            No Burmese correction pairs captured yet. As soon as Sayadaw or
            yogis submit edits via <span className="font-mono">/proofread</span>
            , recurring misheard Burmese/Pāli words will appear here ready for
            Gemini.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <th className="px-3.5 py-2.5">
                    Avoid (AI Misheard / Misspelled)
                  </th>
                  <th className="px-3.5 py-2.5">
                    Use Instead (Sayadaw Verified)
                  </th>
                  <th className="px-3.5 py-2.5 text-right">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {recurringMistakes.slice(0, 12).map((pattern) => (
                  <tr
                    key={`${pattern.misheard}=>${pattern.corrected}`}
                    className="bg-[var(--bg-canvas)]"
                  >
                    <td
                      lang="my"
                      className="px-3.5 py-2.5 leading-[1.8] text-red-800"
                    >
                      {pattern.misheard}
                    </td>
                    <td
                      lang="my"
                      className="px-3.5 py-2.5 font-medium leading-[1.8] text-[#065F46]"
                    >
                      {pattern.corrected}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--text-muted)]">
                      {pattern.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {recurringMistakes.length > 12 && (
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 px-3.5 py-2 text-[11px] text-[var(--text-muted)]">
                Showing top 12 of {recurringMistakes.length} unique mistake
                patterns. Download the <span className="font-mono">.md</span> or{" "}
                <span className="font-mono">.jsonl</span> file for the full
                list.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
