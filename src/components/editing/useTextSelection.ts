import { useCallback, useEffect, useRef, useState } from "react";
import type { DraftSegment } from "../../shared/burmeseEditingPortal";
import { MAX_WRONG_LENGTH, normalizeRange } from "../../shared/burmeseSuggestions";

export interface TextSelection {
  segmentIndex: number;
  start: number;
  wrongText: string;
  tooLong: boolean;
  /** Viewport position for the floating button. */
  x: number;
  y: number;
}

/** Offset in the source paragraph for one end of a DOM selection. */
function sourceOffset(node: Node, offset: number, edge: "start" | "end"): number | null {
  const element = node instanceof Element ? node : node.parentElement;
  if (node instanceof Element && !node.closest("[data-start]")) {
    // The browser put the boundary between runs: use the neighbouring one.
    const near = edge === "start" ? node.childNodes[offset] : node.childNodes[offset - 1];
    if (!near) return null;
    const runs =
      near instanceof Element
        ? near.matches("[data-start]")
          ? [near]
          : [...near.querySelectorAll("[data-start]")]
        : [];
    const run = (edge === "start" ? runs[0] : runs[runs.length - 1]) as HTMLElement | undefined;
    if (!run) return null;
    const from = Number(run.dataset.start);
    return edge === "start" ? from : from + (Number(run.dataset.whole) || (run.textContent ?? "").length);
  }
  const run = element?.closest<HTMLElement>("[data-start]");
  if (!run) {
    // Inside the proposed text or button: snap to the original phrase before it.
    const before = element?.closest("button")?.parentElement?.querySelector<HTMLElement>("[data-start]");
    if (!before) return null;
    return Number(before.dataset.start) + (edge === "end" ? (before.textContent ?? "").length : 0);
  }
  const from = Number(run.dataset.start);
  if (run.dataset.whole) return edge === "start" ? from : from + Number(run.dataset.whole);
  if (node instanceof Element) return offset === 0 ? from : from + (run.textContent ?? "").length;
  return from + offset;
}

/**
 * Watches the selection instead of mouse/touch events, so phone selection handles can
 * be adjusted freely before the yogi presses the button.
 */
export function useTextSelection(segments: readonly DraftSegment[], enabled: boolean) {
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    if (!enabled) {
      setSelection(null);
      return;
    }
    const read = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return setSelection(null);
      const range = sel.getRangeAt(0);
      const host = (n: Node) =>
        (n instanceof Element ? n : n.parentElement)?.closest<HTMLElement>("[data-segment]");
      const paragraph = host(range.startContainer);
      if (!paragraph) return setSelection(null);
      const seg = segments[Number(paragraph.dataset.segment)];
      if (!seg) return setSelection(null);
      const from = sourceOffset(range.startContainer, range.startOffset, "start");
      // Dragging past the paragraph (common with triple-click) stops at its end.
      const to =
        host(range.endContainer) === paragraph
          ? sourceOffset(range.endContainer, range.endOffset, "end")
          : seg.text.length;
      const picked = from === null || to === null ? null : normalizeRange(seg.text, from, to);
      if (!picked) return setSelection(null);
      const rects = range.getClientRects();
      const box = rects[rects.length - 1] ?? range.getBoundingClientRect();
      const wrongText = seg.text.slice(picked.start, picked.end);
      setSelection({
        segmentIndex: seg.index,
        start: picked.start,
        wrongText,
        tooLong: wrongText.length > MAX_WRONG_LENGTH,
        x: Math.max(90, Math.min(window.innerWidth - 90, box.left + box.width / 2)),
        y: Math.max(130, Math.min(window.innerHeight - 64, box.bottom + 10)),
      });
    };
    const schedule = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(read, 180);
    };
    document.addEventListener("selectionchange", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener("selectionchange", schedule);
      window.removeEventListener("scroll", schedule);
    };
  }, [enabled, segments]);

  const clear = useCallback(() => {
    window.clearTimeout(timer.current);
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  }, []);

  return { selection, clear };
}
