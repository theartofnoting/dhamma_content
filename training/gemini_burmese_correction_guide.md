# Gemini Burmese Dhamma Transcription, Translation & Pronunciation Guide

> Auto-maintained from Sayadaw highlight-to-fix proofreading edits & linguistic audits (zero PII). Last updated: 2027-01-02.
> Total verified corrections captured: **42** (42 unique phrase/spelling fixes — fed automatically into Burmese ASR, EN/VI translation, and Pāli flashcard extraction).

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
| ငရဲတိရစ္ဆာန်ပြိတ္တာအသူကယ် | ငရဲ၊ တိရစ္ဆာန်၊ ပြိတ္တာ၊ အသုရကာယ် | `pali_loanword` | 1 | Four woeful realms (apāya): fix only this exact enumerated context; canonical Myanmar terms checked against repository 4.003 Bhava 31 Burmese transcript. Observed in Myay Zin NotebookLM ASR text, not audio-verified or Sayadaw-approved transcript; no source timestamp available. |
| စွန့်လွတ်လေ | စွန့်လွှတ်လေ | `spelling` | 1 | P008; repeated correct Myanmar spelling in same verse P007–P008; preserve repetitions. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available. |
| ဆရာ စူတာ လိုက် | ဆရာ ဆိုတာ လိုက် | `homophone` | 1 | Repeat after what the teacher says |
| ဆရာ တစ်ပြည် ၂၀၀ | ဆရာတပည့် နှစ်ပါး | `homophone` | 1 | Teacher and disciple, two monastics |
| ဆူလသောတာပန် | စူဠသောတာပန် | `pali_loanword` | 1 | Cūḷa-sotāpanna uses စူဠ (never ဆူလ) |
| ဈန် | ဈာန် | `pali_loanword` | 1 | Long ာ required for Jhāna |
| ဒိဌိ | ဒိဋ္ဌိ | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Diṭṭhi |
| နမောတသ | နမော တဿ | `pali_loanword` | 1 | Stacked ဿ required in Namo Tassa homage |
| နမောတဿဘဝတောအရဟတော | နမော တဿ ဘဂဝတော အရဟတော | `pali_loanword` | 1 | Canonical Pāli homage (Namo tassa bhagavato arahato sammāsambuddhassa): correct only in this formula. Observed in Myay Zin NotebookLM ASR source; canonical orthography checked against repository 1.003 Burmese transcript (00:00). Not an audio-verified or Sayadaw-approved transcript; no source timestamp available. Preserve actual repetitions. |
| နမောတဿသုံးကရွတ်ဆို | နမော တဿ သုံးကြိမ် ရွတ်ဆို | `homophone` | 1 | P026; exact formula recitation context; compare P009, P010 and P044 in same selected source. Do not auto-infer counts elsewhere. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available. |
| နိဗ္ဗန် | နိဗ္ဗာန် | `pali_loanword` | 1 | Long vowel ာ required in Nibbāna |
| ပဌာန်း | ပဋ္ဌာန်း | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Paṭṭhāna |
| ပရိနိဗ္ဗန် | ပရိနိဗ္ဗာန် | `pali_loanword` | 1 | Parinibbāna spelling |
| ပြဿနာ တရား ငါးပါး | ဗျသန တရား ငါးပါး | `pali_loanword` | 1 | Five misfortunes (byasana), NOT problems |
| ဖောင်းတယ် ပိန်တယ် | ဖောင်းတယ်၊ ပိန်တယ် | `punctuation` | 1 | Myanmar comma ၊ between noting pairs |
| ဗြဟ္မဝိဟာယ | ဗြဟ္မဝိဟာရ | `homophone` | 1 | Brahmavihāra ends with ရ |
| ဘူဇာ သက္ကာယ ဝါသနာ | ပူဇာ သက္ကာရ ဘာဇနံ | `pali_loanword` | 1 | Pāli verse: pūjā sakkāra bhājanaṃ |
| မူရင်း စေတတ်သော သေရည်ယက် | မူးယစ်စေတတ်သော သေရည်အရက် | `homophone` | 1 | Intoxicating drinks/liquor (5th precept) |
| မေတ္တာ ၊ ဖိုလ် ၊ ဈာန် ၊ နိဗ္ဗာန် | မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် | `pali_loanword` | 1 | Magga (Path), Phala (Fruition), Nibbāna — NOT Mettā |
| ယောနိသော မနသီကာရ | ယောနိသော မနသိကာရ | `pali_loanword` | 1 | Short vowel သိ in yoniso manasikāra |
| ရဟန်းဒါ | ရဟန္တာ | `pali_loanword` | 1 | Arahant (bậc A-la-hán) homophone variant |
| ရဟန်းနာ | ရဟန္တာ | `pali_loanword` | 1 | Arahant (bậc A-la-hán), NOT ordinary monk |
| လှည်းအစီပေါင်၆သောင်း | လှည်းအစီးပေါင်း ၆သောင်း | `spelling` | 1 | P023; vehicle classifier and number confirmed contextually. Jātaka 479 identifies sixty thousand cartloads of flowers; no claim about audio timing. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available. |
| ဝိပသနာ | ဝိပဿနာ | `pali_loanword` | 1 | Stacked ဿ required for Pāli Vipassanā |
| ဝိပဿန္ဒေ န စေတသာ | ဝိပ္ပသန္နေန စေတသာ | `pali_loanword` | 1 | Pāli verse: vippasannena cetasā |
| သင်္ခါယ | သင်္ခါရ | `homophone` | 1 | Burmese speech pronounces ရ like ယ; Pāli Saṅkhāra must be spelled သင်္ခါရ |
| သတိပဌာန် | သတိပဋ္ဌာန် | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Satipaṭṭhāna |
| သမာဓိယာ မိ | သမာဒိယာမိ | `pali_loanword` | 1 | Precept vow samādiyāmi (NOT samādhi) |
| သံသယာ | သံသရာ | `homophone` | 1 | Saṃsāra is သံသရာ (never သံသယာ) |
| သာဆို လ စန်း | ဝါဆိုလဆန်း | `homophone` | 1 | Waxing moon of Waso (Rains Retreat) |
| သီချင်းငါးပါး ရှိခိုးတဲ့ | ထိခြင်းငါးပါး ရှိခိုးတဲ့ | `homophone` | 1 | Five-point prostration (ထိခြင်းငါးပါး), not five songs; apply only in explicit prostration context. NotebookLM Myanmar ASR draft P046, with corroborating P002–P009 and published Burmese Buddhist lesson on five-point prostration (သြကာသ ကန်တော့ချိုးဆိုင်ရာ သိမှတ်ဖွယ်ရာများ (၁), teacher edition). Context-supported spelling; not audio-verified or Sayadaw-approved; no timestamp available. Never replace သီချင်း elsewhere. |
| ဟင်းတရ ခရိုင် | ဟင်္သာတ ခရိုင် | `homophone` | 1 | Hinthada District (Ayeyarwady Region) |
| အစရှာကြ တာ | အစာရှာကြတာ | `homophone` | 1 | Foraging for food (အစာ), NOT origin (အစ) |
| အထကထာ | အဋ္ဌကထာ | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Aṭṭhakathā commentary |
| အထာကထာ | အဋ္ဌကထာ | `pali_loanword` | 1 | Stacked ဋ္ဌ required for Aṭṭhakathā commentary (variant misspelling) |
| အနန္တမတ္တ ကာ သံသရာ | အနမတဂ္ဂ သံသရာ | `pali_loanword` | 1 | Beginningless saṃsāra = anamatagga saṃsāra |
| အပမာဒ | အပ္ပမာဒ | `pali_loanword` | 1 | Geminated ပ္ပ required for Appamāda |
| အိန္ဒိယဗုဒ္ဓါကို ရှိခိုးတာ | အိန္ဒိယ ဗုဒ္ဓဂါယာကို ရှိခိုးတာ | `homophone` | 1 | P012; exact prostration-to-Bodh-Gayā context, same place explicitly named in P019 and corroborated by Jātaka 479. Do not use rule for Buddha in other contexts. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available. |
| ဥဒယဗယ | ဥဒယဗ္ဗယ | `pali_loanword` | 1 | Stacked ဗ္ဗ required for Udayabbaya |

### Context-sensitive lexical references (not substitutions)
Do not autocorrect either valid form. Check each occurrence independently; unresolved polarity is UNCERTAIN.

- `မြဲတယ်` / `မမြဲဘူး`: REFERENCE ONLY — polarity contrast, not a substitution. မြဲတယ် (affirmative): stable/permanent or lasts; VI: bền vững/thường tồn depending on context. မမြဲဘူး (negation မ…ဘူး): impermanent/not permanent or does not last; VI: vô thường/không bền lâu depending on context. ASR may omit initial မ; inspect both polarity markers, surrounding grammar and independently scoped audio evidence. If unclear, mark UNCERTAIN; do not add/delete negation or automatically replace either valid form. Local machine corroboration is not human acoustic verification.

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

### Example 1 — Myay Zin — 02-08-2026 Sayadaw Kelasa (audio ASR draft) · `homophone`
- **Wrong (AI draft):** အိန္ဒိယဗုဒ္ဓါကို ရှိခိုးတာ
- **Correct (Verified):** အိန္ဒိယ ဗုဒ္ဓဂါယာကို ရှိခိုးတာ
- **Context:** အိန္ဒိယ ဗုဒ္ဓဂါယာကို ရှိခိုးတာ
- **Editor note:** P012; exact prostration-to-Bodh-Gayā context, same place explicitly named in P019 and corroborated by Jātaka 479. Do not use rule for Buddha in other contexts. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available.

### Example 2 — Myay Zin — 02-08-2026 Sayadaw Kelasa (audio ASR draft) · `spelling`
- **Wrong (AI draft):** စွန့်လွတ်လေ
- **Correct (Verified):** စွန့်လွှတ်လေ
- **Context:** ချမ်းသာငယ်ကို စွန့်လွှတ်လေ
- **Editor note:** P008; repeated correct Myanmar spelling in same verse P007–P008; preserve repetitions. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available.

### Example 3 — Myay Zin — 02-08-2026 Sayadaw Kelasa (audio ASR draft) · `spelling`
- **Wrong (AI draft):** လှည်းအစီပေါင်၆သောင်း
- **Correct (Verified):** လှည်းအစီးပေါင်း ၆သောင်း
- **Context:** လှည်းအစီးပေါင်း ၆သောင်း ပန်းတွေနဲ့
- **Editor note:** P023; vehicle classifier and number confirmed contextually. Jātaka 479 identifies sixty thousand cartloads of flowers; no claim about audio timing. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available.

### Example 4 — Myay Zin — 02-08-2026 Sayadaw Kelasa (audio ASR draft) · `homophone`
- **Wrong (AI draft):** နမောတဿသုံးကရွတ်ဆို
- **Correct (Verified):** နမော တဿ သုံးကြိမ် ရွတ်ဆို
- **Context:** နမော တဿ သုံးကြိမ် ရွတ်ဆိုပြီးတော့ ရှိခိုးလိုက်တာက ဘာကုသိုလ်။
- **Editor note:** P026; exact formula recitation context; compare P009, P010 and P044 in same selected source. Do not auto-infer counts elsewhere. Context-supported spelling/terminology, not audio-verified or Sayadaw-approved; no timestamp available.

### Example 5 — Myay Zin — 02-08-2026 Sayadaw Kelasa (audio ASR draft) · `homophone`
- **Wrong (AI draft):** သီချင်းငါးပါး ရှိခိုးတဲ့
- **Correct (Verified):** ထိခြင်းငါးပါး ရှိခိုးတဲ့
- **Context:** ဝတ်ကျေတန်းတွေ ရှိခိုးတဲ့ ပုဂ္ဂိုလ်လား။ သီချင်းငါးပါး ရှိခိုးတဲ့ ပုဂ္ဂိုလ်လား။
- **Editor note:** Five-point prostration (ထိခြင်းငါးပါး), not five songs; apply only in explicit prostration context. NotebookLM Myanmar ASR draft P046, with corroborating P002–P009 and published Burmese Buddhist lesson on five-point prostration (သြကာသ ကန်တော့ချိုးဆိုင်ရာ သိမှတ်ဖွယ်ရာများ (၁), teacher edition). Context-supported spelling; not audio-verified or Sayadaw-approved; no timestamp available. Never replace သီချင်း elsewhere.

### Example 6 — Myay Zin — 02-08-2026 Sayadaw Kelasa (audio ASR draft) · `pali_loanword`
- **Wrong (AI draft):** ငရဲတိရစ္ဆာန်ပြိတ္တာအသူကယ်
- **Correct (Verified):** ငရဲ၊ တိရစ္ဆာန်၊ ပြိတ္တာ၊ အသုရကာယ်
- **Context:** ငရဲ၊ တိရစ္ဆာန်၊ ပြိတ္တာ၊ အသုရကာယ်
- **Editor note:** Four woeful realms (apāya): fix only this exact enumerated context; canonical Myanmar terms checked against repository 4.003 Bhava 31 Burmese transcript. Observed in Myay Zin NotebookLM ASR text, not audio-verified or Sayadaw-approved transcript; no source timestamp available.

### Example 7 — Myay Zin — 02-08-2026 Sayadaw Kelasa (audio ASR draft) · `pali_loanword`
- **Wrong (AI draft):** နမောတဿဘဝတောအရဟတော
- **Correct (Verified):** နမော တဿ ဘဂဝတော အရဟတော
- **Context:** နမော တဿ ဘဂဝတော အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ
- **Editor note:** Canonical Pāli homage (Namo tassa bhagavato arahato sammāsambuddhassa): correct only in this formula. Observed in Myay Zin NotebookLM ASR source; canonical orthography checked against repository 1.003 Burmese transcript (00:00). Not an audio-verified or Sayadaw-approved transcript; no source timestamp available. Preserve actual repetitions.

### Example 8 — 1.008 Namo Tassa [00:00] · `pali_loanword`
- **Wrong (AI draft):** နမောတသ
- **Correct (Verified):** နမော တဿ
- **Context:** နမော တဿ ဘဂဝတော အရဟတော သမ္မာသမ္ဗုဒ္ဓဿ။
- **Editor note:** Stacked ဿ required in Namo Tassa homage

### Example 9 — 1.002 How the Great Sayadaw Practiced Dhamma (Part 2) [39:42] · `pali_loanword`
- **Wrong (AI draft):** အထာကထာ ထဲ မှာ လည်း ရှိ တယ် ။
- **Correct (Verified):** အဋ္ဌကထာ ထဲ မှာ လည်း ရှိ တယ် ။
- **Context:** အဋ္ဌကထာ ထဲ မှာ လည်း ရှိ တယ် ။
- **Editor note:** Stacked ဋ္ဌ required for Aṭṭhakathā commentary (variant misspelling)

### Example 10 — 1.002 How the Great Sayadaw Practiced Dhamma (Part 2) [00:51] · `pali_loanword`
- **Wrong (AI draft):** ဝိသုဒ္ဓိမဂ် အထကထာ
- **Correct (Verified):** ဝိသုဒ္ဓိမဂ် အဋ္ဌကထာ
- **Context:** ဝိသုဒ္ဓိမဂ် အဋ္ဌကထာ မှာ ပါ ။
- **Editor note:** Stacked ဋ္ဌ required for Aṭṭhakathā commentary

### Example 11 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [52:42] · `pali_loanword`
- **Wrong (AI draft):** ဝိသုဒ္ဓိမဂ် အစက်ပဌာန်း
- **Correct (Verified):** ဝိသုဒ္ဓိမဂ် အစက်ပဋ္ဌာန်း
- **Context:** ဝိသုဒ္ဓိမဂ် အစက်ပဋ္ဌာန်း
- **Editor note:** Stacked ဋ္ဌ required for Paṭṭhāna

### Example 12 — 1.005 Wut Kyway Chay (Settling the Debts of Saṃsāra) [02:00] · `homophone`
- **Wrong (AI draft):** ကြည်အေး ပါ ၏
- **Correct (Verified):** ကျေအေးပါ၏
- **Context:** ခွင့်လွှတ်ပါ၏၊ ကျေအေးပါ၏၊ သည်းခံပါ၏ အရှင်မြတ်ဘုရား။
- **Editor note:** Forgiven / karmic debt settled (ကျေအေး)

### Example 13 — 1.005 Wut Kyway Chay (Settling the Debts of Saṃsāra) [00:17] · `pali_loanword`
- **Wrong (AI draft):** အနန္တမတ္တ ကာ သံသရာ မှာ
- **Correct (Verified):** အနမတဂ္ဂ သံသရာမှ
- **Context:** အနမတဂ္ဂ သံသရာမှ ယနေ့ မျက်မှောက် ဘဝတိုင်အောင်။
- **Editor note:** Beginningless saṃsāra = anamatagga saṃsāra

### Example 14 — 1.004 Administering the Eight Precepts [06:51] · `homophone`
- **Wrong (AI draft):** မူရင်း စေတတ်သော သေရည်ယက်
- **Correct (Verified):** မူးယစ်စေတတ်သော သေရည်အရက်
- **Context:** မူးယစ်စေတတ်သော သေရည်အရက်ကို သောက်စားခြင်းမှ ရှောင်ကြဉ်ပါ၏။
- **Editor note:** Intoxicating drinks/liquor (5th precept)

### Example 15 — 1.004 Administering the Eight Precepts [05:00] · `pali_loanword`
- **Wrong (AI draft):** သမာဓိယာ မိ
- **Correct (Verified):** သမာဒိယာမိ
- **Context:** ဝေရမဏိ သိက္ခာပဒံ သမာဒိယာမိ။
- **Editor note:** Precept vow samādiyāmi (NOT samādhi)

### Example 16 — 1.004 Administering the Eight Precepts [02:37] · `pali_loanword`
- **Wrong (AI draft):** မေတ္တာ ၊ ဖိုလ် ၊ ဈာန် ၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို
- **Correct (Verified):** မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို
- **Context:** မဂ်တရား၊ ဖိုလ်တရား၊ နိဗ္ဗာန် ချမ်းသာ တရားတော်မြတ် ကို လျင်မြန်စွာ ရနိုင်ကြပါစေ။
- **Editor note:** Magga (Path), Phala (Fruition), Nibbāna — NOT Mettā

### Example 17 — 1.004 Administering the Eight Precepts [01:36] · `pali_loanword`
- **Wrong (AI draft):** ပြဿနာ တရား ငါးပါး
- **Correct (Verified):** ဗျသန တရား ငါးပါး
- **Context:** ဗျသန တရား ငါးပါးတို့မှ ကင်းဝေးကြပါစေ။
- **Editor note:** Five misfortunes (byasana), NOT problems

### Example 18 — 1.004 Administering the Eight Precepts [00:30] · `pali_loanword`
- **Wrong (AI draft):** ဘူဇာ သက္ကာယ ဝါသနာ
- **Correct (Verified):** ပူဇာ သက္ကာရ ဘာဇနံ
- **Context:** ပူဇာ သက္ကာရ ဘာဇနံ။
- **Editor note:** Pāli verse: pūjā sakkāra bhājanaṃ

### Example 19 — 1.004 Administering the Eight Precepts [00:00] · `pali_loanword`
- **Wrong (AI draft):** ဝိပဿန္ဒေ န စေတသာ
- **Correct (Verified):** ဝိပ္ပသန္နေန စေတသာ
- **Context:** ဗုဒ္ဓံ ဓမ္မဉ္စ သံဃဉ္စ ဝိပ္ပသန္နေန စေတသာ။
- **Editor note:** Pāli verse: vippasannena cetasā

### Example 20 — 1.003 Pyit Taing Htaung [20:46] · `homophone`
- **Wrong (AI draft):** ဆရာ စူတာ လိုက်
- **Correct (Verified):** ဆရာ ဆိုတာ လိုက်
- **Context:** ဆရာ ဆိုတာ လိုက်ဆိုပါ။
- **Editor note:** Repeat after what the teacher says

### Example 21 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [05:00] · `homophone`
- **Wrong (AI draft):** ကြိမ်မယ့် နေရာ
- **Correct (Verified):** ကျိန်းမယ့် နေရာ
- **Context:** ဆရာတော်ကြီး ကျိန်းမယ့် နေရာ စီစဉ်ပေးတယ်။
- **Editor note:** Monastic honorific for sleeping = ကျိန်း

### Example 22 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [04:20] · `homophone`
- **Wrong (AI draft):** အစရှာကြ တာ
- **Correct (Verified):** အစာရှာကြတာ
- **Context:** တောကြက်များ အစာရှာကြတာ တွေ့ရတယ်။
- **Editor note:** Foraging for food (အစာ), NOT origin (အစ)

### Example 23 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [04:01] · `homophone`
- **Wrong (AI draft):** ဆရာ တစ်ပြည် ၂၀၀
- **Correct (Verified):** ဆရာတပည့် နှစ်ပါး
- **Context:** ဆရာတပည့် နှစ်ပါး ခြေလျင် ကြွတော်မူခဲ့တယ်။
- **Editor note:** Teacher and disciple, two monastics

### Example 24 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [02:36] · `homophone`
- **Wrong (AI draft):** ဟင်းတရ ခရိုင်
- **Correct (Verified):** ဟင်္သာတ ခရိုင်
- **Context:** ဟင်္သာတ ခရိုင် လေးမျက်နှာမြို့နယ်ဘက်သို့ ကြွခဲ့တယ်။
- **Editor note:** Hinthada District (Ayeyarwady Region)

### Example 25 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [00:29] · `homophone`
- **Wrong (AI draft):** သာဆို လ စန်း
- **Correct (Verified):** ဝါဆိုလဆန်း
- **Context:** ၁၃၂၅ ခုနှစ် ဝါဆိုလဆန်းပိုင်းမှာ တောထွက်ခဲ့တယ်။
- **Editor note:** Waxing moon of Waso (Rains Retreat)

### Example 26 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [03:00] · `pali_loanword`
- **Wrong (AI draft):** ရဟန်းဒါ
- **Correct (Verified):** ရဟန္တာ
- **Context:** အဲ့ဒီ ရွာ မှာ ရဟန္တာ အလောင်း နှစ် လောင်း ရှိ တယ်။
- **Editor note:** Arahant (bậc A-la-hán) homophone variant

### Example 27 — 1.001 How the Venerable Sayadaw Practiced Dhamma (Part 1) [03:00] · `pali_loanword`
- **Wrong (AI draft):** အဲ့ဒီ ရွာ မှာ ရဟန်းနာ အလောင်း နှစ် လောင်း ရှိ တယ်။
- **Correct (Verified):** အဲ့ဒီ ရွာ မှာ ရဟန္တာ အလောင်း နှစ် လောင်း ရှိ တယ်။
- **Context:** အဲ့ဒီ ရွာ မှာ ရဟန္တာ အလောင်း နှစ် လောင်း ရှိ တယ်။
- **Editor note:** Arahant (bậc A-la-hán), NOT ordinary monk

### Example 28 — 1.003 Pyit Taing Htaung [10:00] · `pali_loanword`
- **Wrong (AI draft):** ဆူလသောတာပန်
- **Correct (Verified):** စူဠသောတာပန်
- **Context:** စူဠသောတာပန် အဆင့်သို့ ရောက်ရှိနိုင်သည်။
- **Editor note:** Cūḷa-sotāpanna uses စူဠ (never ဆူလ)

### Example 29 — 1.003 Pyit Taing Htaung [05:00] · `pali_loanword`
- **Wrong (AI draft):** ဥဒယဗယ
- **Correct (Verified):** ဥဒယဗ္ဗယ
- **Context:** ဥဒယဗ္ဗယဉာဏ်ဖြင့် ဖြစ်ပျက်ရှုမှတ်ပါ။
- **Editor note:** Stacked ဗ္ဗ required for Udayabbaya

### Example 30 — 1.002 How the Great Sayadaw Practiced Dhamma (Part 2) [01:00] · `pali_loanword`
- **Wrong (AI draft):** ဈန်
- **Correct (Verified):** ဈာန်
- **Context:** သမထဈာန် တရားများကို ဆင်ခြင်ပါ။
- **Editor note:** Long ာ required for Jhāna

### Example 31 — 001. Aloke Pay Tayar [03:00] · `punctuation`
- **Wrong (AI draft):** ဖောင်းတယ် ပိန်တယ်
- **Correct (Verified):** ဖောင်းတယ်၊ ပိန်တယ်
- **Context:** ဝမ်းဗိုက် ဖောင်းတယ်၊ ပိန်တယ် ဟု သတိကပ်၍ ရှုမှတ်ပါ။
- **Editor note:** Myanmar comma ၊ between noting pairs

### Example 32 — 010. Ovada Katha [00:55] · `homophone`
- **Wrong (AI draft):** ဗြဟ္မဝိဟာယ
- **Correct (Verified):** ဗြဟ္မဝိဟာရ
- **Context:** မေတ္တာ ကရုဏာ မုဒိတာ ဥပေက္ခာ ဗြဟ္မဝိဟာရ တရားလေးပါး။
- **Editor note:** Brahmavihāra ends with ရ

### Example 33 — 009. Ovada Katha [01:25] · `pali_loanword`
- **Wrong (AI draft):** ဒိဌိ
- **Correct (Verified):** ဒိဋ္ဌိ
- **Context:** သက္ကာယဒိဋ္ဌိကို ပယ်သတ်နိုင်ရန်။
- **Editor note:** Stacked ဋ္ဌ required for Diṭṭhi

### Example 34 — 008. Ovada Katha [02:10] · `homophone`
- **Wrong (AI draft):** သံသယာ
- **Correct (Verified):** သံသရာ
- **Context:** သံသရာ ဝဋ်ဆင်းရဲမှ လွတ်မြောက်ရန်။
- **Editor note:** Saṃsāra is သံသရာ (never သံသယာ)

### Example 35 — 007. Ovada Katha [00:40] · `pali_loanword`
- **Wrong (AI draft):** ယောနိသော မနသီကာရ
- **Correct (Verified):** ယောနိသော မနသိကာရ
- **Context:** ယောနိသော မနသိကာရ နှလုံးသွင်းမှန်ကန်ရမည်။
- **Editor note:** Short vowel သိ in yoniso manasikāra

### Example 36 — 006. Ovada Katha [01:05] · `pali_loanword`
- **Wrong (AI draft):** အပမာဒ
- **Correct (Verified):** အပ္ပမာဒ
- **Context:** အပ္ပမာဒ တရားဖြင့် မမေ့မလျော့ နေထိုင်ပါ။
- **Editor note:** Geminated ပ္ပ required for Appamāda

### Example 37 — 005. Ovada Katha [00:50] · `homophone`
- **Wrong (AI draft):** သင်္ခါယ
- **Correct (Verified):** သင်္ခါရ
- **Context:** ဝယဓမ္မာ သင်္ခါရာ အပ္ပမာဒေန သမ္ပာဒေထ။
- **Editor note:** Burmese speech pronounces ရ like ယ; Pāli Saṅkhāra must be spelled သင်္ခါရ

### Example 38 — 004. Ovada Katha [01:40] · `pali_loanword`
- **Wrong (AI draft):** ပရိနိဗ္ဗန်
- **Correct (Verified):** ပရိနိဗ္ဗာန်
- **Context:** မြတ်စွာဘုရားရှင် ပရိနိဗ္ဗာန် စံတော်မူခါနီး။
- **Editor note:** Parinibbāna spelling

### Example 39 — 003. Ovada Katha [02:00] · `pali_loanword`
- **Wrong (AI draft):** နိဗ္ဗန်
- **Correct (Verified):** နိဗ္ဗာန်
- **Context:** နိဗ္ဗာန်ချမ်းသာကို မျက်မှောက်ပြုနိုင်ရန်။
- **Editor note:** Long vowel ာ required in Nibbāna

### Example 40 — 002. Ovada Katha [00:30] · `pali_loanword`
- **Wrong (AI draft):** ကမ္မဌာန်း
- **Correct (Verified):** ကမ္မဋ္ဌာန်း
- **Context:** ကမ္မဋ္ဌာန်း ရှုမှတ်ခြင်းသည် စိတ်ကို ငြိမ်းအေးစေသည်။
- **Editor note:** Stacked ဋ္ဌ required for Kammaṭṭhāna

