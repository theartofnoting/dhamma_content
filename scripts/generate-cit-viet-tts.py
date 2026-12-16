#!/usr/bin/env python3
"""
Offline Vietnamese Dhamma TTS synthesis using CIT Voice Studio (Cuongyd196/cit-voice-studio / VieNeu-TTS v3).

Features:
- Zero runtime AI cost: synthesizes offline via torch-free ONNX Runtime and exports
  compact mono MP3 files under `public/assets/discourses/audio/Aung Thu Kha/1_viet/`.
- Pāli & Burmese pronunciation fidelity: applies `PronunciationDict` from
  `training/pali_viet_tts_dictionary.csv` before phonemization so `sea-g2p`
  never falls back to English letter-by-letter `<en>` spelling on Pāli chants.
- Resumable chunk-by-chunk persistence in `training/.tts_resume/cit_<talk>/` (gitignored)
  with amplitude, silence-gap, and anti-babble duration QA per paragraph.

Usage:
  /tmp/cit-voice-venv/bin/python scripts/generate-cit-viet-tts.py --talks 1.004
  /tmp/cit-voice-venv/bin/python scripts/generate-cit-viet-tts.py --talks 1.001,1.002 --bitrate 48k
  /tmp/cit-voice-venv/bin/python scripts/generate-cit-viet-tts.py --talks 1.004 --validate-only
"""

from __future__ import annotations

import argparse
import csv
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import List, Optional, Tuple

import numpy as np
import soundfile as sf

REPO_ROOT = Path(__file__).resolve().parent.parent
TEXT_DIR = REPO_ROOT / "public" / "assets" / "discourses" / "text" / "Aung Thu Kha"
AUDIO_VI_OUT_DIR = REPO_ROOT / "public" / "assets" / "discourses" / "audio" / "Aung Thu Kha" / "1_viet"
DEFAULT_DICT_PATH = REPO_ROOT / "training" / "pali_viet_tts_dictionary.csv"
RESUME_ROOT = REPO_ROOT / "training" / ".tts_resume"

_PALI_DIACRITIC_RE = re.compile(r"[āīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ]")
_KNOWN_TAG_INNER_RE = re.compile(
    r"^(?:chuckle|cười|cuoi|sigh|thở dài|tho dai|clear throat|hắng giọng|hang giong|pause\s+[\d.]+\s*(?:ms|s)|nghỉ\s+[\d.]+\s*(?:ms|s))$",
    re.IGNORECASE,
)


def load_pronunciation_dict(csv_path: Path):
    from vieneu_utils.pronunciation import PronunciationDict, validate_entries

    raw_entries = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            word = (row.get("Từ gốc") or "").strip()
            reading = (row.get("Cách đọc") or "").strip()
            raw_case = (row.get("Phân biệt hoa thường") or "không").strip().lower()
            if not word or not reading:
                continue
            raw_entries.append(
                {
                    "word": word,
                    "reading": reading,
                    "match_case": raw_case in ("có", "co", "true", "1", "yes"),
                }
            )
    return PronunciationDict(validate_entries(raw_entries))


def unwrap_editorial_brackets(line: str) -> str:
    """Remove square brackets around translator notes while keeping CIT emotion/pause tags."""

    def _repl(match: re.Match[str]) -> str:
        inner = match.group(1).strip()
        if _KNOWN_TAG_INNER_RE.match(inner):
            return match.group(0)
        return inner

    return re.sub(r"\[([^\]]+)\]", _repl, line)


def prepare_vietnamese_paragraphs(raw_text: str, pdict) -> List[str]:
    paragraphs: List[str] = []
    for raw_line in raw_text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("# "):
            continue
        if re.match(r"^Title\s*\(\s*English\s*\)\s*:", line, re.IGNORECASE):
            continue
        line = re.sub(r"^Title\s*\([^)]+\)\s*:\s*", "", line, flags=re.IGNORECASE)
        line = re.sub(
            r"^\[\d{1,2}:\d{2}(?::\d{2})?\]\s*(?:Speaker\s+\d+\s*:?\s*)?",
            "",
            line,
            flags=re.IGNORECASE,
        )
        if not line:
            continue

        # Strip markdown emphasis asterisks cleanly before dictionary matching
        line = re.sub(r"\*+([^*\n]+)\*+", r"\1", line)
        line = unwrap_editorial_brackets(line)
        # Replace em/en dashes and slashes with spoken pauses (avoid sea-g2p reading '/' as 'trên')
        line = re.sub(r"\s*[—–]\s*", ", ", line)
        line = re.sub(r"\s*/\s*", ", ", line)
        line = re.sub(
            r"Lành thay!\s*Lành thay!\s*Lành thay!",
            "Lành thay... Lành thay... Lành thay.",
            line,
        )
        line = pdict.apply(line)
        line = re.sub(r"[ \t]{2,}", " ", line)
        line = re.sub(r"\s+([,.;:!?])", r"\1", line).strip()
        if line:
            paragraphs.append(line)
    return paragraphs


def trim_and_fade_audio(
    wav: np.ndarray,
    sr: int,
    threshold: float = 0.0005,
    keep_pad_ms: int = 80,
    fade_ms: int = 6,
) -> np.ndarray:
    arr = np.asarray(wav, dtype=np.float32).reshape(-1)
    if arr.size == 0:
        return arr
    nonzero = np.flatnonzero(np.abs(arr) > threshold)
    if nonzero.size == 0:
        return np.array([], dtype=np.float32)

    pad = int(sr * keep_pad_ms / 1000)
    start = max(0, int(nonzero[0]) - pad)
    end = min(arr.size, int(nonzero[-1]) + pad + 1)
    trimmed = arr[start:end].copy()

    fade_samples = min(trimmed.size // 2, int(sr * fade_ms / 1000))
    if fade_samples > 0:
        ramp = np.linspace(0.0, 1.0, fade_samples, dtype=np.float32)
        trimmed[:fade_samples] *= ramp
        trimmed[-fade_samples:] *= ramp[::-1]
    return trimmed


def audit_audio(wav: np.ndarray, sr: int, text: str) -> Tuple[bool, str]:
    arr = np.asarray(wav, dtype=np.float32).reshape(-1)
    if arr.size == 0 or sr <= 0:
        return False, "Empty audio"
    dur = arr.size / sr
    if dur < 0.25:
        return False, f"Duration too short ({dur:.2f}s)"
    peak = float(np.max(np.abs(arr)))
    rms = float(np.sqrt(np.mean(arr * arr)))
    if peak < 0.015 or rms < 0.0025:
        return False, f"Audio too quiet (peak={peak:.4f}, rms={rms:.4f})"

    # Anti-babble / anti-truncation sanity bounds
    chars = len(re.sub(r"\s+", " ", text).strip())
    max_sane = max(14.0, chars * 0.25 + 10.0)
    if dur > max_sane:
        return False, f"Suspected loop/babble ({dur:.1f}s > {max_sane:.1f}s for {chars} chars)"
    if chars >= 60 and dur < chars * 0.022:
        return False, f"Suspected truncated audio ({dur:.1f}s for {chars} chars)"

    return True, f"OK ({dur:.2f}s, peak={peak:.3f}, rms={rms:.3f})"


def find_talk_transcript(talk_id: str) -> Path:
    candidates = sorted(TEXT_DIR.glob(f"{talk_id}_*_viet.txt"))
    if not candidates:
        raise FileNotFoundError(f"No Vietnamese transcript found for talk '{talk_id}' in {TEXT_DIR}")
    return candidates[0]


def validate_paragraphs(talk_id: str, paragraphs: List[str]) -> Tuple[int, List[str]]:
    from sea_g2p import Normalizer

    norm = Normalizer(lang="vi")
    leftover_pali = 0
    en_spans: List[str] = []
    for para in paragraphs:
        if _PALI_DIACRITIC_RE.search(para):
            leftover_pali += 1
        normed = norm.normalize(para, punc_norm=True)
        for m in re.findall(r"<en>.*?</en>", normed):
            en_spans.append(m)
    return leftover_pali, en_spans


def parse_segment_spec(spec: str, total: int) -> List[int]:
    """Parse comma-separated indices and inclusive ranges like '0,82-88'."""
    indices: List[int] = []
    seen = set()
    for part in spec.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            pieces = token.split("-")
            if len(pieces) != 2 or not pieces[0].strip().isdigit() or not pieces[1].strip().isdigit():
                raise ValueError(f"Invalid segment range '{token}' in --segments '{spec}'")
            start = int(pieces[0].strip())
            end = int(pieces[1].strip())
            if start > end:
                raise ValueError(f"Descending segment range '{token}' in --segments '{spec}'")
            for idx in range(start, end + 1):
                if idx < 0 or idx >= total:
                    raise ValueError(f"Segment index {idx} out of range [0, {total - 1}]")
                if idx not in seen:
                    seen.add(idx)
                    indices.append(idx)
        else:
            if not token.isdigit():
                raise ValueError(f"Invalid segment index '{token}' in --segments '{spec}'")
            idx = int(token)
            if idx < 0 or idx >= total:
                raise ValueError(f"Segment index {idx} out of range [0, {total - 1}]")
            if idx not in seen:
                seen.add(idx)
                indices.append(idx)
    if not indices:
        raise ValueError(f"Empty segment selection in --segments '{spec}'")
    return indices


def synthesize_talk(
    talk_id: str,
    tts,
    pdict,
    voice: str,
    bitrate: str,
    max_segments: Optional[int],
    force: bool,
    pause_ms: int = 500,
    segments_spec: Optional[str] = None,
    output_path: Optional[Path] = None,
) -> Path:
    txt_path = find_talk_transcript(talk_id)
    stem = txt_path.name[: -len("_viet.txt")]
    out_mp3 = output_path.resolve() if output_path is not None else AUDIO_VI_OUT_DIR / f"{stem}_viet.mp3"

    is_subset = max_segments is not None or segments_spec is not None or output_path is not None
    if out_mp3.exists() and out_mp3.stat().st_size > 10_000 and not force and (not is_subset or output_path is not None):
        try:
            display_out = str(out_mp3.relative_to(REPO_ROOT))
        except ValueError:
            display_out = str(out_mp3)
        print(f"SKIP {talk_id}: {display_out} already exists (pass --force to overwrite).")
        return out_mp3

    raw_text = txt_path.read_text(encoding="utf-8")
    all_paragraphs = prepare_vietnamese_paragraphs(raw_text, pdict)
    if segments_spec is not None:
        selected_indices = parse_segment_spec(segments_spec, len(all_paragraphs))
    elif max_segments is not None:
        selected_indices = list(range(min(max_segments, len(all_paragraphs))))
    else:
        selected_indices = list(range(len(all_paragraphs)))
    selected_pairs = [(i, all_paragraphs[i]) for i in selected_indices]

    leftover_pali, en_spans = validate_paragraphs(talk_id, [p for _, p in selected_pairs])
    if leftover_pali > 0 or en_spans:
        print(
            f"WARN {talk_id}: leftover_pali={leftover_pali}, en_spans={en_spans[:10]}",
            file=sys.stderr,
        )

    resume_dir = RESUME_ROOT / (f"cit_{talk_id}_sample" if is_subset else f"cit_{talk_id}")
    resume_dir.mkdir(parents=True, exist_ok=True)

    sr = int(getattr(tts, "sample_rate", 48_000))
    gap_zeros = np.zeros(int(sr * pause_ms / 1000), dtype=np.float32)
    chunk_arrays: List[np.ndarray] = []

    t_talk_start = time.time()
    for pos, (orig_idx, para) in enumerate(selected_pairs):
        chunk_wav_path = resume_dir / f"chunk_{orig_idx:04d}.wav"
        if chunk_wav_path.exists() and not force:
            cached_wav, cached_sr = sf.read(str(chunk_wav_path), dtype="float32")
            if cached_sr == sr:
                ok, reason = audit_audio(cached_wav, sr, para)
                if ok:
                    chunk_arrays.append(cached_wav)
                    continue

        last_err = "unknown"
        generated: Optional[np.ndarray] = None
        for attempt in range(3):
            t0 = time.time()
            infer_kwargs = {
                "voice": voice,
                "max_chars": 140 if sr == 24_000 else 240,
            }
            if sr != 24_000:
                infer_kwargs["temperature"] = 0.75 if attempt == 0 else 0.65
            raw_wav = tts.infer(para, **infer_kwargs)
            trimmed = trim_and_fade_audio(raw_wav, sr)
            ok, reason = audit_audio(trimmed, sr, para)
            elapsed = time.time() - t0
            if ok:
                generated = trimmed
                dur = trimmed.size / sr
                print(
                    f"  [{talk_id}] chunk {pos + 1}/{len(selected_pairs)} (p{orig_idx}): {dur:.1f}s audio in {elapsed:.1f}s (RTF={elapsed/max(dur,0.01):.2f}) | {para[:60]}",
                    flush=True,
                )
                break
            last_err = reason
            print(
                f"  WARN [{talk_id}] chunk {pos + 1} (p{orig_idx}) attempt {attempt + 1}/3 failed QA ({reason}); retrying...",
                file=sys.stderr,
                flush=True,
            )

        if generated is None:
            raise RuntimeError(f"Talk {talk_id} chunk {pos + 1} (p{orig_idx}) failed audio QA: {last_err}")

        sf.write(str(chunk_wav_path), generated, sr, subtype="PCM_16")
        chunk_arrays.append(generated)

    # Concatenate chunks with natural inter-paragraph pauses
    assembled_parts: List[np.ndarray] = []
    for i, arr in enumerate(chunk_arrays):
        if i > 0 and gap_zeros.size > 0:
            assembled_parts.append(gap_zeros)
        assembled_parts.append(arr)
    full_wav = np.concatenate(assembled_parts) if assembled_parts else np.array([], dtype=np.float32)

    combined_wav_path = resume_dir / f"{stem}_combined.wav"
    sf.write(str(combined_wav_path), full_wav, sr, subtype="PCM_16")

    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    tmp_mp3 = resume_dir / f"{stem}_viet.tmp.mp3"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(combined_wav_path),
            "-ac",
            "1",
            "-ar",
            "24000",
            "-af",
            "loudnorm=I=-16:TP=-1.5:LRA=11",
            "-c:a",
            "libmp3lame",
            "-b:a",
            bitrate,
            str(tmp_mp3),
        ],
        check=True,
    )
    os.replace(tmp_mp3, out_mp3)

    total_wall = time.time() - t_talk_start
    total_dur = full_wav.size / sr
    size_mb = out_mp3.stat().st_size / (1024 * 1024)
    try:
        display_out = str(out_mp3.relative_to(REPO_ROOT))
    except ValueError:
        display_out = str(out_mp3)
    print(
        f"DONE {talk_id} -> {display_out} ({total_dur/60:.2f} min audio, {size_mb:.2f} MB @ {bitrate}, generated in {total_wall/60:.2f} min)",
        flush=True,
    )
    return out_mp3


def main() -> int:
    parser = argparse.ArgumentParser(description="Offline Vietnamese TTS via CIT Voice Studio")
    parser.add_argument("--talks", default="1.004", help="Comma-separated talk IDs, e.g. 1.001,1.002,1.004")
    parser.add_argument("--mode", choices=["v3turbo", "v3nano"], default="v3turbo")
    parser.add_argument("--precision", choices=["fp32", "int8"], default="fp32")
    parser.add_argument("--voice", default="Thái Sơn", help="Preset voice name in CIT Voice Studio")
    parser.add_argument("--dict", default=str(DEFAULT_DICT_PATH), help="Pronunciation CSV path")
    parser.add_argument("--bitrate", default="64k", help="Target MP3 bitrate, e.g. 48k or 64k")
    parser.add_argument("--threads", type=int, default=4, help="ONNX CPU threads")
    parser.add_argument("--max-segments", type=int, default=None, help="Optional cap on paragraph count for test previews")
    parser.add_argument("--segments", default=None, help="Optional comma-separated indices/ranges (e.g. 0,82-88)")
    parser.add_argument("--output", default=None, help="Optional custom output MP3 path (single talk only)")
    parser.add_argument("--force", action="store_true", help="Regenerate even if chunks/MP3 exist")
    parser.add_argument("--validate-only", action="store_true", help="Validate text preprocessing and sea-g2p without synthesis")
    args = parser.parse_args()

    dict_path = Path(args.dict)
    if not dict_path.exists():
        print(f"ERROR: Dictionary CSV not found: {dict_path}", file=sys.stderr)
        return 1

    pdict = load_pronunciation_dict(dict_path)
    talk_ids = [t.strip() for t in args.talks.split(",") if t.strip()]

    if args.output and len(talk_ids) != 1:
        print("ERROR: --output can only be used when a single talk is passed in --talks.", file=sys.stderr)
        return 1
    if args.segments is not None and args.max_segments is not None:
        print("ERROR: --segments and --max-segments cannot be combined.", file=sys.stderr)
        return 1

    if args.validate_only:
        has_issue = False
        for tid in talk_ids:
            txt_path = find_talk_transcript(tid)
            paras = prepare_vietnamese_paragraphs(txt_path.read_text(encoding="utf-8"), pdict)
            if args.segments is not None:
                idxs = parse_segment_spec(args.segments, len(paras))
                paras = [paras[i] for i in idxs]
            elif args.max_segments is not None:
                paras = paras[: args.max_segments]
            leftover, en_spans = validate_paragraphs(tid, paras)
            print(
                f"VALIDATE {tid}: {len(paras)} paragraphs, leftover_pali={leftover}, en_spans={len(en_spans)} {en_spans[:10]}"
            )
            if leftover > 0 or en_spans:
                has_issue = True
        return 1 if has_issue else 0

    from vieneu import Vieneu

    kwargs = {"mode": args.mode, "threads": args.threads}
    if args.mode == "v3turbo":
        kwargs.update({"backend": "onnx", "precision": args.precision})
    tts = Vieneu(**kwargs)

    output_path = Path(args.output) if args.output else None
    for tid in talk_ids:
        synthesize_talk(
            talk_id=tid,
            tts=tts,
            pdict=pdict,
            voice=args.voice,
            bitrate=args.bitrate,
            max_segments=args.max_segments,
            force=args.force,
            segments_spec=args.segments,
            output_path=output_path,
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
