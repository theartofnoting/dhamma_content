import { Download, Send } from "lucide-react";
import { useState } from "react";
import {
  replaceSegmentBodies,
  type DraftSegment,
  type EditingDiscourseItem,
} from "../../shared/burmeseEditingPortal";
import { buildAcceptedJsonl, getAcceptedTextByIndex } from "../../shared/burmeseSuggestions";
import { downloadTextFile } from "./editingFiles";
import type { EditingPortalCopy } from "./editingCopy";
import { quietBtn, solidBtn } from "./SuggestionCard";
import type { EditingAccount } from "./useEditingAccount";
import type { SuggestionsApi } from "./useSuggestions";

interface ReviewFinishProps {
  copy: EditingPortalCopy;
  item: EditingDiscourseItem;
  rawText: string;
  segments: readonly DraftSegment[];
  api: SuggestionsApi;
  account: EditingAccount;
  onToast: (message: string) => void;
}

/** What a reviewer does once fixes are approved: hand the finished text on. */
export function ReviewFinish({ copy, item, rawText, segments, api, account, onToast }: ReviewFinishProps) {
  const [sending, setSending] = useState(false);
  const changed = getAcceptedTextByIndex(segments, api.index);
  if (changed.size === 0) return null;

  const file = item.record.textFiles.burm;
  const targetFilePath = file?.path ?? "";
  // The transcript loader trims the end of the file; put its final newline back.
  const withFinalNewline = (text: string) => `${text.trimEnd()}\n`;
  const finishedText = withFinalNewline(replaceSegmentBodies(rawText, segments, changed));
  const accepted = [...api.index.located.values()]
    .map((l) => l.suggestion)
    .filter((s) => s.status === "accepted");

  const sendToAdmin = async () => {
    setSending(true);
    try {
      const [{ submitBurmeseRevision }, { auth }] = await Promise.all([
        import("../../services/proofreadStore"),
        import("../../services/firebaseClient"),
      ]);
      await submitBurmeseRevision({
        collection:
          item.record.collection === "practice" ? "practice" : "discourses",
        itemId: item.record.id,
        urlSlug: item.record.urlSlug,
        itemTitle: item.label,
        targetFilePath,
        originalText: withFinalNewline(rawText),
        proposedText: finishedText,
        changedSegmentCount: changed.size,
        proofreaderNote: [...new Set(accepted.map((s) => s.authorName))].join(", "),
        authorUid: account.uid,
        authorEmail: auth?.currentUser?.email ?? "",
        authorName: account.displayName,
      });
      onToast(copy.finishSent);
    } catch {
      onToast(copy.errUnknown);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mt-6 rounded-2xl bg-[var(--accent-soft)] p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-[var(--text-primary)]">{copy.finishTitle(accepted.length)}</h2>
      <p className="mt-1 max-w-[65ch] text-xs leading-relaxed text-[var(--text-secondary)]">
        {account.isReviewer ? copy.finishBody : copy.finishBodyLocal}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {account.isReviewer && (
          <button type="button" disabled={sending} onClick={() => void sendToAdmin()} className={solidBtn}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.finishSendBtn}
          </button>
        )}
        <button
          type="button"
          onClick={() => downloadTextFile(file?.filename ?? `${item.slug}_burm.txt`, finishedText)}
          className={quietBtn}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.downloadTxtBtn}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadTextFile(
              "burmese_corrections.jsonl",
              `${buildAcceptedJsonl(accepted, {
                urlSlug: item.record.urlSlug,
                itemTitle: item.label,
                targetFilePath,
              })}\n`
            )
          }
          className={quietBtn}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.downloadJsonlBtn}
        </button>
      </div>
    </section>
  );
}
