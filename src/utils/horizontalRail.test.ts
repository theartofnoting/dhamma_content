import test from "node:test";
import assert from "node:assert/strict";
import {
  computeHorizontalRailMetrics,
  computeHoverPanScrollLeft,
  computeScrollLeftFromTrackRatio,
  stepDampedScroll,
} from "./horizontalRail";

test("computeHorizontalRailMetrics reports no overflow when content fits", () => {
  const m = computeHorizontalRailMetrics({
    scrollLeft: 0,
    scrollWidth: 960,
    clientWidth: 1176,
  });
  assert.equal(m.hasOverflow, false);
  assert.equal(m.canScrollLeft, false);
  assert.equal(m.canScrollRight, false);
  assert.equal(m.thumbWidthPct, 100);
  assert.equal(m.thumbOffsetPct, 0);
});

test("computeHorizontalRailMetrics tracks start, middle, and end scroll positions", () => {
  const start = computeHorizontalRailMetrics({
    scrollLeft: 0,
    scrollWidth: 1600,
    clientWidth: 1000,
  });
  assert.equal(start.hasOverflow, true);
  assert.equal(start.canScrollLeft, false);
  assert.equal(start.canScrollRight, true);
  assert.equal(start.thumbWidthPct, 62.5);
  assert.equal(start.thumbOffsetPct, 0);

  const mid = computeHorizontalRailMetrics({
    scrollLeft: 300,
    scrollWidth: 1600,
    clientWidth: 1000,
  });
  assert.equal(mid.canScrollLeft, true);
  assert.equal(mid.canScrollRight, true);
  assert.equal(mid.thumbOffsetPct, 18.75);

  const end = computeHorizontalRailMetrics({
    scrollLeft: 600,
    scrollWidth: 1600,
    clientWidth: 1000,
  });
  assert.equal(end.canScrollLeft, true);
  assert.equal(end.canScrollRight, false);
  assert.equal(end.thumbOffsetPct, 37.5);
});

test("computeHorizontalRailMetrics clamps very small thumb width cleanly", () => {
  const m = computeHorizontalRailMetrics({
    scrollLeft: 5000,
    scrollWidth: 10000,
    clientWidth: 500,
  });
  assert.equal(m.thumbWidthPct, 18);
  assert.ok(m.thumbOffsetPct > 0 && m.thumbOffsetPct < 82);
});

test("computeScrollLeftFromTrackRatio maps ratio safely within bounds", () => {
  assert.equal(
    computeScrollLeftFromTrackRatio({ ratio: -0.5, scrollWidth: 1600, clientWidth: 1000 }),
    0
  );
  assert.equal(
    computeScrollLeftFromTrackRatio({ ratio: 0.5, scrollWidth: 1600, clientWidth: 1000 }),
    300
  );
  assert.equal(
    computeScrollLeftFromTrackRatio({ ratio: 1.5, scrollWidth: 1600, clientWidth: 1000 }),
    600
  );
});

test("computeHoverPanScrollLeft maps left/center/right pointer positions with edge margin", () => {
  const base = {
    containerLeft: 100,
    containerWidth: 1000,
    scrollWidth: 1600,
    clientWidth: 1000,
    edgeMarginRatio: 0.12,
  };

  // Within left 12% margin -> 0
  assert.equal(computeHoverPanScrollLeft({ ...base, pointerX: 150 }), 0);
  // Exact center -> half of maxScroll (300)
  assert.equal(computeHoverPanScrollLeft({ ...base, pointerX: 600 }), 300);
  // Within right 12% margin -> full maxScroll (600)
  assert.equal(computeHoverPanScrollLeft({ ...base, pointerX: 1050 }), 600);
  // No overflow -> always 0
  assert.equal(
    computeHoverPanScrollLeft({
      ...base,
      scrollWidth: 900,
      pointerX: 900,
    }),
    0
  );
});

test("stepDampedScroll converges monotonically and settles at target", () => {
  let pos = 0;
  let settled = false;
  for (let i = 0; i < 120; i += 1) {
    const step = stepDampedScroll({ current: pos, target: 200, deltaMs: 16.67, smoothing: 0.14 });
    assert.ok(step.next >= pos && step.next <= 200);
    pos = step.next;
    if (step.settled) {
      settled = true;
      break;
    }
  }
  assert.equal(settled, true);
  assert.equal(pos, 200);
});
