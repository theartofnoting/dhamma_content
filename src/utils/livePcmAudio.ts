/**
 * Browser PCM Audio Capture (16kHz mono 16-bit LE) & Gapless Playback (24kHz PCM)
 * designed for Gemini Live Translate (`gemini-4-live-translate`).
 */

export type AudioCaptureSourceMode = "tab" | "mic";

export interface LiveAudioCaptureHandle {
  sourceMode: AudioCaptureSourceMode;
  stop: () => void;
}

const TARGET_INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Downsamples arbitrary browser sample-rate Float32 mono audio to 16kHz 16-bit
 * signed little-endian PCM encoded as base64, and returns RMS input level [0..1].
 */
export function encodeFloat32To16kPcmBase64(
  input: Float32Array,
  inputSampleRate: number
): { base64: string; rmsLevel: number } {
  let samples: Float32Array;

  if (inputSampleRate === TARGET_INPUT_SAMPLE_RATE) {
    samples = input;
  } else {
    const ratio = inputSampleRate / TARGET_INPUT_SAMPLE_RATE;
    const outputLength = Math.max(1, Math.floor(input.length / ratio));
    samples = new Float32Array(outputLength);
    for (let i = 0; i < outputLength; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(input.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j += 1) {
        sum += input[j];
        count += 1;
      }
      samples[i] = count > 0 ? sum / count : input[Math.min(start, input.length - 1)] || 0;
    }
  }

  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  let sumSq = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    sumSq += clamped * clamped;
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(i * 2, Math.round(int16), true);
  }

  const rmsLevel = Math.min(1, Math.sqrt(sumSq / Math.max(1, samples.length)) * 3.5);
  return {
    base64: bytesToBase64(new Uint8Array(buffer)),
    rmsLevel,
  };
}

/**
 * Captures either a browser tab's audio (ideal for YouTube Live!) or microphone audio,
 * converts it cleanly to 16kHz PCM, and invokes `onChunk` continuously.
 */
export async function startLiveAudioCapture(params: {
  sourceMode: AudioCaptureSourceMode;
  onChunk: (base64Pcm16k: string, rmsLevel: number) => void;
  onEnded?: () => void;
}): Promise<LiveAudioCaptureHandle> {
  let stream: MediaStream;

  if (params.sourceMode === "tab") {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error(
        "Tab audio capture is not supported in this browser. Use Chrome/Edge on desktop, or switch to Microphone."
      );
    }
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    if (stream.getAudioTracks().length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error(
        'No audio track detected. When choosing the YouTube Live tab, make sure "Share tab audio" is checked.'
      );
    }
  } else {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone capture is not supported in this browser.");
    }
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  // Create AudioContext (browser may run at 48kHz on some platforms; we resample cleanly to 16kHz)
  const audioCtx = new AudioCtx({ sampleRate: TARGET_INPUT_SAMPLE_RATE });
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  // Feed only the audio track into Web Audio so video track does not interfere
  const audioOnlyStream = new MediaStream(stream.getAudioTracks());
  const source = audioCtx.createMediaStreamSource(audioOnlyStream);
  const processor = audioCtx.createScriptProcessor(4096, 1, 1);

  // Silent gain node so captured tab/mic audio does not echo back out of speakers
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0;

  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      processor.disconnect();
      source.disconnect();
      silentGain.disconnect();
    } catch {
      // ignore
    }
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore
      }
    });
    void audioCtx.close().catch(() => {
      // ignore
    });
  };

  stream.getAudioTracks().forEach((track) => {
    track.addEventListener("ended", () => {
      stop();
      params.onEnded?.();
    });
  });

  processor.onaudioprocess = (event) => {
    if (stopped) return;
    const channelData = event.inputBuffer.getChannelData(0);
    const { base64, rmsLevel } = encodeFloat32To16kPcmBase64(
      channelData,
      audioCtx.sampleRate
    );
    params.onChunk(base64, rmsLevel);
  };

  source.connect(processor);
  processor.connect(silentGain);
  silentGain.connect(audioCtx.destination);

  return {
    sourceMode: params.sourceMode,
    stop,
  };
}

/**
 * Gapless 24kHz 16-bit PCM player for Gemini Live Translate audio output.
 * Manually decodes raw PCM little-endian samples and schedules via `nextStartTime`.
 */
export class LivePcm24kPlayer {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private muted = false;

  private ensureContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.audioCtx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.muted ? 0 : 1;
      this.gainNode.connect(this.audioCtx.destination);
    }
    if (this.audioCtx.state === "suspended") {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.gainNode) {
      this.gainNode.gain.value = muted ? 0 : 1;
    }
  }

  public enqueuePcmBase64(base64Pcm24k: string): void {
    if (!base64Pcm24k) return;
    const ctx = this.ensureContext();
    const bytes = base64ToBytes(base64Pcm24k);
    const sampleCount = Math.floor(bytes.byteLength / 2);
    if (sampleCount === 0) return;

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const floatSamples = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i += 1) {
      floatSamples[i] = view.getInt16(i * 2, true) / 0x8000;
    }

    const audioBuffer = ctx.createBuffer(1, sampleCount, OUTPUT_SAMPLE_RATE);
    audioBuffer.copyToChannel(floatSamples, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.gainNode ?? ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
  }

  public interrupt(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
    if (this.audioCtx) {
      this.nextStartTime = this.audioCtx.currentTime;
    } else {
      this.nextStartTime = 0;
    }
  }

  public close(): void {
    this.interrupt();
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      this.gainNode = null;
      void ctx.close().catch(() => {
        // ignore
      });
    }
  }
}
