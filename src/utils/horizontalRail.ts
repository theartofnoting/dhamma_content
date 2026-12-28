export interface HorizontalRailMetrics {
  hasOverflow: boolean;
  canScrollLeft: boolean;
  canScrollRight: boolean;
  /** Visible thumb width as a percentage of track width (clamped to 18..100). */
  thumbWidthPct: number;
  /** Thumb left offset as a percentage of track width (0..100 - thumbWidthPct). */
  thumbOffsetPct: number;
}

const OVERFLOW_EPSILON_PX = 2;
const MIN_THUMB_WIDTH_PCT = 18;

/**
 * Pure geometry helper for a custom hairline horizontal scroll rail.
 * Keeps thumb width and offset bounded and NaN-free across all viewport sizes.
 */
export function computeHorizontalRailMetrics(params: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}): HorizontalRailMetrics {
  const scrollWidth = Math.max(0, Number.isFinite(params.scrollWidth) ? params.scrollWidth : 0);
  const clientWidth = Math.max(0, Number.isFinite(params.clientWidth) ? params.clientWidth : 0);
  const maxScroll = Math.max(0, scrollWidth - clientWidth);

  if (clientWidth === 0 || maxScroll <= OVERFLOW_EPSILON_PX) {
    return {
      hasOverflow: false,
      canScrollLeft: false,
      canScrollRight: false,
      thumbWidthPct: 100,
      thumbOffsetPct: 0,
    };
  }

  const clampedScrollLeft = Math.min(
    maxScroll,
    Math.max(0, Number.isFinite(params.scrollLeft) ? params.scrollLeft : 0)
  );
  const rawThumbWidthPct = (clientWidth / scrollWidth) * 100;
  const thumbWidthPct = Math.min(100, Math.max(MIN_THUMB_WIDTH_PCT, rawThumbWidthPct));
  const progress = clampedScrollLeft / maxScroll;
  const thumbOffsetPct = progress * (100 - thumbWidthPct);

  return {
    hasOverflow: true,
    canScrollLeft: clampedScrollLeft > OVERFLOW_EPSILON_PX,
    canScrollRight: clampedScrollLeft < maxScroll - OVERFLOW_EPSILON_PX,
    thumbWidthPct,
    thumbOffsetPct,
  };
}

/**
 * Maps a pointer position ratio (0..1) along the scroll track to a target scrollLeft.
 */
export function computeScrollLeftFromTrackRatio(params: {
  ratio: number;
  scrollWidth: number;
  clientWidth: number;
}): number {
  const maxScroll = Math.max(0, params.scrollWidth - params.clientWidth);
  if (maxScroll <= 0) return 0;
  const clampedRatio = Math.min(1, Math.max(0, Number.isFinite(params.ratio) ? params.ratio : 0));
  return clampedRatio * maxScroll;
}

/**
 * Maps a pointer X position across the horizontal rail viewport to a smooth target scrollLeft.
 * A soft edge margin (default 12% on both sides) lets users comfortably reach the first and last
 * card without pushing the cursor to the extreme viewport pixel.
 */
export function computeHoverPanScrollLeft(params: {
  pointerX: number;
  containerLeft: number;
  containerWidth: number;
  scrollWidth: number;
  clientWidth: number;
  edgeMarginRatio?: number;
}): number {
  const maxScroll = Math.max(0, params.scrollWidth - params.clientWidth);
  if (maxScroll <= OVERFLOW_EPSILON_PX || params.containerWidth <= 0) {
    return 0;
  }

  const rawRatio = (params.pointerX - params.containerLeft) / params.containerWidth;
  if (!Number.isFinite(rawRatio)) return 0;

  const rawMargin = params.edgeMarginRatio ?? 0.12;
  const edgeMargin = Math.min(0.4, Math.max(0, Number.isFinite(rawMargin) ? rawMargin : 0.12));
  const activeSpan = 1 - edgeMargin * 2;
  const normalized =
    activeSpan <= 0
      ? rawRatio
      : (rawRatio - edgeMargin) / activeSpan;

  const clamped = Math.min(1, Math.max(0, normalized));
  return clamped * maxScroll;
}

/**
 * Frame-rate-independent exponential damping step for smooth hover-glide scrolling.
 */
export function stepDampedScroll(params: {
  current: number;
  target: number;
  deltaMs: number;
  smoothing?: number;
  snapThresholdPx?: number;
}): { next: number; settled: boolean } {
  const diff = params.target - params.current;
  const threshold = params.snapThresholdPx ?? 0.5;
  if (!Number.isFinite(diff) || Math.abs(diff) <= threshold) {
    return { next: params.target, settled: true };
  }

  const baseSmoothing = Math.min(0.95, Math.max(0.02, params.smoothing ?? 0.12));
  const clampedDeltaMs = Math.min(64, Math.max(4, Number.isFinite(params.deltaMs) ? params.deltaMs : 16.67));
  const frameFactor = 1 - Math.pow(1 - baseSmoothing, clampedDeltaMs / 16.67);
  const next = params.current + diff * frameFactor;

  if (Math.abs(params.target - next) <= threshold) {
    return { next: params.target, settled: true };
  }
  return { next, settled: false };
}

