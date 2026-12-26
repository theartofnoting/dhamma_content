import { fadeOutTransitionBell, playTransitionBell, primeTransitionBell, MEDITATION_BELL_CONFIG } from "./transitionBell";

type Player = Pick<HTMLAudioElement, "volume" | "muted" | "currentTime" | "seeking">;
interface BellDependencies {
  prime: typeof primeTransitionBell;
  play: typeof playTransitionBell;
  fade: typeof fadeOutTransitionBell;
  requestFrame: (cb: FrameRequestCallback) => number;
  cancelFrame: (id: number) => void;
  now: () => number;
  isHidden: () => boolean;
}

const defaults: BellDependencies = {
  prime: primeTransitionBell,
  play: playTransitionBell,
  fade: fadeOutTransitionBell,
  requestFrame: (cb) => window.requestAnimationFrame(cb),
  cancelFrame: (id) => window.cancelAnimationFrame(id),
  now: () => performance.now(),
  isHidden: () => typeof document !== "undefined" && document.hidden,
};

const close = (a: number, b: number) => Math.abs(a-b) < 0.00001;

/** One native original recording, one first-start bell. The media element stays
 * in its own native player, never in a language queue. */
export function createOriginalRecordingBell(deps: BellDependencies = defaults) {
  const owner = Symbol("original recording bell");
  let started = false;
  let ownsBell = false;
  let player: Player | null = null;
  let targetVolume: number | null = null;
  let lastVolume: number | null = null;
  let frame: number | null = null;
  let blending = false;

  function cancelFrame() {
    if (frame !== null) deps.cancelFrame(frame);
    frame = null;
    blending = false;
  }
  function setVolume(audio: Player, value: number) {
    const clamped = Math.max(0, Math.min(1, value));
    lastVolume = clamped;
    try { audio.volume = clamped; } catch { /* iOS can ignore or reject programmatic volume */ }
    if (!close(audio.volume, clamped)) lastVolume = null;
  }
  function stop(restoreVolume = true) {
    cancelFrame();
    if (ownsBell) deps.fade(0.2, owner);
    ownsBell = false;
    const audio = player;
    if (restoreVolume && audio && targetVolume !== null && lastVolume !== null &&
        close(audio.volume, lastVolume)) setVolume(audio, targetVolume);
    targetVolume = null;
    lastVolume = null;
    player = null;
  }

  return {
    prime(audio: Player, dockPlaying: boolean) {
      if (!started && !deps.isHidden() && !dockPlaying && !audio.muted && audio.volume > 0) deps.prime();
    },
    play(audio: Player, dockPlaying: boolean) {
      if (started) return;
      started = true;
      if (deps.isHidden() || dockPlaying || audio.seeking || audio.currentTime > 0.2 || audio.muted || audio.volume <= 0) return;
      deps.prime();
      ownsBell = deps.play({muted:audio.muted, volume:audio.volume, owner});
      if (!ownsBell) return; // no Web Audio: the original continues at its user's volume
      player = audio;
      targetVolume = audio.volume;
      setVolume(audio, targetVolume * 0.08);
    },
    playing(audio: Player) {
      if (deps.isHidden()) { stop(); return; }
      if (!ownsBell || player !== audio || blending) return;
      deps.fade(MEDITATION_BELL_CONFIG.blendOutSeconds, owner);
      if (audio.muted) { stop(); return; }
      if (targetVolume === null || lastVolume === null) {
        // On devices without programmatic media volume, keep native playback
        // unchanged and let the bell itself blend out naturally.
        targetVolume = null;
        lastVolume = null;
        return;
      }
      blending = true;
      const target = targetVolume;
      const initial = audio.volume;
      const startedAt = deps.now();
      const duration = 780;
      function step(now: number) {
        if (!blending || player !== audio) return;
        if (deps.isHidden()) { stop(); return; }
        if (audio.muted || lastVolume === null || !close(audio.volume,lastVolume)) {
          stop(false);
          return;
        }
        const t = Math.max(0,Math.min(1,(now-startedAt)/duration));
        setVolume(audio, initial + (target-initial)*(1-Math.pow(1-t,2.2)));
        if (t < 1 && lastVolume !== null) frame = deps.requestFrame(step);
        else {
          frame = null;
          blending = false;
          targetVolume = null;
          lastVolume = null;
        }
      }
      frame = deps.requestFrame(step);
    },
    visibilityChanged() {
      // rAF may be suspended in a background tab. Restore the user's owned
      // volume immediately without interrupting media playback or rearming.
      if (deps.isHidden()) stop();
    },
    seeking() {
      started = true; // seeking before first play is not a fresh beginning
      stop();
    },
    volumeChanged(audio: Player) {
      if (!ownsBell || audio !== player) return;
      if (audio.muted) stop();
      else if (targetVolume !== null && lastVolume !== null && !close(audio.volume,lastVolume)) {
        stop(false); // native user volume changes take precedence
      }
    },
    stop,
  };
}
