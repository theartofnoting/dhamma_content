import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import {
  computeHorizontalRailMetrics,
  computeScrollLeftFromTrackRatio,
  type HorizontalRailMetrics,
} from "../utils/horizontalRail";

export interface HorizontalRail {
  railRef: RefObject<HTMLDivElement | null>;
  /** True while the thumb is being dragged. */
  isDraggingRef: RefObject<boolean>;
  metrics: HorizontalRailMetrics;
  /** Call on scroll, and whenever the rail or its content changes size. */
  syncMetrics: () => void;
}

/** State shared by a horizontally scrolling row and its `RailScrollTrack`. */
export function useHorizontalRail(): HorizontalRail {
  const railRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const [metrics, setMetrics] = useState<HorizontalRailMetrics>({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
    thumbWidthPct: 100,
    thumbOffsetPct: 0,
  });
  const syncMetrics = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    setMetrics(
      computeHorizontalRailMetrics({
        scrollLeft: el.scrollLeft,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      })
    );
  }, []);
  return { railRef, isDraggingRef, metrics, syncMetrics };
}

interface RailScrollTrackProps {
  rail: HorizontalRail;
  label: string;
  previousLabel: string;
  nextLabel: string;
  /** Runs before the track moves the rail, e.g. to stop another animation. */
  onInteract?: () => void;
}

const STEP_BUTTON =
  "inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] disabled:pointer-events-none disabled:opacity-35";

/** Thin draggable scroll bar with previous/next buttons, below a horizontal row. */
export function RailScrollTrack({
  rail: { railRef, isDraggingRef, metrics },
  label,
  previousLabel,
  nextLabel,
  onInteract,
}: RailScrollTrackProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollByStep = (direction: -1 | 1) => {
    onInteract?.();
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.55));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const scrubToClientX = (clientX: number, behavior: ScrollBehavior) => {
    const el = railRef.current;
    const rect = trackRef.current?.getBoundingClientRect();
    if (!el || !rect || rect.width <= 0) return;
    const left = computeScrollLeftFromTrackRatio({
      ratio: (clientX - rect.left) / rect.width,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    });
    el.scrollTo({ left, behavior });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    onInteract?.();
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubToClientX(e.clientX, "smooth");
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) scrubToClientX(e.clientX, "auto");
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const { thumbWidthPct, thumbOffsetPct } = metrics;
  return (
    <div className="flex flex-1 items-center gap-3.5">
      <div
        ref={trackRef}
        role="scrollbar"
        aria-label={label}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(
          thumbWidthPct < 100 ? (thumbOffsetPct / (100 - thumbWidthPct)) * 100 : 0
        )}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          scrollByStep(e.key === "ArrowLeft" ? -1 : 1);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="group/track relative flex-1 cursor-pointer select-none py-3 touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent)]/80 transition-colors duration-200 group-hover/track:bg-[var(--accent)]"
            style={{
              width: `${thumbWidthPct}%`,
              transform: `translateX(${thumbWidthPct > 0 ? (thumbOffsetPct / thumbWidthPct) * 100 : 0}%)`,
            }}
          />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={!metrics.canScrollLeft}
          onClick={() => scrollByStep(-1)}
          aria-label={previousLabel}
          title={previousLabel}
          className={STEP_BUTTON}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={!metrics.canScrollRight}
          onClick={() => scrollByStep(1)}
          aria-label={nextLabel}
          title={nextLabel}
          className={STEP_BUTTON}
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
