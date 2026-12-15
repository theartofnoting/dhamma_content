# Gemini Burmese Dhamma Transcription, Translation & Pronunciation Guide

> Auto-maintained from Sayadaw highlight-to-fix edits & linguistic audits (zero PII). Last updated: 2026-12-15.
> Total verified corrections captured: **29** (fed automatically into Burmese ASR, EN/VI translation, and Pāli flashcard extraction).

## Instructions for Gemini Transcription Model (Burmese ASR)
When transcribing Theravāda Vipassanā Dhamma audio in Burmese (Myanmar Unicode):
1. Strictly preserve Myanmar Unicode spelling, stacked Pāli consonants (e.g., ဿ, ဋ္ဌ, ဗ္ဗ, ဏ္ဍ, န္တ, က္ခ, ဠ), and Dhamma terminology.
2. NEVER output Thai, Arabic, Persian, or Latin gibberish inside Burmese text.
3. Avoid EVERY recurring AI transcription error listed in **Section 1** below, verifying surrounding Dhamma & monastic context for homophones.
4. Use canonical Theravāda Pāli liturgical chants accurately (e.g., `ဗုဒ္ဓံ ဓမ္မဉ္စ သံဃဉ္စ ဝိပ္ပသန္နေန စေတသာ`, `သမာဒိယာမိ`, `မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန်`, `အနမတဂ္ဂ သံသရာ`).
5. Follow Myanmar punctuation (`။`, `၊`) and keep every `[MM:SS]` timestamp intact at the start of each segment.

## 1. Glossary of Common Burmese / Pāli ASR Mistakes (Avoid → Use)

| Avoid (AI Misheard / Misspelled) | Use Instead (Verified) | Category | Notes |
|---|---|---|---|
| ဝိပသနာ | ဝိပဿနာ | `pali_loanword` | Stacked ဿ for Vipassanā |
| သတိပဌာန် | သတိပဋ္ဌာန် | `pali_loanword` | Stacked ဋ္ဌ for Satipaṭṭhāna |
| ကမ္မဌာန်း | ကမ္မဋ္ဌာန်း | `pali_loanword` | Stacked ဋ္ဌ for Kammaṭṭhāna |
| နိဗ္ဗန် | နိဗ္ဗာန် | `pali_loanword` | Long ာ required in Nibbāna |
| ပရိနိဗ္ဗန် | ပရိနိဗ္ဗာန် | `pali_loanword` | Parinibbāna spelling |
| ဈန် | ဈာန် | `pali_loanword` | Long ာ required for Jhāna |
| ဥဒယဗယ | ဥဒယဗ္ဗယ | `pali_loanword` | Stacked ဗ္ဗ for Udayabbaya |
| ဆူလသောတာပန် | စူဠသောတာပန် | `pali_loanword` | Cūḷa-sotāpanna uses စူဠ |
| သင်္ခါယ | သင်္ခါရ | `homophone` | Spoken ရ sounds like ယ; Saṅkhāra = သင်္ခါရ |
| သံသယာ | သံသရာ | `homophone` | Saṃsāra = သံသရာ (never သံသယာ) |
| အနန္တမတ္တ ကာ သံသရာ | အနမတဂ္ဂ သံသရာ | `pali_loanword` | Beginningless saṃsāra = anamatagga saṃsāra |
| အပမာဒ | အပ္ပမာဒ | `pali_loanword` | Geminated ပ္ပ for Appamāda |
| ယောနိသော မနသီကာရ | ယောနိသော မနသိကာရ | `pali_loanword` | Short သိ in yoniso manasikāra |
| ဒိဌိ | ဒိဋ္ဌိ | `pali_loanword` | Stacked ဋ္ဌ for Diṭṭhi |
| ဗြဟ္မဝိဟာယ | ဗြဟ္မဝိဟာရ | `homophone` | Brahmavihāra ends with ရ |
| ရဟန်းနာ / ရဟန်းဒါ | ရဟန္တာ | `pali_loanword` | Arahant (bậc A-la-hán), NOT ordinary monk |
| ဝိပဿန္ဒေ န စေတသာ | ဝိပ္ပသန္နေန စေတသာ | `pali_loanword` | Pāli verse: vippasannena cetasā |
| ဘူဇာ သက္ကာယ ဝါသနာ | ပူဇာ သက္ကာရ ဘာဇနံ | `pali_loanword` | Pāli verse: pūjā sakkāra bhājanaṃ |
| ပြဿနာ တရား ငါးပါး | ဗျသန တရား ငါးပါး | `pali_loanword` | Five misfortunes (byasana), NOT problems |
| မေတ္တာ ၊ ဖိုလ် ၊ ဈာန် ၊ နိဗ္ဗာန် | မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် | `pali_loanword` | Magga (Path), Phala (Fruition), Nibbāna — NOT Mettā |
| သမာဓိယာ မိ | သမာဒိယာမိ | `pali_loanword` | Precept vow samādiyāmi (NOT samādhi) |
| မူရင်း စေတတ်သော သေရည်ယက် | မူးယစ်စေတတ်သော သေရည်အရက် | `homophone` | Intoxicating drinks/liquor (5th precept) |
| သာဆို လ စန်း | ဝါဆိုလဆန်း | `homophone` | Waxing moon of Waso (Rains Retreat) |
| ဟင်းတရ ခရိုင် | ဟင်္သာတ ခရိုင် | `homophone` | Hinthada District (Ayeyarwady Region) |
| ဆရာ တစ်ပြည် ၂၀၀ | ဆရာတပည့် နှစ်ပါး | `homophone` | Teacher and disciple, two monastics |
| အစရှာကြ တာ | အစာရှာကြတာ | `homophone` | Foraging for food (အစာ), NOT origin (အစ) |
| ကြိမ်မယ့် နေရာ | ကျိန်းမယ့် နေရာ | `homophone` | Monastic honorific for sleeping = ကျိန်း |
| ဆရာ စူတာ လိုက် | ဆရာ ဆိုတာ လိုက် | `homophone` | Repeat after what the teacher says |
| ကြည်အေး ပါ ၏ | ကျေအေးပါ၏ | `homophone` | Forgiven / karmic debt settled (ကျေအေး) |
| ဖောင်းတယ် ပိန်တယ် | ဖောင်းတယ်၊ ပိန်တယ် | `punctuation` | Myanmar comma ၊ between noting pairs |

## 2. Mandatory Burmese → English & Vietnamese Translation Rules
When translating Burmese Dhamma transcripts into English or Vietnamese:
1. **Theravāda Accuracy:**
   - `ရဟန္တာ` = **Arahant** / **bậc A-la-hán** (NEVER "ordinary monk / tỳ-kheo").
   - `မဂ်၊ ဖိုလ်၊ နိဗ္ဗာန်` = **Path (Magga), Fruition (Phala), and Nibbāna** / **Đạo, Quả và Niết-bàn** (NEVER confuse `မဂ်` with `မေတ္တာ`/Mettā).
   - `ရှစ်ပါးသီလ` / `ဥပုသ်သီလ` = **Eight Precepts / Uposatha Precepts** / **Bát Quan Trai Giới** (NEVER "Bát Giới Trụ" or "Five Precepts").
   - `ဝဋ်ကြွေးချေ` = **Settling the Debts of Saṃsāra** / **Trả nợ luân hồi** (check spelling: `luân hồi`, never `lu hồi`).
   - `ဗျသနတရား ငါးပါး` = **five misfortunes/losses** / **năm điều bất hạnh (ngũ nạn)**.
   - `ကျိန်း` (monastic honorific) = **rest / sleep** (nghỉ ngơi / an nghỉ).
   - `အစာရှာ` = **foraging for food** (tìm kiếm thức ăn), NEVER "searching for origin".
2. **Myanmar Geography & Calendar Fidelity:**
   - **Myanmar Era (ME) → Gregorian Year:** `Gregorian = ME + 638` (e.g., `၁၃၂၅` ME = **1963 CE**, NOT 1961).
   - **Months:** `ဝါဆို` = **Waso** (July, Rains Retreat / An cư kiết hạ), NEVER substitute `Tabaung`.
   - **Townships:** `လေးမျက်နှာ` = **Lemyethna** (NEVER replace with `Myanaung`); `ဟင်္သာတ` = **Hinthada**.
3. **Zero Meta-Commentary or Apology Leaks:**
   - Output ONLY the translated transcript lines with `[MM:SS]` timestamps.
   - NEVER insert translator apologies, alignment notes, or meta-comments (e.g., NEVER output `[Xin lỗi, đoạn ...]` or `[Note: ...]`).

## 3. Mandatory Pāli & Burmese Pronunciation Rules (Flashcards & TTS)
When generating `phoneticEn`, `phoneticVi`, and `phoneticMy` for Pāli flashcards or TTS prompts:
1. **Strict Character Hygiene:**
   - `phoneticEn` and `phoneticMy`: **ASCII Latin letters, hyphens, spaces, and commas ONLY** (NO Myanmar script, NO Arabic/Persian/Thai characters, NO dots `.` between syllables).
   - `phoneticVi`: **Vietnamese Latin letters, hyphens, spaces, and commas ONLY** (NO Arabic/Persian/Thai/Myanmar leaks).
2. **Authentic Theravāda Pāli Phonetics (`phoneticEn` / `phoneticVi`):**
   - Short `a` = open-mid `uh` (`sum`, `pah`), NEVER English flat `æ` (`sang`/`sam`). Long `ā` = `aa` (`SAA`).
   - Niggahīta `ṃ` before `s`: soft nasal `m/ng` — **`Saṃsāra` = `sum-SAA-rah` (VI: `Săm-sa-ra`)**, NEVER `sahng-SAA-rah` or English `sam-sair-uh`.
   - `c` / `cc` is ALWAYS `ch` (`Anicca` = `ah-NITCH-chah`, `Cetanā` = `CHEH-tah-naa`, `Pācittiya` = `paa-CHIT-tee-yah`).
   - `ñ` / `ññ` is ALWAYS `ny` (`Ñāṇa` = `NYAA-nah`, `Paññā` = `PAHN-nyaa`, `Pariññā` = `pah-RIN-nyaa`).
   - Clear tapped `r` (NEVER Vietnamese `d/z`).
3. **Authentic Spoken Burmese Sayadaw Phonetics (`phoneticMy`):**
   - Represent **spoken Myanmar phonology**, NOT literal Pāli spelling:
     - `သံသရာ` (`Saṃsāra`) = **`thun-dha-ya`** (voiceless dental `th` + voiced `dh` + `ya`; NEVER `than-tha-ya` which English TTS reads as *"than"*).
     - `သီလ` (`Sīla`) = **`thee-la`** (use `ee` not bare `i` so TTS never reads *"thigh"*).
     - `သမာဓိ` (`Samādhi`) = **`tha-ma-dee`**; `သန္တိ` (`Santi`) = **`thun-tee`**.
     - `ရ` in spoken Burmese Dhamma terms sounds like **`y`**: `သင်္ခါရ` = `thin-kha-ya`, `ဗုဒ္ဓရတနာ` = `boke-da ya-da-na`.
     - Closed syllables `-ိစ္စ / -ိဗ္ဗာန် / -ိဋ္ဌိ / -ိမိတ်` sound like **`-ayk`**: `အနိစ္စ` = `ah-nayk-sa`, `နိဗ္ဗာန်` = `nayk-ban`, `ဒိဋ္ဌိ` = `dayk-htee`.
     - Closed syllables `-ုက္ခ / -ုပ် / -ုသ် / -ုပ္ပါဒ်` sound like **`-oke`**: `ဒုက္ခ` = `doke-kha`, `ရုပ်နာမ်` = `yoke-nan`, `ဥပုသ်သီလ` = `oo-boke thee-la`.
     - `သံဃာ` = `thun-ga`, `ဈာန်` = `zan`, `စူဠသောတာပန်` = `soo-la thaw-ta-pan`.

## 4. Few-Shot Contextual Corrections (Recent Verified Examples)

### Example 1 — 1.001 [03:00] · `pali_loanword`
- **Wrong (AI draft):** အဲ့ဒီ ရွာ မှာ ရဟန်းနာ အလောင်း နှစ် လောင်း ရှိ တယ်။
- **Correct (Verified):** အဲ့ဒီ ရွာ မှာ ရဟန္တာ အလောင်း နှစ် လောင်း ရှိ တယ်။
- **English/Viet rule:** Translate `ရဟန္တာ` as **Arahant / bậc A-la-hán**, never "monk / tỳ-kheo".

### Example 2 — 1.004 [02:37] · `pali_loanword`
- **Wrong (AI draft):** မေတ္တာ ၊ ဖိုလ် ၊ ဈာန် ၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို
- **Correct (Verified):** မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို
- **English/Viet rule:** Canonical aspiration is **Magga, Phala, Nibbāna** (Đạo, Quả, Niết-bàn), NOT Mettā.

### Example 3 — 1.005 [00:17] · `pali_loanword`
- **Wrong (AI draft):** အနန္တမတ္တ ကာ သံသရာ မှာ
- **Correct (Verified):** အနမတဂ္ဂ သံသရာမှ
- **English/Viet rule:** `anamatagga saṃsāra` = beginningless saṃsāra (vô thỉ luân hồi).
