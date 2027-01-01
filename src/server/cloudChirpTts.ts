import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export type ChirpTargetLang = "eng" | "viet";

export const CHIRP_TTS_ENDPOINT =
  "https://texttospeech.googleapis.com/v1/text:synthesize";
export const CHIRP_VOICES_ENDPOINT =
  "https://texttospeech.googleapis.com/v1/voices";

/**
 * Default warm, calm Google Cloud WaveNet narrator voices:
 * - Vietnamese: vi-VN-Wavenet-A (female, rate 0.90, pitch -2.5 semitones) + SSML IPA for Pāli R-words.
 * - English: en-US-Wavenet-J (male, rate 0.92, pitch 0).
 */
export const DEFAULT_CHIRP_VOICES: Record<ChirpTargetLang, string> = {
  eng: "en-US-Wavenet-J",
  viet: "vi-VN-Wavenet-A",
};

export const ALTERNATIVE_STORYTELLING_VOICES: Record<ChirpTargetLang, string> = {
  eng: "en-US-Chirp3-HD-Charon",
  viet: "vi-VN-Chirp3-HD-Charon",
};

export const DEFAULT_SPEAKING_RATE: Record<ChirpTargetLang, number> = {
  eng: 0.92,
  viet: 0.9,
};

export const DEFAULT_PITCH: Record<ChirpTargetLang, number> = {
  eng: 0,
  viet: -2.5,
};

export const TARGET_SAMPLE_RATE = 24000;
export const TARGET_MP3_BITRATE = "64k";

export interface CustomPronunciationEntry {
  phrase: string;
  phoneticEncoding: "PHONETIC_ENCODING_IPA";
  pronunciation: string;
}

export interface VietPaliCsvEntry {
  word: string;
  reading: string;
  matchCase: boolean;
}

/**
 * Curated ASCII Pāli & Burmese loanword pronunciation map for Vietnamese Chirp 3: HD.
 * Covers non-diacritic Pāli terms that appear in Vietnamese transcripts (e.g. inside
 * parentheticals or inline explanations) where Vietnamese orthography would otherwise
 * misread Pāli 'c' as 'x'/'k', 'j' as 'gi'/'d', 'th' as 't', 'ph' as 'f', etc.
 *
 * Strictly excludes ordinary Vietnamese words.
 */
export const EXTRA_VIET_PALI_READINGS: Record<string, string> = {
  "ma-thi-seit": "ma thi xết",
  "bhavaṅga-citta": "ba văng ga chít ta",
  "paṭisandhi-citta": "pa ti săn đi chít ta",
  "cuti-citta": "chu ti chít ta",
  "hadaya-vatthu": "ha đa ya vát thu",
  "hadaya": "ha đa ya",
  "vatthu": "vát thu",
  "cetasika": "chê ta si ca",
  "citta": "chít ta",
  "cuti": "chu ti",
  "cakkhu": "chắc khu",
  "sacca": "sát cha",
  "uddhacca": "út đát cha",
  "kukkucca": "cúc cút cha",
  "uccheda": "út chê đa",
  "macchariya": "mát cha ri ya",
  "acinteyya": "a chin tây ya",
  "tejo": "tê giô",
  "javana": "gia va na",
  "somanassa": "sô ma nát sa",
  "domanassa": "đô ma nát sa",
  "sammuti": "săm mu ti",
  "paramattha": "pa ra mát tha",
  "nipphanna": "níp păn na",
  "ussada": "út sa đa",
  "niraya": "ni ra ya",
  "bhummaso": "bum ma sô",
  "rukkhaso": "rúc kha sô",
  "yakkha": "yắc kha",
  "peta": "pê ta",
  "deva": "đê va",
  "sugati": "su ga ti",
  "sukhita": "su khi ta",
  "dukkhita": "đúc khi ta",
  "satta": "sát ta",
  "satti": "sát ti",
  "sati": "sa ti",
  "sassata": "sát sa ta",
  "ahirika": "a hi ri ca",
  "anottappa": "a nót táp pa",
  "asesa": "a sê sa",
  "mutti": "mút ti",
  "gati": "ga ti",
  "kappa": "cáp pa",
  "loka": "lô ca",
  "mano": "ma nô",
  "middha": "mít đa",
  "rasa": "ra sa",
  "sota": "sô ta",
  "sahagata": "sa ha ga ta",
  "utuja": "u tu gia",
  "veneyya": "vê nây ya",
  "vikasantu": "vi ca săn tu",
  "vinassantu": "vi nát săn tu",
  "vipupphantu": "vi púp păn tu",
  "bhava": "ba va",
  "bhavagga": "ba vắc ga",
  "buddhavisaya": "bút đa vi sa ya",
  "arahato": "a ra ha tô",
  "arahatta": "a ra hát ta",
  "nirodha": "ni rô đa",
  "samudaya": "sa mu đa ya",
  "roruva": "rô ru va",
  "sakka": "sắc ca",
  "ajjhattika": "át giát ti ca",
  "adukkhamasukha": "a đúc kha ma su kha",
  "ananta": "a năn ta",
  "kilesa": "ci lê sa",
  "lobha": "lô ba",
  "dosa": "đô sa",
  "moha": "mô ha",
  "kamma": "căm ma",
  "khandha": "khăn đa",
  "dukkha": "đúc kha",
  "sukha": "su kha",
  "dhamma": "đăm ma",
  "magga": "mắc ga",
  "phala": "pa la",
  "anusaya": "a nu sa ya",
  "samatha": "sa ma tha",
  "anicca": "a nít cha",
  "kusala": "cu sa la",
  "akusala": "a cu sa la",
  "nimitta": "ni mít ta",
  "sayadaw": "xa ya đo",
  "yogi": "yô ghi",
  "theravada": "thê ra va đa",
  "abhidhamma": "a bi đăm ma",
  "avici": "a vi chi",
  "asurakaya": "a su ra ca ya",
  "nikubbetha": "ni cúp bê tha",
  "katthaci": "cát tha chi",
  "dukkhamiccheyya": "đúc kha mít chây ya",
  "adhicitta": "a đi chít ta",
  "adhimokkha": "a đi mốc kha",
  "anicce": "a nít chê",
  "asubha": "a su ba",
  "atta": "át ta",
  "atthi": "át thi",
  "bhavantu": "ba văn tu",
  "bhikkhave": "bích kha vê",
  "bhikkhuvagga": "bích khu vắc ga",
  "cakkavatti": "chắc ca vát ti",
  "cittan": "chít tăn",
  "cittanti": "chít tăn ti",
  "citte": "chít tê",
  "dhamme": "đăm mê",
  "dhammesu": "đăm mê su",
  "dukkhasahagata": "đúc kha sa ha ga ta",
  "esohamasmi": "ê sô ha mát mi",
  "nesohamasmi": "nê sô ha mát mi",
  "jetavana": "giê ta va na",
  "jetavane": "giê ta va nê",
  "khemino": "khê mi nô",
  "maggo": "mắc gô",
  "majjhima": "mát gi ma",
  "nvajja": "nờ vát gia",
  "panassa": "pa nát sa",
  "sabba": "sáp ba",
  "somanassasahagata": "sô ma nát sa sa ha ga ta",
  "sukhasahagata": "su kha sa ha ga ta",
  "sukhino": "su khi nô",
  "viharati": "vi ha ra ti",
  "vineyya": "vi nây ya",
  // Kanni / Mye-zin book Pāli & Burmese terms
  "cūḷāmaṇi": "chu la ma ni",
  "paṭibhāga": "pa ti ba ga",
  "ānāpānasati": "a na pa na sa ti",
  "ānāpānassati": "a na pa na sát ti",
  "nandavaṃsa": "năn đa văng sa",
  "sappāya": "sắp pa ya",
  "ādicca": "a đít cha",
  "buddhānussati": "bút đa nút sa ti",
  "dīpanī": "đi pa ni",
  "guṇa": "gu na",
  "sudhammā": "su đăm ma",
  "bhogavatī": "bô ga va ti",
  "mahācetiya": "ma ha chê ti ya",
  "ṭhapanā": "tha pa na",
  "gaṇanā": "ga na na",
  "phusanā": "phu sa na",
  "paṇḍukambala": "păn đu căm ba la",
  "paṇḍukambalasilā": "păn đu căm ba la si la",
  "ṭīkā": "ti ca",
  "saṃvega": "săm vê ga",
  "upaṭṭhāna": "u pát tha na",
  "upatthāna": "u pát tha na",
  "maṇḍala": "măn đa la",
  "buddhavaṃsa": "bút đa văng sa",
  "pāmojja": "pa mốt gia",
  "assāsa": "át sa sa",
  "passāsa": "pát sa sa",
  "pabhāvana": "pa ba va na",
  "pabhavana": "pa ba va na",
  "dhammacakkhu": "đăm ma chắc khu",
  "dassana": "đát sa na",
  "kanni": "căn ni",
  "vassa": "vát sa",
  "shwedagon": "suê đa gôn",
  "shila": "si la",
  "tissa": "tít sa",
  "uttamo": "út ta mô",
  "sobhita": "sô bi ta",
  "abhidhammattha": "a bi đăm mát tha",
  "sammasana": "săm ma sa na",
  "tapussa": "ta pút sa",
  "bhallika": "băn li ca",
  "metteyya": "mét tây ya",
  "bodhisatta": "bô đi sát ta",
  "nekkhamma": "néc khăm ma",
  "kicca": "cít cha",
  "sukhuma": "su khu ma",
  "paccaya": "pát cha ya",
  "vejayanta": "vê gia yăn ta",
  "sabbe": "sắp bê",
  "mye-zin": "myê zin",
  "shwebo": "suê bô",
  "monywa": "môn yua",
  "tawya": "to ya",
  "webu": "uê bu",
  "ajahn": "a chan",
  "yeiktha": "yết tha",
  "khemantasari": "khê măn ta sa ri",
};

/**
 * Curated authentic Theravāda Pāli IPA pronunciations for English Chirp 3: HD
 * (`PHONETIC_ENCODING_IPA`). Overrides the deterministic Pali->IPA rules for
 * high-frequency words and multi-part proper names.
 */
export const CURATED_EN_PALI_IPA: Record<string, string> = {
  "dhamma": "dʌm.mʌ",
  "dhammakathā": "dʌm.mʌ.kʌ.tɑː",
  "nibbāna": "nɪb.bɑː.nʌ",
  "nibbana": "nɪb.bɑː.nʌ",
  "vipassanā": "vɪ.pʌs.sʌ.nɑː",
  "vipassana": "vɪ.pʌs.sʌ.nɑː",
  "saṃsāra": "sʌm.sɑː.ɹʌ",
  "samsara": "sʌm.sɑː.ɹʌ",
  "sādhu": "sɑː.du",
  "sadhu": "sɑː.du",
  "kamma": "kʌm.mʌ",
  "kilesa": "kɪ.leɪ.sʌ",
  "kilesas": "kɪ.leɪ.sʌz",
  "khandha": "kʌn.dʌ",
  "khandhas": "kʌn.dʌz",
  "citta": "tʃɪt.tʌ",
  "cetasika": "tʃeɪ.tʌ.sɪ.kʌ",
  "cetasikas": "tʃeɪ.tʌ.sɪ.kʌz",
  "bhavaṅga": "bʌ.vʌŋ.ɡʌ",
  "bhavanga": "bʌ.vʌŋ.ɡʌ",
  "paṭisandhi": "pʌ.tɪ.sʌn.dɪ",
  "cuti": "tʃu.tɪ",
  "hadaya": "hʌ.dʌ.jʌ",
  "vatthu": "vʌt.tu",
  "javana": "dʒʌ.vʌ.nʌ",
  "nimitta": "nɪ.mɪt.tʌ",
  "upādāna": "u.pɑː.dɑː.nʌ",
  "upādānas": "u.pɑː.dɑː.nʌz",
  "upādānakkhandha": "u.pɑː.dɑː.nʌk.kʌn.dʌ",
  "pañcupādānakkhandha": "pʌn.tʃu.pɑː.dɑː.nʌk.kʌn.dʌ",
  "nāma": "nɑː.mʌ",
  "rūpa": "ɹuː.pʌ",
  "vedanā": "veɪ.dʌ.nɑː",
  "vedana": "veɪ.dʌ.nɑː",
  "saññā": "sʌn.jɑː",
  "saṅkhāra": "sʌŋ.kɑː.ɹʌ",
  "saṅkhārā": "sʌŋ.kɑː.ɹɑː",
  "viññāṇa": "vɪn.jɑː.nʌ",
  "paññā": "pʌn.jɑː",
  "ñāṇa": "njɑː.nʌ",
  "taṇhā": "tʌn.hɑː",
  "lobha": "loʊ.bʌ",
  "dosa": "doʊ.sʌ",
  "moha": "moʊ.hʌ",
  "māna": "mɑː.nʌ",
  "diṭṭhi": "dɪt.tɪ",
  "vicikicchā": "vɪ.tʃɪ.kɪt.tʃɑː",
  "sīla": "siː.lʌ",
  "samādhi": "sʌ.mɑː.dɪ",
  "dāna": "dɑː.nʌ",
  "sati": "sʌ.tɪ",
  "viriya": "vɪ.ɹɪ.jʌ",
  "saddhā": "sʌd.dɑː",
  "jhāna": "dʒɑː.nʌ",
  "jhānas": "dʒɑː.nʌz",
  "samatha": "sʌ.mʌ.tʌ",
  "anicca": "ʌ.nɪt.tʃʌ",
  "dukkha": "dʊk.kʌ",
  "anattā": "ʌ.nʌt.tɑː",
  "attā": "ʌt.tɑː",
  "sacca": "sʌt.tʃʌ",
  "magga": "mʌɡ.ɡʌ",
  "phala": "pʌ.lʌ",
  "nirodha": "nɪ.ɹoʊ.dʌ",
  "samudaya": "sʌ.mu.dʌ.jʌ",
  "saṅgha": "sʌŋ.ɡʌ",
  "sangha": "sʌŋ.ɡʌ",
  "sotāpanna": "soʊ.tɑː.pʌn.nʌ",
  "sotāpannas": "soʊ.tɑː.pʌn.nʌz",
  "sakadāgāmī": "sʌ.kʌ.dɑː.ɡɑː.miː",
  "sakadāgāmīs": "sʌ.kʌ.dɑː.ɡɑː.miːz",
  "anāgāmī": "ʌ.nɑː.ɡɑː.miː",
  "anāgāmīs": "ʌ.nɑː.ɡɑː.miːz",
  "arahant": "ʌ.ɹʌ.hʌnt",
  "arahants": "ʌ.ɹʌ.hʌnts",
  "arahato": "ʌ.ɹʌ.hʌ.toʊ",
  "arahatta": "ʌ.ɹʌ.hʌt.tʌ",
  "brahmā": "bɹʌh.mɑː",
  "brahmās": "bɹʌh.mɑːz",
  "deva": "deɪ.vʌ",
  "devas": "deɪ.vʌz",
  "peta": "peɪ.tʌ",
  "petas": "peɪ.tʌz",
  "asurakāya": "ʌ.su.ɹʌ.kɑː.jʌ",
  "asurakāyas": "ʌ.su.ɹʌ.kɑː.jʌz",
  "avīci": "ʌ.viː.tʃɪ",
  "tāvatiṃsa": "tɑː.vʌ.tɪm.sʌ",
  "cātummahārājika": "tʃɑː.tʊm.mʌ.hɑː.ɹɑː.dʒɪ.kʌ",
  "suddhāvāsa": "sʊd.dɑː.vɑː.sʌ",
  "nevasaññānāsaññāyatana": "neɪ.vʌ.sʌn.jɑː.nɑː.sʌn.jɑː.jʌ.tʌ.nʌ",
  "paṭiccasamuppāda": "pʌ.tɪt.tʃʌ.sʌ.mʊp.pɑː.dʌ",
  "upekkhā": "u.peɪk.kɑː",
  "somanassa": "soʊ.mʌ.nʌs.sʌ",
  "domanassa": "doʊ.mʌ.nʌs.sʌ",
  "vītikkama": "viː.tɪk.kʌ.mʌ",
  "pariyuṭṭhāna": "pʌ.ɹɪ.jʊt.tɑː.nʌ",
  "anusaya": "ʌ.nu.sʌ.jʌ",
  "acinteyya": "ʌ.tʃɪn.teɪ.jʌ",
  "uccheda": "ʊt.tʃeɪ.dʌ",
  "sassata": "sʌs.sʌ.tʌ",
  "macchariya": "mʌt.tʃʌ.ɹɪ.jʌ",
  "kukkucca": "kʊk.kʊt.tʃʌ",
  "uddhacca": "ʊd.dʌt.tʃʌ",
  "cakkhu": "tʃʌk.ku",
  "tejo": "teɪ.dʒoʊ",
  "paṭhavī": "pʌ.tʌ.viː",
  "āpo": "ɑː.poʊ",
  "vāyo": "vɑː.joʊ",
  "kalāpa": "kʌ.lɑː.pʌ",
  "kalāpas": "kʌ.lɑː.pʌz",
  "paramattha": "pʌ.ɹʌ.mʌt.tʌ",
  "sammuti": "sʌm.mu.tɪ",
  "kusala": "ku.sʌ.lʌ",
  "akusala": "ʌ.ku.sʌ.lʌ",
  "sayadaw": "sʌ.jɑː.dɔː",
  "theravāda": "teɪ.ɹʌ.vɑː.dʌ",
  "pāli": "pɑː.lɪ",
  "ma-thi-seit": "mʌ.tiː.seɪt",
  "sāriputta": "sɑː.ɹɪ.pʊt.tʌ",
  "moggallāna": "moʊɡ.ɡʌl.lɑː.nʌ",
  "yojana": "joʊ.dʒʌ.nʌ",
  "yojanas": "joʊ.dʒʌ.nʌz",
  "bhava": "bʌ.vʌ",
  "anatta": "ʌ.nʌt.tʌ",
  "ariya": "ʌ.ɹɪ.jʌ",
  "ajjhatta": "ʌd.dʒʌt.tʌ",
  "abhidhamma": "ʌ.bɪ.dʌm.mʌ",
  "vipupphantu": "vɪ.pʊp.pʌn.tu",
  "puthujjana": "pu.tʊd.dʒʌ.nʌ",
  "brahma": "bɹʌh.mʌ",
  "ajjhattika": "ʌd.dʒʌt.tɪ.kʌ",
  "adukkhato": "ʌ.dʊk.kʌ.toʊ",
  "anicce": "ʌ.nɪt.tʃeɪ",
  "bhante": "bʌn.teɪ",
};

/**
 * ASCII Pāli words (without diacritics) that frequently occur in English Dhamma
 * transcripts and benefit from authentic Theravāda Pāli IPA guidance.
 */
const ASCII_PALI_WORDS_EN = new Set<string>([
  "dhamma",
  "kamma",
  "kilesa",
  "kilesas",
  "khandha",
  "khandhas",
  "citta",
  "cetasika",
  "cetasikas",
  "cuti",
  "hadaya",
  "vatthu",
  "javana",
  "nimitta",
  "lobha",
  "dosa",
  "moha",
  "sati",
  "viriya",
  "samatha",
  "anicca",
  "dukkha",
  "sukha",
  "sacca",
  "magga",
  "phala",
  "nirodha",
  "samudaya",
  "vedana",
  "nimitta",
  "arahato",
  "arahant",
  "arahants",
  "arahatta",
  "deva",
  "devas",
  "peta",
  "petas",
  "somanassa",
  "domanassa",
  "anusaya",
  "acinteyya",
  "uccheda",
  "sassata",
  "macchariya",
  "kukkucca",
  "uddhacca",
  "cakkhu",
  "tejo",
  "paramattha",
  "sammuti",
  "kusala",
  "akusala",
  "sayadaw",
  "yojana",
  "yojanas",
  "bhavagga",
  "buddhavisaya",
  "roruva",
  "sakka",
  "ussada",
  "niraya",
  "bhummaso",
  "yakkha",
  "yakkhas",
  "ahirika",
  "anottappa",
  "asesa",
  "mutti",
  "gati",
  "kappa",
  "loka",
  "mano",
  "middha",
  "rasa",
  "sota",
  "sahagata",
  "utuja",
  "nipphanna",
  "vikasantu",
  "vinassantu",
  "nikubbetha",
  "katthaci",
  "dukkhamiccheyya",
  "sukhino",
  "khemino",
  "hontu",
  "sabbe",
  "bhavantu",
  "paro",
  "garukatva",
  "sugati",
  "duggati",
  "hetu",
  "utu",
  "kassapa",
  "gotama",
  "anuloma",
  "vaya",
  "paccayo",
  "hotu",
  "nirujjhati",
  "purohita",
  "eva",
  "channa",
  "devadatta",
  "dhammacakkappavattana",
  "sutta",
  "vimutti",
  "asura",
  "chanda",
  "duccarita",
  "dvihetuka",
  "kammanta",
  "lokadhamma",
  "nicca",
  "niyata",
  "phassa",
  "sampayutta",
  "sucarita",
  "upapatti",
  "vibhava",
  "satta",
  "satti",
  "natthi",
  "bhava",
  "anatta",
  "ariya",
  "ajjhatta",
  "abhidhamma",
  "vipupphantu",
  "puthujjana",
  "brahma",
  "ajjhattika",
  "adukkhato",
  "anicce",
  "bhante",
]);

const PALI_DIACRITIC_RE = /[āīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ]/;

/**
 * Deterministic Theravāda Pāli -> IPA converter for Google Cloud TTS
 * `PHONETIC_ENCODING_IPA`. Handles single words and hyphenated compounds.
 */
export function paliToIpa(rawTerm: string): string {
  const lower = rawTerm.normalize("NFC").trim().toLowerCase();
  if (!lower) return "";
  if (CURATED_EN_PALI_IPA[lower]) {
    return CURATED_EN_PALI_IPA[lower];
  }

  if (lower.includes("-")) {
    const parts = lower
      .split("-")
      .filter(Boolean)
      .map((part) => paliToIpa(part));
    return parts.join(" ");
  }

  // Handle English plural suffix on Pāli nouns (e.g. Anāgāmīs, Brahmās)
  let pluralSuffix = "";
  let stem = lower;
  if (
    stem.length > 4 &&
    stem.endsWith("s") &&
    !stem.endsWith("ss") &&
    CURATED_EN_PALI_IPA[stem.slice(0, -1)]
  ) {
    return `${CURATED_EN_PALI_IPA[stem.slice(0, -1)]}z`;
  }
  if (stem.length > 5 && /[āīūaeio]s$/.test(stem) && PALI_DIACRITIC_RE.test(stem)) {
    stem = stem.slice(0, -1);
    pluralSuffix = "z";
  }

  let ipa = "";
  let i = 0;
  while (i < stem.length) {
    const two = stem.slice(i, i + 2);
    const ch = stem[i];

    // Digraph aspirated consonants mapped to pure en-US IPA stops (never θ/ð/f!)
    if (two === "kh") {
      ipa += "k";
      i += 2;
      continue;
    }
    if (two === "gh") {
      ipa += "ɡ";
      i += 2;
      continue;
    }
    if (two === "ch") {
      ipa += "tʃ";
      i += 2;
      continue;
    }
    if (two === "jh") {
      ipa += "dʒ";
      i += 2;
      continue;
    }
    if (two === "ṭh" || two === "th") {
      ipa += "t";
      i += 2;
      continue;
    }
    if (two === "ḍh" || two === "dh") {
      ipa += "d";
      i += 2;
      continue;
    }
    if (two === "ph") {
      ipa += "p";
      i += 2;
      continue;
    }
    if (two === "bh") {
      ipa += "b";
      i += 2;
      continue;
    }
    if (two === "ññ") {
      ipa += "n.j";
      i += 2;
      continue;
    }
    if (two === "cc") {
      ipa += "t.tʃ";
      i += 2;
      continue;
    }
    if (two === "jj") {
      ipa += "d.dʒ";
      i += 2;
      continue;
    }

    switch (ch) {
      case "ā":
        ipa += "ɑː";
        break;
      case "a":
        ipa += "ʌ";
        break;
      case "ī":
        ipa += "iː";
        break;
      case "i":
        ipa += "ɪ";
        break;
      case "ū":
        ipa += "uː";
        break;
      case "u":
        ipa += "u";
        break;
      case "e":
        ipa += "eɪ";
        break;
      case "o":
        ipa += "oʊ";
        break;
      case "c":
        ipa += "tʃ";
        break;
      case "j":
        ipa += "dʒ";
        break;
      case "ñ":
        ipa += "nj";
        break;
      case "ṅ":
        ipa += "ŋ";
        break;
      case "ṃ":
      case "ṁ":
        ipa += "m";
        break;
      case "ṭ":
      case "t":
        ipa += "t";
        break;
      case "ḍ":
      case "d":
        ipa += "d";
        break;
      case "ṇ":
      case "n":
        ipa += "n";
        break;
      case "ḷ":
      case "l":
        ipa += "l";
        break;
      case "r":
        ipa += "ɹ";
        break;
      case "y":
        ipa += "j";
        break;
      case "g":
        ipa += "ɡ";
        break;
      case "p":
      case "b":
      case "m":
      case "k":
      case "v":
      case "s":
      case "h":
        ipa += ch;
        break;
      default:
        break;
    }
    i += 1;
  }

  return `${ipa}${pluralSuffix}`;
}

/**
 * Parses `training/pali_viet_tts_dictionary.csv` cleanly (RFC 4180 quotes supported).
 */
export function parseVietPaliCsv(raw: string): VietPaliCsvEntry[] {
  const src = raw.startsWith("\uFEFF") ? raw.slice(1) : raw;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === "") {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim().length > 0)) {
      rows.push(row);
    }
  }

  const entries: VietPaliCsvEntry[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const [rawWord = "", rawReading = "", rawCase = "không"] = rows[i];
    const word = rawWord.normalize("NFC").trim();
    const reading = rawReading.normalize("NFC").trim();
    const matchCase = /^(có|co|true|1|yes)$/i.test(rawCase.trim());
    if (word && reading) {
      entries.push({ word, reading, matchCase });
    }
  }
  return entries;
}

let cachedVietPaliDict: Map<string, string> | null = null;

/**
 * Loads the canonical Vietnamese Pāli TTS phonetic lookup map combining
 * `training/pali_viet_tts_dictionary.csv` (991+ entries) and
 * `EXTRA_VIET_PALI_READINGS` (ASCII Pāli & Burmese loanwords).
 */
export function loadVietPaliLookupMap(
  csvPath = path.resolve(process.cwd(), "training", "pali_viet_tts_dictionary.csv")
): Map<string, string> {
  if (cachedVietPaliDict && csvPath === path.resolve(process.cwd(), "training", "pali_viet_tts_dictionary.csv")) {
    return cachedVietPaliDict;
  }
  const map = new Map<string, string>();
  for (const [k, v] of Object.entries(EXTRA_VIET_PALI_READINGS)) {
    map.set(k.normalize("NFC").toLowerCase(), v.normalize("NFC"));
  }
  if (fs.existsSync(csvPath)) {
    const entries = parseVietPaliCsv(fs.readFileSync(csvPath, "utf8"));
    for (const entry of entries) {
      map.set(entry.word.toLowerCase(), entry.reading);
    }
  }
  if (csvPath === path.resolve(process.cwd(), "training", "pali_viet_tts_dictionary.csv")) {
    cachedVietPaliDict = map;
  }
  return map;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Prepares Vietnamese discourse text for expressive storytelling Cloud TTS Chirp 3: HD:
 * 1. Strips inline timestamps `[MM:SS]` and discourse numbering prefix (`4.004. `).
 * 2. Smooths mechanical editorial artifacts (`hôn mê (coma)` -> `hôn mê`).
 * 3. Replaces Pāli phrases, hyphenated compounds, and single Pāli/Burmese terms
 *    with natural Vietnamese phonetic syllables from `pali_viet_tts_dictionary.csv`
 *    + `EXTRA_VIET_PALI_READINGS` WITHOUT mutating source `.txt` files.
 * 4. Enhances storytelling rhythm (clean pauses around em-dashes and parentheticals).
 */
/**
 * DECISION (ADR-018): Strip/normalize all ellipses (`...`, `..`, `…`) before sending
 * text to Cloud TTS Chirp 3: HD. Leading ellipses at paragraph/chunk starts trigger
 * autoregressive babbling hallucinations in Chirp 3: HD (verified on 2.005_viet at
 * 3:12–3:32 and 5:19–5:23). Never mutates source `.txt` transcripts on disk.
 */
export function sanitizeEllipsesForChirp(text: string): string {
  let out = text;

  // 1. Rejoin sentences artificially split across lines with trailing `...` + leading `...`
  out = out.replace(
    /([^\n]*?)\s*(?:\.{2,}|…)+\s*\r?\n+\s*(?:\.{2,}|…)+\s*/g,
    (_m, before: string) => {
      const trimmedBefore = before.trimEnd();
      if (!trimmedBefore) return "";
      const endsWithJoiner =
        /[,;:—–-]$/.test(trimmedBefore) ||
        /\b(?:và|hay|hoặc|mà|nhưng|nên|rồi|thì|and|or|but|so|then)$/iu.test(trimmedBefore);
      return endsWithJoiner ? `${trimmedBefore} ` : `${trimmedBefore}, `;
    }
  );

  // 2. Strip standalone leading ellipses at start of lines or right after opening quotes
  out = out.replace(/(^|\r?\n)\s*(?:\.{2,}|…)+\s*/g, "$1");
  out = out.replace(/(["“‘])\s*(?:\.{2,}|…)+\s*/g, "$1");

  // 3. Replace trailing ellipses at end of lines (or before closing quotes) with a clean period
  out = out.replace(/\s*(?:\.{2,}|…)+(?=\s*(?:["”’])?(?:\r?\n|$))/g, (match, offset, full) => {
    const prevChar = offset > 0 ? full[offset - 1] : "";
    return /[.!?,;:—–-]/.test(prevChar) ? "" : ".";
  });

  // 4. Replace remaining mid-sentence ellipses with a gentle breath comma
  out = out.replace(/\s*(?:\.{2,}|…)+\s*/g, ", ");

  // 5. Smooth doubled punctuation created around ellipsis boundaries
  out = out.replace(/,\s*,+/g, ",");
  out = out.replace(/,\s*([.!?;:])/g, "$1");
  out = out.replace(/([.!?])\s*,/g, "$1");
  out = out.replace(/\.{2,}/g, ".");
  out = out.replace(/…/g, "");
  out = out.replace(/[ \t]{2,}/g, " ");

  return out;
}

function stripDraftAndSpeakerTags(raw: string): string {
  return raw
    // Strip inline timestamps [MM:SS] or [HH:MM:SS]
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/g, "")
    // Strip Myay Zin paragraph & speaker tags: [P001], [Speaker 1], [Speaker 1 / Speaker 2 - mixed], [uncertain]
    .replace(/\[P\d{3,}\]\s*/gi, "")
    .replace(/\[(?:Speaker[^\]]*|uncertain)\]\s*/gi, "")
    // Strip editorial bracket annotations like [Bản lược dịch], [Lược ...], [Abridged translation], [... left out...], [... omitted...]
    .replace(/\[(?:Bản lược dịch|Lược[^\]]*|Tụng kinh[^\]]*|Abridged translation|Chanting[^\]]*|[^\]]*(?:left out|omitted|unclear|không rõ|bỏ qua|redacted)[^\]]*)\]\s*/gi, "");
}

/**
 * Expands Vietnamese spoken abbreviations like "v.v.", "v.v...", "...v.v.",
 * and "v. v." into natural Vietnamese "vân vân" so WaveNet/Neural2/Chirp
 * never reads them literally as "vê vê".
 */
export function expandVietnameseAbbreviationsForTts(text: string): string {
  return text
    .replace(/(?:\.\.\.|…)\s*(v\s*\.\s*v\b\.?)/giu, " $1")
    .replace(
      /(?<![\p{L}\p{N}])(v)\s*\.\s*v(?:\s*\.(?:\.\.|…)?|\.\.\.|…)?(?![\p{L}\p{N}])/giu,
      (match, firstV: string, offset: number, full: string) => {
        const replacement = firstV === "V" ? "Vân vân" : "vân vân";
        const after = full.slice(offset + match.length);
        const hadTrailingDot = /[.…]$/.test(match);
        if (/^\s*[,;:\u2014\u2013\-)\]”"!?]/.test(after)) {
          return replacement;
        }
        if (
          hadTrailingDot &&
          (/^\s*$/.test(after) || /^\s*\r?\n/.test(after) || /^\s+\p{Lu}/u.test(after))
        ) {
          return `${replacement}.`;
        }
        return replacement;
      }
    );
}

export function prepareVietnameseTextForChirp(
  rawText: string,
  lookupMap?: Map<string, string>
): string {
  const dict = lookupMap ?? loadVietPaliLookupMap();
  let text = stripDraftAndSpeakerTags(rawText.normalize("NFC"));

  // Strip leading catalog numbering like "4.004. ", "1.007. ", or "Số 2.010. "
  text = text.replace(/^\s*(?:Số\s+)?\d+(?:\.\d+)?\.\s+/gim, "");
  // Strip stray markdown emphasis asterisks (*word*)
  text = text.replace(/\*+/g, "");
  // Remove redundant English parenthetical glosses inside Vietnamese text
  text = text.replace(/\(\s*(?:coma|inner\s+self)\s*\)/gi, "");
  // Expand Vietnamese abbreviations ("v.v." -> "vân vân") before token/punctuation smoothing
  text = expandVietnameseAbbreviationsForTts(text);

  // Step 1: Match multi-word Pāli phrases (longest-first)
  const multiWordKeys = Array.from(dict.keys())
    .filter((k) => k.includes(" "))
    .sort((a, b) => b.length - a.length);
  for (const key of multiWordKeys) {
    if (!text.toLowerCase().includes(key)) continue;
    const re = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(key)}(?![\\p{L}\\p{N}])`,
      "giu"
    );
    text = text.replace(re, dict.get(key)!);
  }

  // Step 2: Token-by-token replacement supporting hyphenated Pāli compounds
  // (e.g. "bhavaṅga-citta" -> "ba văng ga chít ta", "Anāgāmi-magga-ñāṇa" -> "a na ga mi mắc ga nha na")
  text = text.replace(/[\p{L}]+(?:-[\p{L}]+)*/gu, (token) => {
    const lower = token.toLowerCase();
    const direct = dict.get(lower);
    if (direct) return direct;

    if (token.includes("-")) {
      const parts = token.split("-");
      let replacedAny = false;
      const mapped = parts.map((part) => {
        const hit = dict.get(part.toLowerCase());
        if (hit) {
          replacedAny = true;
          return hit;
        }
        return part;
      });
      if (replacedAny) {
        return mapped.join(" ");
      }
    }
    return token;
  });

  // Step 3: Storytelling punctuation smoothing
  // Keep EVERY inline parenthetical Pāli gloss spoken aloud, formatted as a natural
  // spoken apposition (", săm sa ra,"). Lowercasing a capitalized initial syllable
  // inside mid-sentence parentheticals (", Si la," -> ", si la,") prevents Chirp 3: HD
  // from misinterpreting short Pāli glosses as foreign proper nouns and babbling.
  text = text.replace(/\s*\(([^()]{1,90})\)/g, (_m, inner: string) => {
    const cleanInner = inner
      .trim()
      .replace(/^(\p{Lu})(\p{Ll})/u, (_c, first: string, second: string) => `${first.toLowerCase()}${second}`);
    if (!cleanInner) return "";
    return `, ${cleanInner},`;
  });

  // Em-dashes become gentle storytelling breath commas/pauses
  text = text.replace(/\s*—\s*/g, ", ");
  text = text.replace(/\s*\/\s*/g, ", ");
  // ADR-018: Remove/normalize all ellipses so Chirp 3: HD never enters babbling loops
  text = sanitizeEllipsesForChirp(text);
  // Clean doubled punctuation like ", ," or ",."
  text = text.replace(/,\s*,+/g, ",");
  text = text.replace(/,\s*([.!?…;:])/g, "$1");
  text = text.replace(/[ \t]{2,}/g, " ");

  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Returns true for Google Cloud TTS Neural2 and Wavenet voices that support
 * full SSML `<phoneme alphabet="ipa">` (e.g. `vi-VN-Neural2-D`).
 */
export function isNeural2OrWavenetVoice(voiceName: string): boolean {
  return /-(?:Neural2|Wavenet)-[A-Z]$/i.test(voiceName.trim());
}

/**
 * Curated Neural2-D-safe ASCII IPA overrides for high-frequency Pāli terms
 * containing `r`. Strictly avoids length colons (`ː`) and diacritics inside
 * `<phoneme>` because `vi-VN-Neural2-D` silently skips tags containing `aː`/`uː`
 * or Pāli diacritic inner text.
 */
const NEURAL2_VIET_PALI_R_IPA: Record<string, string> = {
  samsara: "samsara",
  rupa: "rupa",
  rupam: "rupam",
  arupa: "arupa",
  arahato: "arahato",
  arahatta: "arahata",
  // The owner chose the Pāli reading "arahan", not "A la hán", for every form of the word.
  arahant: "arahan",
  arahants: "arahan",
  arahanta: "arahan",
  arahat: "arahan",
  arahan: "arahan",
  arahattamagga: "arahatamaga",
  arahattaphala: "arahatapala",
  vara: "vara",
  dvara: "dvara",
  arammana: "arammana",
  ruparammana: "ruparammana",
  raso: "raso",
  rasam: "rasam",
  ratim: "ratim",
  sabbarasam: "sabbarasam",
  sabbaratim: "sabbaratim",
  dhammaraso: "dammaraso",
  dhammarasa: "dammarasa",
  ratana: "ratana",
  asura: "asura",
  ariya: "ariya",
  iriyapatha: "iriyapata",
  parami: "parami",
  parinibbana: "parinibbana",
  paramattha: "paramata",
  theravada: "teravada",
  nirodha: "niroda",
  niraya: "niraya",
  viriya: "viriya",
  veramani: "veramani",
  saranam: "saranam",
  sarana: "sarana",
  karuna: "karuna",
  sankhara: "sankara",
  samanera: "samanera",
  sariputta: "sariputa",
  roruva: "roruva",
  rasa: "rasa",
};

/**
 * Splits frequent unhyphenated Pāli compounds into a crisp Vietnamese phonetic
 * prefix + an R-containing Pāli stem so non-R parts (like `cakkhu`, `nāma`,
 * `dhamma`) retain pure Vietnamese pronunciation while the R-stem gets exact IPA `r`.
 */
const NEURAL2_PALI_R_COMPOUND_SPLITS: Record<string, { prefixViet: string; rStem: string }> = {
  dvara: { prefixViet: "đờ", rStem: "vara" },
  cakkhudvara: { prefixViet: "chắc khu đờ", rStem: "vara" },
  sotadvara: { prefixViet: "sô ta đờ", rStem: "vara" },
  ghanadvara: { prefixViet: "ga na đờ", rStem: "vara" },
  jivhadvara: { prefixViet: "gi va đờ", rStem: "vara" },
  kayadvara: { prefixViet: "ca ya đờ", rStem: "vara" },
  manodvara: { prefixViet: "ma nô đờ", rStem: "vara" },
  namarupa: { prefixViet: "na ma", rStem: "rupa" },
  namarupam: { prefixViet: "na ma", rStem: "rupam" },
  dhammaraso: { prefixViet: "đăm ma", rStem: "raso" },
  dhammarasa: { prefixViet: "đăm ma", rStem: "rasa" },
  sabbarasam: { prefixViet: "sắp ba", rStem: "rasam" },
  sabbaratim: { prefixViet: "sắp ba", rStem: "ratim" },
  dhammarammana: { prefixViet: "đăm ma", rStem: "arammana" },
  saddarammana: { prefixViet: "sát đa", rStem: "arammana" },
  gandharammana: { prefixViet: "găn đa", rStem: "arammana" },
  photthabbarammana: { prefixViet: "phốt thắp ba", rStem: "arammana" },
};

function stripPaliDiacriticsToAscii(word: string): string {
  return word
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

/**
 * Converts a Pāli word containing `r` into a verified `vi-VN-Neural2-D`-safe
 * `<phoneme alphabet="ipa">` pair (pure ASCII label + colon-free IPA) so
 * Neural2-D always pronounces an authentic alveolar `r` instead of Northern `z`.
 */
export function paliWordToNeural2Ipa(paliToken: string): { asciiLabel: string; ipa: string } {
  const ascii = stripPaliDiacriticsToAscii(paliToken);
  if (!ascii) return { asciiLabel: "", ipa: "" };

  const curated = NEURAL2_VIET_PALI_R_IPA[ascii];
  if (curated) {
    // Use `arahan` inner text for `arahant` so Chirp 3: HD never appends a trailing "-ta"
    const label = curated === "arahan" ? curated : ascii;
    return { asciiLabel: label, ipa: curated };
  }

  let ipa = ascii;
  // Normalize Pāli aspirates so English-trained IPA never reads th->θ, dh->ð, ph->f
  ipa = ipa.replace(/th/g, "t");
  ipa = ipa.replace(/dh/g, "d");
  ipa = ipa.replace(/ph/g, "p");
  ipa = ipa.replace(/bh/g, "b");
  ipa = ipa.replace(/kh/g, "k");
  ipa = ipa.replace(/gh/g, "g");
  ipa = ipa.replace(/jh/g, "dʒ");
  ipa = ipa.replace(/ch/g, "tʃ");
  ipa = ipa.replace(/tt/g, "t");
  ipa = ipa.replace(/dd/g, "d");
  ipa = ipa.replace(/pp/g, "p");
  ipa = ipa.replace(/kk/g, "k");

  return { asciiLabel: ascii, ipa };
}

export interface VietNeural2SsmlPreparation {
  /** Plain text with safe `PALIRTOKEN<n>X` placeholders ready for chunk splitting. */
  tokenizedText: string;
  /** Plain speakable text (without XML tags) for accurate duration QA estimation. */
  plainText: string;
  placeholders: Array<{ token: string; asciiLabel: string; ipa: string }>;
}

function escapeXmlForSsml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Prepares Vietnamese discourse text for `vi-VN-Neural2-D` (or Wavenet) with:
 * - 100% of inline parenthetical Pāli glosses preserved aloud
 * - Pure Vietnamese phonetic readings for non-R Pāli words
 * - Automatic SSML `<phoneme alphabet="ipa">` for EVERY Pāli term containing `r`
 *   (e.g. `arahato`, `arahatta`, `arahant`, `rūpa`, `saṃsāra`, `dvāra`, `ārammaṇa`,
 *   `dhammaraso`, `ratana`, `veramaṇī`, `theravāda`) so `r` is never read as `z`.
 */
export function prepareVietnameseSsmlForNeural2(
  rawText: string,
  lookupMap?: Map<string, string>
): VietNeural2SsmlPreparation {
  const dict = lookupMap ?? loadVietPaliLookupMap();
  let text = stripDraftAndSpeakerTags(rawText.normalize("NFC"));

  // Strip leading catalog numbering like "4.004. ", "1.007. ", or "Số 2.010. "
  text = text.replace(/^\s*(?:Số\s+)?\d+(?:\.\d+)?\.\s+/gim, "");
  // Strip stray markdown emphasis asterisks (*word*)
  text = text.replace(/\*+/g, "");
  // Remove redundant English parenthetical glosses inside Vietnamese text
  text = text.replace(/\(\s*(?:coma|inner\s+self)\s*\)/gi, "");
  // Expand Vietnamese abbreviations ("v.v." -> "vân vân") before token/punctuation smoothing
  text = expandVietnameseAbbreviationsForTts(text);

  const placeholders: Array<{ token: string; asciiLabel: string; ipa: string }> = [];
  const makeRPlaceholder = (paliWord: string): string | null => {
    const { asciiLabel, ipa } = paliWordToNeural2Ipa(paliWord);
    if (!asciiLabel || asciiLabel.length < 4 || !asciiLabel.includes("r")) {
      return null;
    }
    const token = `PALIRTOKEN${placeholders.length}X`;
    placeholders.push({ token, asciiLabel, ipa });
    return token;
  };

  // Step 1: Multi-word Pāli phrases that do NOT contain `r` (phrases with `r`
  // fall through to Step 2 so each R-word gets crisp IPA `<phoneme>`).
  const multiWordKeys = Array.from(dict.keys())
    .filter((k) => k.includes(" ") && !k.includes("r"))
    .sort((a, b) => b.length - a.length);
  for (const key of multiWordKeys) {
    if (!text.toLowerCase().includes(key)) continue;
    const re = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(key)}(?![\\p{L}\\p{N}])`,
      "giu"
    );
    text = text.replace(re, dict.get(key)!);
  }

  const paliDiacriticWordToVietPhonetic = (word: string): string => {
    let s = stripPaliDiacriticsToAscii(word);
    if (!s) return word;
    s = s
      .replace(/bh/g, "b")
      .replace(/dh/g, "đ")
      .replace(/jh/g, "gi")
      .replace(/gh/g, "g")
      .replace(/ph/g, "p")
      .replace(/ch/g, "ch")
      .replace(/cc/g, "t ch")
      .replace(/jj/g, "t gi")
      .replace(/c/g, "ch")
      .replace(/j/g, "gi")
      .replace(/d/g, "đ")
      .replace(/k(?!h)/g, "c");
    // Break long Pāli consonant-vowel chains gently into speakable Vietnamese chunks
    return s.replace(/([aeiouy])(?=[bđgpcklmnstvy])/g, "$1 ").replace(/\s+/g, " ").trim();
  };

  const mapSinglePaliWord = (word: string): string | null => {
    const lower = word.toLowerCase();
    const ascii = stripPaliDiacriticsToAscii(word);
    const hasPaliDiacritic = PALI_DIACRITIC_RE.test(word);
    const direct = dict.get(lower);

    if (ascii.includes("r") && (direct || hasPaliDiacritic || NEURAL2_VIET_PALI_R_IPA[ascii] || NEURAL2_PALI_R_COMPOUND_SPLITS[ascii])) {
      const splitCompound = NEURAL2_PALI_R_COMPOUND_SPLITS[ascii];
      if (splitCompound) {
        const rTok = makeRPlaceholder(splitCompound.rStem);
        if (rTok) return `${splitCompound.prefixViet} ${rTok}`;
      }
      const rTok = makeRPlaceholder(word);
      if (rTok) return rTok;
    }

    if (direct) return direct;
    if (hasPaliDiacritic && ascii.length >= 3) {
      return paliDiacriticWordToVietPhonetic(word);
    }
    return null;
  };

  // Step 2: Token-by-token replacement supporting hyphenated compounds
  text = text.replace(/[\p{L}]+(?:-[\p{L}]+)*/gu, (token) => {
    if (token.includes("-")) {
      const parts = token.split("-");
      let replacedAny = false;
      const mapped = parts.map((part) => {
        const hit = mapSinglePaliWord(part);
        if (hit) {
          replacedAny = true;
          return hit;
        }
        return part;
      });
      if (replacedAny) {
        return mapped.join(" ");
      }
    }

    const directHit = mapSinglePaliWord(token);
    return directHit ?? token;
  });

  // Step 3: Storytelling punctuation smoothing (keep 100% of parentheticals aloud)
  text = text.replace(/\s*\(([^()]{1,90})\)/g, (_m, inner: string) => {
    const cleanInner = inner
      .trim()
      .replace(/^(\p{Lu})(\p{Ll})/u, (_c, first: string, second: string) => `${first.toLowerCase()}${second}`);
    if (!cleanInner) return "";
    return `, ${cleanInner},`;
  });

  text = text.replace(/\s*—\s*/g, ", ");
  text = text.replace(/\s*\/\s*/g, ", ");
  text = sanitizeEllipsesForChirp(text);
  text = text.replace(/,\s*,+/g, ",");
  text = text.replace(/,\s*([.!?…;:])/g, "$1");
  text = text.replace(/[ \t]{2,}/g, " ");

  const tokenizedText = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n\n");

  const plainText = tokenizedText.replace(/PALIRTOKEN(\d+)X/g, (_m, idxStr: string) => {
    const entry = placeholders[Number(idxStr)];
    return entry ? entry.asciiLabel : "";
  });

  return { tokenizedText, plainText, placeholders };
}

/**
 * Expands a chunk of `tokenizedText` (from `prepareVietnameseSsmlForNeural2`)
 * into a valid `<speak>...</speak>` SSML payload for both `vi-VN-Chirp3-HD-*`
 * and `vi-VN-Neural2-*` / `Wavenet-*` voices.
 *
 * IMPORTANT: Chirp 3: HD must NOT receive `<break>` tags (they trigger
 * autoregressive babble); only pass `insertBreak: true` for Neural2/Wavenet.
 */
export function renderVietnameseNeural2SsmlChunk(
  chunkTokenizedText: string,
  placeholders: Array<{ token: string; asciiLabel: string; ipa: string }>,
  options?: { insertBreak?: boolean }
): { ssml: string; plainCharCount: number; phonemeCount: number } {
  const insertBreak = Boolean(options?.insertBreak);
  let phonemeCount = 0;
  const plainText = chunkTokenizedText.replace(/PALIRTOKEN(\d+)X/g, (_m, idxStr: string) => {
    const entry = placeholders[Number(idxStr)];
    return entry ? entry.asciiLabel : "";
  });

  const escaped = escapeXmlForSsml(chunkTokenizedText);
  const body = escaped.replace(
    /PALIRTOKEN(\d+)X(\s*[,;:.!?])?/g,
    (_m, idxStr: string, trailingPunct?: string) => {
      const entry = placeholders[Number(idxStr)];
      if (!entry) return trailingPunct ?? "";
      phonemeCount += 1;
      const tag = `<phoneme alphabet="ipa" ph="${entry.ipa}">${entry.asciiLabel}</phoneme>`;
      if (trailingPunct) {
        return insertBreak ? `${tag}<break time="110ms"/>${trailingPunct}` : `${tag}${trailingPunct}`;
      }
      return tag;
    }
  );

  return {
    ssml: `<speak>${body}</speak>`,
    plainCharCount: plainText.length,
    phonemeCount,
  };
}

/**
 * Prepares English discourse text for expressive storytelling Cloud TTS Chirp 3: HD
 * and extracts matched Pāli terms + IPA `customPronunciations` entries.
 */
export function prepareEnglishTextForChirp(rawText: string): {
  text: string;
  pronunciations: CustomPronunciationEntry[];
} {
  let text = stripDraftAndSpeakerTags(rawText.normalize("NFC"));

  // Strip leading catalog numbering like "1.007. " or "4.004. "
  text = text.replace(/^\s*\d+(?:\.\d+)?\.\s+/gm, "");
  // Strip stray markdown emphasis asterisks (*word*)
  text = text.replace(/\*+/g, "");

  // Normalize Burmese loanword spacing for clean pronunciation
  text = text.replace(/\bma-thi-seit\b/gi, "ma-thi-seit");

  // Storytelling punctuation smoothing: make parentheticals read smoothly
  text = text.replace(/\s*—\s*/g, " — ");
  text = text.replace(/\s*\/\s*/g, " or ");
  // ADR-018: Remove/normalize all ellipses so Chirp 3: HD never enters babbling loops
  text = sanitizeEllipsesForChirp(text);
  text = text.replace(/[ \t]{2,}/g, " ");

  const cleanText = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n\n");

  const pronunciations = extractEnglishPaliPronunciations(cleanText);
  return { text: cleanText, pronunciations };
}

/**
 * Scans an English chunk for Pāli terms (any word containing Pāli diacritics OR
 * matching the curated ASCII Theravāda Pāli set) and builds deduplicated Cloud TTS
 * IPA `customPronunciations` entries.
 */
export function extractEnglishPaliPronunciations(
  chunkText: string,
  maxEntries = 45
): CustomPronunciationEntry[] {
  const seenLower = new Set<string>();
  const entries: CustomPronunciationEntry[] = [];

  // Register individual Pāli word tokens (splitting hyphens cleanly so Cloud TTS
  // receives valid single-word IPA entries with zero multi-word/hyphen rejections).
  const words = chunkText.match(/[\p{L}]+/gu) ?? [];
  for (const word of words) {
    const lower = word.toLowerCase();
    if (seenLower.has(lower)) continue;

    const isDiacriticPali = PALI_DIACRITIC_RE.test(word);
    const isAsciiPali =
      ASCII_PALI_WORDS_EN.has(lower) || Boolean(CURATED_EN_PALI_IPA[lower]);

    if (!isDiacriticPali && !isAsciiPali) continue;

    const ipa = paliToIpa(word);
    if (!ipa) continue;
    seenLower.add(lower);
    entries.push({
      phrase: word,
      phoneticEncoding: "PHONETIC_ENCODING_IPA",
      pronunciation: ipa,
    });
    if (entries.length >= maxEntries) break;
  }

  return entries.sort((a, b) => b.phrase.length - a.phrase.length);
}

/**
 * Breaks any individual sentence exceeding Chirp 3: HD's per-sentence byte ceiling
 * (~600–750 UTF-8 bytes) at the most natural internal clause boundary (`;`, `:`, `—`,
 * `,`, or whitespace fallback) by converting that boundary into sentence-ending `. `.
 * Never mutates source transcripts on disk; only shapes spoken TTS input.
 */
export function breakOverlongSentences(
  text: string,
  maxSentenceBytes = 420
): string {
  const splitOne = (sentence: string): string[] => {
    const trimmed = sentence.trim();
    if (!trimmed) return [];
    if (Buffer.byteLength(trimmed, "utf8") <= maxSentenceBytes) {
      return [trimmed];
    }

    const mid = Math.floor(trimmed.length / 2);
    const patterns = [/;\s+/g, /:\s+/g, /\s+—\s+/g, /,\s+/g, /\s+/g];

    let bestMatch: { index: number; length: number } | null = null;
    for (const pattern of patterns) {
      let bestDist = Infinity;
      for (const m of trimmed.matchAll(pattern)) {
        const idx = m.index ?? -1;
        // Avoid tiny fragments at the very beginning or end of the sentence
        if (idx < 25 || idx > trimmed.length - 25) continue;
        const dist = Math.abs(idx - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestMatch = { index: idx, length: m[0].length };
        }
      }
      if (bestMatch) break;
    }

    if (!bestMatch) {
      return [trimmed];
    }

    const leftRaw = trimmed.slice(0, bestMatch.index).trimEnd();
    const rightRaw = trimmed.slice(bestMatch.index + bestMatch.length).trimStart();
    if (!leftRaw || !rightRaw) {
      return [trimmed];
    }

    const leftClean = /[.!?…]$/.test(leftRaw) ? leftRaw : `${leftRaw.replace(/[,;:—–-]+$/, "")}.`;
    return [...splitOne(leftClean), ...splitOne(rightRaw)];
  };

  return text
    .split(/(?<=[.!?…])\s+/)
    .flatMap((s) => splitOne(s))
    .join(" ");
}

/**
 * Splits a prepared discourse into sentence-boundary chunks respecting Cloud TTS's
 * 5,000-byte synchronous input limit (defaulting to <= 1,800 UTF-8 bytes per chunk
 * for natural pacing and zero mid-sentence cuts). Preserves paragraph boundaries so
 * the stitcher can insert gentle storytelling breaths between paragraphs.
 */
export function splitIntoParagraphChunks(
  preparedText: string,
  maxBytes = 1800
): Array<{ text: string; isParagraphEnd: boolean }> {
  const paragraphs = preparedText
    .split(/\n{2,}/)
    .map((p) => breakOverlongSentences(p.trim()))
    .filter(Boolean);

  const chunks: Array<{ text: string; isParagraphEnd: boolean }> = [];

  for (const para of paragraphs) {
    if (Buffer.byteLength(para, "utf8") <= maxBytes) {
      chunks.push({ text: para, isParagraphEnd: true });
      continue;
    }

    const sentences = para
      .split(/(?<=[.!?…])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let current = "";
    for (const sentence of sentences) {
      const candidate = current ? `${current} ${sentence}` : sentence;
      if (Buffer.byteLength(candidate, "utf8") <= maxBytes) {
        current = candidate;
      } else {
        if (current) {
          chunks.push({ text: current, isParagraphEnd: false });
        }
        if (Buffer.byteLength(sentence, "utf8") <= maxBytes) {
          current = sentence;
        } else {
          // Rare ultra-long sentence: split on commas/semicolons
          const clauses = sentence.split(/(?<=[,;:])\s+/);
          let clauseBuf = "";
          for (const clause of clauses) {
            const nextClause = clauseBuf ? `${clauseBuf} ${clause}` : clause;
            if (Buffer.byteLength(nextClause, "utf8") <= maxBytes) {
              clauseBuf = nextClause;
            } else {
              if (clauseBuf) {
                chunks.push({ text: clauseBuf, isParagraphEnd: false });
              }
              clauseBuf = clause;
            }
          }
          current = clauseBuf;
        }
      }
    }
    if (current) {
      chunks.push({ text: current, isParagraphEnd: true });
    }
  }

  return chunks;
}

export interface ChirpSynthesizeChunkOptions {
  text: string;
  lang: ChirpTargetLang;
  voiceName?: string;
  speakingRate?: number;
  pitch?: number;
  pronunciations?: CustomPronunciationEntry[];
  ssml?: boolean;
  apiKey?: string;
}

/**
 * Calls Google Cloud Text-to-Speech v1 `text:synthesize` with a Chirp 3: HD or Neural2/Wavenet voice,
 * returning a 24 kHz mono LINEAR16 WAV buffer. Automatically falls back if
 * `customPronunciations` is rejected by Cloud TTS for any edge-case token.
 */
export async function synthesizeChirpChunkWav(
  opts: ChirpSynthesizeChunkOptions
): Promise<{
  wavBuffer: Buffer;
  usedCustomPronunciations: boolean;
  customPronunciationWarning?: string;
}> {
  const apiKey = (opts.apiKey ?? process.env.GOOGLE_CLOUD_API_KEY ?? "").trim();
  if (!apiKey) {
    throw new Error(
      "Missing GOOGLE_CLOUD_API_KEY environment variable for Cloud TTS Chirp 3: HD."
    );
  }

  const voiceName = opts.voiceName || DEFAULT_CHIRP_VOICES[opts.lang];
  const languageCode = opts.lang === "eng" ? "en-US" : "vi-VN";
  const speakingRate = opts.speakingRate ?? DEFAULT_SPEAKING_RATE[opts.lang];
  const isSsml = Boolean(opts.ssml) || opts.text.trimStart().startsWith("<speak>");

  const callApi = async (includePronunciations: boolean): Promise<Response> => {
    const input: Record<string, unknown> = isSsml ? { ssml: opts.text } : { text: opts.text };
    if (
      !isSsml &&
      includePronunciations &&
      opts.lang === "eng" &&
      opts.pronunciations &&
      opts.pronunciations.length > 0
    ) {
      input.customPronunciations = {
        pronunciations: opts.pronunciations,
      };
    }

    const effectivePitch =
      typeof opts.pitch === "number" && Number.isFinite(opts.pitch)
        ? opts.pitch
        : DEFAULT_PITCH[opts.lang];
    const audioConfig: Record<string, unknown> = {
      audioEncoding: "LINEAR16",
      sampleRateHertz: TARGET_SAMPLE_RATE,
      speakingRate,
    };
    if (effectivePitch !== 0 && isNeural2OrWavenetVoice(voiceName)) {
      audioConfig.pitch = Math.max(-10, Math.min(10, effectivePitch));
    }

    const body = {
      input,
      voice: {
        languageCode,
        name: voiceName,
      },
      audioConfig,
    };

    const MAX_FETCH_ATTEMPTS = 3;
    let lastErr: unknown;
    for (let attempt = 1; attempt <= MAX_FETCH_ATTEMPTS; attempt += 1) {
      try {
        const res = await fetch(CHIRP_TTS_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(45000),
        });
        if ((res.status === 429 || res.status >= 500) && attempt < MAX_FETCH_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, attempt * 2000));
          continue;
        }
        return res;
      } catch (err) {
        lastErr = err;
        if (attempt < MAX_FETCH_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, attempt * 2000));
          continue;
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error("Cloud TTS request failed after retries.");
  };

  let usedCustomPronunciations =
    opts.lang === "eng" &&
    !isNeural2OrWavenetVoice(voiceName) &&
    Boolean(opts.pronunciations && opts.pronunciations.length > 0);
  let customPronunciationWarning: string | undefined;
  let resp = await callApi(usedCustomPronunciations);

  // Graceful fallback if Cloud TTS rejects a customPronunciations entry (HTTP 400)
  if (!resp.ok && resp.status === 400 && usedCustomPronunciations) {
    const errBody = await resp.text();
    customPronunciationWarning = errBody.slice(0, 300);
    console.warn(
      `[chirp-tts] customPronunciations rejected (${customPronunciationWarning}); retrying chunk cleanly without IPA override.`
    );
    usedCustomPronunciations = false;
    resp = await callApi(false);
  }

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(
      `Cloud TTS Chirp 3: HD error (HTTP ${resp.status}): ${errText.slice(0, 400)}`
    );
  }

  const data = (await resp.json()) as { audioContent?: string };
  if (!data.audioContent) {
    throw new Error("Cloud TTS Chirp 3: HD returned empty audioContent.");
  }

  return {
    wavBuffer: Buffer.from(data.audioContent, "base64"),
    usedCustomPronunciations,
    ...(customPronunciationWarning ? { customPronunciationWarning } : {}),
  };
}

/**
 * Extracts raw 16-bit PCM bytes from a WAV buffer (locates the `data` subchunk).
 */
export function extractPcmFromWav(wavBuffer: Buffer): Buffer {
  if (wavBuffer.length < 44 || wavBuffer.toString("ascii", 0, 4) !== "RIFF") {
    return wavBuffer;
  }
  let offset = 12;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString("ascii", offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      return wavBuffer.subarray(offset + 8, offset + 8 + chunkSize);
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return wavBuffer.subarray(44);
}

/**
 * Wraps raw 16-bit mono PCM bytes in a canonical 44-byte RIFF WAV header.
 */
export function wrapPcmAsWav(
  pcmData: Buffer,
  sampleRate = TARGET_SAMPLE_RATE,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcmData.length, 40);
  return Buffer.concat([header, pcmData]);
}

export interface AudioQaMetrics {
  sampleRate: number;
  channels: number;
  bitrateKbps: number;
  durationSec: number;
  sizeBytes: number;
  meanVolumeDb: number | null;
  maxVolumeDb: number | null;
}

/**
 * Encodes a stitched 24 kHz mono WAV buffer to a broadcast-normalized 24 kHz mono
 * 64 kbps MP3 (matching 1.005 & Handover QA spec) and runs ffprobe + volumedetect QA.
 */
export function encodeNormalizedMp3AndQa(
  stitchedWavBuffer: Buffer,
  outputMp3Path: string
): AudioQaMetrics {
  fs.mkdirSync(path.dirname(outputMp3Path), { recursive: true });
  const tmpWav = `${outputMp3Path}.tmp.wav`;
  const tmpMp3 = `${outputMp3Path}.tmp.mp3`;

  try {
    fs.writeFileSync(tmpWav, stitchedWavBuffer);
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        tmpWav,
        "-af",
        "loudnorm=I=-19:TP=-1.5:LRA=11",
        "-ar",
        String(TARGET_SAMPLE_RATE),
        "-ac",
        "1",
        "-b:a",
        TARGET_MP3_BITRATE,
        "-codec:a",
        "libmp3lame",
        tmpMp3,
      ],
      { stdio: "pipe" }
    );
    fs.renameSync(tmpMp3, outputMp3Path);
  } finally {
    if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
    if (fs.existsSync(tmpMp3)) fs.unlinkSync(tmpMp3);
  }

  return measureMp3Qa(outputMp3Path);
}

/**
 * Measures MP3 technical spec & volume loudness via ffprobe + ffmpeg volumedetect.
 */
export function measureMp3Qa(mp3Path: string): AudioQaMetrics {
  const probeRaw = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "a:0",
      "-show_entries",
      "stream=sample_rate,channels,bit_rate,duration",
      "-of",
      "json",
      mp3Path,
    ],
    { encoding: "utf8" }
  );
  const parsed = JSON.parse(probeRaw) as {
    streams?: Array<{
      sample_rate?: string;
      channels?: number;
      bit_rate?: string;
      duration?: string;
    }>;
  };
  const stream = parsed.streams?.[0] ?? {};

  let meanVolumeDb: number | null = null;
  let maxVolumeDb: number | null = null;
  try {
    const volOut = execFileSync(
      "ffmpeg",
      ["-i", mp3Path, "-af", "volumedetect", "-f", "null", "-"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    );
    const meanMatch = volOut.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    const maxMatch = volOut.match(/max_volume:\s*([-\d.]+)\s*dB/);
    if (meanMatch) meanVolumeDb = Number(meanMatch[1]);
    if (maxMatch) maxVolumeDb = Number(maxMatch[1]);
  } catch (err) {
    // ffmpeg prints volumedetect stats to stderr even on exit 0; capture stderr if exec threw
    const stderr = (err as { stderr?: Buffer | string })?.stderr?.toString() ?? "";
    const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
    if (meanMatch) meanVolumeDb = Number(meanMatch[1]);
    if (maxMatch) maxVolumeDb = Number(maxMatch[1]);
  }

  // Always check stderr via spawnSync-like capture if null
  if (meanVolumeDb === null) {
    try {
      const cmdOut = execFileSync(
        "sh",
        [
          "-c",
          'ffmpeg -i "$1" -af volumedetect -f null - 2>&1',
          "_",
          mp3Path,
        ],
        { encoding: "utf8" }
      );
      const meanMatch = cmdOut.match(/mean_volume:\s*([-\d.]+)\s*dB/);
      const maxMatch = cmdOut.match(/max_volume:\s*([-\d.]+)\s*dB/);
      if (meanMatch) meanVolumeDb = Number(meanMatch[1]);
      if (maxMatch) maxVolumeDb = Number(maxMatch[1]);
    } catch {
      // ignore QA metric fallback failure
    }
  }

  return {
    sampleRate: Number(stream.sample_rate || 0),
    channels: Number(stream.channels || 0),
    bitrateKbps: Math.round(Number(stream.bit_rate || 0) / 1000),
    durationSec: Number(Number(stream.duration || 0).toFixed(2)),
    sizeBytes: fs.statSync(mp3Path).size,
    meanVolumeDb,
    maxVolumeDb,
  };
}

export interface GenerateChirpDiscourseOptions {
  inputTextPath: string;
  outputMp3Path: string;
  lang: ChirpTargetLang;
  voiceName?: string;
  speakingRate?: number;
  pitch?: number;
  maxParagraphs?: number;
  resumeDir?: string;
  allowOverwrite?: boolean;
  paragraphPauseMs?: number;
  sentenceChunkPauseMs?: number;
  apiKey?: string;
}

export interface ChunkDurationCheck {
  durationSec: number;
  expectedSec: number;
  maxAllowedSec: number;
  minAllowedSec: number;
  isAnomalous: boolean;
  reason: "ok" | "too_long_hallucination" | "too_short_truncated";
}

/**
 * DECISION (ADR-018): Runtime QA guard detecting Chirp 3: HD autoregressive babbling
 * loops (e.g. +20s gibberish) or truncated chunks by comparing synthesized PCM duration
 * against expected speaking duration (~0.070 s/char calibrated at 0.92 speaking rate).
 */
export function evaluateChirpChunkDuration(params: {
  charCount: number;
  pcmByteLength: number;
  speakingRate: number;
  sampleRate?: number;
}): ChunkDurationCheck {
  const sampleRate = params.sampleRate ?? TARGET_SAMPLE_RATE;
  const durationSec = Number((params.pcmByteLength / (sampleRate * 2)).toFixed(2));
  const rateScale = 0.92 / Math.max(params.speakingRate || 0.92, 0.5);
  const expectedSec = Number((Math.max(params.charCount, 1) * 0.07 * rateScale).toFixed(2));
  const maxAllowedSec = Number(Math.max(expectedSec * 1.45 + 4.0, 7.5).toFixed(2));
  const minAllowedSec = Number(
    (params.charCount >= 60 ? Math.max(expectedSec * 0.42 - 1.5, 0.8) : 0.2).toFixed(2)
  );

  if (durationSec > maxAllowedSec) {
    return {
      durationSec,
      expectedSec,
      maxAllowedSec,
      minAllowedSec,
      isAnomalous: true,
      reason: "too_long_hallucination",
    };
  }
  if (durationSec < minAllowedSec) {
    return {
      durationSec,
      expectedSec,
      maxAllowedSec,
      minAllowedSec,
      isAnomalous: true,
      reason: "too_short_truncated",
    };
  }
  return {
    durationSec,
    expectedSec,
    maxAllowedSec,
    minAllowedSec,
    isAnomalous: false,
    reason: "ok",
  };
}

export interface GenerateChirpDiscourseResult {
  outputMp3Path: string;
  lang: ChirpTargetLang;
  voiceName: string;
  speakingRate: number;
  pitch?: number;
  chunkCount: number;
  charCount: number;
  pronunciationCount: number;
  usedCustomPronunciationsChunks: number;
  customPronunciationWarnings: string[];
  durationAnomalyRetries: number;
  durationAnomalyWarnings: string[];
  qa: AudioQaMetrics;
}

export interface PreparedDiscourse {
  chunks: ReturnType<typeof splitIntoParagraphChunks>;
  charCount: number;
  totalPronunciations: number;
  /** What is sent to Cloud TTS for one chunk, and its length without SSML tags. */
  render: (chunkText: string) => { input: string; plainCharCount: number; isSsml: boolean; phonemeCount: number };
}

/** Turns a transcript into the exact pieces sent to Cloud TTS, without calling it. */
export function prepareDiscourseForTts(
  rawText: string,
  lang: ChirpTargetLang,
  voiceName: string
): PreparedDiscourse {
  // Both vi-VN-Chirp3-HD-* (without <break>) and vi-VN-Neural2-* / Wavenet-*
  // support colon-free pure-ASCII SSML <phoneme alphabet="ipa"> for authentic Pāli `r`.
  const useVietPaliRSsml = lang === "viet";
  const insertBreakInSsml = isNeural2OrWavenetVoice(voiceName);

  let preparedText = "";
  let totalPronunciations = 0;
  let neural2Placeholders: Array<{ token: string; asciiLabel: string; ipa: string }> = [];

  if (lang === "viet") {
    if (useVietPaliRSsml) {
      const ssmlPrep = prepareVietnameseSsmlForNeural2(rawText);
      preparedText = ssmlPrep.tokenizedText;
      neural2Placeholders = ssmlPrep.placeholders;
      totalPronunciations = ssmlPrep.placeholders.length;
    } else {
      preparedText = prepareVietnameseTextForChirp(rawText);
    }
  } else {
    const enPrep = prepareEnglishTextForChirp(rawText);
    preparedText = enPrep.text;
    totalPronunciations = enPrep.pronunciations.length;
  }

  // SSML expands PALIRTOKEN placeholders into <phoneme> XML tags; keep a
  // comfortable 1300-byte plain chunk budget so SSML stays well under Cloud TTS 5000-byte limit.
  const chunks = splitIntoParagraphChunks(preparedText, useVietPaliRSsml ? 1300 : 1800);

  return {
    chunks,
    charCount: preparedText.length,
    totalPronunciations,
    render: (chunkText) => {
      if (!useVietPaliRSsml) {
        return { input: chunkText, plainCharCount: chunkText.length, isSsml: false, phonemeCount: 0 };
      }
      const rendered = renderVietnameseNeural2SsmlChunk(chunkText, neural2Placeholders, {
        insertBreak: insertBreakInSsml,
      });
      return {
        input: rendered.ssml,
        plainCharCount: rendered.plainCharCount,
        isSsml: true,
        phonemeCount: rendered.phonemeCount,
      };
    },
  };
}

/** Characters Google bills for a transcript: SSML tags count, retries are extra. */
export function countBillableCharacters(rawText: string, lang: ChirpTargetLang, voiceName = DEFAULT_CHIRP_VOICES[lang]): number {
  const prepared = prepareDiscourseForTts(rawText, lang, voiceName);
  return prepared.chunks.reduce((sum, chunk) => sum + prepared.render(chunk.text).input.length, 0);
}

/**
 * Generates a full discourse MP3 (or bounded sample via `maxParagraphs`) using
 * Google Cloud TTS Chirp 3: HD with resumable WAV chunk caching, authentic Pāli
 * pronunciation, natural storytelling paragraph pauses, and broadcast MP3 QA.
 */
export async function generateChirpDiscourseMp3(
  opts: GenerateChirpDiscourseOptions
): Promise<GenerateChirpDiscourseResult> {
  if (
    !opts.allowOverwrite &&
    fs.existsSync(opts.outputMp3Path) &&
    fs.statSync(opts.outputMp3Path).size > 44
  ) {
    throw new Error(
      `Refusing to overwrite existing audio file: ${opts.outputMp3Path}`
    );
  }

  let rawText = fs.readFileSync(opts.inputTextPath, "utf8");
  if (opts.maxParagraphs && opts.maxParagraphs > 0) {
    rawText = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, opts.maxParagraphs)
      .join("\n\n");
  }

  const voiceName = opts.voiceName || DEFAULT_CHIRP_VOICES[opts.lang];
  const speakingRate = opts.speakingRate ?? DEFAULT_SPEAKING_RATE[opts.lang];
  const rawPitch =
    typeof opts.pitch === "number" && Number.isFinite(opts.pitch)
      ? opts.pitch
      : DEFAULT_PITCH[opts.lang];
  const pitch =
    rawPitch !== 0 && isNeural2OrWavenetVoice(voiceName)
      ? Math.max(-10, Math.min(10, rawPitch))
      : undefined;
  const prepared = prepareDiscourseForTts(rawText, opts.lang, voiceName);
  const { chunks, totalPronunciations } = prepared;
  if (chunks.length === 0) {
    throw new Error(`No speakable text found in ${opts.inputTextPath}`);
  }

  if (opts.resumeDir) {
    fs.mkdirSync(opts.resumeDir, { recursive: true });
  }

  const pcmParts: Buffer[] = [];
  const paragraphPauseBytes =
    Math.round(((opts.paragraphPauseMs ?? 600) / 1000) * TARGET_SAMPLE_RATE) * 2;
  const chunkPauseBytes =
    Math.round(((opts.sentenceChunkPauseMs ?? 260) / 1000) * TARGET_SAMPLE_RATE) * 2;
  const paragraphSilence = Buffer.alloc(paragraphPauseBytes);
  const chunkSilence = Buffer.alloc(chunkPauseBytes);

  let usedCustomPronunciationsChunks = 0;
  const customPronunciationWarnings: string[] = [];
  let durationAnomalyRetries = 0;
  const durationAnomalyWarnings: string[] = [];
  const wavBuffers: Array<Buffer | null> = new Array(chunks.length).fill(null);

  // Bounded concurrency (3) speeds up long discourses ~3.5x while preserving
  // deterministic chunk order, resumable cache files, and exact paragraph pauses.
  const CONCURRENCY = 3;
  let nextIndex = 0;

  const worker = async (): Promise<void> => {
    while (true) {
      const i = nextIndex;
      if (i >= chunks.length) break;
      nextIndex += 1;

      const chunk = chunks[i];
      const rendered = prepared.render(chunk.text);
      const effectiveText = rendered.input;
      const effectiveCharCount = rendered.plainCharCount;

      const cacheFile = opts.resumeDir
        ? path.join(opts.resumeDir, `chunk_${String(i).padStart(4, "0")}.wav`)
        : null;

      if (cacheFile && fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 44) {
        const cachedWav = fs.readFileSync(cacheFile);
        const cachedCheck = evaluateChirpChunkDuration({
          charCount: effectiveCharCount,
          pcmByteLength: extractPcmFromWav(cachedWav).length,
          speakingRate,
        });
        if (!cachedCheck.isAnomalous) {
          wavBuffers[i] = cachedWav;
          continue;
        }
      }

      const pronunciations =
        opts.lang === "eng" ? extractEnglishPaliPronunciations(chunk.text, 45) : undefined;

      const MAX_QA_ATTEMPTS = 3;
      let bestSynth: Awaited<ReturnType<typeof synthesizeChirpChunkWav>> | null = null;
      let bestDelta = Infinity;
      let lastCheck: ChunkDurationCheck | null = null;

      for (let qaAttempt = 1; qaAttempt <= MAX_QA_ATTEMPTS; qaAttempt += 1) {
        const synth = await synthesizeChirpChunkWav({
          text: effectiveText,
          lang: opts.lang,
          voiceName,
          speakingRate,
          pitch,
          pronunciations,
          ssml: rendered.isSsml,
          apiKey: opts.apiKey,
        });
        const check = evaluateChirpChunkDuration({
          charCount: effectiveCharCount,
          pcmByteLength: extractPcmFromWav(synth.wavBuffer).length,
          speakingRate,
        });
        const delta = Math.abs(check.durationSec - check.expectedSec);
        if (delta < bestDelta) {
          bestDelta = delta;
          bestSynth = synth;
          lastCheck = check;
        }
        if (!check.isAnomalous) {
          break;
        }
        if (qaAttempt < MAX_QA_ATTEMPTS) {
          durationAnomalyRetries += 1;
        }
      }

      if (!bestSynth) {
        throw new Error(`Failed to synthesize chunk ${i}`);
      }
      if (lastCheck?.isAnomalous) {
        durationAnomalyWarnings.push(
          `chunk ${i}: ${lastCheck.reason} (${lastCheck.durationSec}s vs expected ~${lastCheck.expectedSec}s for ${effectiveCharCount} chars)`
        );
      }

      wavBuffers[i] = bestSynth.wavBuffer;
      if (bestSynth.usedCustomPronunciations || rendered.phonemeCount > 0) {
        usedCustomPronunciationsChunks += 1;
      }
      if (bestSynth.customPronunciationWarning) {
        customPronunciationWarnings.push(bestSynth.customPronunciationWarning);
      }
      if (cacheFile) {
        fs.writeFileSync(cacheFile, bestSynth.wavBuffer);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, chunks.length) }, () => worker())
  );

  for (let i = 0; i < chunks.length; i += 1) {
    const wavBuffer = wavBuffers[i];
    if (!wavBuffer) {
      throw new Error(`Missing synthesized WAV buffer for chunk ${i}.`);
    }
    pcmParts.push(extractPcmFromWav(wavBuffer));
    if (i + 1 < chunks.length) {
      pcmParts.push(chunks[i].isParagraphEnd ? paragraphSilence : chunkSilence);
    }
  }

  const stitchedWav = wrapPcmAsWav(Buffer.concat(pcmParts), TARGET_SAMPLE_RATE, 1, 16);
  const qa = encodeNormalizedMp3AndQa(stitchedWav, opts.outputMp3Path);

  if (opts.resumeDir && fs.existsSync(opts.resumeDir)) {
    fs.rmSync(opts.resumeDir, { recursive: true, force: true });
  }

  return {
    outputMp3Path: opts.outputMp3Path,
    lang: opts.lang,
    voiceName,
    speakingRate,
    ...(pitch !== undefined ? { pitch } : {}),
    chunkCount: chunks.length,
    charCount: prepared.charCount,
    pronunciationCount: totalPronunciations,
    usedCustomPronunciationsChunks,
    customPronunciationWarnings,
    durationAnomalyRetries,
    durationAnomalyWarnings,
    qa,
  };
}

/**
 * Extracts the canonical `archive.json` `discourseMeta` key (e.g.
 * `Aung Thu Kha::Aung Thu Kha::4.005`) from a repo-relative audio path like
 * `public/assets/discourses/audio/Aung Thu Kha/4_viet/4.005_Avijja_Tanha_19.8.2025_viet.mp3`.
 */
export function resolveDiscourseRecordIdFromAudioPath(
  repoRelAudioPath: string
): string | null {
  const norm = repoRelAudioPath.replace(/^\/+/, "").replace(/\\/g, "/");
  const match = norm.match(
    /^public\/assets\/discourses\/audio\/([^/]+)\/[^/]+\/(\d+(?:\.\d+)?)_[^/]+\.(mp3|wav)$/i
  );
  if (!match) return null;
  const [, sayadaw, num] = match;
  return `${sayadaw}::${sayadaw}::${num}`;
}

/**
 * Mandatory Pre-Flight Guard (ADR-016):
 * Checks whether an audio file is already registered in `public/content/archive.json`
 * under `discourseMeta[recordId].externalAudioUrls[lang]`, preventing duplicate TTS
 * synthesis for Archive.org or Google Drive hosted discourses.
 */
export function findExistingExternalAudioInArchiveJson(params: {
  archiveJsonPath: string;
  repoRelAudioPath: string;
  lang: ChirpTargetLang | "burm";
}): string | null {
  if (!fs.existsSync(params.archiveJsonPath)) return null;
  const recordId = resolveDiscourseRecordIdFromAudioPath(params.repoRelAudioPath);
  if (!recordId) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(params.archiveJsonPath, "utf8")) as {
      discourseMeta?: Record<
        string,
        { externalAudioUrls?: Partial<Record<"burm" | "eng" | "viet", string>> }
      >;
    };
    const url = raw.discourseMeta?.[recordId]?.externalAudioUrls?.[params.lang]?.trim();
    return url || null;
  } catch {
    return null;
  }
}

export type PaliFlashcardLang = "pali" | "burm" | "eng" | "viet";

export interface PaliFlashcardInput {
  id: string;
  pali: string;
  burmese: string;
  englishTerm: string;
  vietnameseTerm: string;
  phoneticEn: string;
  phoneticVi: string;
  phoneticMy: string;
}

function normalizeBurmesePhoneticForCloudTts(phoneticMy: string): string {
  const cleaned = phoneticMy
    .replace(/·/g, ", ")
    .replace(/\./g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned
    .toLowerCase()
    .split(/([,\s]+)/)
    .map((part) => {
      if (!part || /^[,\s]+$/.test(part)) return part;
      return part
        .split("-")
        .map((syl) => {
          let s = syl.trim();
          if (!s) return "";
          s = s.replace(/^ht/, "t").replace(/^hs/, "s");
          if (s === "than") s = "thun";
          s = s.replace(/([^aeiou])i$/, "$1ee").replace(/([^aeiou])u$/, "$1oo");
          s = s.replace(/eik$/, "ayk");
          return s;
        })
        .filter(Boolean)
        .join(" ");
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates a compact static MP3 pronunciation clip for a single Pāli flashcard
 * (`public/assets/pali/audio/<termId>_<lang>.mp3`) via Cloud TTS Chirp 3: HD.
 * Strictly skips if a valid `.wav` or `.mp3` clip already exists (ADR-016).
 */
export async function synthesizePaliFlashcardMp3(params: {
  term: PaliFlashcardInput;
  lang: PaliFlashcardLang;
  outputDir: string;
  vietLookup?: Map<string, string>;
  apiKey?: string;
}): Promise<{ status: "skipped" | "generated"; filename: string; bytes: number }> {
  const { term, lang, outputDir } = params;
  fs.mkdirSync(outputDir, { recursive: true });

  const wavFilename = `${term.id}_${lang}.wav`;
  const mp3Filename = `${term.id}_${lang}.mp3`;
  const wavPath = path.join(outputDir, wavFilename);
  const mp3Path = path.join(outputDir, mp3Filename);

  if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 44) {
    return { status: "skipped", filename: wavFilename, bytes: fs.statSync(wavPath).size };
  }
  if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 44) {
    return { status: "skipped", filename: mp3Filename, bytes: fs.statSync(mp3Path).size };
  }

  const apiKey = (params.apiKey ?? process.env.GOOGLE_CLOUD_API_KEY ?? "").trim();
  if (!apiKey) {
    throw new Error("Missing GOOGLE_CLOUD_API_KEY for flashcard TTS synthesis.");
  }

  let languageCode = "en-US";
  let voiceName = DEFAULT_CHIRP_VOICES.eng;
  let speakingRate = 0.88;
  let text = "";
  let pronunciations: CustomPronunciationEntry[] = [];

  if (lang === "pali") {
    text = term.pali.trim();
    speakingRate = 0.84;
    const ipa = paliToIpa(text);
    if (ipa) {
      pronunciations = [
        {
          phrase: text,
          phoneticEncoding: "PHONETIC_ENCODING_IPA",
          pronunciation: ipa,
        },
      ];
    }
  } else if (lang === "eng") {
    text = term.englishTerm.trim() || term.pali.trim();
    speakingRate = 0.92;
    pronunciations = extractEnglishPaliPronunciations(text);
  } else if (lang === "viet") {
    languageCode = "vi-VN";
    voiceName = DEFAULT_CHIRP_VOICES.viet;
    speakingRate = 0.92;
    const lookup = params.vietLookup ?? loadVietPaliLookupMap();
    const cleanedVi = term.vietnameseTerm.replace(/\s*\/\s*/g, ", ").trim();
    text = prepareVietnameseTextForChirp(cleanedVi || term.pali, lookup);
  } else {
    // Burmese: Cloud TTS has no native my-MM voice; speak clear Sayadaw romanized phonetics
    text =
      normalizeBurmesePhoneticForCloudTts(term.phoneticMy) ||
      term.phoneticEn ||
      term.pali;
    speakingRate = 0.82;
  }

  const callCloudTtsMp3 = async (usePronunciations: boolean): Promise<Response> => {
    const input: Record<string, unknown> = { text };
    if (usePronunciations && languageCode === "en-US" && pronunciations.length > 0) {
      input.customPronunciations = { pronunciations };
    }
    return fetch(CHIRP_TTS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        input,
        voice: { languageCode, name: voiceName },
        audioConfig: {
          audioEncoding: "MP3",
          sampleRateHertz: TARGET_SAMPLE_RATE,
          speakingRate,
        },
      }),
      signal: AbortSignal.timeout(30000),
    });
  };

  const callWithRetry = async (usePronunciations: boolean): Promise<Response> => {
    let lastResp: Response | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const r = await callCloudTtsMp3(usePronunciations);
      lastResp = r;
      if (r.status !== 429 && r.status !== 503) {
        return r;
      }
      const waitMs = Math.min(25000, 4000 * (attempt + 1));
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    return lastResp!;
  };

  let resp = await callWithRetry(pronunciations.length > 0);
  if (!resp.ok && resp.status === 400 && pronunciations.length > 0) {
    // Fallback cleanly without custom IPA override (or phonetic syllables for Pāli)
    if (lang === "pali" && term.phoneticEn) {
      text = term.phoneticEn.replace(/-/g, " ");
    }
    resp = await callWithRetry(false);
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(
      `Flashcard Cloud TTS failed for ${term.id}_${lang} (HTTP ${resp.status}): ${errText.slice(0, 260)}`
    );
  }

  const data = (await resp.json()) as { audioContent?: string };
  if (!data.audioContent) {
    throw new Error(`Flashcard Cloud TTS returned empty audio for ${term.id}_${lang}.`);
  }

  const mp3Buf = Buffer.from(data.audioContent, "base64");
  if (mp3Buf.length <= 44) {
    throw new Error(`Flashcard Cloud TTS returned tiny audio (${mp3Buf.length} B) for ${term.id}_${lang}.`);
  }

  const tmpPath = `${mp3Path}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, mp3Buf);
  fs.renameSync(tmpPath, mp3Path);

  return { status: "generated", filename: mp3Filename, bytes: mp3Buf.length };
}


