import { GoogleGenAI } from "@google/genai";
import fs from "node:fs";
import path from "node:path";

export const GEMINI_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const GEMINI_TTS_FLASH_MODEL = "gemini-3.8-flash-tts";
export const DEFAULT_GEMINI_VOICE = "Charon";
export const TARGET_SAMPLE_RATE = 24000;

export type TtsTargetLang = "eng" | "viet";

// Audio TTS requires v1beta (SDK 3.0+ defaults to v1).
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

/**
 * Canonical Pāli dictionary covering Ovāda Kathā discourses (001-012) and
 * practice guides, adapted from make_tts.py with authentic Theravāda phonetics
 * for both English and Vietnamese narration.
 */
interface PaliPronunciationEntry {
  /** Match patterns (case-insensitive, word-bounded). */
  match: RegExp;
  /** Diacritic spelling to use inside English text so TTS reads vowel lengths & palatals accurately. */
  enDisplay: string;
  /** Phonetic hint passed into speech_metadata.style when this term appears in a chunk. */
  hintEn: string;
  hintVi: string;
}

function paliPattern(body: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, "giu");
}

const PALI_GLOSSARY: PaliPronunciationEntry[] = [
  {
    match: paliPattern(
      "Vayadhamm[aā]\\s+sa[nṅ]kh[aā]r[aā]\\s+appam[aā]dena\\s+samp[aā]detha"
    ),
    enDisplay: "Vayadhammā saṅkhārā appamādena sampādetha",
    hintEn:
      "Vayadhammā saṅkhārā appamādena sampādetha = 'va-ya-dham-mah, sang-khah-rah, ap-pa-mah-de-na sam-pah-de-tha' (soft aspirated dh/kh/th, crisp tapped r)",
    hintVi:
      "Vayadhammā saṅkhārā appamādena sampādetha đọc là 'va-ya-đham-ma, sang-kha-ra, áp-pa-ma-đê-na sam-pa-đê-tha' (âm r rung rõ, không đọc thành d/z)",
  },
  {
    match: paliPattern("Pacchima\\s+Ov[aā]da"),
    enDisplay: "Pacchima Ovāda",
    hintEn:
      "Pacchima Ovāda = 'pat-chi-ma oh-vah-da' (geminated t-ch, NOT 'pack-ee-ma')",
    hintVi: "Pacchima Ovāda đọc là 'pát-chi-ma ô-va-đa'",
  },
  {
    match: paliPattern("Ov[aā]da\\s+Kath[aā]"),
    enDisplay: "Ovāda Kathā",
    hintEn: "Ovāda Kathā = 'oh-vah-da ka-thah' (aspirated th, open vowels)",
    hintVi: "Ovāda Kathā đọc là 'ô-va-đa ka-tha'",
  },
  {
    match: paliPattern("[AĀ]j[iī]va[tṭ][tṭ]hamaka-s[iī]la"),
    enDisplay: "Ājīvaṭṭhamaka-sīla",
    hintEn: "Ājīvaṭṭhamaka-sīla = 'ah-jee-vat-tha-ma-ka see-la'",
    hintVi: "Ājīvaṭṭhamaka-sīla đọc là 'a-gi-vát-tha-ma-ka si-la'",
  },
  {
    match: paliPattern("yoniso\\s+manasik[aā]ra"),
    enDisplay: "yoniso manasikāra",
    hintEn: "yoniso manasikāra = 'yo-ni-so ma-na-si-kah-ra' (clear tapped r)",
    hintVi: "yoniso manasikāra đọc là 'yô-ni-sô ma-na-si-ka-ra' (r rung rõ)",
  },
  {
    match: paliPattern("Parinibb[aā]na"),
    enDisplay: "Parinibbāna",
    hintEn: "Parinibbāna = 'pa-ri-nib-bah-na' (tapped r, double b)",
    hintVi: "Parinibbāna đọc là 'pa-ri-níp-ba-na'",
  },
  {
    match: paliPattern("Nibb[aā]na"),
    enDisplay: "Nibbāna",
    hintEn: "Nibbāna = 'nib-bah-na'",
    hintVi: "Nibbāna đọc là 'níp-ba-na'",
  },
  {
    match: paliPattern("suta-pa[nñ][nñ][aā]"),
    enDisplay: "suta-paññā",
    hintEn: "suta-paññā = 'su-ta pan-nyah' (palatal ññ = n-ny, NOT 'pan-na')",
    hintVi: "suta-paññā đọc là 'su-ta păn-nha'",
  },
  {
    match: paliPattern("dhamma-p[iī]ti"),
    enDisplay: "dhamma-pīti",
    hintEn: "dhamma-pīti = 'dham-ma pee-ti' (long ee)",
    hintVi: "dhamma-pīti đọc là 'đăm-ma pi-ti'",
  },
  {
    match: paliPattern("cetan[aā]"),
    enDisplay: "cetanā",
    hintEn: "cetanā = 'che-ta-nah' ('c' is ALWAYS 'ch', never 's')",
    hintVi: "cetanā đọc là 'chê-ta-na' (âm c đọc là ch)",
  },
  {
    match: paliPattern("mu[nñ]ca"),
    enDisplay: "muñca",
    hintEn: "muñca = 'mun-cha' (palatal ñc = n-ch, never 'munka')",
    hintVi: "muñca đọc là 'mun-cha'",
  },
  {
    match: paliPattern("pubba"),
    enDisplay: "pubba",
    hintEn: "pubba = 'pub-ba' (geminated b)",
    hintVi: "pubba đọc là 'púp-ba'",
  },
  {
    match: paliPattern("apara"),
    enDisplay: "apara",
    hintEn: "apara = 'a-pa-ra' (clear tapped r)",
    hintVi: "apara đọc là 'a-pa-ra' (âm r rõ)",
  },
  {
    match: paliPattern("sam[aā]dhi"),
    enDisplay: "samādhi",
    hintEn: "samādhi = 'sa-mah-dhi'",
    hintVi: "samādhi đọc là 'sa-ma-đi'",
  },
  {
    match: paliPattern("s[iī]la"),
    enDisplay: "sīla",
    hintEn: "sīla = 'see-la'",
    hintVi: "sīla đọc là 'si-la'",
  },
  {
    match: paliPattern("d[aā]na"),
    enDisplay: "dāna",
    hintEn: "dāna = 'dah-na'",
    hintVi: "dāna đọc là 'đa-na'",
  },
  {
    match: paliPattern("viriya"),
    enDisplay: "viriya",
    hintEn: "viriya = 'vi-ri-ya' (clear tapped r)",
    hintVi: "viriya đọc là 'vi-ri-ya' (âm r rung rõ, không đọc 'vi-di-a')",
  },
  {
    match: paliPattern("saddh[aā]"),
    enDisplay: "saddhā",
    hintEn: "saddhā = 'sad-dhah' (aspirated d-dh)",
    hintVi: "saddhā đọc là 'sát-đa'",
  },
  {
    match: paliPattern("appam[aā]da"),
    enDisplay: "appamāda",
    hintEn: "appamāda = 'ap-pa-mah-da'",
    hintVi: "appamāda đọc là 'áp-pa-ma-đa'",
  },
  {
    match: paliPattern("hiri"),
    enDisplay: "hiri",
    hintEn: "hiri = 'hi-ri' (clear tapped r)",
    hintVi: "hiri đọc là 'hi-ri' (âm r rung rõ, không đọc 'hi-di')",
  },
  {
    match: paliPattern("ottappa"),
    enDisplay: "ottappa",
    hintEn: "ottappa = 'ot-tap-pa' (geminated tt and pp)",
    hintVi: "ottappa đọc là 'ót-táp-pa'",
  },
  {
    match: paliPattern("santi"),
    enDisplay: "santi",
    hintEn: "santi = 'san-ti'",
    hintVi: "santi đọc là 'san-ti'",
  },
  {
    match: paliPattern("moha"),
    enDisplay: "moha",
    hintEn: "moha = 'moh-ha'",
    hintVi: "moha đọc là 'mô-ha'",
  },
  {
    match: paliPattern("S[aā]dhu(?:\\s*[!,.…]+\\s*S[aā]dhu)*"),
    enDisplay: "Sādhu, Sādhu, Sādhu",
    hintEn:
      "Sādhu = 'sah-dhoo', spoken calmly and reverently with a gentle pause between each repetition",
    hintVi: "Sādhu đọc trang nghiêm, chậm rãi 'sa-đu'",
  },
  {
    match: paliPattern("Vipassan[aā]"),
    enDisplay: "Vipassanā",
    hintEn: "Vipassanā = 'vi-pas-sa-nah'",
    hintVi: "Vipassanā đọc là 'vi-pát-sa-na'",
  },
  {
    match: paliPattern("sa[nṅ]kh[aā]ra"),
    enDisplay: "saṅkhāra",
    hintEn: "saṅkhāra = 'sang-khah-ra'",
    hintVi: "saṅkhāra đọc là 'sang-kha-ra'",
  },
  {
    match: paliPattern("agati"),
    enDisplay: "agati",
    hintEn: "agati = 'a-ga-ti' (short open vowels)",
    hintVi: "agati đọc là 'a-ga-ti'",
  },
  {
    match: paliPattern("Brahmavih[aā]ra"),
    enDisplay: "Brahmavihāra",
    hintEn: "Brahmavihāra = 'brah-ma-vi-hah-ra' (clear tapped r)",
    hintVi: "Brahmavihāra đọc là 'bra-ma-vi-ha-ra' (âm r rung rõ)",
  },
  {
    match: paliPattern("Satipa[tṭ][tṭ]h[aā]na"),
    enDisplay: "Satipaṭṭhāna",
    hintEn: "Satipaṭṭhāna = 'sa-ti-pat-thah-na' (geminated aspirated t-th)",
    hintVi: "Satipaṭṭhāna đọc là 'sa-ti-pát-tha-na'",
  },
  {
    match: paliPattern("di[tṭ][tṭ]hi"),
    enDisplay: "diṭṭhi",
    hintEn: "diṭṭhi = 'dit-thi' (geminated aspirated t-th)",
    hintVi: "diṭṭhi đọc là 'đít-thi'",
  },
  {
    match: paliPattern("pam[aā]da"),
    enDisplay: "pamāda",
    hintEn: "pamāda = 'pa-mah-da'",
    hintVi: "pamāda đọc là 'pa-ma-đa'",
  },
  {
    match: paliPattern("anicca"),
    enDisplay: "anicca",
    hintEn: "anicca = 'a-nich-cha' ('cc' is ALWAYS 'ch-ch', NEVER 'a-nik-ka')",
    hintVi: "anicca đọc là 'a-ních-cha' (âm cc đọc là ch, không đọc 'a-níc-ca')",
  },
  {
    match: paliPattern("dukkha"),
    enDisplay: "dukkha",
    hintEn: "dukkha = 'duk-kha' (aspirated k-kh)",
    hintVi: "dukkha đọc là 'đúc-kha'",
  },
  {
    match: paliPattern("anatt[aā]"),
    enDisplay: "anattā",
    hintEn: "anattā = 'a-nat-tah' (geminated t-t)",
    hintVi: "anattā đọc là 'a-nát-ta'",
  },
  {
    match: paliPattern("sa[mṁṃ]s[aā]ra"),
    enDisplay: "saṃsāra",
    hintEn:
      "saṃsāra = 'sum-SAA-rah' (short 'a' + nasal 'ṃ' before 's', long 'ā', tapped 'r'; NEVER English 'sam-sair-uh' or 'sang-sara')",
    hintVi:
      "saṃsāra đọc là 'Săm-sa-ra' (âm ṃ mũi nhẹ trước s, âm r rung rõ, không đọc 'd/z')",
  },
  {
    match: paliPattern("pa[tṭ]iccasamupp[aā]da"),
    enDisplay: "paṭiccasamuppāda",
    hintEn: "paṭiccasamuppāda = 'pa-titch-cha sa-moop-pah-da' ('cc' is ALWAYS 'ch-ch')",
    hintVi: "paṭiccasamuppāda đọc là 'pa-tích-cha-sa-múp-pa-đa'",
  },
  {
    match: paliPattern("kamma[tṭ][tṭ]h[aā]na"),
    enDisplay: "kammaṭṭhāna",
    hintEn: "kammaṭṭhāna = 'kam-mat-thah-na'",
    hintVi: "kammaṭṭhāna đọc là 'căm-mát-tha-na'",
  },
  {
    match: paliPattern("uposatha"),
    enDisplay: "uposatha",
    hintEn: "uposatha = 'oo-poh-sa-tha' (aspirated th, open vowels)",
    hintVi: "uposatha đọc là 'u-pô-sa-tha'",
  },
  {
    match: paliPattern("jh[aā]na"),
    enDisplay: "jhāna",
    hintEn: "jhāna = 'jah-na' (soft aspirated jh, long ā)",
    hintVi: "jhāna đọc là 'gia-na'",
  },
  {
    match: paliPattern("[nñ][aā][nṇ]a"),
    enDisplay: "ñāṇa",
    hintEn: "ñāṇa = 'nyah-na' (palatal ñ = ny)",
    hintVi: "ñāṇa đọc là 'nha-na'",
  },
  {
    match: paliPattern("Namo\\s+tassa\\s+bhagavato\\s+arahato\\s+samm[aā]sambuddhassa"),
    enDisplay: "Namo tassa bhagavato arahato sammāsambuddhassa",
    hintEn:
      "Namo tassa bhagavato arahato sammāsambuddhassa = 'na-moh tas-sa bha-ga-va-toh a-ra-ha-toh sam-mah-sam-bud-dhas-sa' (reverent, steady Pāli chanting rhythm)",
    hintVi:
      "Namo tassa bhagavato arahato sammāsambuddhassa đọc trang nghiêm 'na-mô tát-sa ba-ga-va-tô a-ra-ha-tô săm-ma-săm-bút-đát-sa'",
  },
  {
    match: paliPattern("khandh[aā]"),
    enDisplay: "khandha",
    hintEn: "khandha = 'khan-dha' (aspirated kh and dh)",
    hintVi: "khandha đọc là 'khăn-đa'",
  },
  {
    match: paliPattern("r[uū]pa-n[aā]ma"),
    enDisplay: "rūpa-nāma",
    hintEn: "rūpa-nāma = 'roo-pa nah-ma' (tapped r, long ū and ā)",
    hintVi: "rūpa-nāma đọc là 'ru-pa na-ma' (âm r rung rõ)",
  },
  {
    match: paliPattern("bh[aā]van[aā]"),
    enDisplay: "bhāvanā",
    hintEn: "bhāvanā = 'bhah-va-nah'",
    hintVi: "bhāvanā đọc là 'ba-va-na'",
  },
  {
    match: paliPattern("S[aā]sana"),
    enDisplay: "Sāsana",
    hintEn: "Sāsana = 'sah-sa-na'",
    hintVi: "Sāsana đọc là 'sa-sa-na'",
  },
  {
    match: paliPattern("Araha[mṁṃ]"),
    enDisplay: "Arahaṃ",
    hintEn: "Arahaṃ = 'a-ra-hum' (tapped r)",
    hintVi: "Arahaṃ đọc là 'a-ra-hăm' (âm r rung rõ)",
  },
  {
    match: paliPattern("kamma"),
    enDisplay: "kamma",
    hintEn: "kamma = 'kam-ma' (geminated m-m)",
    hintVi: "kamma đọc là 'căm-ma'",
  },
  // Curated Eight Precepts / Tisaraṇa / Uposatha liturgical Pāli entries synced from
  // theartofnoting/dhamma-viet-tts-pipeline/dictionaries/pali_viet_tts_dictionary.csv
  {
    match: paliPattern("Buddha[mṁṃ]\\s+dhamma[nñ]ca\\s+sa[nṅ]gha[nñ]ca\\s+vippasannena\\s+cetas[aā]"),
    enDisplay: "Buddhaṃ dhammañca saṅghañca vippasannena cetasā",
    hintEn:
      "Buddhaṃ dhammañca saṅghañca vippasannena cetasā = 'bood-dhum dhum-mun-cha sung-ghun-cha vip-pa-sun-neh-na cheh-ta-sah' (palatal ñc = n-ch, c = ch)",
    hintVi:
      "Buddhaṃ dhammañca saṅghañca vippasannena cetasā đọc là 'Bút đăm đăm măn cha săng găn cha víp pa săn nê na chê ta sa'",
  },
  {
    match: paliPattern("Ratana"),
    enDisplay: "Ratana",
    hintEn: "Ratana = 'ra-ta-na' (clear tapped r, open vowels)",
    hintVi: "Ratana đọc là 'Ra ta na'",
  },
  {
    match: paliPattern("byasana"),
    enDisplay: "byasana",
    hintEn: "byasana = 'bya-sa-na'",
    hintVi: "byasana đọc là 'bia sa na'",
  },
  {
    match: paliPattern("Magga"),
    enDisplay: "Magga",
    hintEn: "Magga = 'mug-ga' (geminated hard g-g)",
    hintVi: "Magga đọc là 'mắc ga'",
  },
  {
    match: paliPattern("Phala"),
    enDisplay: "Phala",
    hintEn: "Phala = 'pha-la' (aspirated p-h, NEVER English 'f')",
    hintVi: "Phala đọc là 'pha la'",
  },
  {
    match: paliPattern("Dutiyampi\\s+buddha[mṁṃ]\\s+sara[nṇ]a[mṁṃ]\\s+gacch[aā]mi"),
    enDisplay: "Dutiyampi buddhaṃ saraṇaṃ gacchāmi",
    hintEn:
      "Dutiyampi buddhaṃ saraṇaṃ gacchāmi = 'doo-ti-yum-pi bood-dhum sa-ra-num gut-chah-mi' (cch = t-ch, tapped r)",
    hintVi:
      "Dutiyampi buddhaṃ saraṇaṃ gacchāmi đọc là 'Đu ti yăm pi bút đăm sa ra năm gát cha mi'",
  },
  {
    match: paliPattern("dutiyampi\\s+dhamma[mṁṃ]\\s+sara[nṇ]a[mṁṃ]\\s+gacch[aā]mi"),
    enDisplay: "dutiyampi dhammaṃ saraṇaṃ gacchāmi",
    hintEn:
      "dutiyampi dhammaṃ saraṇaṃ gacchāmi = 'doo-ti-yum-pi dhum-mum sa-ra-num gut-chah-mi'",
    hintVi:
      "dutiyampi dhammaṃ saraṇaṃ gacchāmi đọc là 'đu ti yăm pi đăm măm sa ra năm gát cha mi'",
  },
  {
    match: paliPattern("dutiyampi\\s+sa[nṅ]gha[mṁṃ]\\s+sara[nṇ]a[mṁṃ]\\s+gacch[aā]mi"),
    enDisplay: "dutiyampi saṅghaṃ saraṇaṃ gacchāmi",
    hintEn:
      "dutiyampi saṅghaṃ saraṇaṃ gacchāmi = 'doo-ti-yum-pi sung-ghum sa-ra-num gut-chah-mi'",
    hintVi:
      "dutiyampi saṅghaṃ saraṇaṃ gacchāmi đọc là 'đu ti yăm pi săng găm sa ra năm gát cha mi'",
  },
  {
    match: paliPattern("Tisara[nṇ]a-gamana[mṁṃ]\\s+paripu[nṇ][nṇ]a[mṁṃ]"),
    enDisplay: "Tisaraṇa-gamanaṃ paripuṇṇaṃ",
    hintEn:
      "Tisaraṇa-gamanaṃ paripuṇṇaṃ = 'ti-sa-ra-na ga-ma-num pa-ri-poon-num'",
    hintVi:
      "Tisaraṇa-gamanaṃ paripuṇṇaṃ đọc là 'Ti sa ra na ga ma năm pa ri pún năm'",
  },
  {
    match: paliPattern("p[aā][nṇ][aā]tip[aā]t[aā]"),
    enDisplay: "pāṇātipātā",
    hintEn: "pāṇātipātā = 'pah-nah-ti-pah-tah'",
    hintVi: "pāṇātipātā đọc là 'pa na ti pa ta'",
  },
  {
    match: paliPattern("verama[nṇ][iī]"),
    enDisplay: "veramaṇī",
    hintEn: "veramaṇī = 'veh-ra-ma-nee' (tapped r, long final ee)",
    hintVi: "veramaṇī đọc là 'vê ra ma ni'",
  },
  {
    match: paliPattern("sikkh[aā]pada[mṁṃ]"),
    enDisplay: "sikkhāpadaṃ",
    hintEn: "sikkhāpadaṃ = 'sik-khah-pa-dum' (aspirated k-kh)",
    hintVi: "sikkhāpadaṃ đọc là 'sích kha pa đăm'",
  },
  {
    match: paliPattern("sam[aā]diy[aā]mi"),
    enDisplay: "samādiyāmi",
    hintEn: "samādiyāmi = 'sa-mah-di-yah-mi'",
    hintVi: "samādiyāmi đọc là 'sa ma đi ya mi'",
  },
  {
    match: paliPattern("Adinn[aā]d[aā]n[aā]"),
    enDisplay: "Adinnādānā",
    hintEn: "Adinnādānā = 'a-din-nah-dah-nah'",
    hintVi: "Adinnādānā đọc là 'A đin na đa na'",
  },
  {
    match: paliPattern("Abrahmacariy[aā]"),
    enDisplay: "Abrahmacariyā",
    hintEn: "Abrahmacariyā = 'ab-brah-ma-cha-ri-yah' ('c' = 'ch', tapped r)",
    hintVi: "Abrahmacariyā đọc là 'Áp ba ra ma cha ri ya'",
  },
  {
    match: paliPattern("Mus[aā]v[aā]d[aā]"),
    enDisplay: "Musāvādā",
    hintEn: "Musāvādā = 'moo-sah-vah-dah'",
    hintVi: "Musāvādā đọc là 'Mu sa va đa'",
  },
  {
    match: paliPattern("Sur[aā]-meraya-majja-pam[aā]da-[tṭ][tṭ]h[aā]n[aā]"),
    enDisplay: "Surā-meraya-majja-pamāda-ṭṭhānā",
    hintEn:
      "Surā-meraya-majja-pamāda-ṭṭhānā = 'soo-rah meh-ra-ya muj-ja pa-mah-da-tthah-nah'",
    hintVi:
      "Surā-meraya-majja-pamāda-ṭṭhānā đọc là 'Su ra mê ra ya mát gia pa ma đa tha na'",
  },
  {
    match: paliPattern("Vik[aā]la-bhojan[aā]"),
    enDisplay: "Vikāla-bhojanā",
    hintEn: "Vikāla-bhojanā = 'vi-kah-la bhoh-ja-nah'",
    hintVi: "Vikāla-bhojanā đọc là 'Vi ca la bô gia na'",
  },
  {
    match: paliPattern("Nacca-g[iī]ta-v[aā]dita-vis[uū]ka-dassan[aā]"),
    enDisplay: "Nacca-gīta-vādita-visūka-dassanā",
    hintEn:
      "Nacca-gīta-vādita-visūka-dassanā = 'nut-cha gee-ta vah-di-ta vi-soo-ka dus-sa-nah' (cc = t-ch, hard g)",
    hintVi:
      "Nacca-gīta-vādita-visūka-dassanā đọc là 'Nát cha ghi ta, va đi ta, vi su ca đát sa na'",
  },
  {
    match: paliPattern("m[aā]l[aā]-gandha-vilepana-dh[aā]ra[nṇ]a-ma[nṇ][dḍ]ana-vibh[uū]sa[nṇ]a-[tṭ][tṭ]h[aā]n[aā]"),
    enDisplay: "mālā-gandha-vilepana-dhāraṇa-maṇḍana-vibhūsaṇa-ṭṭhānā",
    hintEn:
      "mālā-gandha-vilepana-dhāraṇa-maṇḍana-vibhūsaṇa-ṭṭhānā = 'mah-lah gun-dha vi-leh-pa-na dhah-ra-na mun-da-na vi-bhoo-sa-na-tthah-nah'",
    hintVi:
      "mālā-gandha-vilepana-dhāraṇa-maṇḍana-vibhūsaṇa-ṭṭhānā đọc là 'ma la găn đa, vi lê pa na đa ra na, măn đa na vi bu sa na tha na'",
  },
  {
    match: paliPattern("Uc-?c[aā]sayana-mah[aā]sayana"),
    enDisplay: "Uccāsayana-mahāsayana",
    hintEn:
      "Uccāsayana-mahāsayana = 'oot-chah-sa-ya-na ma-hah-sa-ya-na' (cc = t-ch)",
    hintVi: "Uccāsayana-mahāsayana đọc là 'Út cha sa ya na, ma ha sa ya na'",
  },
  {
    match: paliPattern("Tisara[nṇ]ena\\s+saha\\s+a[tṭ][tṭ]ha[nṅ]ga-samann[aā]gata[mṁṃ]"),
    enDisplay: "Tisaraṇena saha aṭṭhaṅga-samannāgataṃ",
    hintEn:
      "Tisaraṇena saha aṭṭhaṅga-samannāgataṃ = 'ti-sa-ra-neh-na sa-ha ut-thung-ga sa-mun-nah-ga-tum'",
    hintVi:
      "Tisaraṇena saha aṭṭhaṅga-samannāgataṃ đọc là 'Ti sa ra nê na sa ha át thăng ga sa măn na ga tăm'",
  },
  {
    match: paliPattern("uposatha-s[iī]la[mṁṃ]\\s+dhamma[mṁṃ]\\s+s[aā]dhuka[mṁṃ]"),
    enDisplay: "uposatha-sīlaṃ dhammaṃ sādhukaṃ",
    hintEn:
      "uposatha-sīlaṃ dhammaṃ sādhukaṃ = 'oo-poh-sa-tha see-lum dhum-mum sah-dhoo-kum'",
    hintVi:
      "uposatha-sīlaṃ dhammaṃ sādhukaṃ đọc là 'u pô sa tha si lăm đăm măm sa đu căng'",
  },
  {
    match: paliPattern("katv[aā]\\s+appam[aā]dena\\s+samp[aā]detha"),
    enDisplay: "katvā appamādena sampādetha",
    hintEn:
      "katvā appamādena sampādetha = 'kut-vah ap-pa-mah-deh-na sum-pah-deh-tha'",
    hintVi:
      "katvā appamādena sampādetha đọc là 'cát va áp pa ma đê na săm pa đê tha'",
  },
  // High-frequency Theravāda Pāli terms across Folder 01 (1.007) & Folder 04 (4.001–4.012)
  {
    match: paliPattern("pa[nñ][nñ][aā]"),
    enDisplay: "paññā",
    hintEn: "paññā = 'pun-nyah' (palatal ññ = n-ny, NOT 'pan-na')",
    hintVi: "paññā đọc là 'păn nha'",
  },
  {
    match: paliPattern("Bhante"),
    enDisplay: "Bhante",
    hintEn: "Bhante = 'bhun-teh' (aspirated bh, soft dental t, open 'eh')",
    hintVi: "Bhante đọc là 'Ban tê'",
  },
  {
    match: paliPattern("bhava[nṅ]ga"),
    enDisplay: "bhavaṅga",
    hintEn: "bhavaṅga = 'bha-vung-ga' (soft aspirated bh, velar ng-g)",
    hintVi: "bhavaṅga đọc là 'ba văng ga'",
  },
  {
    match: paliPattern("citta"),
    enDisplay: "citta",
    hintEn: "citta = 'chit-ta' ('c' ALWAYS 'ch', geminated t-t)",
    hintVi: "citta đọc là 'chít ta'",
  },
  {
    match: paliPattern("nimitta"),
    enDisplay: "nimitta",
    hintEn: "nimitta = 'ni-mit-ta' (crisp geminated t-t, open final a)",
    hintVi: "nimitta đọc là 'ni mít ta'",
  },
  {
    match: paliPattern("arahato"),
    enDisplay: "arahato",
    hintEn: "arahato = 'a-ra-ha-toh' (clear tapped r, never d/z)",
    hintVi: "arahato đọc là 'a ra ha tô' (âm r rung rõ, không đọc thành d/z)",
  },
  {
    match: paliPattern("r[uū]pa"),
    enDisplay: "rūpa",
    hintEn: "rūpa = 'roo-pa' (tapped r, long oo)",
    hintVi: "rūpa đọc là 'ru pa' (âm r rung rõ)",
  },
  {
    match: paliPattern("n[aā]ma"),
    enDisplay: "nāma",
    hintEn: "nāma = 'nah-ma' (long ā)",
    hintVi: "nāma đọc là 'na ma'",
  },
  {
    match: paliPattern("vedan[aā]"),
    enDisplay: "vedanā",
    hintEn: "vedanā = 'veh-da-nah' (pure open vowels)",
    hintVi: "vedanā đọc là 'vê đa na'",
  },
  {
    match: paliPattern("sa[nñ][nñ][aā]"),
    enDisplay: "saññā",
    hintEn: "saññā = 'sun-nyah' (palatal ññ = n-ny)",
    hintVi: "saññā đọc là 'săn nha'",
  },
  {
    match: paliPattern("vi[nñ][nñ][aā][nṇ]a"),
    enDisplay: "viññāṇa",
    hintEn: "viññāṇa = 'vin-nyah-na' (palatal ññ = n-ny)",
    hintVi: "viññāṇa đọc là 'vinh nha na'",
  },
  {
    match: paliPattern("avijj[aā]"),
    enDisplay: "avijjā",
    hintEn: "avijjā = 'a-vij-jah' (geminated j-j)",
    hintVi: "avijjā đọc là 'a vít gia'",
  },
  {
    match: paliPattern("ta[nṇ]h[aā]"),
    enDisplay: "taṇhā",
    hintEn: "taṇhā = 'tun-hah' (distinct n-h)",
    hintVi: "taṇhā đọc là 'tăn ha'",
  },
  {
    match: paliPattern("up[aā]d[aā]na"),
    enDisplay: "upādāna",
    hintEn: "upādāna = 'oo-pah-dah-na'",
    hintVi: "upādāna đọc là 'u pa đa na'",
  },
  {
    match: paliPattern("kiles[aā]"),
    enDisplay: "kilesa",
    hintEn: "kilesa = 'ki-leh-sa'",
    hintVi: "kilesa đọc là 'ki lê sa'",
  },
  {
    match: paliPattern("sacca"),
    enDisplay: "sacca",
    hintEn: "sacca = 'sut-cha' ('cc' is ALWAYS 't-ch')",
    hintVi: "sacca đọc là 'sát cha'",
  },
  {
    match: paliPattern("va[tṭ][tṭ]a"),
    enDisplay: "vaṭṭa",
    hintEn: "vaṭṭa = 'vut-ta' (geminated t-t)",
    hintVi: "vaṭṭa đọc là 'vát ta'",
  },
  {
    match: paliPattern("kal[aā]pa"),
    enDisplay: "kalāpa",
    hintEn: "kalāpa = 'ka-lah-pa'",
    hintVi: "kalāpa đọc là 'ca la pa'",
  },
  {
    match: paliPattern("pas[aā]da"),
    enDisplay: "pasāda",
    hintEn: "pasāda = 'pa-sah-da'",
    hintVi: "pasāda đọc là 'pa sa đa'",
  },
  {
    match: paliPattern("dv[aā]ra"),
    enDisplay: "dvāra",
    hintEn: "dvāra = 'dvah-ra' (tapped r)",
    hintVi: "dvāra đọc là 'đơ va ra'",
  },
  {
    match: paliPattern("v[iī]thi"),
    enDisplay: "vīthi",
    hintEn: "vīthi = 'vee-thi' (aspirated th, long ee)",
    hintVi: "vīthi đọc là 'vi thi'",
  },
  {
    match: paliPattern("cakkav[aā][lḷ]a"),
    enDisplay: "cakkavāḷa",
    hintEn: "cakkavāḷa = 'chuk-ka-vah-la' ('c' = 'ch', geminated k-k)",
    hintVi: "cakkavāḷa đọc là 'chắc ca va la'",
  },
  {
    match: paliPattern("Av[iī]ci"),
    enDisplay: "Avīci",
    hintEn: "Avīci = 'a-vee-chi' ('c' ALWAYS 'ch')",
    hintVi: "Avīci đọc là 'a vi chi'",
  },
  {
    match: paliPattern("[aā]k[aā]saso"),
    enDisplay: "ākāsaso",
    hintEn: "ākāsaso = 'ah-kah-sa-soh'",
    hintVi: "ākāsaso đọc là 'a ca sa sô'",
  },
  {
    match: paliPattern("bhummaso"),
    enDisplay: "bhummaso",
    hintEn: "bhummaso = 'bhoom-ma-soh'",
    hintVi: "bhummaso đọc là 'bum ma sô'",
  },
  {
    match: paliPattern("rukkhaso"),
    enDisplay: "rukkhaso",
    hintEn: "rukkhaso = 'rook-kha-soh' (tapped r, aspirated k-kh)",
    hintVi: "rukkhaso đọc là 'rúc kha sô'",
  },
  {
    match: paliPattern("Suy[aā]ma"),
    enDisplay: "Suyāma",
    hintEn: "Suyāma = 'soo-yah-ma'",
    hintVi: "Suyāma đọc là 'su ya ma'",
  },
  {
    match: paliPattern("Santussita"),
    enDisplay: "Santussita",
    hintEn: "Santussita = 'sun-toos-si-ta'",
    hintVi: "Santussita đọc là 'săn tút si ta'",
  },
  {
    match: paliPattern("Bhavagga"),
    enDisplay: "Bhavagga",
    hintEn: "Bhavagga = 'bha-vug-ga' (geminated hard g-g)",
    hintVi: "Bhavagga đọc là 'ba vắc ga'",
  },
  {
    match: paliPattern("veneyya"),
    enDisplay: "veneyya",
    hintEn: "veneyya = 'veh-ney-ya'",
    hintVi: "veneyya đọc là 'vê nây ya'",
  },
  {
    match: paliPattern("dukkhita"),
    enDisplay: "dukkhita",
    hintEn: "dukkhita = 'dook-khi-ta' (aspirated k-kh)",
    hintVi: "dukkhita đọc là 'đúc khi ta'",
  },
  {
    match: paliPattern("sukhita"),
    enDisplay: "sukhita",
    hintEn: "sukhita = 'soo-khi-ta'",
    hintVi: "sukhita đọc là 'su khi ta'",
  },
  {
    match: paliPattern("Sakka"),
    enDisplay: "Sakka",
    hintEn: "Sakka = 'suk-ka' (geminated k-k)",
    hintVi: "Sakka đọc là 'sắc ca'",
  },
  {
    match: paliPattern("upekkh[aā]"),
    enDisplay: "upekkhā",
    hintEn: "upekkhā = 'oo-pek-khah' (aspirated k-kh)",
    hintVi: "upekkhā đọc là 'u pếch kha'",
  },
  {
    match: paliPattern("mett[aā]"),
    enDisplay: "mettā",
    hintEn: "mettā = 'met-tah' (geminated t-t)",
    hintVi: "mettā đọc là 'mét ta'",
  },
  {
    match: paliPattern("karu[nṇ][aā]"),
    enDisplay: "karuṇā",
    hintEn: "karuṇā = 'ka-roo-nah' (tapped r)",
    hintVi: "karuṇā đọc là 'ca ru na'",
  },
  {
    match: paliPattern("mudit[aā]"),
    enDisplay: "muditā",
    hintEn: "muditā = 'moo-di-tah'",
    hintVi: "muditā đọc là 'mu đi ta'",
  },
];

export interface SegmentAudit {
  durSec: number;
  peakAmp: number;
  rmsAmp: number;
  maxGapSec: number;
  passed: boolean;
  reason: string;
}

export interface GeneratedAudioResult {
  outputPath: string;
  chunkCount: number;
  durationSec: number;
  sizeBytes: number;
  minPeakAmp: number;
  maxGapSec: number;
}

/**
 * Clean transcript text (supports plain or '[MM:SS] Speaker N' formats),
 * filter out cross-language Title lines, and normalize punctuation & Pāli spelling.
 */
export function prepareTranscriptForTts(
  raw: string,
  lang: TtsTargetLang
): string[] {
  const paragraphs: string[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("# ")) continue;

    // Filter out non-target language Title lines (e.g., 007_eng.txt includes a Vietnamese Title line)
    if (lang === "eng" && /^Title\s*\(\s*Vietnamese\s*\)\s*:/i.test(line)) {
      continue;
    }
    if (lang === "viet" && /^Title\s*\(\s*English\s*\)\s*:/i.test(line)) {
      continue;
    }

    // Strip "Title (English/Vietnamese):" prefix
    line = line.replace(/^Title\s*\([^)]+\)\s*:\s*/i, "");

    // Strip "[MM:SS]" timestamps with optional "Speaker N:" prefix (covers Series 3 and Folder 1/2)
    line = line.replace(
      /^\[\d{1,2}:\d{2}(?::\d{2})?\]\s*(?:Speaker\s+\d+\s*:?\s*)?/i,
      ""
    );

    if (!line) continue;

    // Language-specific normalization from make_tts.py
    if (lang === "viet") {
      line = line
        .replace(/Pyit Taing Htaung/g, "Pít Taing Thoong")
        .replace(/\bv\.v\./g, "vân vân");
    } else {
      line = line
        .replace(/\bshoo-tay\b/gi, "shoo tay")
        .replace(/\bwanting-to-move\b/gi, "wanting to move");
    }

    // Replace em/en dashes with natural spoken pauses
    line = line.replace(/\s*[—–]\s*/g, ", ");
    // Normalize repeated Sadhu! Sadhu! Sadhu! into calm reverent pacing
    if (lang === "eng") {
      line = line.replace(
        /\bSadhu!\s*Sadhu!\s*Sadhu!/gi,
        "Sādhu... Sādhu... Sādhu."
      );
      // Upgrade ASCII Pāli spellings to canonical diacritics for clearer TTS phonetics
      for (const entry of PALI_GLOSSARY) {
        if (entry.match.source.includes("S[aā]dhu")) continue;
        line = line.replace(entry.match, (matched) => {
          const firstMatched = matched.charAt(0);
          const firstDisplay = entry.enDisplay.charAt(0);
          if (
            firstMatched &&
            firstMatched === firstMatched.toUpperCase() &&
            firstMatched !== firstMatched.toLowerCase() &&
            firstDisplay === firstDisplay.toLowerCase()
          ) {
            return firstDisplay.toUpperCase() + entry.enDisplay.slice(1);
          }
          return entry.enDisplay;
        });
      }
    } else {
      // Gentle pause for closing Vietnamese blessing
      line = line.replace(
        /Lành thay!\s*Lành thay!\s*Lành thay!/g,
        "Lành thay... Lành thay... Lành thay."
      );
    }

    line = line.replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
    if (line) {
      paragraphs.push(line);
    }
  }

  return paragraphs;
}

/**
 * Group paragraphs into short chunks (<= maxChars) to prevent AudioLM drift
 * or repetition loops while minimizing API calls on the free tier.
 */
export function chunkParagraphsForTts(
  paragraphs: string[],
  maxChars = 680
): string[] {
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    if (!current) {
      current = para;
      continue;
    }
    const candidate = `${current}\n\n${para}`;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      chunks.push(current);
      current = para;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
}

interface CsvPaliHintEntry {
  word: string;
  reading: string;
  regex: RegExp;
}

interface ExtractedPaliHintEntry {
  pali: string;
  phoneticEn: string;
  phoneticVi: string;
  regex: RegExp;
}

let cachedCsvVietDict: CsvPaliHintEntry[] | null = null;
let cachedExtractedPali: ExtractedPaliHintEntry[] | null = null;

function escapeRegexLiteral(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseSimpleCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"' && cur === "") {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur);
  return cells;
}

function loadCsvVietPaliDict(): CsvPaliHintEntry[] {
  if (cachedCsvVietDict) return cachedCsvVietDict;
  const csvPath = path.join(process.cwd(), "training", "pali_viet_tts_dictionary.csv");
  if (!fs.existsSync(csvPath)) {
    cachedCsvVietDict = [];
    return cachedCsvVietDict;
  }
  const raw = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "");
  const out: CsvPaliHintEntry[] = [];
  const seen = new Set<string>();
  const lines = raw.split(/\r?\n/);
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const [rawWord = "", rawReading = "", rawCase = "không"] = parseSimpleCsvLine(line);
    const word = rawWord.normalize("NFC").trim();
    const reading = rawReading.normalize("NFC").trim();
    if (!word || !reading || word.length < 3) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const flags = /^(có|co|true|1|yes)$/i.test(rawCase.trim()) ? "gu" : "giu";
    out.push({
      word,
      reading,
      regex: new RegExp(
        `(?<![\\p{L}\\p{N}])${escapeRegexLiteral(word)}(?![\\p{L}\\p{N}])`,
        flags
      ),
    });
  }
  // Prefer longer multi-word/compound entries first
  out.sort((a, b) => b.word.length - a.word.length);
  cachedCsvVietDict = out;
  return out;
}

function loadExtractedPaliGlossary(): ExtractedPaliHintEntry[] {
  if (cachedExtractedPali) return cachedExtractedPali;
  const jsonPath = path.join(process.cwd(), "src", "data", "paliExtracted.json");
  if (!fs.existsSync(jsonPath)) {
    cachedExtractedPali = [];
    return cachedExtractedPali;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as Array<{
      pali?: string;
      phoneticEn?: string;
      phoneticVi?: string;
      patterns?: string[];
    }>;
    const out: ExtractedPaliHintEntry[] = [];
    for (const item of parsed) {
      if (!item.pali || !item.phoneticEn) continue;
      const latinPatterns = (item.patterns ?? [item.pali])
        .map((p) => p.normalize("NFC").trim())
        .filter((p) => p.length >= 3 && /^[A-Za-zÀ-ỹāīūṅñṭḍṇḷṃṁĀĪŪṄÑṬḌṆḶṂṀ\s'-]+$/.test(p));
      if (latinPatterns.length === 0) continue;
      const body = latinPatterns
        .sort((a, b) => b.length - a.length)
        .map(escapeRegexLiteral)
        .join("|");
      out.push({
        pali: item.pali,
        phoneticEn: item.phoneticEn,
        phoneticVi: item.phoneticVi ?? "",
        regex: new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, "giu"),
      });
    }
    out.sort((a, b) => b.pali.length - a.pali.length);
    cachedExtractedPali = out;
    return out;
  } catch {
    cachedExtractedPali = [];
    return cachedExtractedPali;
  }
}

/**
 * Build a contemplative Theravāda style prompt with dynamic Pāli phonetic cues
 * matched to the exact terms present in the current chunk (combining core PALI_GLOSSARY,
 * training/pali_viet_tts_dictionary.csv, and src/data/paliExtracted.json).
 */
export function buildStyleDirective(chunkText: string, lang: TtsTargetLang): string {
  const normalizedChunk = chunkText.normalize("NFC");
  const matchedHints: string[] = [];
  const seenTerms = new Set<string>();

  for (const entry of PALI_GLOSSARY) {
    entry.match.lastIndex = 0;
    if (entry.match.test(normalizedChunk)) {
      matchedHints.push(lang === "eng" ? entry.hintEn : entry.hintVi);
      seenTerms.add(entry.enDisplay.toLowerCase());
    }
  }

  const MAX_EXTRA_HINTS = 18;
  let extraAdded = 0;

  if (lang === "viet") {
    for (const entry of loadCsvVietPaliDict()) {
      if (extraAdded >= MAX_EXTRA_HINTS) break;
      const key = entry.word.toLowerCase();
      if (seenTerms.has(key)) continue;
      entry.regex.lastIndex = 0;
      if (entry.regex.test(normalizedChunk)) {
        seenTerms.add(key);
        matchedHints.push(`${entry.word} đọc là '${entry.reading}'`);
        extraAdded += 1;
      }
    }
    for (const entry of loadExtractedPaliGlossary()) {
      if (extraAdded >= MAX_EXTRA_HINTS) break;
      if (!entry.phoneticVi) continue;
      const key = entry.pali.toLowerCase();
      if (seenTerms.has(key)) continue;
      entry.regex.lastIndex = 0;
      if (entry.regex.test(normalizedChunk)) {
        seenTerms.add(key);
        matchedHints.push(`${entry.pali} đọc là '${entry.phoneticVi}'`);
        extraAdded += 1;
      }
    }
  } else {
    for (const entry of loadExtractedPaliGlossary()) {
      if (extraAdded >= MAX_EXTRA_HINTS) break;
      const key = entry.pali.toLowerCase();
      if (seenTerms.has(key)) continue;
      entry.regex.lastIndex = 0;
      if (entry.regex.test(normalizedChunk)) {
        seenTerms.add(key);
        matchedHints.push(`${entry.pali} = '${entry.phoneticEn}'`);
        extraAdded += 1;
      }
    }
  }

  if (lang === "eng") {
    const base =
      "Calm, warm, reverent Theravāda Buddhist Dhamma narrator speaking slowly (~0.85x pace), clearly, and contemplatively with natural pauses between paragraphs. Never rush or sound robotic. Pronounce all Pāli terms with authentic Theravāda Pāli phonetics (short 'a' as 'uh', long 'ā' as 'aa', tapped 'r', soft dental t/d, 'c' always as 'ch', 'ñ' as 'ny').";
    return matchedHints.length > 0
      ? `${base} Key Pāli pronunciations in this passage: ${matchedHints.join("; ")}.`
      : base;
  }

  const base =
    "Giọng nam trầm ấm, trang nghiêm, chậm rãi (~0.85x) và tĩnh tại như giảng sư Phật giáo Nguyên thủy Theravāda, ngắt nghỉ rõ ràng giữa các câu và đoạn. Đọc tiếng Việt tự nhiên chuẩn xác, đồng thời phát âm chuẩn các thuật ngữ Pāli (âm 'r' rung nhẹ rõ ràng, tuyệt đối không đọc thành 'd/z', âm 'c' đọc 'ch', âm 'ñ' đọc 'nh').";
  return matchedHints.length > 0
    ? `${base} Lưu ý phát âm Pāli trong đoạn này: ${matchedHints.join("; ")}.`
    : base;
}

interface ParsedWav {
  channels: number;
  bitsPerSample: number;
  sampleRate: number;
  pcm: Buffer;
}

/**
 * Robust RIFF/WAVE parser (supports non-44-byte headers with extra metadata chunks).
 */
export function parseWavBuffer(wavBuf: Buffer): ParsedWav {
  if (
    wavBuf.length < 44 ||
    wavBuf.toString("ascii", 0, 4) !== "RIFF" ||
    wavBuf.toString("ascii", 8, 12) !== "WAVE"
  ) {
    throw new Error("Invalid WAV payload: missing RIFF/WAVE header.");
  }

  let offset = 12;
  let channels = 1;
  let sampleRate = TARGET_SAMPLE_RATE;
  let bitsPerSample = 16;
  let pcm: Buffer | null = null;

  while (offset + 8 <= wavBuf.length) {
    const chunkId = wavBuf.toString("ascii", offset, offset + 4);
    const chunkSize = wavBuf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(wavBuf.length, dataStart + chunkSize);

    if (chunkId === "fmt " && chunkSize >= 16) {
      channels = wavBuf.readUInt16LE(dataStart + 2);
      sampleRate = wavBuf.readUInt32LE(dataStart + 4);
      bitsPerSample = wavBuf.readUInt16LE(dataStart + 14);
    } else if (chunkId === "data") {
      pcm = wavBuf.subarray(dataStart, dataEnd);
    }

    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  if (!pcm || pcm.length === 0) {
    throw new Error("Invalid WAV payload: missing audio data chunk.");
  }

  return { channels, bitsPerSample, sampleRate, pcm };
}

/**
 * Trim excess leading/trailing silence and apply 6ms linear micro-fades
 * (ported from make_tts.py to avoid clicks at chunk boundaries).
 */
export function trimAndFadePcm(
  wavBuf: Buffer,
  threshold = 160,
  keepPadMs = 35,
  fadeMs = 6
): { pcm: Buffer; sampleRate: number; channels: number; bitsPerSample: number } {
  const parsed = parseWavBuffer(wavBuf);
  const { channels, bitsPerSample, sampleRate, pcm } = parsed;
  if (channels !== 1 || bitsPerSample !== 16 || pcm.length < 2) {
    return { pcm, sampleRate, channels, bitsPerSample };
  }

  const sampleCount = Math.floor(pcm.length / 2);
  let first = 0;
  while (first < sampleCount && Math.abs(pcm.readInt16LE(first * 2)) <= threshold) {
    first += 1;
  }
  let last = sampleCount - 1;
  while (last >= first && Math.abs(pcm.readInt16LE(last * 2)) <= threshold) {
    last -= 1;
  }

  if (first > last) {
    return { pcm: Buffer.alloc(0), sampleRate, channels, bitsPerSample };
  }

  const padSamples = Math.floor((sampleRate * keepPadMs) / 1000);
  const start = Math.max(0, first - padSamples);
  const end = Math.min(sampleCount, last + padSamples + 1);
  const outSamples = end - start;
  const trimmed = Buffer.allocUnsafe(outSamples * 2);
  pcm.copy(trimmed, 0, start * 2, end * 2);

  const fadeSamples = Math.min(
    Math.floor(outSamples / 2),
    Math.floor((sampleRate * fadeMs) / 1000)
  );
  for (let i = 0; i < fadeSamples; i += 1) {
    const scale = i / fadeSamples;
    const headVal = Math.round(trimmed.readInt16LE(i * 2) * scale);
    trimmed.writeInt16LE(headVal, i * 2);
    const tailIdx = (outSamples - 1 - i) * 2;
    const tailVal = Math.round(trimmed.readInt16LE(tailIdx) * scale);
    trimmed.writeInt16LE(tailVal, tailIdx);
  }

  return { pcm: trimmed, sampleRate, channels, bitsPerSample };
}

/**
 * Audit a synthesized WAV chunk for loudness, dead silence gaps, and
 * anti-looping / anti-truncation duration sanity (ported from make_tts.py).
 */
export function auditWavChunk(wavBuf: Buffer, plainText: string): SegmentAudit {
  let trimmed: ReturnType<typeof trimAndFadePcm>;
  try {
    trimmed = trimAndFadePcm(wavBuf);
  } catch (err) {
    return {
      durSec: 0,
      peakAmp: 0,
      rmsAmp: 0,
      maxGapSec: 0,
      passed: false,
      reason: err instanceof Error ? err.message : "Invalid WAV",
    };
  }

  const { pcm, sampleRate, channels, bitsPerSample } = trimmed;
  if (channels !== 1 || bitsPerSample !== 16 || sampleRate <= 0) {
    return {
      durSec: 0,
      peakAmp: 0,
      rmsAmp: 0,
      maxGapSec: 0,
      passed: false,
      reason: `Unexpected WAV params (${channels}ch, ${bitsPerSample}bit, ${sampleRate}Hz)`,
    };
  }

  const n = Math.floor(pcm.length / 2);
  if (n === 0) {
    return {
      durSec: 0,
      peakAmp: 0,
      rmsAmp: 0,
      maxGapSec: 0,
      passed: false,
      reason: "Empty audio after silence trim",
    };
  }

  const durSec = n / sampleRate;
  if (durSec < 0.25) {
    return {
      durSec,
      peakAmp: 0,
      rmsAmp: 0,
      maxGapSec: 0,
      passed: false,
      reason: `Duration too short (${durSec.toFixed(2)}s)`,
    };
  }

  let peakAmp = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    const s = pcm.readInt16LE(i * 2);
    const a = Math.abs(s);
    if (a > peakAmp) peakAmp = a;
    sumSq += s * s;
  }
  const rmsAmp = Math.round(Math.sqrt(sumSq / n));

  if (peakAmp < 500 || rmsAmp < 80) {
    return {
      durSec,
      peakAmp,
      rmsAmp,
      maxGapSec: 0,
      passed: false,
      reason: `Audio too quiet (peak=${peakAmp}, rms=${rmsAmp})`,
    };
  }

  // Check longest dead silence gap (50ms blocks)
  const block = Math.max(1, Math.floor(sampleRate * 0.05));
  let silentBlocks = 0;
  let maxSilentBlocks = 0;
  for (let i = 0; i < n; i += block) {
    const end = Math.min(n, i + block);
    let blockPeak = 0;
    for (let j = i; j < end; j += 1) {
      const a = Math.abs(pcm.readInt16LE(j * 2));
      if (a > blockPeak) blockPeak = a;
    }
    if (blockPeak <= 120) {
      silentBlocks += 1;
      if (silentBlocks > maxSilentBlocks) maxSilentBlocks = silentBlocks;
    } else {
      silentBlocks = 0;
    }
  }
  const maxGapSec = maxSilentBlocks * 0.05;
  if (maxGapSec > 3.5) {
    return {
      durSec,
      peakAmp,
      rmsAmp,
      maxGapSec,
      passed: false,
      reason: `Abnormal internal silence gap (${maxGapSec.toFixed(2)}s)`,
    };
  }

  const charCount = plainText.replace(/\s+/g, " ").trim().length;
  const maxSaneSec = Math.max(12, charCount * 0.2 + 8);
  if (durSec > maxSaneSec) {
    return {
      durSec,
      peakAmp,
      rmsAmp,
      maxGapSec,
      passed: false,
      reason: `Suspected AudioLM repetition loop (${durSec.toFixed(1)}s > ${maxSaneSec.toFixed(1)}s for ${charCount} chars)`,
    };
  }
  if (charCount >= 60 && durSec < charCount * 0.025) {
    return {
      durSec,
      peakAmp,
      rmsAmp,
      maxGapSec,
      passed: false,
      reason: `Suspected truncated narration (${durSec.toFixed(1)}s for ${charCount} chars)`,
    };
  }

  return { durSec, peakAmp, rmsAmp, maxGapSec, passed: true, reason: "OK" };
}

function buildWavFile(
  pcmBuffers: Buffer[],
  sampleRate: number,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const pcmData = Buffer.concat(pcmBuffers);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // PCM format = 1
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcmData.length, 40);
  return Buffer.concat([header, pcmData]);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function synthesizeChunkWithRetry(
  chunkText: string,
  lang: TtsTargetLang,
  voice: string,
  model = GEMINI_TTS_MODEL,
  maxRetries = 4
): Promise<{ wavBuf: Buffer; audit: SegmentAudit }> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    throw new Error(
      "GEMINI_API_KEY is not set in the server environment. Configure it in Settings > Secrets."
    );
  }

  const languageCode = lang === "viet" ? "vi-VN" : "en-US";
  const style = buildStyleDirective(chunkText, lang);
  let lastError = "Unknown TTS error";

  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    try {
      const interaction = await audioAi.interactions.create({
        model,
        input: [
          {
            type: "text",
            text: chunkText,
            annotations: [
              {
                type: "speech_metadata",
                style,
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: languageCode,
              voice,
            },
          ],
        },
        store: false,
      });

      const base64Audio = interaction.output_audio?.data;
      if (!base64Audio) {
        throw new Error("Gemini TTS returned no audio data.");
      }

      const wavBuf = Buffer.from(base64Audio, "base64");
      const audit = auditWavChunk(wavBuf, chunkText);
      if (!audit.passed) {
        lastError = audit.reason;
        if (attempt < maxRetries - 1) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        throw new Error(`Chunk failed audio audit after ${maxRetries} tries: ${audit.reason}`);
      }

      return { wavBuf, audit };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = msg;
      const isRetryable =
        msg.includes("429") ||
        msg.includes("RESOURCE_EXHAUSTED") ||
        msg.includes("500") ||
        msg.includes("503") ||
        msg.includes("timeout") ||
        msg.includes("fetch failed");

      if (isRetryable && attempt < maxRetries - 1) {
        const delayMs = msg.includes("429")
          ? 8000 * (attempt + 1)
          : 2000 * (attempt + 1);
        await sleep(delayMs);
        continue;
      }
      if (attempt >= maxRetries - 1 || !isRetryable) {
        throw err instanceof Error ? err : new Error(lastError);
      }
    }
  }

  throw new Error(lastError);
}

/**
 * Synthesize a full discourse transcript file to an atomic WAV file using
 * Gemini 3.8 Flash Lite TTS with Pāli pronunciation guidance and audio QA.
 */
export async function generateDiscourseWav(options: {
  inputTextPath: string;
  outputWavPath: string;
  lang: TtsTargetLang;
  voice?: string;
  model?: string;
  maxChars?: number;
  pauseBetweenChunksMs?: number;
  paceDelayMs?: number;
}): Promise<GeneratedAudioResult> {
  const {
    inputTextPath,
    outputWavPath,
    lang,
    voice = DEFAULT_GEMINI_VOICE,
    model = GEMINI_TTS_MODEL,
    maxChars = 680,
    pauseBetweenChunksMs = 750,
    paceDelayMs = 1200,
  } = options;

  const rawText = fs.readFileSync(inputTextPath, "utf-8");
  const paragraphs = prepareTranscriptForTts(rawText, lang);
  const chunks = chunkParagraphsForTts(paragraphs, maxChars);
  if (chunks.length === 0) {
    throw new Error(`No spoken content found in ${inputTextPath}`);
  }

  const pcmParts: Buffer[] = [];
  let sampleRate = TARGET_SAMPLE_RATE;
  let totalFrames = 0;
  let minPeakAmp = Number.MAX_SAFE_INTEGER;
  let maxGapSec = 0;

  for (let i = 0; i < chunks.length; i += 1) {
    const { wavBuf, audit } = await synthesizeChunkWithRetry(
      chunks[i],
      lang,
      voice,
      model
    );
    const trimmed = trimAndFadePcm(wavBuf);
    sampleRate = trimmed.sampleRate;
    pcmParts.push(trimmed.pcm);
    totalFrames += Math.floor(trimmed.pcm.length / 2);
    if (audit.peakAmp < minPeakAmp) minPeakAmp = audit.peakAmp;
    if (audit.maxGapSec > maxGapSec) maxGapSec = audit.maxGapSec;

    if (i < chunks.length - 1) {
      const silenceFrames = Math.floor((sampleRate * pauseBetweenChunksMs) / 1000);
      pcmParts.push(Buffer.alloc(silenceFrames * 2));
      totalFrames += silenceFrames;
      if (paceDelayMs > 0) {
        await sleep(paceDelayMs);
      }
    }
  }

  const finalWav = buildWavFile(pcmParts, sampleRate, 1, 16);
  fs.mkdirSync(path.dirname(outputWavPath), { recursive: true });
  const tmpPath = `${outputWavPath}.tmp`;
  fs.writeFileSync(tmpPath, finalWav);
  fs.renameSync(tmpPath, outputWavPath);

  return {
    outputPath: outputWavPath,
    chunkCount: chunks.length,
    durationSec: Number((totalFrames / sampleRate).toFixed(2)),
    sizeBytes: finalWav.length,
    minPeakAmp: minPeakAmp === Number.MAX_SAFE_INTEGER ? 0 : minPeakAmp,
    maxGapSec: Number(maxGapSec.toFixed(2)),
  };
}

export interface ResumableAudioResult {
  completed: boolean;
  quotaHit: boolean;
  chunksCompleted: number;
  chunksTotal: number;
  outputPath: string;
  durationSec?: number;
  sizeBytes?: number;
  message: string;
}

/**
 * DECISION (ADR-010): Compresses synthesized 24kHz mono WAV into compact 64kbps
 * mono MP3 (~12x smaller than WAV) so 236+ English & Vietnamese discourse audio
 * files stay safely inside GitHub's repository storage budget forever ($0 runtime cost).
 */
export async function encodeWavToMp3(
  inputWavPath: string,
  outputMp3Path: string,
  bitrate = "64k"
): Promise<{ sizeBytes: number }> {
  const { execFileSync } = await import("node:child_process");
  fs.mkdirSync(path.dirname(outputMp3Path), { recursive: true });
  const tmpMp3 = `${outputMp3Path}.tmp.mp3`;
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      inputWavPath,
      "-ac",
      "1",
      "-ar",
      String(TARGET_SAMPLE_RATE),
      "-codec:a",
      "libmp3lame",
      "-b:a",
      bitrate,
      tmpMp3,
    ],
    { stdio: "pipe" }
  );
  fs.renameSync(tmpMp3, outputMp3Path);
  return { sizeBytes: fs.statSync(outputMp3Path).size };
}

/**
 * Chunk-level resumable TTS synthesizer for strict free-tier daily quota ("cuốn chiếu").
 * Saves each finished chunk WAV inside `resumeDir/chunk_NNN.wav`. If Gemini free daily
 * quota (429 / RESOURCE_EXHAUSTED) is reached mid-discourse, exits cleanly without
 * losing prior chunks so the next day's run resumes from the exact next chunk.
 * When all chunks finish, encodes directly to compact 64kbps mono MP3 (or WAV).
 */
export async function generateDiscourseAudioResumable(options: {
  inputTextPath: string;
  outputAudioPath: string;
  resumeDir: string;
  lang: TtsTargetLang;
  voice?: string;
  maxChars?: number;
  pauseBetweenChunksMs?: number;
  paceDelayMs?: number;
  maxNewRequestsThisRun?: number;
}): Promise<ResumableAudioResult> {
  const {
    inputTextPath,
    outputAudioPath,
    resumeDir,
    lang,
    voice = DEFAULT_GEMINI_VOICE,
    maxChars = 2200,
    pauseBetweenChunksMs = 750,
    paceDelayMs = 1500,
    maxNewRequestsThisRun = 100,
  } = options;

  const rawText = fs.readFileSync(inputTextPath, "utf-8");
  const paragraphs = prepareTranscriptForTts(rawText, lang);
  const chunks = chunkParagraphsForTts(paragraphs, maxChars);
  if (chunks.length === 0) {
    throw new Error(`No spoken content found in ${inputTextPath}`);
  }

  fs.mkdirSync(resumeDir, { recursive: true });
  const modelsToTry = [GEMINI_TTS_MODEL, GEMINI_TTS_FLASH_MODEL];
  const exhaustedModels = new Set<string>();
  let newRequestsUsed = 0;

  for (let i = 0; i < chunks.length; i += 1) {
    const chunkPath = path.join(
      resumeDir,
      `chunk_${String(i).padStart(3, "0")}.wav`
    );
    if (fs.existsSync(chunkPath) && fs.statSync(chunkPath).size > 44) {
      continue;
    }

    if (newRequestsUsed >= maxNewRequestsThisRun) {
      return {
        completed: false,
        quotaHit: true,
        chunksCompleted: i,
        chunksTotal: chunks.length,
        outputPath: outputAudioPath,
        message: `Reached --max-tts-requests cap (${maxNewRequestsThisRun}). Progress saved: ${i}/${chunks.length} chunks.`,
      };
    }

    let synthesized: Buffer | null = null;
    let lastQuotaMsg = "";

    for (const model of modelsToTry) {
      if (exhaustedModels.has(model)) continue;
      try {
        const { wavBuf } = await synthesizeChunkWithRetry(
          chunks[i],
          lang,
          voice,
          model,
          2
        );
        synthesized = wavBuf;
        newRequestsUsed += 1;
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
          lastQuotaMsg = msg;
          exhaustedModels.add(model);
          continue;
        }
        throw err;
      }
    }

    if (!synthesized) {
      return {
        completed: false,
        quotaHit: true,
        chunksCompleted: i,
        chunksTotal: chunks.length,
        outputPath: outputAudioPath,
        message: `Free Gemini TTS daily quota reached at chunk ${i}/${chunks.length}. Saved progress cleanly (${lastQuotaMsg.slice(0, 120)}).`,
      };
    }

    const tmpChunk = `${chunkPath}.tmp`;
    fs.writeFileSync(tmpChunk, synthesized);
    fs.renameSync(tmpChunk, chunkPath);

    if (i < chunks.length - 1 && paceDelayMs > 0) {
      await sleep(paceDelayMs);
    }
  }

  // All chunks exist on disk: stitch cleanly with micro-fades & paragraph pauses
  const pcmParts: Buffer[] = [];
  let sampleRate = TARGET_SAMPLE_RATE;
  let totalFrames = 0;

  for (let i = 0; i < chunks.length; i += 1) {
    const chunkPath = path.join(
      resumeDir,
      `chunk_${String(i).padStart(3, "0")}.wav`
    );
    const wavBuf = fs.readFileSync(chunkPath);
    const trimmed = trimAndFadePcm(wavBuf);
    sampleRate = trimmed.sampleRate;
    pcmParts.push(trimmed.pcm);
    totalFrames += Math.floor(trimmed.pcm.length / 2);
    if (i < chunks.length - 1) {
      const silenceFrames = Math.floor(
        (sampleRate * pauseBetweenChunksMs) / 1000
      );
      pcmParts.push(Buffer.alloc(silenceFrames * 2));
      totalFrames += silenceFrames;
    }
  }

  const finalWav = buildWavFile(pcmParts, sampleRate, 1, 16);
  const durationSec = Number((totalFrames / sampleRate).toFixed(2));
  fs.mkdirSync(path.dirname(outputAudioPath), { recursive: true });

  let finalSize = finalWav.length;
  if (outputAudioPath.toLowerCase().endsWith(".mp3")) {
    const tmpWav = path.join(resumeDir, "_stitched.wav");
    fs.writeFileSync(tmpWav, finalWav);
    const encoded = await encodeWavToMp3(tmpWav, outputAudioPath, "64k");
    finalSize = encoded.sizeBytes;
  } else {
    const tmpWav = `${outputAudioPath}.tmp`;
    fs.writeFileSync(tmpWav, finalWav);
    fs.renameSync(tmpWav, outputAudioPath);
  }

  // Clean up temporary chunk directory after atomic output write succeeds
  fs.rmSync(resumeDir, { recursive: true, force: true });

  return {
    completed: true,
    quotaHit: false,
    chunksCompleted: chunks.length,
    chunksTotal: chunks.length,
    outputPath: outputAudioPath,
    durationSec,
    sizeBytes: finalSize,
    message: `Completed ${chunks.length}/${chunks.length} chunks (${durationSec}s, ${(finalSize / 1024).toFixed(0)} KB).`,
  };
}

export type PaliPronounceLang = "pali" | "burm" | "eng" | "viet";

export interface PaliPronounceTermInput {
  id: string;
  pali: string;
  burmese: string;
  englishTerm: string;
  vietnameseTerm: string;
  phoneticEn: string;
  phoneticVi: string;
  phoneticMy: string;
}

export function buildPaliTermTtsSpec(
  term: PaliPronounceTermInput,
  lang: PaliPronounceLang
): { text: string; languageCode: string; style: string } {
  if (lang === "pali") {
    return {
      text: `${term.pali}.`,
      languageCode: "en-US",
      style: `Speak ONLY this single Pāli Buddhist term slowly (~0.8x), calmly, and clearly using authentic Theravāda Pāli phonetics: short 'a' as 'uh' (never English 'æ'), long 'ā' as 'aa', niggahīta 'ṃ' before 's' as a soft nasal 'm/ng' (e.g. Saṃsāra = 'sum-SAA-rah'), pure open vowels, tapped 'r', soft dental t/d, 'c' ALWAYS as 'ch', 'ñ' as 'ny'. Pronunciation guide: ${term.pali} = '${term.phoneticEn}'. Do not add any extra words.`,
    };
  }
  if (lang === "burm") {
    return {
      text: `${term.burmese}။`,
      languageCode: "my-MM",
      style: `Speak ONLY this Myanmar (Burmese) Theravāda Dhamma term slowly (~0.85x), clearly, and naturally in standard spoken Burmese Sayadaw pronunciation (NOT literal Pāli spelling: Myanmar သ = dental 'th/dh', ရ = 'y', stacked -ိစ္စ/-ိဗ္ဗာန် = '-ayk', e.g. သံသရာ = 'thun-dha-ya'). Phonetic guide: '${term.phoneticMy}'. Do not add any explanation.`,
    };
  }
  if (lang === "viet") {
    return {
      text: `${term.vietnameseTerm}.`,
      languageCode: "vi-VN",
      style:
        "Đọc chậm rãi, rõ ràng, trang nghiêm duy nhất thuật ngữ Phật học tiếng Việt này, không thêm bất kỳ lời giải thích nào.",
    };
  }
  return {
    text: `${term.englishTerm}.`,
    languageCode: "en-US",
    style:
      "Speak ONLY this short English Buddhist term calmly, warmly, and clearly at a relaxed pace (~0.9x). Do not add any commentary.",
  };
}

const paliSynthesisInFlight = new Map<string, Promise<Buffer>>();

async function callSingleTermTts(
  text: string,
  languageCode: string,
  style: string,
  voice: string,
  model: string
): Promise<Buffer> {
  const interaction = await audioAi.interactions.create({
    model,
    input: [
      {
        type: "text",
        text,
        annotations: [
          {
            type: "speech_metadata",
            style,
          },
        ],
      },
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [
        {
          language: languageCode,
          voice,
        },
      ],
    },
    store: false,
  });

  const base64Audio = interaction.output_audio?.data;
  if (!base64Audio) {
    throw new Error("Gemini TTS returned empty audio for Pāli term.");
  }
  const rawWav = Buffer.from(base64Audio, "base64");
  const trimmed = trimAndFadePcm(rawWav, 140, 45, 6);
  if (trimmed.pcm.length === 0) {
    throw new Error("Synthesized Pāli term audio was silent.");
  }
  return buildWavFile(
    [trimmed.pcm],
    trimmed.sampleRate,
    trimmed.channels,
    trimmed.bitsPerSample
  );
}

/**
 * Generates (or loads from disk cache) a crisp WAV pronunciation clip for a
 * single Pāli glossary term in Pāli, Burmese, English, or Vietnamese.
 */
export async function synthesizePaliTermAudio(options: {
  term: PaliPronounceTermInput;
  lang: PaliPronounceLang;
  outputWavPath: string;
  voice?: string;
}): Promise<Buffer> {
  const { term, lang, outputWavPath, voice = DEFAULT_GEMINI_VOICE } = options;

  if (fs.existsSync(outputWavPath) && fs.statSync(outputWavPath).size > 44) {
    return fs.readFileSync(outputWavPath);
  }

  const cacheKey = `${term.id}:${lang}`;
  const existingPromise = paliSynthesisInFlight.get(cacheKey);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    if (!process.env.GEMINI_API_KEY?.trim()) {
      throw new Error("GEMINI_API_KEY_MISSING");
    }

    const spec = buildPaliTermTtsSpec(term, lang);
    const modelsToTry = [GEMINI_TTS_FLASH_MODEL, GEMINI_TTS_MODEL];
    let lastError: unknown = null;

    for (const model of modelsToTry) {
      try {
        let wavBuf: Buffer;
        try {
          wavBuf = await callSingleTermTts(
            spec.text,
            spec.languageCode,
            spec.style,
            voice,
            model
          );
        } catch (langErr) {
          const msg = langErr instanceof Error ? langErr.message : String(langErr);
          if (lang === "burm" && /language|unsupported|400|INVALID_ARGUMENT/i.test(msg)) {
            wavBuf = await callSingleTermTts(
              spec.text,
              "en-US",
              spec.style,
              voice,
              model
            );
          } else {
            throw langErr;
          }
        }

        fs.mkdirSync(path.dirname(outputWavPath), { recursive: true });
        const tmpPath = `${outputWavPath}.tmp-${process.pid}-${Date.now()}`;
        fs.writeFileSync(tmpPath, wavBuf);
        fs.renameSync(tmpPath, outputWavPath);
        return wavBuf;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes("429") && !msg.includes("RESOURCE_EXHAUSTED")) {
          break;
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Unable to synthesize Pāli term audio.");
  })();

  paliSynthesisInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    paliSynthesisInFlight.delete(cacheKey);
  }
}

