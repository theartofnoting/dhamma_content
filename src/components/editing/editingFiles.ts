import { getDeviceId } from "../../services/suggestionLocalStore";
import { sanitizeSuggestionList, type TextSuggestion } from "../../shared/burmeseSuggestions";

const FILE_KIND = "vb-burmese-suggestions";

export function downloadTextFile(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the phone's share sheet when it accepts files, otherwise downloads. */
export async function shareSuggestionFile(
  targetFilePath: string,
  slug: string,
  own: readonly TextSuggestion[]
): Promise<void> {
  const device = getDeviceId();
  const body = JSON.stringify({
    kind: FILE_KIND,
    targetFilePath,
    suggestions: own.map((s) => ({ ...s, authorUid: device })),
  });
  const name = `gop-y-${slug}.json`;
  const file = new File([body], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
  }
  downloadTextFile(name, body);
}

/** Null when the file is not a suggestion file for this transcript. */
export async function readSuggestionFile(
  file: File,
  targetFilePath: string
): Promise<TextSuggestion[] | null> {
  try {
    if (file.size > 5_000_000) return null;
    const data = JSON.parse(await file.text()) as Record<string, unknown> | null;
    if (data?.kind !== FILE_KIND || data.targetFilePath !== targetFilePath) return null;
    return sanitizeSuggestionList(data.suggestions).filter((s) => s.authorUid !== "");
  } catch {
    return null;
  }
}
