# Gemini Burmese Dhamma Transcription, Translation & Pronunciation Guide

> Auto-maintained from Sayadaw highlight-to-fix proofreading edits & linguistic audits (zero PII). Last updated: 2026-12-18.
> Total verified corrections captured: **56** (56 unique phrase/spelling fixes — fed automatically into Burmese ASR, EN/VI translation, and Pāli flashcard extraction).

## Instructions for Gemini Transcription Model (Burmese ASR)
When transcribing Theravāda Vipassanā Dhamma audio in Burmese (Myanmar Unicode):
1. Strictly preserve Myanmar Unicode spelling, stacked Pāli consonants (e.g., ဿ, ဋ္ဌ, ဗ္ဗ, ဏ္ဍ, န္တ, က္ခ, ဠ), and Dhamma terminology.
2. NEVER output Thai, Arabic, Persian, or Latin gibberish inside Burmese text.
3. Avoid EVERY recurring AI transcription error listed in **Section 1** below, verifying surrounding Dhamma & monastic context for homophones.
4. Use canonical Theravāda Pāli liturgical chants accurately (e.g., `ဗုဒ္ဓံ ဓမ္မဉ္စ သံဃဉ္စ ဝိပ္ပသန္နေန စေတသာ`, `သမာဒိယာမိ`, `မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန်`, `အနမတဂ္ဂ သံသရာ`).
5. Follow Myanmar punctuation (`။`, `၊`) and keep every `[MM:SS]` timestamp intact at the start of each segment.

## 1. Glossary of Common Burmese / Pāli ASR Mistakes (Avoid → Use)

| Avoid (AI Misheard / Misspelled) | Use Instead (Sayadaw Verified) | Category | Occurrences | Notes |
|---|---|---|---:|---|
| ကမ္မဌာန်း | ကမ္မဋ္ဌာန်း | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Kammaṭṭhāna |
| ကြည်အေး ပါ ၏ | ကျေအေးပါ၏ | `homophone` | 1 | Forgiven / karmic debt settled (ကျေအေး) |
| ကြိမ်မယ့် နေရာ | ကျိန်းမယ့် နေရာ | `homophone` | 1 | Monastic honorific for sleeping = ကျိန်း |
| ကုန်လျှင် | ကုန်လင့် | `homophone` | 1 | Metta Sutta optative ending uses particle လင့် (not conditional လျှင်) |
| ခြေချွတ် | ချေချွတ် | `homophone` | 1 | Homophone: ချေချွတ် = liberate/convert beings (ခြေ = foot) |
| ခြေဖျက်ပြီး | ချေဖျက်ပြီး | `homophone` | 1 | Homophone: ချေဖျက် = annihilate/shatter defilements (ခြေ = foot) |
| ငရဲပစ္စည်းညှပ်တောက် | ငရဲပိစိညှောက်တောက် | `homophone` | 1 | Spoken Burmese idiom ပိစိညှောက်တောက် = tiny scattered minor hells (not ပစ္စည်းညှပ်တောက်) |
| စောင့်ကြည့်ပေးအပ် | ဆောင်နှင်းပေးအပ် | `homophone` | 1 | Classic Sacca-16 Burmese rhyme for nidānaṭṭho is ဆောင်နှင်းပေးအပ် (bestow/deliver suffering) |
| စောင့်နှင်း | ဆောင်နှင်း | `homophone` | 1 | Classic Sacca-16 rhyme uses ဆောင်နှင်း (not စောင့်နှင်း) |
| ဆရာ စူတာ လိုက် | ဆရာ ဆိုတာ လိုက် | `homophone` | 1 | Repeat after what the teacher says |
| ဆရာ တစ်ပြည် ၂၀၀ | ဆရာတပည့် နှစ်ပါး | `homophone` | 1 | Teacher and disciple, two monastics |
| ဆူလသောတာပန် | စူဠသောတာပန် | `pali_loanword` | 1 | Cūḷa-sotāpanna uses စူဠ (never ဆူလ) |
| ဈန် | ဈာန် | `pali_loanword` | 1 | Long ာ required for Jhāna |
| ဒိဌိ | ဒိဋ္ဌိ | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Diṭṭhi |
| နမောတသ | နမော တဿ | `pali_loanword` | 1 | Stacked ဿ required in Namo Tassa homage |
| နိဗ္ဗန် | နိဗ္ဗာန် | `pali_loanword` | 1 | Long vowel ာ required in Nibbāna |
| နေဝင်းလအောင် | နေဝန်းလအရောင် | `homophone` | 1 | Classic Dhamma simile 'like the orb of the sun and radiance of the moon' = နေဝန်းလအရောင် |
| ပဌာန်း | ပဋ္ဌာန်း | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Paṭṭhāna |
| ပဒုမာကြာပန်း | ပဒုမ္မာကြာပန်း | `pali_loanword` | 1 | Stacked မ္မ required for Padummā lotus |
| ပရိနိဗ္ဗန် | ပရိနိဗ္ဗာန် | `pali_loanword` | 1 | Parinibbāna spelling |
| ပြန်နာထောင်ပါ | ပြန်နားထောင်ပါ | `homophone` | 1 | Missing heavy tone း in နားထောင် (listen); နာ means hurt/ill |
| ပြဿနာ တရား ငါးပါး | ဗျသန တရား ငါးပါး | `pali_loanword` | 1 | Five misfortunes (byasana), NOT problems |
| ဖောင်းတယ် ပိန်တယ် | ဖောင်းတယ်၊ ပိန်တယ် | `punctuation` | 1 | Myanmar comma ၊ between noting pairs |
| ဗြဟ္မဝိဟာယ | ဗြဟ္မဝိဟာရ | `homophone` | 1 | Brahmavihāra ends with ရ |
| ဘူဇာ သက္ကာယ ဝါသနာ | ပူဇာ သက္ကာရ ဘာဇနံ | `pali_loanword` | 1 | Pāli verse: pūjā sakkāra bhājanaṃ |
| မူရင်း စေတတ်သော သေရည်ယက် | မူးယစ်စေတတ်သော သေရည်အရက် | `homophone` | 1 | Intoxicating drinks/liquor (5th precept) |
| မေတ္တာ ၊ ဖိုလ် ၊ ဈာန် ၊ နိဗ္ဗာန် | မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် | `pali_loanword` | 1 | Magga (Path), Phala (Fruition), Nibbāna — NOT Mettā |
| ယောနိသော မနသီကာရ | ယောနိသော မနသိကာရ | `pali_loanword` | 1 | Short vowel သိ in yoniso manasikāra |
| ရဟန်းဒါ | ရဟန္တာ | `pali_loanword` | 1 | Arahant (bậc A-la-hán) homophone variant |
| ရဟန်းနာ | ရဟန္တာ | `pali_loanword` | 1 | Arahant (bậc A-la-hán), NOT ordinary monk |
| ရှင်မဟာမောဂ္ဂလန် | ရှင်မဟာမောဂ္ဂလ္လာန် | `pali_loanword` | 1 | Stacked လ္လ and long vowel ာ required for Ven. Mahāmoggallāna |
| ရှင်မဟာမောဂ္ဂလာန် | ရှင်မဟာမောဂ္ဂလ္လာန် | `pali_loanword` | 1 | Stacked လ္လ required for Ven. Mahāmoggallāna |
| ရှောင်လွဲ | ရှောင်လွှဲ | `homophone` | 1 | Aspirated ှ required in ရှောင်လွှဲ (avoid/evade) |
| လျောကျ | လျှောကျ | `homophone` | 1 | Standard blessing formula 'slide off like water from a lotus leaf' uses aspirated လျှောကျ |
| လျောစင် | လျှောစင် | `homophone` | 1 | Aspirated ှ required in လျှောစင် (slip cleanly off) |
| လွန်ကြူး | လွန်ကျူး | `homophone` | 1 | Official Myanmar orthography for transgressing precepts is လွန်ကျူး (never လွန်ကြူး) |
| ဝဋ်မှန်တတ် | ဝဋ်မှထွက် | `homophone` | 1 | Classic Sacca-16 rhyme for niyyānaṭṭho = ဝဋ်မှထွက် (exiting the round of rebirth) |
| ဝိပသနာ | ဝိပဿနာ | `pali_loanword` | 1 | Stacked ဿ required for Pāli Vipassanā |
| ဝိပဿန္ဒေ န စေတသာ | ဝိပ္ပသန္နေန စေတသာ | `pali_loanword` | 1 | Pāli verse: vippasannena cetasā |
| သင်္ခါယ | သင်္ခါရ | `homophone` | 1 | Burmese speech pronounces ရ like ယ; Pāli Saṅkhāra must be spelled သင်္ခါရ |
| သတိပဌာန် | သတိပဋ္ဌာန် | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Satipaṭṭhāna |
| သဗ္ဗသတ္တာ | သဗ္ဗေ သတ္တာ | `pali_loanword` | 1 | Metta Sutta Pāli nominative plural requires vowel ေ: Sabbe sattā bhavantu sukhitattā |
| သမာဓိယာ မိ | သမာဒိယာမိ | `pali_loanword` | 1 | Precept vow samādiyāmi (NOT samādhi) |
| သံသယာ | သံသရာ | `homophone` | 1 | Saṃsāra is သံသရာ (never သံသယာ) |
| သာဆို လ စန်း | ဝါဆိုလဆန်း | `homophone` | 1 | Waxing moon of Waso (Rains Retreat) |
| ဟင်းတရ ခရိုင် | ဟင်္သာတ ခရိုင် | `homophone` | 1 | Hinthada District (Ayeyarwady Region) |
| အစရှာကြ တာ | အစာရှာကြတာ | `homophone` | 1 | Foraging for food (အစာ), NOT origin (အစ) |
| အထကထာ | အဋ္ဌကထာ | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Aṭṭhakathā commentary |
| အထာကထာ | အဋ္ဌကထာ | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Aṭṭhakathā commentary (variant misspelling) |
| အနန္တမတ္တ ကာ သံသရာ | အနမတဂ္ဂ သံသရာ | `pali_loanword` | 1 | Beginningless saṃsāra = anamatagga saṃsāra |
| အနာနဲ့ ဆုံးမပါ | အားမနာနဲ့ ဆုံးမပါ | `homophone` | 1 | Fast-speech ASR collapse of အားမနာနဲ့ ('do not hold back / do not hesitate') |
| အပမာဒ | အပ္ပမာဒ | `pali_loanword` | 1 | Geminated ပ္ပ required for Appamāda |
| အသူရကာယ် | အသုရကာယ် | `pali_loanword` | 1 | Short vowel သု required for Pāli Asurakāya (never long သူ) |
| အုန်းလွဲ | အုံးလွဲ | `homophone` | 1 | Stiff neck from sleeping wrong uses အုံး (pillow), not အုန်း (coconut) |
| အူဖွား အူဖွား | အုဖွ အုဖွ | `homophone` | 1 | Colloquial Burmese soothing expression for a child's bump is အုဖွ အုဖွ |
| ဥဒယဗယ | ဥဒယဗ္ဗယ | `pali_loanword` | 1 | Stacked ဗ္ဗ required for Udayabbaya |

## 2. Mandatory Burmese → English & Vietnamese Translation Rules
When translating Burmese Dhamma transcripts into English or Vietnamese:
1. **Theravāda Accuracy:**
   - `ရဟန္တာ` = **Arahant** / **bậc A-la-hán** (NEVER "ordinary monk / tỳ-kheo").
   - `မဂ်၊ ဖိုလ်၊ နိဗ္ဗာန်` = **Path (Magga), Fruition (Phala), and Nibbāna** / **Đạo, Quả và Niết-bàn** (NEVER confuse `မဂ်` with `မေတ္တာ`/Mettā).
   - `ရှစ်ပါးသီလ` / `ဥပုသ်သီလ` = **Eight Precepts / Uposatha Precepts** / **Bát Quan Trai Giới** (NEVER "Bát Giới Trụ" or "Five Precepts").
   - `ဝဋ်ကြွေးချေ` = **Settling the Debts of Saṃsāra** / **Trả nợ luân hồi** (check spelling: `luân hồi`, never `lu hồi`).
   - `ဘုရား တပည့်တော် တပည့်တော်မ တို့` / `တပည့်တော် တပည့်တော်မ` / `ဒါယကာ ဒါယိကာမ` (male & female lay devotees) = **devoted male and female disciples** / **thiện nam tín nữ** (NEVER "những nam tín nữ", "những nam nữ Phật tử", or "những nam nữ đệ tử").
   - `ဘုရား ရတနာ ၊ တရား ရတနာ ၊ သံဃာ ရတနာ` / `ဗုဒ္ဓရတနာ ၊ ဓမ္မရတနာ ၊ သံဃာရတနာ` (Triple Gem) = **Buddha Ratana, Dhamma Ratana, Saṅgha Ratana** / **Phật Bảo, Pháp Bảo, Tăng Bảo** (NEVER hybrid "Phật Ratanā, Pháp Ratanā, Tăng Ratanā").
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

### Example 1 — 4.012 Papanca Thone Pa [00:00] · `pali_loanword`
- **Wrong (AI draft):** ပဒုမာကြာပန်းတို့သည်
- **Correct (Verified):** ပဒုမ္မာကြာပန်းတို့သည်
- **Context:** ပဒုမ္မာကြာပန်းတို့သည် ညှာချင်းဆိုင်၍ ပွင့်ကုန်သကဲ့သို့။
- **Editor note:** Stacked မ္မ required for Padummā lotus

### Example 2 — 4.012 Papanca Thone Pa [00:00] · `homophone`
- **Wrong (AI draft):** အနာနဲ့ ဆုံးမပါ
- **Correct (Verified):** အားမနာနဲ့ ဆုံးမပါ
- **Context:** "တပည့်တော် အားမနာနဲ့ ဆုံးမပါ ဘုရား" လို့ လျှောက်တယ်။
- **Editor note:** Fast-speech ASR collapse of အားမနာနဲ့ ('do not hold back / do not hesitate')

### Example 3 — 4.012 Papanca Thone Pa [00:00] · `homophone`
- **Wrong (AI draft):** မြတ်စွာဘုရား ခြေချွတ်တော့
- **Correct (Verified):** မြတ်စွာဘုရား ချေချွတ်တော့
- **Context:** မြတ်စွာဘုရား ချေချွတ်တော်မူတော့ တရားရသွားတယ်။
- **Editor note:** Homophone: ချေချွတ် = liberate/convert beings (ခြေ = foot)

### Example 4 — 4.011 Sacca 4 (Part 2) [00:00] · `homophone`
- **Wrong (AI draft):** ဝဋ်မှန်တတ် နိဗ္ဗာန်ဘက်သို့
- **Correct (Verified):** ဝဋ်မှထွက် နိဗ္ဗာန်ဘက်သို့
- **Context:** ဝဋ်မှထွက် နိဗ္ဗာန်ဘက်သို့ ထွက်မြောက်ကြောင်း နိယျာနဋ္ဌော။
- **Editor note:** Classic Sacca-16 rhyme for niyyānaṭṭho = ဝဋ်မှထွက် (exiting the round of rebirth)

### Example 5 — 4.011 Sacca 4 (Part 2) [00:00] · `homophone`
- **Wrong (AI draft):** နေဝင်းလအောင်
- **Correct (Verified):** နေဝန်းလအရောင်
- **Context:** နေဝန်းလအရောင်ကဲ့သို့ ထင်ရှားလင်းလက်စွာ သိမြင်ရမည်။
- **Editor note:** Classic Dhamma simile 'like the orb of the sun and radiance of the moon' = နေဝန်းလအရောင်

### Example 6 — 4.011 Sacca 4 (Part 2) [00:00] · `homophone`
- **Wrong (AI draft):** စောင့်နှင်းစေတတ်
- **Correct (Verified):** ဆောင်နှင်းစေတတ်
- **Context:** ဆင်းရဲဒုက္ခကို ဆောင်နှင်းစေတတ်၏။
- **Editor note:** Classic Sacca-16 rhyme uses ဆောင်နှင်း (not စောင့်နှင်း)

### Example 7 — 4.011 Sacca 4 (Part 2) [00:00] · `homophone`
- **Wrong (AI draft):** စောင့်ကြည့်ပေးအပ်
- **Correct (Verified):** ဆောင်နှင်းပေးအပ်
- **Context:** ဆင်းရဲဒုက္ခကို ဆောင်နှင်းပေးအပ်တတ်သော နိဒါနဋ္ဌော။
- **Editor note:** Classic Sacca-16 Burmese rhyme for nidānaṭṭho is ဆောင်နှင်းပေးအပ် (bestow/deliver suffering)

### Example 8 — 4.010 Sacca 4 [00:00] · `homophone`
- **Wrong (AI draft):** အုန်းလွဲနေရတာနဲ့
- **Correct (Verified):** အုံးလွဲနေရတာနဲ့
- **Context:** လည်ပင်း အုံးလွဲနေရတာနဲ့ အမျိုးမျိုး ဒုက္ခရောက်တယ်။
- **Editor note:** Stiff neck from sleeping wrong uses အုံး (pillow), not အုန်း (coconut)

### Example 9 — 4.008 Vedana Anupassana [00:00] · `homophone`
- **Wrong (AI draft):** ရှောင်လွဲဖို့
- **Correct (Verified):** ရှောင်လွှဲဖို့
- **Context:** ဒုက္ခဝေဒနာကို ရှောင်လွှဲဖို့ မကြိုးစားဘဲ ရှုမှတ်ပါ။
- **Editor note:** Aspirated ှ required in ရှောင်လွှဲ (avoid/evade)

### Example 10 — 4.008 Vedana Anupassana [00:00] · `homophone`
- **Wrong (AI draft):** ပြန်နာထောင်ပါ
- **Correct (Verified):** ပြန်နားထောင်ပါ
- **Context:** တရားတော်ကို ပြန်နားထောင်ပါ။
- **Editor note:** Missing heavy tone း in နားထောင် (listen); နာ means hurt/ill

### Example 11 — 4.008 Vedana Anupassana [00:00] · `homophone`
- **Wrong (AI draft):** အူဖွား အူဖွား
- **Correct (Verified):** အုဖွ အုဖွ
- **Context:** "အုဖွ အုဖွ မနာတော့ဘူး" ဆိုပြီး ချော့လိုက်တာ။
- **Editor note:** Colloquial Burmese soothing expression for a child's bump is အုဖွ အုဖွ

### Example 12 — 4.005 Avijja Tanha [00:00] · `pali_loanword`
- **Wrong (AI draft):** အသူရကာယ်
- **Correct (Verified):** အသုရကာယ်
- **Context:** ငရဲ၊ တိရစ္ဆာန်၊ ပြိတ္တာ၊ အသုရကာယ် ဟူသော အပါယ်လေးဘုံ။
- **Editor note:** Short vowel သု required for Pāli Asurakāya (never long သူ)

### Example 13 — 4.004 Bhavanga Citta [00:00] · `pali_loanword`
- **Wrong (AI draft):** သဗ္ဗသတ္တာ ဘဝန္တု သုခိတတ္တာ
- **Correct (Verified):** သဗ္ဗေ သတ္တာ ဘဝန္တု သုခိတတ္တာ
- **Context:** သဗ္ဗေ သတ္တာ ဘဝန္တု သုခိတတ္တာ။
- **Editor note:** Metta Sutta Pāli nominative plural requires vowel ေ: Sabbe sattā bhavantu sukhitattā

### Example 14 — 4.012 Papanca Thone Pa [00:00] · `homophone`
- **Wrong (AI draft):** လျောစင်ပျောက်ကွယ်
- **Correct (Verified):** လျှောစင်ပျောက်ကွယ်
- **Context:** လျှောစင်ပျောက်ကွယ်ကုန်ပြီး၍။
- **Editor note:** Aspirated ှ required in လျှောစင် (slip cleanly off)

### Example 15 — 4.003 Bhava 31 [00:00] · `homophone`
- **Wrong (AI draft):** လျောကျပျောက်ကွယ်
- **Correct (Verified):** လျှောကျပျောက်ကွယ်
- **Context:** ကြာရွက်ပေါ်မှ ရေပေါက်ကဲ့သို့ လျှောကျပျောက်ကွယ်ကုန်ပြီး၍။
- **Editor note:** Standard blessing formula 'slide off like water from a lotus leaf' uses aspirated လျှောကျ

### Example 16 — 4.012 Papanca Thone Pa [00:00] · `pali_loanword`
- **Wrong (AI draft):** ရှင်မဟာမောဂ္ဂလန်
- **Correct (Verified):** ရှင်မဟာမောဂ္ဂလ္လာန်
- **Context:** ရှင်မဟာမောဂ္ဂလ္လာန် မထေရ်ကြီးက သိတော်မူတယ်။
- **Editor note:** Stacked လ္လ and long vowel ာ required for Ven. Mahāmoggallāna

### Example 17 — 4.003 Bhava 31 [00:00] · `pali_loanword`
- **Wrong (AI draft):** ရှင်မဟာမောဂ္ဂလာန်
- **Correct (Verified):** ရှင်မဟာမောဂ္ဂလ္လာန်
- **Context:** ရှင်မဟာမောဂ္ဂလ္လာန် မထေရ်မြတ်ကြီး။
- **Editor note:** Stacked လ္လ required for Ven. Mahāmoggallāna

### Example 18 — 4.003 Bhava 31 [00:00] · `homophone`
- **Wrong (AI draft):** ငရဲပစ္စည်းညှပ်တောက်လေးတွေ
- **Correct (Verified):** ငရဲပိစိညှောက်တောက်လေးတွေ
- **Context:** ငရဲပိစိညှောက်တောက်လေးတွေ အများကြီး ရှိသေးတယ်။
- **Editor note:** Spoken Burmese idiom ပိစိညှောက်တောက် = tiny scattered minor hells (not ပစ္စည်းညှပ်တောက်)

### Example 19 — 4.002 Upadanakkhandha [00:00] · `homophone`
- **Wrong (AI draft):** အလိုမရှိကြပါစေကုန်လျှင်
- **Correct (Verified):** အလိုမရှိကြပါစေကုန်လင့်
- **Context:** အချင်းချင်း ဆင်းရဲဒုက္ခကို အလိုမရှိကြပါစေကုန်လင့်။
- **Editor note:** Metta Sutta optative ending uses particle လင့် (not conditional လျှင်)

### Example 20 — 4.001 Kilesa Thone Myo [00:00] · `homophone`
- **Wrong (AI draft):** ခြေဖျက်ပြီး
- **Correct (Verified):** ချေဖျက်ပြီး
- **Context:** ကိလေသာများကို အမြစ်ပြတ် ချေဖျက်ပြီး နိဗ္ဗာန်သို့။
- **Editor note:** Homophone: ချေဖျက် = annihilate/shatter defilements (ခြေ = foot)

### Example 21 — 4.001 Kilesa Thone Myo [00:00] · `homophone`
- **Wrong (AI draft):** လွန်ကြူး
- **Correct (Verified):** လွန်ကျူး
- **Context:** ကာယကံ ဝစီကံဖြင့် လွန်ကျူးခြင်း ဝီတိက္ကမကိလေသာ။
- **Editor note:** Official Myanmar orthography for transgressing precepts is လွန်ကျူး (never လွန်ကြူး)

### Example 22 — 1.008 Namo Tassa [00:00] · `pali_loanword`
- **Wrong (AI draft):** နမောတသ
- **Correct (Verified):** နမော တဿ
- **Context:** နမော တဿ ဘဂဝတော အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ။
- **Editor note:** Stacked ဿ required in Namo Tassa homage

### Example 23 — 1.002 How the Great Sayadaw Practiced Dhamma (Part 2) [39:42] · `pali_loanword`
- **Wrong (AI draft):** အထာကထာ ထဲ မှာ လည်း ရှိ တယ် ။
- **Correct (Verified):** အဋ္ဌကထာ ထဲ မှာ လည်း ရှိ တယ် ။
- **Context:** အဋ္ဌကထာ ထဲ မှာ လည်း ရှိ တယ် ။
- **Editor note:** Stacked ဋ္ဌ required for Aṭṭhakathā commentary (variant misspelling)

### Example 24 — 1.002 How the Great Sayadaw Practiced Dhamma (Part 2) [00:51] · `pali_loanword`
- **Wrong (AI draft):** ဝိသုဒ္ဓိမဂ် အထကထာ
- **Correct (Verified):** ဝိသုဒ္ဓိမဂ် အဋ္ဌကထာ
- **Context:** ဝိသုဒ္ဓိမဂ် အဋ္ဌကထာ မှာ ပါ ။
- **Editor note:** Stacked ဋ္ဌ required for Aṭṭhakathā commentary

### Example 25 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [52:42] · `pali_loanword`
- **Wrong (AI draft):** ဝိသုဒ္ဓိမဂ် အစက်ပဌာန်း
- **Correct (Verified):** ဝိသုဒ္ဓိမဂ် အစက်ပဋ္ဌာန်း
- **Context:** ဝိသုဒ္ဓိမဂ် အစက်ပဋ္ဌာန်း
- **Editor note:** Stacked ဋ္ဌ required for Paṭṭhāna

### Example 26 — 1.005 Wut Kyway Chay (Settling the Debts of Saṃsāra) [02:00] · `homophone`
- **Wrong (AI draft):** ကြည်အေး ပါ ၏
- **Correct (Verified):** ကျေအေးပါ၏
- **Context:** ခွင့်လွှတ်ပါ၏၊ ကျေအေးပါ၏၊ သည်းခံပါ၏ အရှင်မြတ်ဘုရား။
- **Editor note:** Forgiven / karmic debt settled (ကျေအေး)

### Example 27 — 1.005 Wut Kyway Chay (Settling the Debts of Saṃsāra) [00:17] · `pali_loanword`
- **Wrong (AI draft):** အနန္တမတ္တ ကာ သံသရာ မှာ
- **Correct (Verified):** အနမတဂ္ဂ သံသရာမှ
- **Context:** အနမတဂ္ဂ သံသရာမှ ယနေ့ မျက်မှောက် ဘဝတိုင်အောင်။
- **Editor note:** Beginningless saṃsāra = anamatagga saṃsāra

### Example 28 — 1.004 Administering the Eight Precepts [06:51] · `homophone`
- **Wrong (AI draft):** မူရင်း စေတတ်သော သေရည်ယက်
- **Correct (Verified):** မူးယစ်စေတတ်သော သေရည်အရက်
- **Context:** မူးယစ်စေတတ်သော သေရည်အရက်ကို သောက်စားခြင်းမှ ရှောင်ကြဉ်ပါ၏။
- **Editor note:** Intoxicating drinks/liquor (5th precept)

### Example 29 — 1.004 Administering the Eight Precepts [05:00] · `pali_loanword`
- **Wrong (AI draft):** သမာဓိယာ မိ
- **Correct (Verified):** သမာဒိယာမိ
- **Context:** ဝေရမဏိ သိက္ခာပဒံ သမာဒိယာမိ။
- **Editor note:** Precept vow samādiyāmi (NOT samādhi)

### Example 30 — 1.004 Administering the Eight Precepts [02:37] · `pali_loanword`
- **Wrong (AI draft):** မေတ္တာ ၊ ဖိုလ် ၊ ဈာန် ၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို
- **Correct (Verified):** မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို
- **Context:** မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို လျင်မြန်စွာ ရနိုင်ကြပါစေ။
- **Editor note:** Magga (Path), Phala (Fruition), Nibbāna — NOT Mettā

### Example 31 — 1.004 Administering the Eight Precepts [01:36] · `pali_loanword`
- **Wrong (AI draft):** ပြဿနာ တရား ငါးပါး
- **Correct (Verified):** ဗျသန တရား ငါးပါး
- **Context:** ဗျသန တရား ငါးပါးတို့မှ ကင်းဝေးကြပါစေ။
- **Editor note:** Five misfortunes (byasana), NOT problems

### Example 32 — 1.004 Administering the Eight Precepts [00:30] · `pali_loanword`
- **Wrong (AI draft):** ဘူဇာ သက္ကာယ ဝါသနာ
- **Correct (Verified):** ပူဇာ သက္ကာရ ဘာဇနံ
- **Context:** ပူဇာ သက္ကာရ ဘာဇနံ။
- **Editor note:** Pāli verse: pūjā sakkāra bhājanaṃ

### Example 33 — 1.004 Administering the Eight Precepts [00:00] · `pali_loanword`
- **Wrong (AI draft):** ဝိပဿန္ဒေ န စေတသာ
- **Correct (Verified):** ဝိပ္ပသန္နေန စေတသာ
- **Context:** ဗုဒ္ဓံ ဓမ္မဉ္စ သံဃဉ္စ ဝိပ္ပသန္နေန စေတသာ။
- **Editor note:** Pāli verse: vippasannena cetasā

### Example 34 — 1.003 Pyit Taing Htaung [20:46] · `homophone`
- **Wrong (AI draft):** ဆရာ စူတာ လိုက်
- **Correct (Verified):** ဆရာ ဆိုတာ လိုက်
- **Context:** ဆရာ ဆိုတာ လိုက်ဆိုပါ။
- **Editor note:** Repeat after what the teacher says

### Example 35 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [05:00] · `homophone`
- **Wrong (AI draft):** ကြိမ်မယ့် နေရာ
- **Correct (Verified):** ကျိန်းမယ့် နေရာ
- **Context:** ဆရာတော်ကြီး ကျိန်းမယ့် နေရာ စီစဉ်ပေးတယ်။
- **Editor note:** Monastic honorific for sleeping = ကျိန်း

### Example 36 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [04:20] · `homophone`
- **Wrong (AI draft):** အစရှာကြ တာ
- **Correct (Verified):** အစာရှာကြတာ
- **Context:** တောကြက်များ အစာရှာကြတာ တွေ့ရတယ်။
- **Editor note:** Foraging for food (အစာ), NOT origin (အစ)

### Example 37 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [04:01] · `homophone`
- **Wrong (AI draft):** ဆရာ တစ်ပြည် ၂၀၀
- **Correct (Verified):** ဆရာတပည့် နှစ်ပါး
- **Context:** ဆရာတပည့် နှစ်ပါး ခြေလျင် ကြွတော်မူခဲ့တယ်။
- **Editor note:** Teacher and disciple, two monastics

### Example 38 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [02:36] · `homophone`
- **Wrong (AI draft):** ဟင်းတရ ခရိုင်
- **Correct (Verified):** ဟင်္သာတ ခရိုင်
- **Context:** ဟင်္သာတ ခရိုင် လေးမျက်နှာမြို့နယ်ဘက်သို့ ကြွခဲ့တယ်။
- **Editor note:** Hinthada District (Ayeyarwady Region)

### Example 39 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [00:29] · `homophone`
- **Wrong (AI draft):** သာဆို လ စန်း
- **Correct (Verified):** ဝါဆိုလဆန်း
- **Context:** ၁၃၂၅ ခုနှစ် ဝါဆိုလဆန်းပိုင်းမှာ တောထွက်ခဲ့တယ်။
- **Editor note:** Waxing moon of Waso (Rains Retreat)

### Example 40 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [03:00] · `pali_loanword`
- **Wrong (AI draft):** ရဟန်းဒါ
- **Correct (Verified):** ရဟန္တာ
- **Context:** အဲ့ဒီ ရွာ မှာ ရဟန္တာ အလောင်း နှစ် လောင်း ရှိ တယ်။
- **Editor note:** Arahant (bậc A-la-hán) homophone variant

