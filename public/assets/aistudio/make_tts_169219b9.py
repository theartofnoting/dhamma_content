#!/usr/bin/env python3
"""Production-grade Google Cloud Text-to-Speech CLI for Vietnamese Dharma transcripts.

Architecture (v3 — Hybrid Multi-Voice + Anti-Loop Short-Chunk Pipeline):
- Pure Python standard library (zero external dependencies)
- Supports both plain transcripts and timestamped '[MM:SS] Speaker N:' transcripts
- Dedicated dual-voice synthesis for Chirp3-HD:
  * Vietnamese segments -> `vi-VN-Chirp3-HD-Charon` (rate 0.85, short <=750B plain chunks
    to eliminate AudioLM repetition loops & slurring)
  * Pali terms & chants -> `id-ID-Chirp3-HD-Charon` (rate 0.72, crisp '/r/' and '/d/',
    never slips back to Vietnamese 'zuka')
- Pure-Python PCM silence trimming (`array('h')`), 6ms micro-fades, and exact WAV silence
  gaps between paragraphs/sentences (avoids dense SSML <break> clutter in Chirp3-HD)
- Automatic anti-hallucination duration guard on every generative TTS response
- Deterministic per-segment disk cache (.tts_cache/) + atomic output writes
"""

from __future__ import annotations

import argparse
import array
import base64
import concurrent.futures
import hashlib
import html
import io
import json
import logging
import math
import os
import random
import re
import shutil
import sys
import time
import unicodedata
import urllib.error
import urllib.request
import wave
from dataclasses import dataclass
from pathlib import Path

TTS_ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize"
DEFAULT_VOICE = "vi-VN-Chirp3-HD-Charon"
DEFAULT_LANGUAGE = "vi-VN"
DEFAULT_PALI_VOICE = "id-ID-Chirp3-HD-Charon"
DEFAULT_PALI_LANG = "id-ID"
DEFAULT_RATE = 0.85
DEFAULT_PALI_RATE = 0.72
DEFAULT_PITCH = 0.0
DEFAULT_SAMPLE_RATE = 24000
DEFAULT_PAUSE_MS = 850
DEFAULT_SENTENCE_PAUSE_MS = 240
DEFAULT_INLINE_PAD_MS = 55
DEFAULT_MAX_BYTES = 750  # Short chunks keep Chirp3-HD AudioLM stable (no looping)
DEFAULT_LEGACY_MAX_BYTES = 4200
DEFAULT_WORKERS = 4
DEFAULT_TIMEOUT = 60
MAX_RETRIES = 4
RETRYABLE_HTTP_CODES = {429, 500, 502, 503, 504}
SKIP_EXTENSIONS = {".py", ".wav", ".mp3", ".tmp", ".json", ".md", ".sh", ".log", ".pyc"}

# Hyphenated native words that must NOT be sent to the Pali voice
NATIVE_HYPHENATED_WORDS = {
    "niết-bàn",
    "a-di-đà",
    "non-self",
    "non-stop",
    "self-enlightened",
    "wanting-to-move",
}

# Language-specific text normalization before Pali extraction
VIET_TEXT_REPLACEMENTS: list[tuple[str, str]] = [
    ("Pyit Taing Htaung", "Pít Taing Thoong"),
    ("v.v.", "vân vân"),
]

EN_TEXT_REPLACEMENTS: list[tuple[str, str]] = [
    ("shoo-tay", "shoo tay"),
    ("wanting-to-move", "wanting to move"),
]

# Short single Pali/Burmese words written in English phonetics that flow best
# inline inside English sentences instead of splitting into tiny 1-word clips
EN_INLINE_PALI_WORDS: dict[str, str] = {
    "sah-yah-daw's": "Sah yah daw's",
    "sayadaw's": "Sayadaw's",
    "sah-yah-daw": "Sah yah daw",
    "see-lah": "See lah",
    "sah-mah-dee": "Sah mah dee",
    "pahn-nyah": "Pahn nyah",
    "nib-bah-nah": "Nib bah nah",
    "dahm-mah": "Dahm mah",
    "kah-yah": "Kah yah",
    "vay-dah-nah": "Vay dah nah",
    "chit-tah": "Chit tah",
    "nee-mit-tah": "nee mit tah",
    "chahn-dah": "chahn dah",
}

# Ordered Pali phrases & terms -> (id-ID phonetic text, is_ssml)
# Longer / multi-word phrases MUST appear before individual single words.
PALI_PHRASE_ENTRIES: list[tuple[str, str, bool]] = [
    (
        "Vividhena aniccadi-akarena sankhare passatiti vipassana",
        '<speak>Vividhena <break time="140ms"/> anitcadi akarena, <break time="200ms"/> sankhare <break time="140ms"/> passatiti <break time="140ms"/> vipassana</speak>',
        True,
    ),
    (
        "Vi-vi-đê-na a-ních-cha-đi a-ca-rê-na săn-kha-rê pát-sa-ti-ti vi-pát-sa-na",
        '<speak>Vividhena <break time="140ms"/> anitcadi akarena, <break time="200ms"/> sankhare <break time="140ms"/> passatiti <break time="140ms"/> vipassana</speak>',
        True,
    ),
    (
        "Vee-vee-day-nah ah-nich-chah-dee ah-kah-ray-nah sahn-kah-ray pahs-sah-tee-tee vee-pahs-sah-nah",
        '<speak>Vividhena <break time="140ms"/> anitcadi akarena, <break time="200ms"/> sankhare <break time="140ms"/> passatiti <break time="140ms"/> vipassana</speak>',
        True,
    ),
    (
        "Namo Tassa Bhagavato Arahato Sammasambuddhassa",
        '<speak>Namo Tassa <break time="90ms"/> Bagavato <break time="90ms"/> Arahato <break time="90ms"/> Sammasambudassa</speak>',
        True,
    ),
    (
        "Na-mô Tát-sa Ba-ga-va-tô A-ra-ha-tô Săm-ma-săm-bút-đát-sa",
        '<speak>Namo Tassa <break time="90ms"/> Bagavato <break time="90ms"/> Arahato <break time="90ms"/> Sammasambudassa</speak>',
        True,
    ),
    (
        "Nah-moh Tahs-sah Bah-gah-vah-toh Ah-rah-hah-toh Sahm-mah-sahm-bood-dahs-sah",
        '<speak>Namo Tassa <break time="90ms"/> Bagavato <break time="90ms"/> Arahato <break time="90ms"/> Sammasambudassa</speak>',
        True,
    ),
    ("Aloke Pay Tayar", "Aloke Pe Taya", False),
    ("A-lô-kê Pê Ta-da", "Aloke Pe Taya", False),
    ("Ah-loh-kay Pay Tah-yah", "Aloke Pe Taya", False),
    ("Kayanupassana Satipatthana", "Kayanupassana Satipatana", False),
    ("Kah-yah-noo-pahs-sah-nah Sah-tee-paht-tah-nah", "Kayanupassana Satipatana", False),
    ("Vedananupassana Satipatthana", "Vedananupassana Satipatana", False),
    ("Vay-dah-nah-noo-pahs-sah-nah Sah-tee-paht-tah-nah", "Vedananupassana Satipatana", False),
    ("nama-rupa sankhara", "nama rupa sankhara", False),
    ("nah-mah roo-pah sahn-kah-rah", "nama rupa sankhara", False),
    ("Sayambhu Nana", "Sayambu Nyana", False),
    ("Sah-yahm-boo Nyah-nah", "Sayambu Nyana", False),
    ("Magga Nana", "Magga Nyana", False),
    ("Mahg-gah Nyah-nah", "Magga Nyana", False),
    ("Phala Nana", "Phala Nyana", False),
    ("Pah-lah Nyah-nah", "Phala Nyana", False),
    ("dukkha vedana", "dukkha vedana", False),
    ("dook-kah vay-dah-nah", "dukkha vedana", False),
    ("sukha vedana", "sukha vedana", False),
    ("soo-kah vay-dah-nah", "sukha vedana", False),
    ("nama-rupa", "nama rupa", False),
    ("nah-mah roo-pah", "nama rupa", False),
    ("tejo-dhatu", "tejo datu", False),
    ("tay-joh dah-too", "tejo datu", False),
    ("sukha-paduma", "sukha paduma", False),
    ("soo-kah pah-doo-mah", "sukha paduma", False),
    ("Sammasambuddhassa", "Sammasambudassa", False),
    ("Sahm-mah-sahm-bood-dahs-sah", "Sammasambudassa", False),
    ("Vedananupassana", "Vedananupassana", False),
    ("Vay-dah-nah-noo-pahs-sah-nah", "Vedananupassana", False),
    ("Dhammanupassana", "Damanupassana", False),
    ("Dahm-mah-noo-pahs-sah-nah", "Damanupassana", False),
    ("Cittanupassana", "Cittanupassana", False),
    ("Chit-tah-noo-pahs-sah-nah", "Cittanupassana", False),
    ("Kayanupassana", "Kayanupassana", False),
    ("Kah-yah-noo-pahs-sah-nah", "Kayanupassana", False),
    ("Satipatthana", "Satipatana", False),
    ("Sah-tee-paht-tah-nah", "Satipatana", False),
    ("Bhagavato", "Bagavato", False),
    ("Bah-gah-vah-toh", "Bagavato", False),
    ("Vipassana", "Vipassana", False),
    ("Vee-pahs-sah-nah", "Vipassana", False),
    ("puthujjana", "putujana", False),
    ("poo-tooj-jah-nah", "putujana", False),
    ("vicikiccha", "vicikitca", False),
    ("vee-chee-kich-chah", "vicikitca", False),
    ("nivarana", "nivarana", False),
    ("nee-vah-rah-nah", "nivarana", False),
    ("sankhara", "sankhara", False),
    ("sahn-kah-rah", "sankhara", False),
    ("sankhare", "sankhare", False),
    ("sahn-kah-ray", "sankhare", False),
    ("Samadhi", "Samadi", False),
    ("Sah-mah-dee", "Samadi", False),
    ("Nibbana", "Nibbana", False),
    ("Nib-bah-nah", "Nibbana", False),
    ("Arahato", "Arahato", False),
    ("Ah-rah-hah-toh", "Arahato", False),
    ("nimitta", "nimitta", False),
    ("nee-mit-tah", "nimitta", False),
    ("Dukkha", "dukkha", False),
    ("Dook-kah", "dukkha", False),
    ("Anicca", "anitca", False),
    ("Ah-nich-chah", "anitca", False),
    ("Anatta", "anatta", False),
    ("Ah-naht-tah", "anatta", False),
    ("Vedana", "vedana", False),
    ("Vay-dah-nah", "vedana", False),
    ("chanda", "canda", False),
    ("chahn-dah", "canda", False),
    ("Panna", "Panya", False),
    ("Pahn-nyah", "Panya", False),
    ("citta", "citta", False),
    ("Chit-tah", "citta", False),
    ("Sadhu", "Sadu", False),
    ("Sah-doo", "Sadu", False),
    ("Sila", "Sila", False),
    ("See-lah", "Sila", False),
    ("rupa", "rupa", False),
    ("roo-pah", "rupa", False),
    ("Kah-yah", "Kaya", False),
    ("Dahm-mah", "Dama", False),
    ("kahn-dah", "kanda", False),
    ("Sah-yah-daw", "Sayado", False),
]

# Hyphenated Vietnamese-Pali words fallback table
HYPHEN_PALI_MAP: dict[str, str] = {
    "a-lô-kê": "aloke",
    "ta-da": "taya",
    "na-mô": "namo",
    "tát-sa": "tassa",
    "ba-ga-va-tô": "bagavato",
    "a-ra-ha-tô": "arahato",
    "săm-ma-săm-bút-đát-sa": "sammasambudassa",
    "sa-dăm-bu": "sayambu",
    "nha-na": "nyana",
    "na-ma": "nama",
    "ru-pa": "rupa",
    "vi-pát-sa-na": "vipassana",
    "níp-ba-na": "nibbana",
    "si-la": "sila",
    "sa-ma-đi": "samadi",
    "păn-nha": "panya",
    "ni-mít-ta": "nimitta",
    "vi-vi-đê-na": "vividena",
    "a-ních-cha-đi": "anitcadi",
    "a-ca-rê-na": "akarena",
    "săn-kha-rê": "sankhare",
    "pát-sa-ti-ti": "passatiti",
    "săn-kha-ra": "sankhara",
    "a-ních-cha": "anitca",
    "đúc-kha": "dukkha",
    "a-nát-ta": "anatta",
    "sa-ti-pát-tha-na": "satipatana",
    "ca-da-nu-pát-sa-na": "kayanupassana",
    "vê-đa-na-nu-pát-sa-na": "vedananupassana",
    "vê-đa-na": "vedana",
    "chít-ta-nu-pát-sa-na": "cittanupassana",
    "đăm-ma-nu-pát-sa-na": "damanupassana",
    "tê-chô": "tejo",
    "đa-tu": "datu",
    "su-kha": "sukha",
    "chít-ta": "citta",
    "chăn-đa": "canda",
    "pu-thút-cha-na": "putujana",
    "vi-chi-kích-cha": "vicikitca",
    "ni-va-ra-na": "nivarana",
    "mắc-ga": "magga",
    "pha-la": "phala",
    "pa-đu-ma": "paduma",
    "sa-đu": "sadu",
}

logger = logging.getLogger("make_tts")


@dataclass(frozen=True)
class TTSConfig:
    api_key: str
    voice: str = DEFAULT_VOICE
    language_code: str = DEFAULT_LANGUAGE
    pali_voice: str = DEFAULT_PALI_VOICE
    pali_lang: str = DEFAULT_PALI_LANG
    speaking_rate: float = DEFAULT_RATE
    pali_rate: float = DEFAULT_PALI_RATE
    pitch: float = DEFAULT_PITCH
    sample_rate: int = DEFAULT_SAMPLE_RATE
    pause_ms: int = DEFAULT_PAUSE_MS
    sentence_pause_ms: int = DEFAULT_SENTENCE_PAUSE_MS
    inline_pad_ms: int = DEFAULT_INLINE_PAD_MS
    max_bytes: int = DEFAULT_MAX_BYTES
    workers: int = DEFAULT_WORKERS
    keep_cache: bool = False
    force: bool = False
    dry_run: bool = False
    sample_chars: int = 0


@dataclass(frozen=True)
class SpeechSegment:
    kind: str  # "vi" or "pali"
    text: str
    is_ssml: bool
    pause_after_ms: int


@dataclass(frozen=True)
class SegmentAudit:
    dur_sec: float
    peak_amp: int
    rms_amp: int
    max_gap_sec: float
    passed: bool
    reason: str = "OK"


def load_dotenv(paths: list[Path]) -> None:
    """Load KEY=VALUE pairs from .env files without overriding existing env vars."""
    for path in paths:
        if not path.is_file():
            continue
        try:
            for raw_line in path.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                if key and key not in os.environ:
                    os.environ[key] = value
        except OSError as exc:
            logger.warning("Không thể đọc file %s: %s", path, exc)


def _strip_vn_tones(text: str) -> str:
    """Fallback transliteration for unseen hyphenated Pali words."""
    s = text.replace("đ", "d").replace("Đ", "D")
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = unicodedata.normalize("NFC", s).lower()
    s = s.replace("nh", "ny")
    s = re.sub(r"\bch", "c", s)
    s = re.sub(r"\bd", "y", s)
    s = re.sub(r"\bc(?=[aou])", "k", s)
    return s.replace("-", "")


def clean_text(raw: str, language_code: str = DEFAULT_LANGUAGE) -> str:
    """Normalize plain or timestamped transcripts while preserving paragraph breaks."""
    cleaned_lines: list[str] = []
    for raw_line in raw.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        # Strip markdown file headers from exported transcripts
        if line.startswith("# "):
            continue
        # Strip 'Title (Vietnamese/English): ' prefix if present
        line = re.sub(r"^Title\s*\([^)]+\)\s*:\s*", "", line)
        # Strip '[00:00] Speaker 1: ' transcript prefixes
        line = re.sub(r"^\[\d{1,2}:\d{2}(?::\d{2})?\]\s*Speaker\s+\d+\s*:\s*", "", line)
        if not line:
            continue
        if cleaned_lines and not re.search(r'[.!?…]["”\')]?$', cleaned_lines[-1]):
            cleaned_lines[-1] = f"{cleaned_lines[-1]} {line}"
        else:
            cleaned_lines.append(line)

    text = "\n".join(cleaned_lines)
    replacements = (
        VIET_TEXT_REPLACEMENTS
        if language_code.lower().startswith("vi")
        else EN_TEXT_REPLACEMENTS
    )
    for src, dst in replacements:
        text = text.replace(src, dst)
    text = text.replace("—", ", ").replace("–", ", ")
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    return text.strip()


def _utf8_len(text: str) -> int:
    return len(text.encode("utf-8"))


def _build_pali_matcher() -> tuple[re.Pattern[str], dict[str, tuple[str, bool]]]:
    lookup: dict[str, tuple[str, bool]] = {}
    patterns: list[str] = [
        # Match repeated Pali Sadhu chants before single Sadhu
        r"(?<!\w)(?:Sadhu|Sa-đu|Sah-doo)(?:\s*,\s*(?:Sadhu|Sa-đu|Sah-doo)){1,}(?!\w)",
        # Match possessive Sayadaw's before bare Sayadaw
        r"(?<!\w)(?:Sah-yah-daw|Sayadaw)'s(?!\w)",
    ]

    for src, dst, is_ssml in PALI_PHRASE_ENTRIES:
        lookup[src.lower()] = (dst, is_ssml)
        patterns.append(rf"(?<!\w){re.escape(src)}(?!\w)")

    # Match any remaining hyphenated Pali words
    patterns.append(r"\b\w+(?:-\w+)+\b")

    combined = re.compile("|".join(patterns), flags=re.IGNORECASE)
    return combined, lookup


_PALI_REGEX, _PALI_LOOKUP = _build_pali_matcher()


def _resolve_pali_match(matched: str, language_code: str = DEFAULT_LANGUAGE) -> tuple[bool, str, bool]:
    """Return (is_pali, replacement_text, is_ssml)."""
    lower = matched.lower()
    if lower in NATIVE_HYPHENATED_WORDS:
        kept = matched if "-" in matched and lower.startswith(("non-", "self-")) else matched.replace("-", " ")
        return False, kept, False

    if language_code.lower().startswith("en") and lower in EN_INLINE_PALI_WORDS:
        return False, EN_INLINE_PALI_WORDS[lower], False

    if lower in _PALI_LOOKUP:
        dst, is_ssml = _PALI_LOOKUP[lower]
        return True, dst, is_ssml

    # Repeated Sadhu / Sa-đu / Sah-doo chant
    if re.fullmatch(r"(?:sadhu|sa-đu|sah-doo)(?:\s*,\s*(?:sadhu|sa-đu|sah-doo))+", lower):
        parts = [p.strip() for p in matched.split(",")]
        breaks = ' <break time="140ms"/> '.join("Sadu" for _ in parts)
        return True, f"<speak>{breaks}</speak>", True

    # Hyphenated Vietnamese-Pali term
    if lower in HYPHEN_PALI_MAP:
        return True, HYPHEN_PALI_MAP[lower], False

    return True, _strip_vn_tones(matched), False


def _clean_vi_fragment(text: str, is_sentence_end: bool) -> str:
    """Clean leftover parentheses, quotes, and punctuation around extracted Pali terms."""
    s = re.sub(r"\(\s*\)", "", text)
    s = re.sub(r"\(\s*$", "", s)
    s = re.sub(r"^\s*\)+", "", s)
    # Remove unmatched opening/closing parentheses inside fragment
    if s.count(")") > s.count("("):
        s = re.sub(r"\)(?=[^(]*$)", "", s, count=s.count(")") - s.count("("))
    if s.count("(") > s.count(")"):
        s = re.sub(r"\(", "", s, count=s.count("(") - s.count(")"))
    # Remove unmatched single/double quotes left behind after extracting a quoted Pali term
    if s.count("'") % 2 == 1:
        s = re.sub(r"^\s*'\s*|\s*'\s*(?=[,;:.!?]*$)", "", s, count=1)
    if s.count('"') % 2 == 1:
        s = re.sub(r'^\s*"\s*|\s*"\s*(?=[,;:.!?]*$)', "", s, count=1)
    s = re.sub(r"^\s*[,;:]\s*", "", s)
    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    if not re.search(r"\w", s):
        return ""
    if not is_sentence_end and not re.search(r"[,.;:!?…'\"]$", s):
        # Trailing comma prevents Chirp3-HD from dropping to full-stop intonation mid-sentence
        s = f"{s},"
    return s


def _split_sentence_segments(
    sentence: str,
    use_hybrid: bool,
    inline_pad_ms: int,
    after_pause_ms: int,
    language_code: str = DEFAULT_LANGUAGE,
) -> list[SpeechSegment]:
    """Split a sentence into primary-language and Pali segments."""
    if not use_hybrid:
        plain = re.sub(r"(?<=\w)-(?=\w)", " ", sentence)
        return [SpeechSegment(kind="vi", text=plain, is_ssml=False, pause_after_ms=after_pause_ms)]

    raw_parts: list[tuple[str, str, bool]] = []  # (kind, content, is_ssml)
    pos = 0
    for m in _PALI_REGEX.finditer(sentence):
        if m.start() > pos:
            raw_parts.append(("vi", sentence[pos : m.start()], False))
        matched = m.group(0)
        is_pali, resolved, is_ssml = _resolve_pali_match(matched, language_code=language_code)
        raw_parts.append(("pali" if is_pali else "vi", resolved, is_ssml))
        pos = m.end()
    if pos < len(sentence):
        raw_parts.append(("vi", sentence[pos:], False))

    # Merge adjacent 'vi' parts and adjacent 'pali' parts separated only by whitespace/parens
    merged: list[tuple[str, str, bool]] = []
    for kind, content, is_ssml in raw_parts:
        if kind == "vi" and merged and merged[-1][0] == "vi":
            prev = merged.pop()[1]
            merged.append(("vi", prev + content, False))
        elif (
            kind == "pali"
            and len(merged) >= 2
            and merged[-1][0] == "vi"
            and merged[-1][1].strip() in {"", "-", "—"}
            and merged[-2][0] == "pali"
            and not merged[-2][2]
            and not is_ssml
        ):
            merged.pop()
            prev_pali = merged.pop()[1]
            merged.append(("pali", f"{prev_pali} {content}", False))
        else:
            merged.append((kind, content, is_ssml))

    segments: list[SpeechSegment] = []
    for idx, (kind, content, is_ssml) in enumerate(merged):
        is_last = idx == len(merged) - 1
        if kind == "vi":
            cleaned = _clean_vi_fragment(content, is_sentence_end=is_last)
            if not cleaned:
                continue
            segments.append(
                SpeechSegment(
                    kind="vi",
                    text=cleaned,
                    is_ssml=False,
                    pause_after_ms=after_pause_ms if is_last else inline_pad_ms,
                )
            )
        else:
            # Check if trailing punctuation follows in remaining non-word-only fragments
            segments.append(
                SpeechSegment(
                    kind="pali",
                    text=content,
                    is_ssml=is_ssml,
                    pause_after_ms=after_pause_ms if is_last else inline_pad_ms,
                )
            )

    if segments and segments[-1].pause_after_ms != after_pause_ms:
        last = segments[-1]
        segments[-1] = SpeechSegment(
            kind=last.kind,
            text=last.text,
            is_ssml=last.is_ssml,
            pause_after_ms=after_pause_ms,
        )
    return segments


def _split_long_vi_text(text: str, max_bytes: int) -> list[str]:
    if _utf8_len(text) <= max_bytes:
        return [text]
    parts = re.split(r"(?<=[,;:])\s+", text)
    packed: list[str] = []
    current = ""
    for part in parts:
        if _utf8_len(part) > max_bytes:
            if current:
                packed.append(current)
                current = ""
            words = part.split()
            w_cur = ""
            for w in words:
                cand = f"{w_cur} {w}".strip() if w_cur else w
                if _utf8_len(cand) <= max_bytes:
                    w_cur = cand
                else:
                    if w_cur:
                        packed.append(w_cur)
                    w_cur = w
            if w_cur:
                packed.append(w_cur)
            continue
        cand = f"{current} {part}".strip() if current else part
        if _utf8_len(cand) <= max_bytes:
            current = cand
        else:
            if current:
                packed.append(current)
            current = part
    if current:
        packed.append(current)
    return packed


def build_segments(text: str, cfg: TTSConfig) -> list[SpeechSegment]:
    """Build ordered short speech segments (Vietnamese packed <= max_bytes, Pali discrete)."""
    use_hybrid = bool(cfg.pali_voice and cfg.pali_voice.lower() != "off")
    raw_segments: list[SpeechSegment] = []

    paragraphs = [p.strip() for p in text.split("\n") if p.strip()]
    for p_idx, para in enumerate(paragraphs):
        is_last_para = p_idx == len(paragraphs) - 1
        sentences = [s.strip() for s in re.split(r"(?<=[.!?…])\s+", para) if s.strip()]
        for s_idx, sentence in enumerate(sentences):
            is_last_sent = s_idx == len(sentences) - 1
            after_ms = 0 if (is_last_para and is_last_sent) else (
                cfg.pause_ms if is_last_sent else cfg.sentence_pause_ms
            )
            raw_segments.extend(
                _split_sentence_segments(
                    sentence,
                    use_hybrid=use_hybrid,
                    inline_pad_ms=cfg.inline_pad_ms,
                    after_pause_ms=after_ms,
                    language_code=cfg.language_code,
                )
            )

    # Pack consecutive short 'vi' segments up to max_bytes ONLY when pause between them
    # is <= sentence_pause_ms (never cross paragraph boundaries)
    packed: list[SpeechSegment] = []
    for seg in raw_segments:
        if seg.kind == "vi" and _utf8_len(seg.text) > cfg.max_bytes:
            sub_texts = _split_long_vi_text(seg.text, cfg.max_bytes)
            for i, st in enumerate(sub_texts):
                p_ms = seg.pause_after_ms if i == len(sub_texts) - 1 else 60
                packed.append(SpeechSegment(kind="vi", text=st, is_ssml=False, pause_after_ms=p_ms))
            continue

        if (
            seg.kind == "vi"
            and packed
            and packed[-1].kind == "vi"
            and packed[-1].pause_after_ms <= cfg.sentence_pause_ms
        ):
            candidate = f"{packed[-1].text} {seg.text}"
            if _utf8_len(candidate) <= cfg.max_bytes:
                packed[-1] = SpeechSegment(
                    kind="vi",
                    text=candidate,
                    is_ssml=False,
                    pause_after_ms=seg.pause_after_ms,
                )
                continue
        packed.append(seg)

    return packed


def trim_and_fade_pcm(
    wav_bytes: bytes,
    threshold: int = 160,
    keep_pad_ms: int = 35,
    fade_ms: int = 6,
) -> tuple[bytes, tuple[int, int, int]]:
    """Trim excess TTS silence and apply micro-fade to prevent boundary clicks."""
    with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
        params = (wf.getnchannels(), wf.getsampwidth(), wf.getframerate())
        raw_pcm = wf.readframes(wf.getnframes())

    channels, sampwidth, framerate = params
    if sampwidth != 2 or channels != 1 or not raw_pcm:
        return raw_pcm, params

    samples = array.array("h")
    samples.frombytes(raw_pcm)
    n = len(samples)

    first = 0
    while first < n and abs(samples[first]) <= threshold:
        first += 1
    last = n - 1
    while last >= first and abs(samples[last]) <= threshold:
        last -= 1

    if first > last:
        return b"", params

    pad_samples = int(framerate * keep_pad_ms / 1000)
    start = max(0, first - pad_samples)
    end = min(n, last + pad_samples + 1)
    trimmed = samples[start:end]

    fade_samples = min(len(trimmed) // 2, int(framerate * fade_ms / 1000))
    for i in range(fade_samples):
        scale = i / fade_samples
        trimmed[i] = int(trimmed[i] * scale)
        trimmed[-(i + 1)] = int(trimmed[-(i + 1)] * scale)

    return trimmed.tobytes(), params


def segment_cache_path(cache_dir: Path, seg: SpeechSegment, cfg: TTSConfig) -> Path:
    voice = cfg.pali_voice if seg.kind == "pali" else cfg.voice
    lang = cfg.pali_lang if seg.kind == "pali" else cfg.language_code
    rate = cfg.pali_rate if seg.kind == "pali" else cfg.speaking_rate
    sig_input = "|".join(
        [
            "v3",
            seg.kind,
            voice,
            lang,
            f"{rate:.4f}",
            f"{cfg.pitch:.2f}",
            str(cfg.sample_rate),
            "ssml" if seg.is_ssml else "text",
            seg.text,
        ]
    ).encode("utf-8")
    digest = hashlib.sha256(sig_input).hexdigest()[:16]
    return cache_dir / f"seg_{seg.kind}_{digest}.wav"


def validate_wav_file(path: Path) -> bool:
    if not path.is_file() or path.stat().st_size < 44:
        return False
    try:
        with wave.open(str(path), "rb") as wf:
            return wf.getnframes() > 0 and wf.getframerate() > 0
    except (wave.Error, EOFError, OSError):
        return False


def _ssml_break_seconds(text: str) -> float:
    total_ms = 0
    for val in re.findall(r'<break\s+time="(\d+)ms"\s*/>', text):
        total_ms += int(val)
    return total_ms / 1000.0


def audit_segment_wav(wav_bytes: bytes, seg: SpeechSegment, cfg: TTSConfig) -> SegmentAudit:
    """Strictly verify WAV structure, loudness, silence gaps, and anti-looping duration."""
    pcm, params = trim_and_fade_pcm(wav_bytes)
    channels, sampwidth, framerate = params
    if channels != 1 or sampwidth != 2 or framerate != cfg.sample_rate:
        return SegmentAudit(
            dur_sec=0.0,
            peak_amp=0,
            rms_amp=0,
            max_gap_sec=0.0,
            passed=False,
            reason=f"sai thông số WAV {params} != (1, 2, {cfg.sample_rate})",
        )
    if not pcm:
        return SegmentAudit(0.0, 0, 0, 0.0, False, "audio rỗng sau khi cắt khoảng lặng")

    samples = array.array("h")
    samples.frombytes(pcm)
    n = len(samples)
    dur_sec = n / framerate
    if dur_sec < 0.12:
        return SegmentAudit(dur_sec, 0, 0, 0.0, False, f"thời lượng quá ngắn ({dur_sec:.2f}s)")

    peak_amp = max(abs(s) for s in samples)
    rms_amp = int(math.sqrt(sum(s * s for s in samples) / n))
    if peak_amp < 500 or rms_amp < 80:
        return SegmentAudit(
            dur_sec, peak_amp, rms_amp, 0.0, False, f"âm lượng quá nhỏ (peak={peak_amp}, rms={rms_amp})"
        )

    # Check longest internal dead silence inside trimmed speech (50ms blocks)
    block = max(1, int(framerate * 0.05))
    silent_blocks = 0
    max_silent_blocks = 0
    for i in range(0, n, block):
        chunk = samples[i : i + block]
        if max(abs(s) for s in chunk) <= 120:
            silent_blocks += 1
            if silent_blocks > max_silent_blocks:
                max_silent_blocks = silent_blocks
        else:
            silent_blocks = 0
    max_gap_sec = max_silent_blocks * 0.05
    if max_gap_sec > 2.5:
        return SegmentAudit(
            dur_sec, peak_amp, rms_amp, max_gap_sec, False, f"có khoảng ngắt im lặng bất thường ({max_gap_sec:.2f}s)"
        )

    rate = cfg.pali_rate if seg.kind == "pali" else cfg.speaking_rate
    plain_len = len(re.sub(r"<[^>]+>", " ", seg.text).strip())
    break_sec = _ssml_break_seconds(seg.text) if seg.is_ssml else 0.0
    max_sane_sec = max(8.0, break_sec + (plain_len / max(rate, 0.5)) * 0.18 + 3.0)
    if dur_sec > max_sane_sec:
        return SegmentAudit(
            dur_sec,
            peak_amp,
            rms_amp,
            max_gap_sec,
            False,
            f"nghi lặp AudioLM ({dur_sec:.1f}s > {max_sane_sec:.1f}s cho {plain_len} ký tự)",
        )
    if plain_len >= 40 and dur_sec < plain_len * 0.028:
        return SegmentAudit(
            dur_sec,
            peak_amp,
            rms_amp,
            max_gap_sec,
            False,
            f"nghi đọc thiếu chữ ({dur_sec:.1f}s quá ngắn cho {plain_len} ký tự)",
        )

    return SegmentAudit(dur_sec, peak_amp, rms_amp, max_gap_sec, True, "OK")


def synthesize_segment(seg: SpeechSegment, cfg: TTSConfig) -> tuple[bytes, SegmentAudit]:
    """Call Google Cloud TTS REST API with strict per-chunk verification and retries."""
    voice = cfg.pali_voice if seg.kind == "pali" else cfg.voice
    lang = cfg.pali_lang if seg.kind == "pali" else cfg.language_code
    rate = cfg.pali_rate if seg.kind == "pali" else cfg.speaking_rate

    input_obj = {"ssml": seg.text} if seg.is_ssml else {"text": seg.text}
    audio_config: dict[str, object] = {
        "audioEncoding": "LINEAR16",
        "speakingRate": rate,
        "sampleRateHertz": cfg.sample_rate,
    }
    if cfg.pitch != 0.0 and "Chirp3-HD" not in voice:
        audio_config["pitch"] = cfg.pitch

    payload = {
        "input": input_obj,
        "voice": {"languageCode": lang, "name": voice},
        "audioConfig": audio_config,
    }
    data = json.dumps(payload).encode("utf-8")
    headers = {
        "Content-Type": "application/json; charset=utf-8",
        "X-Goog-Api-Key": cfg.api_key,
    }

    last_reason = "không rõ"
    for attempt in range(MAX_RETRIES):
        req = urllib.request.Request(TTS_ENDPOINT, data=data, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=DEFAULT_TIMEOUT) as resp:
                result = json.loads(resp.read().decode("utf-8"))
                audio_b64 = result.get("audioContent")
                if not audio_b64:
                    raise RuntimeError("API trả về kết quả không có audioContent.")
                wav_bytes = base64.b64decode(audio_b64)
                audit = audit_segment_wav(wav_bytes, seg, cfg)
                if not audit.passed:
                    last_reason = audit.reason
                    if attempt < MAX_RETRIES - 1:
                        logger.warning(
                            "Chunk chưa đạt kiểm tra (%s), thử lại %d/%d...",
                            audit.reason,
                            attempt + 1,
                            MAX_RETRIES,
                        )
                        time.sleep(1.0 + attempt)
                        continue
                    raise RuntimeError(f"Chunk không đạt kiểm tra sau {MAX_RETRIES} lần thử: {audit.reason}")
                return wav_bytes, audit
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            if exc.code in RETRYABLE_HTTP_CODES and attempt < MAX_RETRIES - 1:
                delay = (2**attempt) + random.uniform(0.1, 0.6)
                logger.warning("HTTP %d (thử lại %d/%d sau %.1fs)...", exc.code, attempt + 1, MAX_RETRIES, delay)
                time.sleep(delay)
                continue
            raise RuntimeError(f"Google TTS HTTP {exc.code}: {err_body}") from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            if attempt < MAX_RETRIES - 1:
                delay = (2**attempt) + random.uniform(0.1, 0.6)
                logger.warning("Lỗi kết nối (%s), thử lại %d/%d sau %.1fs...", exc, attempt + 1, MAX_RETRIES, delay)
                time.sleep(delay)
                continue
            raise RuntimeError(f"Lỗi mạng sau {MAX_RETRIES} lần thử: {exc}") from exc

    raise RuntimeError(f"Không thể tổng hợp audio sau tối đa số lần thử: {last_reason}")


def merge_segments_atomic(
    seg_items: list[tuple[Path, SpeechSegment]],
    output_path: Path,
) -> tuple[float, int]:
    """Trim silence per clip, insert exact silence gaps, and write atomic WAV."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = output_path.with_suffix(output_path.suffix + ".tmp")

    expected_params: tuple[int, int, int] | None = None
    total_frames = 0
    framerate = 0

    try:
        with wave.open(str(tmp_path), "wb") as out_wf:
            for idx, (cpath, seg) in enumerate(seg_items, 1):
                wav_bytes = cpath.read_bytes()
                pcm, params = trim_and_fade_pcm(wav_bytes)
                if expected_params is None:
                    expected_params = params
                    framerate = params[2]
                    out_wf.setnchannels(params[0])
                    out_wf.setsampwidth(params[1])
                    out_wf.setframerate(params[2])
                elif params != expected_params:
                    raise RuntimeError(
                        f"Segment {idx} có thông số WAV không khớp: {params} != {expected_params}"
                    )

                if pcm:
                    out_wf.writeframes(pcm)
                    total_frames += len(pcm) // (params[0] * params[1])

                if seg.pause_after_ms > 0:
                    silence_frames = int(framerate * seg.pause_after_ms / 1000)
                    out_wf.writeframes(b"\x00" * (silence_frames * params[0] * params[1]))
                    total_frames += silence_frames

        os.replace(tmp_path, output_path)
    except Exception:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        raise

    duration_sec = total_frames / framerate if framerate else 0.0
    return duration_sec, output_path.stat().st_size


def take_sample_text(text: str, max_chars: int) -> str:
    if max_chars <= 0 or len(text) <= max_chars:
        return text
    selected: list[str] = []
    total = 0
    for para in text.split("\n"):
        para = para.strip()
        if not para:
            continue
        if selected and total + len(para) + 1 > max_chars:
            break
        selected.append(para)
        total += len(para) + 1
    return "\n".join(selected)


def process_file(input_path: Path, output_path: Path, cfg: TTSConfig) -> None:
    start_time = time.monotonic()
    raw_text = input_path.read_text(encoding="utf-8")
    cleaned = clean_text(raw_text, language_code=cfg.language_code)
    if cfg.sample_chars > 0:
        cleaned = take_sample_text(cleaned, cfg.sample_chars)

    segments = build_segments(cleaned, cfg)
    if not segments:
        raise ValueError(f"File rỗng sau khi chuẩn hóa: {input_path}")

    vi_count = sum(1 for s in segments if s.kind == "vi")
    pali_count = sum(1 for s in segments if s.kind == "pali")
    max_seg_bytes = max(_utf8_len(s.text) for s in segments)
    logger.info(
        "File: %s | vi=%s (%d segs) | pali=%s (%d segs) | max=%dB | output=%s",
        input_path.name,
        cfg.voice,
        vi_count,
        cfg.pali_voice,
        pali_count,
        max_seg_bytes,
        output_path.name,
    )

    if cfg.dry_run:
        for idx, seg in enumerate(segments, 1):
            logger.info(
                "  [%03d/%03d %s pad=%dms] %s",
                idx,
                len(segments),
                seg.kind,
                seg.pause_after_ms,
                seg.text,
            )
        return

    if output_path.exists() and not cfg.force:
        logger.info("Bỏ qua (đã tồn tại, dùng --force để ghi đè): %s", output_path)
        return

    cache_dir = output_path.parent / ".tts_cache" / output_path.stem
    cache_dir.mkdir(parents=True, exist_ok=True)

    seg_paths = [
        segment_cache_path(cache_dir, seg, cfg)
        for seg in segments
    ]

    # Deduplicate identical segments (e.g., repeated Pali terms) in this run using key
    unique_jobs: dict[Path, tuple[int, SpeechSegment]] = {}
    for idx, (seg, cpath) in enumerate(zip(segments, seg_paths), 1):
        if cpath not in unique_jobs:
            unique_jobs[cpath] = (idx, seg)

    def _run_one(cpath: Path, idx: int, seg: SpeechSegment) -> bool:
        if validate_wav_file(cpath):
            cached_audit = audit_segment_wav(cpath.read_bytes(), seg, cfg)
            if cached_audit.passed:
                logger.info(
                    "[%d/%d %s] CACHE PASS | dur=%.2fs peak=%d rms=%d gap=%.2fs",
                    idx,
                    len(segments),
                    seg.kind,
                    cached_audit.dur_sec,
                    cached_audit.peak_amp,
                    cached_audit.rms_amp,
                    cached_audit.max_gap_sec,
                )
                return True
            logger.warning("[%d/%d %s] Cache lỗi (%s), tạo lại...", idx, len(segments), seg.kind, cached_audit.reason)
            cpath.unlink(missing_ok=True)

        wav_bytes, audit = synthesize_segment(seg, cfg)
        tmp_cpath = cpath.with_suffix(".wav.tmp")
        tmp_cpath.write_bytes(wav_bytes)
        os.replace(tmp_cpath, cpath)
        logger.info(
            "[%d/%d %s] PASS | dur=%.2fs peak=%d rms=%d gap=%.2fs | %s",
            idx,
            len(segments),
            seg.kind,
            audit.dur_sec,
            audit.peak_amp,
            audit.rms_amp,
            audit.max_gap_sec,
            seg.text[:55],
        )
        return False

    workers = max(1, min(cfg.workers, len(unique_jobs)))
    cached_count = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        future_map = {
            pool.submit(_run_one, cpath, idx, seg): cpath
            for cpath, (idx, seg) in unique_jobs.items()
        }
        for future in concurrent.futures.as_completed(future_map):
            if future.result():
                cached_count += 1

    # Pre-merge verification pass across all segments in playback order
    audits = [audit_segment_wav(cpath.read_bytes(), seg, cfg) for cpath, seg in zip(seg_paths, segments)]
    failed = [(i + 1, a.reason) for i, a in enumerate(audits) if not a.passed]
    if failed:
        raise RuntimeError(f"Kiểm tra trước khi ghép thất bại tại {len(failed)} chunk: {failed[:5]}")
    max_gap_overall = max(a.max_gap_sec for a in audits)
    min_peak_overall = min(a.peak_amp for a in audits)
    logger.info(
        "KIỂM TRA TOÀN BỘ %d/%d CHUNK ĐẠT CHUẨN (min_peak=%d, max_gap=%.2fs). Bắt đầu ghép WAV...",
        len(audits),
        len(segments),
        min_peak_overall,
        max_gap_overall,
    )

    duration_sec, size_bytes = merge_segments_atomic(list(zip(seg_paths, segments)), output_path)
    elapsed = time.monotonic() - start_time
    mins, secs = divmod(duration_sec, 60)
    logger.info(
        "HOÀN TẤT: %s | Thời lượng: %dm %.1fs | Dung lượng: %.2f MB | Cache hit: %d/%d | Xử lý trong %.1fs",
        output_path,
        int(mins),
        secs,
        size_bytes / (1024 * 1024),
        cached_count,
        len(unique_jobs),
        elapsed,
    )

    if not cfg.keep_cache:
        shutil.rmtree(cache_dir, ignore_errors=True)
        parent_cache = cache_dir.parent
        try:
            if parent_cache.exists() and not any(parent_cache.iterdir()):
                parent_cache.rmdir()
        except OSError:
            pass


def discover_inputs(targets: list[str]) -> list[Path]:
    files: list[Path] = []
    for target in targets:
        path = Path(target).expanduser().resolve()
        if path.is_file():
            files.append(path)
        elif path.is_dir():
            seen_stems: dict[str, Path] = {}
            for child in sorted(path.iterdir()):
                if not child.is_file() or child.name.startswith("."):
                    continue
                if child.suffix.lower() in SKIP_EXTENSIONS:
                    continue
                stem_key = child.stem if child.suffix.lower() == ".txt" else child.name
                # Prefer .txt golden transcript over extensionless version if both exist
                if stem_key not in seen_stems or child.suffix.lower() == ".txt":
                    seen_stems[stem_key] = child
            files.extend(seen_stems.values())
        else:
            raise FileNotFoundError(f"Không tìm thấy đường dẫn: {target}")
    return files


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Chuyển văn bản dài sang audio WAV bằng Google Cloud TTS."
    )
    parser.add_argument(
        "inputs",
        nargs="+",
        help="File văn bản hoặc thư mục chứa các file cần chuyển đổi.",
    )
    parser.add_argument("-o", "--output", help="Đường dẫn file .wav đầu ra.")
    parser.add_argument("--voice", default=DEFAULT_VOICE, help=f"Giọng tiếng Việt (mặc định: {DEFAULT_VOICE}).")
    parser.add_argument("--language", default=DEFAULT_LANGUAGE, help=f"Mã ngôn ngữ chính (mặc định: {DEFAULT_LANGUAGE}).")
    parser.add_argument(
        "--pali-voice",
        default=None,
        help=f"Giọng đọc riêng các cụm Pāli (mặc định: {DEFAULT_PALI_VOICE} khi dùng Chirp3-HD, 'off' để tắt).",
    )
    parser.add_argument("--pali-lang", default=DEFAULT_PALI_LANG, help=f"Mã ngôn ngữ Pāli (mặc định: {DEFAULT_PALI_LANG}).")
    parser.add_argument("--rate", type=float, default=DEFAULT_RATE, help=f"Tốc độ tiếng Việt (mặc định: {DEFAULT_RATE}).")
    parser.add_argument("--pali-rate", type=float, default=DEFAULT_PALI_RATE, help=f"Tốc độ đọc Pāli (mặc định: {DEFAULT_PALI_RATE}).")
    parser.add_argument("--pitch", type=float, default=DEFAULT_PITCH, help="Cao độ giọng (không dùng cho Chirp3-HD).")
    parser.add_argument("--sample-rate", type=int, default=DEFAULT_SAMPLE_RATE, help=f"Sample rate Hz (mặc định: {DEFAULT_SAMPLE_RATE}).")
    parser.add_argument("--pause-ms", type=int, default=DEFAULT_PAUSE_MS, help=f"Khoảng nghỉ giữa các đoạn ms (mặc định: {DEFAULT_PAUSE_MS}).")
    parser.add_argument("--sentence-pause-ms", type=int, default=DEFAULT_SENTENCE_PAUSE_MS, help=f"Khoảng nghỉ giữa câu ms (mặc định: {DEFAULT_SENTENCE_PAUSE_MS}).")
    parser.add_argument("--inline-pad-ms", type=int, default=DEFAULT_INLINE_PAD_MS, help=f"Khoảng đệm quanh từ Pāli ms (mặc định: {DEFAULT_INLINE_PAD_MS}).")
    parser.add_argument("--sample-chars", type=int, default=0, help="Chỉ tạo bản nghe thử N ký tự đầu.")
    parser.add_argument("--max-bytes", type=int, default=None, help="Giới hạn UTF-8 bytes mỗi đoạn.")
    parser.add_argument("--workers", type=int, default=DEFAULT_WORKERS, help=f"Số luồng API song song (mặc định: {DEFAULT_WORKERS}).")
    parser.add_argument("--keep-cache", action="store_true", help="Giữ lại .tts_cache sau khi ghép.")
    parser.add_argument("--force", action="store_true", help="Ghi đè file .wav đã tồn tại.")
    parser.add_argument("--dry-run", action="store_true", help="Kiểm tra tách đoạn mà không gọi API.")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(message)s",
        datefmt="%H:%M:%S",
    )
    args = parse_args(argv if argv is not None else sys.argv[1:])

    script_dir = Path(__file__).resolve().parent
    load_dotenv([Path.cwd() / ".env", script_dir / ".env"])

    api_key = os.environ.get("GCP_TTS_API_KEY", "").strip()
    if not args.dry_run and (not api_key or "DAN_API_KEY" in api_key):
        logger.error("Thiếu biến môi trường GCP_TTS_API_KEY trong .env hoặc environment.")
        return 1

    if not (0.25 <= args.rate <= 4.0) or not (0.25 <= args.pali_rate <= 4.0):
        logger.error("Giá trị --rate và --pali-rate phải nằm trong khoảng 0.25 đến 4.0.")
        return 1

    if args.pitch != 0.0 and "Chirp3-HD" in args.voice:
        logger.error("Giọng Chirp3-HD không hỗ trợ tham số --pitch.")
        return 1

    pali_voice = args.pali_voice
    if pali_voice is None:
        pali_voice = DEFAULT_PALI_VOICE if "Chirp3-HD" in args.voice else "off"

    max_bytes = args.max_bytes
    if max_bytes is None:
        max_bytes = DEFAULT_MAX_BYTES if "Chirp3-HD" in args.voice else DEFAULT_LEGACY_MAX_BYTES

    input_files = discover_inputs(args.inputs)
    if not input_files:
        logger.error("Không tìm thấy file văn bản nào để xử lý.")
        return 1

    if args.output and len(input_files) > 1:
        logger.error("Không thể dùng --output khi xử lý nhiều file cùng lúc.")
        return 1

    cfg = TTSConfig(
        api_key=api_key,
        voice=args.voice,
        language_code=args.language,
        pali_voice=pali_voice,
        pali_lang=args.pali_lang,
        speaking_rate=args.rate,
        pali_rate=args.pali_rate,
        pitch=args.pitch,
        sample_rate=args.sample_rate,
        pause_ms=args.pause_ms,
        sentence_pause_ms=args.sentence_pause_ms,
        inline_pad_ms=args.inline_pad_ms,
        max_bytes=max_bytes,
        workers=args.workers,
        keep_cache=args.keep_cache,
        force=args.force,
        dry_run=args.dry_run,
        sample_chars=args.sample_chars,
    )

    for input_path in input_files:
        if args.output:
            output_path = Path(args.output).expanduser().resolve()
        else:
            base_name = input_path.stem if input_path.suffix.lower() in {".txt"} else input_path.name
            output_path = input_path.parent / f"{base_name}.wav"
        process_file(input_path, output_path, cfg)

    return 0


if __name__ == "__main__":
    sys.exit(main())
