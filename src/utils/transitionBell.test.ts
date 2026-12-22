import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fadeOutTransitionBell,
  MEDITATION_BELL_CONFIG,
  playTransitionBell,
  primeTransitionBell,
} from "./transitionBell.ts";

describe("transitionBell bronze meditation singing-bowl chime", () => {
  it("uses extended warm sustain and smooth blend-out to bridge Archive.org loading gaps", () => {
    assert.ok(
      MEDITATION_BELL_CONFIG.masterGain >= 0.18 &&
        MEDITATION_BELL_CONFIG.masterGain <= 0.35,
      "Master gain should be clearly audible yet soft and soothing"
    );
    assert.ok(
      MEDITATION_BELL_CONFIG.partials.length >= 4,
      "Bell should layer fundamental, beating shimmer, and bronze overtones"
    );
    assert.ok(
      MEDITATION_BELL_CONFIG.totalDurationSeconds >= 4.5 &&
        MEDITATION_BELL_CONFIG.totalDurationSeconds <= 6.5,
      "Bell sustain should stay gently present through 2–4.5s Archive.org loading gaps"
    );
    assert.ok(
      MEDITATION_BELL_CONFIG.blendOutSeconds >= 1.2 &&
        MEDITATION_BELL_CONFIG.blendOutSeconds <= 2.2,
      "Bell blend-out should crossfade gently into the opening of the talk"
    );
    assert.ok(
      MEDITATION_BELL_CONFIG.filterStartHz > MEDITATION_BELL_CONFIG.filterEndHz,
      "Lowpass sweep should mellow bright attack into warm resonance"
    );
  });

  it("handles muted state and non-browser environments safely without throwing", () => {
    assert.equal(playTransitionBell({ muted: true }), false);
    assert.equal(playTransitionBell(), false);
    assert.doesNotThrow(() => primeTransitionBell());
    assert.doesNotThrow(() => fadeOutTransitionBell());
  });
});
