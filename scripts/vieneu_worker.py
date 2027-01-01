"""Reads Vietnamese text aloud with VieNeu-TTS, on a normal CPU and without a key.

src/server/vieneuTts.ts starts it and sends one JSON line per piece of text:
  {"id": 1, "text": "...", "voice": "Thái Sơn", "wav": "/path/out.wav"}
It answers with {"id": 1} or {"id": 1, "error": "..."}. WAV files are 24 kHz mono.
"""

import json
import os
import sys
import wave

import numpy as np

SAMPLE_RATE = 24000
# A lower temperature is steadier, so each new attempt is calmer than the last.
TEMPERATURES = (0.75, 0.65, 0.55, 0.45)


def problem_with(audio, text):
    """Says why a reading cannot be used, or returns None."""
    seconds = len(audio) / SAMPLE_RATE
    if seconds < 0.25 or float(np.abs(audio).max()) < 0.015:
        return "empty or silent"
    if seconds > max(14.0, len(text) * 0.25 + 10):
        return f"too long ({seconds:.1f}s for {len(text)} characters)"
    if len(text) >= 25 and seconds < len(text) * 0.048:
        return f"too short ({seconds:.1f}s for {len(text)} characters)"
    block = SAMPLE_RATE // 20
    gap = longest = 0
    for start in range(0, len(audio), block):
        gap = gap + 1 if float(np.abs(audio[start : start + block]).max()) <= 0.0036 else 0
        longest = max(longest, gap)
    return f"silent for {longest / 20:.1f}s" if longest > 50 else None


def halve_rate(audio):
    """48 kHz to 24 kHz with a low-pass filter, so high sounds do not fold into noise."""
    n = np.arange(-32, 33)
    taps = np.sinc(n * 0.46) * np.hamming(len(n))
    return np.convolve(audio, taps / taps.sum(), mode="same")[::2]


def trim(audio):
    """Removes silence at both ends, leaving 80 ms, so pauses are set in one place."""
    loud = np.flatnonzero(np.abs(audio) > 0.003)
    if loud.size == 0:
        return audio
    pad = int(SAMPLE_RATE * 0.08)
    return audio[max(0, loud[0] - pad) : loud[-1] + pad]


def read_aloud(tts, text, voice):
    reason = ""
    for temperature in TEMPERATURES:
        audio = np.asarray(tts.infer(text, voice=voice, temperature=temperature), dtype=np.float32).reshape(-1)
        audio = trim(halve_rate(audio)) if audio.size else audio
        reason = problem_with(audio, text) if audio.size else "empty or silent"
        if reason is None:
            return audio
    raise RuntimeError(f"{len(TEMPERATURES)} attempts failed: {reason}")


def write_wav(path, audio):
    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
    partial = f"{path}.partial"
    with wave.open(partial, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SAMPLE_RATE)
        out.writeframes(pcm)
    os.replace(partial, path)


def main():
    # Libraries may print; only answers may reach the real stdout.
    answers = os.fdopen(os.dup(1), "w", encoding="utf-8")
    os.dup2(2, 1)
    from vieneu import Vieneu

    tts = Vieneu(mode="v3turbo", threads=1)
    if tts.sample_rate != 2 * SAMPLE_RATE:
        raise SystemExit(f"Expected 48 kHz audio, got {tts.sample_rate}.")
    voices = {voice_id for _, voice_id in tts.list_preset_voices()}
    for line in sys.stdin:
        job = json.loads(line)
        answer = {"id": job["id"]}
        try:
            if job["voice"] not in voices:
                raise ValueError(f"unknown voice {job['voice']}")
            write_wav(job["wav"], read_aloud(tts, job["text"], job["voice"]))
        except Exception as err:  # one bad piece must not stop the others
            answer["error"] = f"{type(err).__name__}: {err}"
        answers.write(json.dumps(answer, ensure_ascii=False) + "\n")
        answers.flush()


if __name__ == "__main__":
    main()
