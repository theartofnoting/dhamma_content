/**
 * Authentic hand-hammered bronze monastery bell / Tibetan singing-bowl chime
 * synthesized via Web Audio API with a long, warm sustain (~5.4s) that smoothly
 * fills Archive.org loading gaps and blends seamlessly into the opening of each talk.
 */

export interface BellPartialSpec {
  readonly frequencyHz: number;
  readonly relativeGain: number;
  readonly midGain: number;
  readonly midSeconds: number;
  readonly decaySeconds: number;
}

/**
 * Warm D4 (293.66 Hz) bronze meditation singing bowl with two-stage natural sustain
 * (stays gently present through 2–4.5s Archive.org buffering, then dissolves softly).
 */
export const MEDITATION_BELL_CONFIG = {
  masterGain: 0.25,
  sustainMidGain: 0.08,
  sustainMidSeconds: 2.4,
  attackSeconds: 0.045,
  totalDurationSeconds: 5.4,
  blendOutSeconds: 1.65,
  filterStartHz: 2200,
  filterEndHz: 860,
  filterSweepSeconds: 2.6,
  partials: [
    // Deep warm body (D3)
    {
      frequencyHz: 146.83,
      relativeGain: 0.24,
      midGain: 0.09,
      midSeconds: 2.1,
      decaySeconds: 4.4,
    },
    // Primary bronze singing-bowl fundamental pair (D4 + gentle 1.15 Hz breathing shimmer)
    {
      frequencyHz: 293.66,
      relativeGain: 0.68,
      midGain: 0.28,
      midSeconds: 2.4,
      decaySeconds: 5.2,
    },
    {
      frequencyHz: 294.81,
      relativeGain: 0.24,
      midGain: 0.1,
      midSeconds: 2.2,
      decaySeconds: 4.8,
    },
    // Characteristic hammered-bronze 2nd partial (~2.756x) with gentle shimmer
    {
      frequencyHz: 809.3,
      relativeGain: 0.15,
      midGain: 0.035,
      midSeconds: 1.3,
      decaySeconds: 2.6,
    },
    {
      frequencyHz: 810.9,
      relativeGain: 0.055,
      midGain: 0.012,
      midSeconds: 1.1,
      decaySeconds: 2.1,
    },
    // Brief delicate rim brightness (~5.4x) that melts quickly into warm bronze sustain
    {
      frequencyHz: 1586.0,
      relativeGain: 0.03,
      midGain: 0.004,
      midSeconds: 0.35,
      decaySeconds: 0.7,
    },
  ] as readonly BellPartialSpec[],
} as const;

interface ActiveBellVoice {
  ctx: AudioContext;
  master: GainNode;
  oscillators: OscillatorNode[];
  cleanupTimer: number | null;
  owner?: symbol;
  startedAt: number;
  peakGain: number;
}

let sharedAudioContext: AudioContext | null = null;
let activeVoice: ActiveBellVoice | null = null;
let pendingVoice: { owner?: symbol; blendSeconds?: number } | null = null;

function getAudioContextConstructor(): (typeof AudioContext) | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (sharedAudioContext) return sharedAudioContext;
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;
  try {
    sharedAudioContext = new AudioCtx();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * Unlocks / resumes the shared AudioContext during a user gesture (e.g. clicking Play)
 * so the gentle bell rings reliably from Track 1 and across later automatic transitions.
 */
export function primeTransitionBell(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

/**
 * Smoothly dissolves any currently resonating bell (default 1.65s silky crossfade
 * into the start of the Dhamma talk, or fast fade on pause/mute/close).
 */
export function fadeOutTransitionBell(
  fadeSeconds: number = MEDITATION_BELL_CONFIG.blendOutSeconds,
  owner?: symbol
): void {
  // A cleanup cancels async resume work as well as a currently sounding bell.
  // A natural blend requested before resume preserves the attack.
  if (pendingVoice && (owner === undefined || pendingVoice.owner === owner)) {
    if (fadeSeconds === MEDITATION_BELL_CONFIG.blendOutSeconds) {
      pendingVoice.blendSeconds = fadeSeconds;
    } else {
      pendingVoice = null;
    }
  }
  const voice = activeVoice;
  if (!voice || (owner !== undefined && voice.owner !== owner)) return;
  // Retain ownership until the tail really stops, so a pause or unmount can
  // shorten a fade already in progress without touching another player's bell.
  if (voice.cleanupTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(voice.cleanupTimer);
  }

  try {
    const now = voice.ctx.currentTime;
    const duration = Math.max(0.06, fadeSeconds);
    const naturalBlend = fadeSeconds === MEDITATION_BELL_CONFIG.blendOutSeconds;
    const fadeStart = naturalBlend ? Math.max(now, voice.startedAt + MEDITATION_BELL_CONFIG.attackSeconds) : now;
    const current = Math.max(0.0001, fadeStart > now ? voice.peakGain : voice.master.gain.value);
    voice.master.gain.cancelScheduledValues(fadeStart);
    voice.master.gain.setValueAtTime(current, fadeStart);
    voice.master.gain.exponentialRampToValueAtTime(0.0001, fadeStart + duration);

    const stopAt = fadeStart + duration + 0.06;
    voice.cleanupTimer = typeof window !== "undefined" ? window.setTimeout(() => {
      if (activeVoice === voice) activeVoice = null;
    }, (stopAt - now + 0.1) * 1000) : null;
    for (const osc of voice.oscillators) {
      try {
        osc.stop(stopAt);
      } catch {
        // oscillator may already have stopped
      }
    }
  } catch {
    // ignore Web Audio state errors on teardown
  }
}

/**
 * Plays a single warm, extended bronze meditation singing bowl (~5.4s natural sustain).
 * Returns true if the chime was scheduled, false if audio is unavailable/muted.
 */
export function playTransitionBell(options?: { muted?: boolean; volume?: number; owner?: symbol }): boolean {
  const volume = Math.max(0, Math.min(1, options?.volume ?? 1));
  if (options?.muted || !Number.isFinite(volume) || volume === 0) return false;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;

  // Gently clear any prior overlapping chime
  fadeOutTransitionBell(0.22);
  const pending: NonNullable<typeof pendingVoice> = {owner: options?.owner};
  pendingVoice = pending;

  const scheduleChime = () => {
    if (pendingVoice !== pending) return;
    pendingVoice = null;
    try {
      const now = ctx.currentTime;
      const {
        masterGain,
        sustainMidGain,
        sustainMidSeconds,
        attackSeconds,
        totalDurationSeconds,
        filterStartHz,
        filterEndHz,
        filterSweepSeconds,
        partials,
      } = MEDITATION_BELL_CONFIG;

      // Dynamic warmth filter: soft clarity on touch, melting into deep warm bronze sustain
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterStartHz, now);
      filter.frequency.exponentialRampToValueAtTime(
        filterEndHz,
        now + filterSweepSeconds
      );
      filter.Q.setValueAtTime(0.65, now);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      const peakGain = Math.max(0.0001, masterGain * volume);
      master.gain.linearRampToValueAtTime(peakGain, now + attackSeconds);
      if (pending.blendSeconds !== undefined) {
        master.gain.exponentialRampToValueAtTime(0.0001, now + attackSeconds + pending.blendSeconds);
      } else {
        master.gain.exponentialRampToValueAtTime(
          Math.max(0.0001, sustainMidGain * volume),
          now + sustainMidSeconds
        );
        master.gain.exponentialRampToValueAtTime(
          0.0001,
          now + totalDurationSeconds
        );
      }

      filter.connect(master);
      master.connect(ctx.destination);

      const oscillators: OscillatorNode[] = [];
      for (const partial of partials) {
        const osc = ctx.createOscillator();
        const partialGain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(partial.frequencyHz, now);

        partialGain.gain.setValueAtTime(0.0001, now);
        partialGain.gain.linearRampToValueAtTime(
          partial.relativeGain,
          now + attackSeconds
        );
        partialGain.gain.exponentialRampToValueAtTime(
          partial.midGain,
          now + partial.midSeconds
        );
        partialGain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + partial.decaySeconds
        );

        osc.connect(partialGain);
        partialGain.connect(filter);

        osc.start(now);
        osc.stop(now + partial.decaySeconds + 0.08);
        oscillators.push(osc);
      }

      const cleanupTimer =
        typeof window !== "undefined"
          ? window.setTimeout(() => {
              if (activeVoice?.master === master) {
                activeVoice = null;
              }
            }, (totalDurationSeconds + 0.25) * 1000)
          : null;

      activeVoice = { ctx, master, oscillators, cleanupTimer, owner: pending.owner, startedAt: now, peakGain };
    } catch {
      // ignore synthesis errors on restricted devices
    }
  };

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(() => scheduleChime())
      .catch(() => { if (pendingVoice === pending) pendingVoice = null; });
  } else {
    scheduleChime();
  }

  return true;
}
