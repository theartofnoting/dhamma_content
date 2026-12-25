export interface PlaybackPosition {
  seconds: number;
  duration: number;
  updatedAt: number;
}

/** Keyed by audio track id (`<discourseId>:<lang>`), so each language keeps its own place. */
export type PlaybackMemory = Record<string, PlaybackPosition>;

const POSITIONS_KEY = "vb_playback_positions_v1";
const SPEED_KEY = "vb_playback_speed";
const HEARD_KEY = "vb_heard_talks_v1";
const MODE_KEY = "vb_playback_mode";
const LEGACY_AUTOPLAY_KEY = "vb_autoplay_enabled";
const MAX_POSITIONS = 60;
const EDGE_SECONDS = 10;

export const SPEED_OPTIONS = [0.85, 1, 1.15, 1.25];

export type PlayMode = "next" | "loop" | "stop";
const PLAY_MODES: PlayMode[] = ["next", "loop", "stop"];

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or full storage: playback still works, it just is not remembered.
  }
}

export function sanitizePlaybackMemory(raw: unknown): PlaybackMemory {
  const clean: PlaybackMemory = {};
  if (!raw || typeof raw !== "object") return clean;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const v = value as Partial<PlaybackPosition> | null;
    if (
      v &&
      Number.isFinite(v.seconds) &&
      Number.isFinite(v.duration) &&
      Number.isFinite(v.updatedAt)
    ) {
      clean[id] = {
        seconds: v.seconds!,
        duration: v.duration!,
        updatedAt: v.updatedAt!,
      };
    }
  }
  return clean;
}

/** Records a place, or forgets it when the listener is at the very start or the end. */
export function withPlaybackPosition(
  memory: PlaybackMemory,
  trackId: string,
  seconds: number,
  duration: number,
  now = Date.now()
): PlaybackMemory {
  const next = { ...memory };
  delete next[trackId];
  if (
    Number.isFinite(seconds) &&
    Number.isFinite(duration) &&
    seconds >= EDGE_SECONDS &&
    seconds <= duration - EDGE_SECONDS
  ) {
    next[trackId] = { seconds, duration, updatedAt: now };
  }
  const entries = Object.entries(next);
  if (entries.length <= MAX_POSITIONS) return next;
  return Object.fromEntries(
    entries
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, MAX_POSITIONS)
  );
}

export function latestPlayback(
  memory: PlaybackMemory
): (PlaybackPosition & { trackId: string }) | null {
  let best: (PlaybackPosition & { trackId: string }) | null = null;
  for (const [trackId, position] of Object.entries(memory)) {
    if (!best || position.updatedAt > best.updatedAt) {
      best = { trackId, ...position };
    }
  }
  return best;
}

export function loadPlaybackMemory(): PlaybackMemory {
  try {
    return sanitizePlaybackMemory(
      JSON.parse(readStorage(POSITIONS_KEY) ?? "{}")
    );
  } catch {
    return {};
  }
}

export function rememberPlaybackPosition(
  trackId: string,
  seconds: number,
  duration: number
): void {
  writeStorage(
    POSITIONS_KEY,
    JSON.stringify(
      withPlaybackPosition(loadPlaybackMemory(), trackId, seconds, duration)
    )
  );
}

/** Talks heard to the end on this device. */
export function loadHeardIds(): Set<string> {
  try {
    const raw: unknown = JSON.parse(readStorage(HEARD_KEY) ?? "[]");
    return new Set(
      Array.isArray(raw) ? raw.filter((id) => typeof id === "string") : []
    );
  } catch {
    return new Set();
  }
}

export function saveHeardIds(ids: ReadonlySet<string>): void {
  writeStorage(HEARD_KEY, JSON.stringify([...ids]));
}

export function loadPlaybackSpeed(): number {
  const saved = Number(readStorage(SPEED_KEY));
  return SPEED_OPTIONS.includes(saved) ? saved : 1;
}

export function savePlaybackSpeed(speed: number): void {
  writeStorage(SPEED_KEY, String(speed));
}

export function nextPlayMode(mode: PlayMode): PlayMode {
  return PLAY_MODES[(PLAY_MODES.indexOf(mode) + 1) % PLAY_MODES.length];
}

export function loadPlayMode(): PlayMode {
  const saved = readStorage(MODE_KEY) as PlayMode | null;
  if (saved && PLAY_MODES.includes(saved)) return saved;
  // Honor the choice made with the earlier separate auto-play button.
  return readStorage(LEGACY_AUTOPLAY_KEY) === "false" ? "stop" : "next";
}

export function savePlayMode(mode: PlayMode): void {
  writeStorage(MODE_KEY, mode);
}
