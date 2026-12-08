import type { TtsModelId, VoiceName } from "../data/lectures";

export interface SynthesizeSpeechParams {
  text: string;
  model: TtsModelId;
  voiceName: VoiceName;
  style?: string;
  signal?: AbortSignal;
}

export interface SynthesizedAudioResult {
  blob: Blob;
  url: string;
  byteLength: number;
}

export async function synthesizeSpeech(
  params: SynthesizeSpeechParams
): Promise<SynthesizedAudioResult> {
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: params.text,
      model: params.model,
      voiceName: params.voiceName,
      style: params.style ?? "",
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    let errorMessage = `Speech generation failed (HTTP ${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) {
        errorMessage = payload.error;
      }
    } catch {
      // Ignore JSON parse fallback
    }
    throw new Error(errorMessage);
  }

  // Gemini 3.8 unary TTS returns a complete RIFF WAV file (24kHz, mono, 16-bit) directly.
  const arrayBuffer = await response.arrayBuffer();
  const blob = new Blob([arrayBuffer], { type: "audio/wav" });
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    byteLength: arrayBuffer.byteLength,
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  downloadBlob(blob, filename);
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
