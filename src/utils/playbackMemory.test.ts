import assert from "node:assert/strict";
import test from "node:test";
import {
  latestPlayback,
  nextPlayMode,
  sanitizePlaybackMemory,
  withPlaybackPosition,
  type PlaybackMemory,
} from "./playbackMemory";

test("each language keeps its own place and the latest one wins", () => {
  let memory: PlaybackMemory = {};
  memory = withPlaybackPosition(memory, "talk:viet", 120, 600, 1);
  memory = withPlaybackPosition(memory, "talk:burm", 900, 2400, 2);
  assert.equal(memory["talk:viet"].seconds, 120);
  assert.equal(latestPlayback(memory)?.trackId, "talk:burm");
});

test("a finished or restarted talk is forgotten", () => {
  const memory = withPlaybackPosition({}, "a", 120, 600, 1);
  assert.deepEqual(withPlaybackPosition(memory, "a", 598, 600, 2), {});
  assert.deepEqual(withPlaybackPosition(memory, "a", 3, 600, 2), {});
  assert.deepEqual(withPlaybackPosition(memory, "a", 50, Number.NaN, 2), {});
  assert.equal(latestPlayback({}), null);
});

test("only the most recent places are kept and corrupt data is dropped", () => {
  let memory: PlaybackMemory = {};
  for (let i = 0; i < 70; i += 1) {
    memory = withPlaybackPosition(memory, `t${i}`, 100, 600, i);
  }
  assert.equal(Object.keys(memory).length, 60);
  assert.equal(memory.t0, undefined);
  assert.ok(memory.t69);
  assert.deepEqual(
    sanitizePlaybackMemory({ a: null, b: { seconds: "x" } }),
    {}
  );
  assert.deepEqual(sanitizePlaybackMemory("nope"), {});
});

test("one button cycles next, loop, stop", () => {
  assert.equal(nextPlayMode("next"), "loop");
  assert.equal(nextPlayMode("loop"), "stop");
  assert.equal(nextPlayMode("stop"), "next");
});
