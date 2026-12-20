#!/usr/bin/env python3
"""
make_tts_v4.py — Dual-voice Google Cloud TTS Chirp3-HD pipeline for Dhamma talks.

Upgraded from v3 architecture:
- Vietnamese voice: vi-VN-Chirp3-HD-Charon (speakingRate=0.85)
- Pāli voice:       id-ID-Chirp3-HD-Charon (speakingRate=0.72)
- Reads API key from GCP_TTS_API_KEY or GOOGLE_API_CLOUD_KEY (never hardcoded/logged).
- Integrates pali_viet_tts_dictionary.csv (993+ entries) via --dict to recognize
  both accented and unaccented Pāli terms (plus new PALI_PHRASE_ENTRIES for talk 2.001).
- Non-destructive timestamp handling: leaves source .txt untouched, strips [MM:SS]
  (and optional Speaker N:) only from synthesized text, and writes a timestamp
  coverage report JSON alongside the output audio.
- Exports compact mono 24 kHz MP3 (64 kbps, loudnorm=I=-16:TP=-1.5:LRA=11) with --mp3.
- Strict anti-truncation guards: validates text retention ratio, last-line ending
  match, chunk assembly count, and actual audio duration vs expected duration.
- SHA-256 per-chunk WAV cache (--cache-dir) for safe resume in GitHub Actions.
"""

from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import urllib.error
import urllib.request
import wave
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Iterable, List, Optional, Sequence, Tuple

# ---------------------------------------------------------------------------
# Voice & Audio Constants (v3 Chirp3-HD Dual-Voice Architecture)
# ---------------------------------------------------------------------------
VI_VOICE_NAME = "vi-VN-Chirp3-HD-Charon"
VI_LANGUAGE_CODE = "vi-VN"
VI_SPEAKING_RATE = 0.85

PALI_VOICE_NAME = "id-ID-Chirp3-HD-Charon"
PALI_LANGUAGE_CODE = "id-ID"
PALI_SPEAKING_RATE = 0.72

SAMPLE_RATE_HZ = 24000
CHANNELS = 1
SAMPLE_WIDTH_BYTES = 2  # 16-bit LINEAR16 PCM

TTS_ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize"
MAX_CHUNK_CHARS = 650
PAUSE_VOICE_SWITCH_MS = 60
PAUSE_SENTENCE_MS = 220
PAUSE_PARAGRAPH_MS = 500
MAX_RETRIES = 4

# ---------------------------------------------------------------------------
# Curated Pāli phrases & terms (including talk 2.001 Naya Kathā additions)
# Longest phrases are matched first so multi-word verses stay intact for id-ID.
# ---------------------------------------------------------------------------
PALI_PHRASE_ENTRIES: List[str] = [
    # Talk 2.001 closing verses ([45:17]–[47:02])
    "Sukhino vā khemino hontu, sabbasattā bhavantu sukhitattā",
    "Na paro paraṃ nikubbetha, nātimaññetha katthaci naṃ kañci",
    "Byārosanā paṭighasaññā, nāññamaññassa dukkhamiccheyya",
    "Sukhino vā khemino hontu",
    "sabbasattā bhavantu sukhitattā",
    "Na paro paraṃ nikubbetha",
    "nātimaññetha katthaci naṃ kañci",
    "Byārosanā paṭighasaññā",
    "nāññamaññassa dukkhamiccheyya",
    "Iminā puññakammena",
    "vo tumhākaṃ",
    "ajjhattika bāhiresu",
    "sabba-antarāyāni",
    "vināsitvā",
    "manopokkharaṇiyaṃ",
    "sukkapadumāni",
    "sukhapadumāni",
    "vipupphantu",
    # Four Noble Truths & Satipaṭṭhāna long compounds in 2.001
    "Dukkha Nirodha Gāminī Paṭipadā Ariya Sacca",
    "Dukkha Samudaya Ariya Sacca",
    "Dukkha Nirodha Ariya Sacca",
    "Dukkha Ariya Sacca",
    "Kāyānupassanā Satipaṭṭhāna",
    "Vedanānupassanā Satipaṭṭhāna",
    "Cittānupassanā Satipaṭṭhāna",
    "Dhammānupassanā Satipaṭṭhāna",
    "Anāgāmi magga-ñāṇa phala-ñāṇa",
    "Arahatta magga-ñāṇa phala-ñāṇa",
    "Sakadāgāmi magga-ñāṇa phala-ñāṇa",
    "Sotāpatti magga-ñāṇa phala-ñāṇa",
    # Hyphenated & compound Pāli terms flagged in 2.001 scan
    "Anicca-lakkhaṇa",
    "Dukkha-lakkhaṇa",
    "Anatta-lakkhaṇa",
    "magga-ñāṇa",
    "phala-ñāṇa",
    "jhāna-samāpatti",
    "phala-samāpatti",
    "samatha-vipassanā",
    "vedanā-khandha",
    "nāma-rūpa saṅkhāra",
    "nāma-rūpa",
    "Sammā-diṭṭhi",
    "Sammā-saṅkappa",
    "Sammā-vācā",
    "Sammā-kammanta",
    "Sammā-ājīva",
    "Sammā-vāyāma",
    "Sammā-sati",
    "Sammā-samādhi",
    "Dukkha-sacca",
    "Samudaya-sacca",
    "Nirodha-sacca",
    "Magga-sacca",
    "Dukkha Sacca",
    "Samudaya Sacca",
    "Nirodha Sacca",
    "Magga Sacca",
    "mūla kammaṭṭhāna",
    "pañcupādānakkhandhā",
    "dukkha vedanā",
    "sukha vedanā",
    "upekkhā vedanā",
    "virāgā vimuccati",
    "nibbindati",
    "virajjati",
    "vimuccati",
    "Nayakathā",
    "Naya Kathā",
    "Vipassanā",
    "Nibbāna",
    "saṅkhittena",
    "bhavaṅga",
    "cetanā",
    "javana",
    "vaṭṭa",
    "Sotāpanna",
    "Sakadāgāmi",
    "Anāgāmi",
    "Arahant",
    "Ariya",
    "Ariyā",
    "Magga",
    "Phala",
    "Dhamma",
    "Saṅgha",
    "anicca",
    "dukkha",
    "anatta",
    "lobha",
    "dosa",
    "moha",
    "taṇhā",
    "upādāna",
    "kamma",
    "sīla",
    "samādhi",
    "paññā",
    "sati",
    "vīriya",
    "saddhā",
    "ñāṇa",
]

# Vietnamese-only characters (never appear in canonical Pāli orthography)
VIET_SPECIFIC_CHARS = set(
    "ăâđêôơưắằẳẵặấầẩẫậếềểễệốồổỗộớờởỡợứừửữựảãạẻẽẹỉĩịỏõọủũụỷỹỵ"
    "ĂÂĐÊÔƠƯẮẰẲẴẶẤẦẨẪẬẾỀỂỄỆỐỒỔỖỘỚỜỞỠỢỨỪỬỮỰẢÃẠẺẼẸỈĨỊỎÕỌỦŨỤỶỸỴ"
)
# Pāli-specific diacritics (not standard Vietnamese)
PALI_SPECIFIC_CHARS = set("āīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ")

TIMESTAMP_PREFIX_RE = re.compile(
    r"^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(?:Speaker\s+\d+\s*:?\s*)?",
    re.IGNORECASE,
)
INLINE_TIMESTAMP_RE = re.compile(r"\[(\d{1,2}:\d{2}(?::\d{2})?)\]")
TALK_NUMBER_PREFIXED_RE = re.compile(r"((?:Số|Bài|Talk)\s+)(\d)\.(\d{3})(?!\d)", re.IGNORECASE)
TALK_NUMBER_TITLE_HEAD_RE = re.compile(r"^(\s*)(\d)\.(\d{3})(\s*[\.\-–—:])")

DIGIT_WORDS_VI = {
    "0": "không",
    "1": "một",
    "2": "hai",
    "3": "ba",
    "4": "bốn",
    "5": "năm",
    "6": "sáu",
    "7": "bảy",
    "8": "tám",
    "9": "chín",
}

PALI_TO_ID_MAP = str.maketrans({
    "ā": "a", "Ā": "A",
    "ī": "i", "Ī": "I",
    "ū": "u", "Ū": "U",
    "ṭ": "t", "Ṭ": "T",
    "ḍ": "d", "Ḍ": "D",
    "ṇ": "n", "Ṇ": "N",
    "ḷ": "l", "Ḷ": "L",
    "ṃ": "m", "Ṃ": "M",
    "ṁ": "m", "Ṁ": "M",
})


@dataclass
class SegmentSpan:
    lang: str  # "vi" or "pali"
    text: str


@dataclass
class ParagraphPlan:
    index: int
    timestamp: Optional[str]
    timestamp_sec: Optional[int]
    raw_text: str
    cleaned_text: str
    spans: List[SegmentSpan]


@dataclass
class SynthChunk:
    chunk_index: int
    paragraph_index: int
    timestamp: Optional[str]
    lang: str
    voice_name: str
    language_code: str
    speaking_rate: float
    text: str
    pause_after_ms: int
    cache_key: str


def ts_to_sec(ts: str) -> int:
    parts = [int(p) for p in ts.split(":")]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return parts[0] * 3600 + parts[1] * 60 + parts[2]


def speak_talk_code(major: str, minor: str) -> str:
    minor_words = " ".join(DIGIT_WORDS_VI[d] for d in minor)
    return f"{DIGIT_WORDS_VI[major]} chấm {minor_words}"


def normalize_talk_numbers_for_tts(line: str, is_title_line: bool = False) -> str:
    """Convert dotted talk numbers like 'Số 2.001.' so TTS never reads them as thousands."""
    out = TALK_NUMBER_PREFIXED_RE.sub(
        lambda m: f"{m.group(1)}{speak_talk_code(m.group(2), m.group(3))}",
        line,
    )
    if is_title_line:
        out = TALK_NUMBER_TITLE_HEAD_RE.sub(
            lambda m: f"{m.group(1)}{speak_talk_code(m.group(2), m.group(3))}{m.group(4)}",
            out,
        )
    return out


def normalize_pali_for_indonesian_voice(text: str) -> str:
    """Map Pāli diacritics to Indonesian-friendly Latin spelling for id-ID-Chirp3-HD-Charon."""
    s = unicodedata.normalize("NFC", text)
    s = s.replace("ṅ", "ng").replace("Ṅ", "Ng")
    s = s.replace("ñ", "ny").replace("Ñ", "Ny")
    s = s.translate(PALI_TO_ID_MAP)
    s = s.replace("-", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def clean_text_for_tts(line: str, is_title_line: bool = False) -> Tuple[Optional[str], Optional[int], str]:
    """Strip [MM:SS] prefix ONLY from the TTS string (never modifies source file)."""
    line = unicodedata.normalize("NFC", line).strip()
    ts: Optional[str] = None
    ts_sec: Optional[int] = None
    m = TIMESTAMP_PREFIX_RE.match(line)
    if m:
        ts = m.group(1)
        ts_sec = ts_to_sec(ts)
        line = line[m.end():].strip()

    # Also remove any stray inline [MM:SS] markers inside the line
    line = INLINE_TIMESTAMP_RE.sub("", line)
    line = normalize_talk_numbers_for_tts(line, is_title_line=is_title_line)

    # Light typography normalization for cleaner speech pauses
    line = line.replace("—", ", ").replace("–", ", ")
    line = re.sub(r"\s+([,.;:!?])", r"\1", line)
    line = re.sub(r"\s{2,}", " ", line).strip()
    return ts, ts_sec, line


def load_pali_dictionary(csv_path: Optional[Path]) -> Tuple[List[str], dict]:
    """Load CSV dictionary (Từ gốc,Cách đọc,Phân biệt hoa thường) + curated Pāli entries."""
    csv_map: dict[str, str] = {}
    phrases: set[str] = set(p.strip() for p in PALI_PHRASE_ENTRIES if p.strip())

    if csv_path and csv_path.exists():
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.reader(f)
            header = next(reader, None)
            if header:
                for row in reader:
                    if len(row) >= 2:
                        src = unicodedata.normalize("NFC", row[0].strip())
                        reading = unicodedata.normalize("NFC", row[1].strip())
                        if not src:
                            continue
                        csv_map[src.lower()] = reading
                        # Skip pure Vietnamese words or dates; include genuine Pāli terms
                        if not any(ch in VIET_SPECIFIC_CHARS for ch in src) and len(src) >= 3:
                            phrases.add(src)
    elif csv_path:
        raise FileNotFoundError(f"Dictionary CSV not found: {csv_path}")

    # Sort longest first so multi-word phrases/verses match before single words
    sorted_phrases = sorted(phrases, key=lambda x: (-len(x), x.lower()))
    return sorted_phrases, csv_map


def build_pali_regex(phrases: Sequence[str]) -> re.Pattern[str]:
    # Match curated/CSV phrases OR any standalone word containing Pāli diacritics
    escaped = [re.escape(p) for p in phrases if len(p) >= 2]
    phrase_alt = "|".join(escaped) if escaped else r"(?!)"
    diacritic_word = r"[A-Za-zĀĪŪṄÑṬḌṆḶṂṀāīūṅñṭḍṇḷṃṁ]+(?:-[A-Za-zĀĪŪṄÑṬḌṆḶṂṀāīūṅñṭḍṇḷṃṁ]+)*"
    pattern = rf"(?<![A-Za-zÀ-ỹĀ-žḀ-ỿ])(?:{phrase_alt})(?![A-Za-zÀ-ỹĀ-žḀ-ỿ])|{diacritic_word}"
    return re.compile(pattern, re.IGNORECASE)


def is_pali_candidate(token: str, known_lower: set[str]) -> bool:
    t = token.strip()
    if not t:
        return False
    if any(ch in VIET_SPECIFIC_CHARS for ch in t):
        return False
    if t.lower() in known_lower:
        return True
    if any(ch in PALI_SPECIFIC_CHARS for ch in t):
        return True
    return False


def segment_line_by_language(
    text: str,
    pali_re: re.Pattern[str],
    known_lower: set[str],
    dict_mode: str = "dual-voice",
    csv_map: Optional[dict] = None,
) -> List[SegmentSpan]:
    """Split a cleaned paragraph into alternating 'vi' and 'pali' spans."""
    if dict_mode == "vi-phonetic" and csv_map:
        def repl(m: re.Match[str]) -> str:
            tok = m.group(0)
            if is_pali_candidate(tok, known_lower) and tok.lower() in csv_map:
                return csv_map[tok.lower()]
            return tok
        substituted = pali_re.sub(repl, text)
        return [SegmentSpan(lang="vi", text=substituted)] if substituted.strip() else []

    spans: List[SegmentSpan] = []
    pos = 0
    for m in pali_re.finditer(text):
        tok = m.group(0)
        if not is_pali_candidate(tok, known_lower):
            continue
        start, end = m.span()
        if start > pos:
            vi_part = text[pos:start]
            if vi_part.strip():
                spans.append(SegmentSpan(lang="vi", text=vi_part.strip()))
            elif spans:
                # ignore whitespace-only separator between segments
                pass
        spans.append(SegmentSpan(lang="pali", text=tok.strip()))
        pos = end

    if pos < len(text):
        tail = text[pos:].strip()
        if tail:
            spans.append(SegmentSpan(lang="vi", text=tail))

    # Merge adjacent spans of the same language (keeping punctuation attached cleanly)
    merged: List[SegmentSpan] = []
    for sp in spans:
        # Pure punctuation stays with the previous span
        if not any(ch.isalnum() for ch in sp.text):
            if merged:
                merged[-1].text = f"{merged[-1].text}{sp.text}"
            continue
        if merged and merged[-1].lang == sp.lang:
            sep = " " if not merged[-1].text.endswith(("(", "[", '"', "“")) else ""
            merged[-1].text = f"{merged[-1].text}{sep}{sp.text}".strip()
        else:
            merged.append(sp)

    return merged


def split_long_text(text: str, max_chars: int = MAX_CHUNK_CHARS) -> List[str]:
    """Split text safely at sentence boundaries, then clauses, then spaces."""
    text = text.strip()
    if len(text) <= max_chars:
        return [text] if text else []

    chunks: List[str] = []
    remaining = text
    while len(remaining) > max_chars:
        window = remaining[:max_chars]
        cut = max(window.rfind(". "), window.rfind("! "), window.rfind("? "), window.rfind("… "))
        if cut < int(max_chars * 0.4):
            cut = max(window.rfind("; "), window.rfind(": "), window.rfind(", "))
        if cut < int(max_chars * 0.3):
            cut = window.rfind(" ")
        if cut <= 0:
            cut = max_chars
        part = remaining[: cut + 1].strip()
        if part:
            chunks.append(part)
        remaining = remaining[cut + 1 :].strip()
    if remaining:
        chunks.append(remaining)
    return chunks


def build_plan(
    raw_text: str,
    phrases: Sequence[str],
    csv_map: dict,
    dict_mode: str,
) -> Tuple[List[ParagraphPlan], List[SynthChunk]]:
    known_lower = {p.lower() for p in phrases}
    pali_re = build_pali_regex(phrases)

    raw_lines = [l for l in raw_text.splitlines() if l.strip()]
    plans: List[ParagraphPlan] = []
    chunks: List[SynthChunk] = []

    for idx, raw_line in enumerate(raw_lines):
        ts, ts_sec, cleaned = clean_text_for_tts(raw_line, is_title_line=(idx == 0))
        spans = segment_line_by_language(cleaned, pali_re, known_lower, dict_mode=dict_mode, csv_map=csv_map)
        plans.append(
            ParagraphPlan(
                index=idx,
                timestamp=ts,
                timestamp_sec=ts_sec,
                raw_text=raw_line,
                cleaned_text=cleaned,
                spans=spans,
            )
        )

        for sp_i, sp in enumerate(spans):
            is_last_span = sp_i == len(spans) - 1
            voice_text = normalize_pali_for_indonesian_voice(sp.text) if sp.lang == "pali" else sp.text
            sub_parts = split_long_text(voice_text, max_chars=MAX_CHUNK_CHARS)
            for p_i, part in enumerate(sub_parts):
                is_last_part = is_last_span and (p_i == len(sub_parts) - 1)
                if sp.lang == "pali":
                    v_name, lang_code, rate = PALI_VOICE_NAME, PALI_LANGUAGE_CODE, PALI_SPEAKING_RATE
                else:
                    v_name, lang_code, rate = VI_VOICE_NAME, VI_LANGUAGE_CODE, VI_SPEAKING_RATE

                pause_ms = PAUSE_PARAGRAPH_MS if is_last_part else (
                    PAUSE_SENTENCE_MS if p_i < len(sub_parts) - 1 else PAUSE_VOICE_SWITCH_MS
                )
                key_payload = f"{v_name}|{rate:.2f}|{part}"
                cache_key = hashlib.sha256(key_payload.encode("utf-8")).hexdigest()[:24]
                chunks.append(
                    SynthChunk(
                        chunk_index=len(chunks),
                        paragraph_index=idx,
                        timestamp=ts,
                        lang=sp.lang,
                        voice_name=v_name,
                        language_code=lang_code,
                        speaking_rate=rate,
                        text=part,
                        pause_after_ms=pause_ms,
                        cache_key=cache_key,
                    )
                )

    return plans, chunks


def estimate_duration_sec(chunks: Sequence[SynthChunk]) -> float:
    """Rough duration estimate based on Chirp3-HD speaking rates."""
    total = 0.0
    for c in chunks:
        # Vietnamese at rate 0.85 ~ 13.5 chars/sec; Indonesian/Pāli at rate 0.72 ~ 9.5 chars/sec
        cps = 9.5 if c.lang == "pali" else 13.5
        total += max(0.35, len(c.text) / cps) + (c.pause_after_ms / 1000.0)
    return total


def validate_coverage(plans: Sequence[ParagraphPlan], chunks: Sequence[SynthChunk]) -> dict:
    """Verify zero dropped lines, healthy character retention, and intact ending."""
    if not plans:
        raise RuntimeError("No non-empty paragraphs found in input file.")
    if not chunks:
        raise RuntimeError("No synthesis chunks produced.")

    raw_no_ts_chars = sum(
        len(INLINE_TIMESTAMP_RE.sub("", p.raw_text).strip()) for p in plans
    )
    cleaned_chars = sum(len(p.cleaned_text) for p in plans)
    retention_ratio = cleaned_chars / max(1, raw_no_ts_chars)

    if retention_ratio < 0.90:
        raise RuntimeError(
            f"Text retention ratio too low ({retention_ratio:.3f} < 0.90). Possible accidental truncation!"
        )

    last_plan = plans[-1]
    last_raw_tail = re.sub(r"[^\w\s]", "", last_plan.cleaned_text).strip().split()[-4:]
    assembled_tail = " ".join(
        c.text for c in chunks if c.paragraph_index == last_plan.index
    )
    last_word_expected = last_raw_tail[-1].lower() if last_raw_tail else ""
    ending_ok = last_word_expected in assembled_tail.lower() if last_word_expected else True
    if not ending_ok:
        raise RuntimeError(
            f"Ending verification failed: expected '{last_word_expected}' in final chunk text."
        )

    ts_list = [p.timestamp for p in plans if p.timestamp]
    vi_chunks = sum(1 for c in chunks if c.lang == "vi")
    pali_chunks = sum(1 for c in chunks if c.lang == "pali")
    est_sec = estimate_duration_sec(chunks)

    return {
        "totalParagraphs": len(plans),
        "timestampCount": len(ts_list),
        "firstTimestamp": ts_list[0] if ts_list else None,
        "lastTimestamp": ts_list[-1] if ts_list else None,
        "totalChunks": len(chunks),
        "viChunks": vi_chunks,
        "paliChunks": pali_chunks,
        "rawCharsExclTimestamps": raw_no_ts_chars,
        "cleanedChars": cleaned_chars,
        "retentionRatio": round(retention_ratio, 4),
        "endingVerified": ending_ok,
        "lastParagraphTail": " ".join(last_raw_tail),
        "estimatedDurationSec": round(est_sec, 1),
        "estimatedDurationMin": round(est_sec / 60.0, 2),
        "estimatedMp3SizeMB_64k": round((est_sec * 8000) / (1024 * 1024), 2),
    }


def synthesize_chunk_pcm(chunk: SynthChunk, api_key: str, cache_dir: Path) -> bytes:
    """Synthesize a single chunk via Google Cloud TTS Chirp3-HD with SHA-256 WAV caching."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    cache_file = cache_dir / f"chunk_{chunk.lang}_{chunk.cache_key}.wav"

    if cache_file.exists() and cache_file.stat().st_size > 100:
        with wave.open(str(cache_file), "rb") as wf:
            return wf.readframes(wf.getnframes())

    payload = {
        "input": {"text": chunk.text},
        "voice": {
            "languageCode": chunk.language_code,
            "name": chunk.voice_name,
        },
        "audioConfig": {
            "audioEncoding": "LINEAR16",
            "sampleRateHertz": SAMPLE_RATE_HZ,
            "speakingRate": chunk.speaking_rate,
        },
    }
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    url = f"{TTS_ENDPOINT}?key={api_key}"

    last_err: Optional[Exception] = None
    for attempt in range(1, MAX_RETRIES + 1):
        req = urllib.request.Request(
            url,
            data=data,
            headers={"Content-Type": "application/json; charset=utf-8"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            audio_b64 = body.get("audioContent")
            if not audio_b64:
                raise RuntimeError("Empty audioContent in TTS response.")
            wav_bytes = base64.b64decode(audio_b64)
            with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
                if wf.getnchannels() != CHANNELS or wf.getsampwidth() != SAMPLE_WIDTH_BYTES:
                    raise RuntimeError("Unexpected PCM format from Cloud TTS.")
                pcm = wf.readframes(wf.getnframes())
            cache_file.write_bytes(wav_bytes)
            return pcm
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")[:300]
            last_err = RuntimeError(f"HTTP {e.code}: {err_body}")
            if e.code in (429, 500, 502, 503, 504) and attempt < MAX_RETRIES:
                wait = min(30, 2 ** attempt)
                print(f"  [retry {attempt}/{MAX_RETRIES}] chunk {chunk.chunk_index} HTTP {e.code}, waiting {wait}s...", file=sys.stderr)
                time.sleep(wait)
                continue
            break
        except Exception as e:
            last_err = e
            if attempt < MAX_RETRIES:
                wait = min(30, 2 ** attempt)
                print(f"  [retry {attempt}/{MAX_RETRIES}] chunk {chunk.chunk_index}: {e}, waiting {wait}s...", file=sys.stderr)
                time.sleep(wait)
                continue
            break

    raise RuntimeError(f"Failed chunk {chunk.chunk_index} ({chunk.lang}) after {MAX_RETRIES} attempts: {last_err}")


def make_silence_pcm(ms: int) -> bytes:
    n_samples = int(SAMPLE_RATE_HZ * (ms / 1000.0))
    return b"\x00" * (n_samples * CHANNELS * SAMPLE_WIDTH_BYTES)


def encode_mp3(wav_path: Path, mp3_path: Path, bitrate: str = "64k") -> None:
    cmd = [
        "ffmpeg", "-y", "-i", str(wav_path),
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
        "-ar", str(SAMPLE_RATE_HZ),
        "-ac", str(CHANNELS),
        "-codec:a", "libmp3lame",
        "-b:a", bitrate,
        str(mp3_path),
    ]
    subprocess.run(cmd, check=True)


def probe_duration_sec(audio_path: Path) -> float:
    cmd = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return float(out)


def parse_args(argv: Optional[Sequence[str]] = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Dual-voice Chirp3-HD TTS pipeline v4 for Dhamma talks.")
    p.add_argument("--input", required=True, type=Path, help="Input *_viet.txt file (not modified).")
    p.add_argument("--output", required=True, type=Path, help="Output audio path (.wav or .mp3).")
    p.add_argument("--dict", dest="dict_path", type=Path, default=None, help="Path to pali_viet_tts_dictionary.csv.")
    p.add_argument("--dict-mode", choices=("dual-voice", "vi-phonetic"), default="dual-voice",
                   help="dual-voice uses id-ID Chirp3-HD for Pāli (default); vi-phonetic uses CSV Vietnamese readings.")
    p.add_argument("--cache-dir", type=Path, default=Path(".tts_cache"), help="Chunk WAV cache directory.")
    p.add_argument("--mp3", action="store_true", help="Compress final WAV to mono 24 kHz 64 kbps MP3 via ffmpeg.")
    p.add_argument("--bitrate", default="64k", help="MP3 bitrate when --mp3 is set (default: 64k).")
    p.add_argument("--timestamps-out", type=Path, default=None, help="Optional JSON output path for timestamp coverage report.")
    p.add_argument("--dry-run", action="store_true", help="Validate text, dictionary & chunk plan without calling API.")
    p.add_argument("--min-duration-ratio", type=float, default=0.72,
                   help="Fail if actual audio duration / estimated duration < ratio (anti-short-audio guard).")
    return p.parse_args(argv)


def main(argv: Optional[Sequence[str]] = None) -> int:
    args = parse_args(argv)
    if not args.input.exists():
        print(f"ERROR: Input file not found: {args.input}", file=sys.stderr)
        return 2

    raw_text = args.input.read_text(encoding="utf-8")
    phrases, csv_map = load_pali_dictionary(args.dict_path)
    plans, chunks = build_plan(raw_text, phrases, csv_map, dict_mode=args.dict_mode)
    summary = validate_coverage(plans, chunks)

    print("=== TTS v4 Pre-flight Summary ===")
    print(f"  Input file:        {args.input}")
    print(f"  Dictionary entries:{len(csv_map)} CSV + {len(PALI_PHRASE_ENTRIES)} curated -> {len(phrases)} active patterns")
    print(f"  Dict mode:         {args.dict_mode}")
    print(f"  Voices:            vi={VI_VOICE_NAME}@{VI_SPEAKING_RATE} | pali={PALI_VOICE_NAME}@{PALI_SPEAKING_RATE}")
    print(f"  Paragraphs:        {summary['totalParagraphs']} (timestamps: {summary['timestampCount']}, {summary['firstTimestamp']} -> {summary['lastTimestamp']})")
    print(f"  Chunks:            {summary['totalChunks']} (vi={summary['viChunks']}, pali={summary['paliChunks']})")
    print(f"  Text retention:    {summary['retentionRatio']*100:.2f}% ({summary['cleanedChars']}/{summary['rawCharsExclTimestamps']} chars)")
    print(f"  Ending verified:   {summary['endingVerified']} (tail: '{summary['lastParagraphTail']}')")
    print(f"  Est. duration:     {summary['estimatedDurationMin']:.2f} min ({summary['estimatedDurationSec']:.1f} s)")
    print(f"  Est. MP3 (64k):    ~{summary['estimatedMp3SizeMB_64k']:.2f} MB")

    report_path = args.timestamps_out
    if report_path:
        report_path.parent.mkdir(parents=True, exist_ok=True)
        seg_table = []
        cursor_sec = 0.0
        for p in plans:
            p_chunks = [c for c in chunks if c.paragraph_index == p.index]
            p_est = estimate_duration_sec(p_chunks)
            seg_table.append({
                "paragraphIndex": p.index,
                "originalTimestamp": p.timestamp,
                "originalTimestampSec": p.timestamp_sec,
                "estStartSec": round(cursor_sec, 2),
                "estEndSec": round(cursor_sec + p_est, 2),
                "estDurationSec": round(p_est, 2),
                "chunkCount": len(p_chunks),
                "viChunks": sum(1 for c in p_chunks if c.lang == "vi"),
                "paliChunks": sum(1 for c in p_chunks if c.lang == "pali"),
            })
            cursor_sec += p_est
        report_data = {
            "schemaVersion": 1,
            "sourceFile": str(args.input),
            "mode": "dry-run" if args.dry_run else "synthesized",
            "summary": summary,
            "segments": seg_table,
        }
        report_path.write_text(json.dumps(report_data, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"  Timestamp report:  {report_path}")

    if args.dry_run:
        print("DRY-RUN PASSED: 0 errors, source file untouched.")
        return 0

    api_key = os.environ.get("GCP_TTS_API_KEY") or os.environ.get("GOOGLE_API_CLOUD_KEY")
    if not api_key:
        print("ERROR: Neither GCP_TTS_API_KEY nor GOOGLE_API_CLOUD_KEY is set.", file=sys.stderr)
        return 2

    args.output.parent.mkdir(parents=True, exist_ok=True)
    tmp_wav = args.output.with_suffix(".tmp.wav") if args.mp3 else args.output
    run_cache = args.cache_dir / args.input.stem

    print(f"Synthesizing {len(chunks)} chunks into {tmp_wav} ...")
    pcm_frames: List[bytes] = []
    para_actual_sec: dict[int, float] = {}
    bytes_per_sec = SAMPLE_RATE_HZ * CHANNELS * SAMPLE_WIDTH_BYTES

    for i, chunk in enumerate(chunks, 1):
        pcm = synthesize_chunk_pcm(chunk, api_key=api_key, cache_dir=run_cache)
        silence = make_silence_pcm(chunk.pause_after_ms)
        pcm_frames.append(pcm)
        pcm_frames.append(silence)
        para_actual_sec[chunk.paragraph_index] = para_actual_sec.get(chunk.paragraph_index, 0.0) + (
            (len(pcm) + len(silence)) / bytes_per_sec
        )
        if i % 20 == 0 or i == len(chunks):
            print(f"  progress: {i}/{len(chunks)} chunks ({i/len(chunks)*100:.1f}%)")

    with wave.open(str(tmp_wav), "wb") as wf:
        wf.setnchannels(CHANNELS)
        wf.setsampwidth(SAMPLE_WIDTH_BYTES)
        wf.setframerate(SAMPLE_RATE_HZ)
        for frame in pcm_frames:
            wf.writeframes(frame)

    if args.mp3:
        mp3_out = args.output.with_suffix(".mp3")
        print(f"Encoding MP3 ({args.bitrate}, mono {SAMPLE_RATE_HZ} Hz, loudnorm) -> {mp3_out}")
        encode_mp3(tmp_wav, mp3_out, bitrate=args.bitrate)
        tmp_wav.unlink(missing_ok=True)
        final_audio = mp3_out
    else:
        final_audio = tmp_wav

    actual_sec = probe_duration_sec(final_audio)
    est_sec = summary["estimatedDurationSec"]
    ratio = actual_sec / max(1.0, est_sec)
    size_mb = final_audio.stat().st_size / (1024 * 1024)
    print(f"=== Output Verification ===")
    print(f"  File:              {final_audio} ({size_mb:.2f} MB)")
    print(f"  Actual duration:   {actual_sec/60.0:.2f} min ({actual_sec:.1f} s)")
    print(f"  Ratio vs estimate: {ratio:.3f} (min required: {args.min_duration_ratio:.2f})")

    if ratio < args.min_duration_ratio:
        print(
            f"ERROR: Audio duration abnormally short ({actual_sec:.1f}s vs est {est_sec:.1f}s)!",
            file=sys.stderr,
        )
        return 1

    if size_mb >= 95.0:
        print(f"ERROR: Output file {size_mb:.2f} MB is dangerously close to GitHub 100 MB limit!", file=sys.stderr)
        return 1

    print("SUCCESS: Audio synthesized and verified cleanly.")
    return 0


if __name__ == "__main__":
    sys.exit(main())