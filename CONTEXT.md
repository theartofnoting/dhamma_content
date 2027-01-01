# Agent & Contributor Context Rules (`CONTEXT.md`)

> **Mandatory reading for every AI agent and contributor before modifying this repository.**
> Keep this file concise, accurate, and committed to GitHub. Full Architectural Decision Records (ADRs) live in [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## 1. Project Identity & Deployment Reality

- **App:** Vipassana Bhavana — Theravāda Dhamma Archive (`https://theartofnoting.com`).
- **Production Runtime:** **100% static site on GitHub Pages** (built via `npm run build` → `dist/` in `.github/workflows/pages.yml`). There is **NO production Node.js backend** on GitHub Pages.
- **Dev/Preview Server (`server.ts`):** Read-only Express + Vite helper for local development (`/api/catalog`, `/api/text`). Never add production write routes or server-side auth.
- **Translation (ADR-028):** Translate and check talks and books in [`dhamma-viet-tts-pipeline`](https://github.com/theartofnoting/dhamma-viet-tts-pipeline/), not here. This repository holds the website, finished text, and voice generation.
- **Admin CMS (`/admin`, lazy-loaded):** Writes directly to GitHub via Personal Access Token (`src/services/githubAdmin.ts`).
- **Burmese Proofread (`/proofread`, lazy-loaded):** Optional Firebase Auth + Firestore allowlist (`firestore.rules`). Public site MUST boot cleanly when Firebase credentials are absent (`isFirebaseConfigured === false`).

---

## 2. Hard Rule — Zero Runtime AI Cost & Store All Voices in GitHub

The maintainer has **zero budget for recurring AI API billing**. Every agent MUST strictly obey:

1. **NEVER call paid/metered AI APIs at runtime on visitor traffic.**
   - Do NOT create `/api/*` endpoints or client calls that invoke Gemini TTS or LLMs when a visitor clicks a button on the website.
2. **Generate ONCE offline → Commit permanently to GitHub.**
   - Discourse audio lives in `public/assets/discourses/audio/<Lineage>/{3_burmese,3_eng,3_viet}/`.
   - Pāli flashcard 4-language audio lives in `public/assets/pali/audio/<termId>_<lang>.wav` (`pali`, `burm`, `eng`, `viet`).
   - All Gemini TTS synthesis MUST run only via the explicit offline CLI (`scripts/generate-gemini-tts.ts`):
     - `npm run tts:discourses` (missing discourse `.wav` files)
     - `npm run tts:pali` (missing Pāli flashcard `.wav` files; resumable across free-tier daily quota resets)
     - `npm run voices` (Vietnamese: VieNeu-TTS southern voices, free; English: Google Cloud WaveNet; guide in `docs/MAKE_VOICES.md`; encodes EN/VI audio to compact 64kbps mono `.mp3`, never commits raw Drive Burmese MP3s or `training/.tts_resume/` to GitHub)
3. **Never regenerate existing audio.**
   - Offline TTS scripts MUST strictly check if the target `.mp3`/`.wav` (or chunk in `training/.tts_resume/`) already exists and skip it unless `--force` is explicitly passed.
4. **Static-First Playback Order (`src/utils/paliSpeech.ts`):**
   1. Static file from GitHub Pages / Vite bundle (`resolvePublicUrl("/assets/pali/audio/...")`)
   2. Static file from `raw.githubusercontent.com/.../public/assets/pali/audio/...`
   3. Free on-device browser Web Speech API (`window.speechSynthesis` — $0 cost, no API call) **only** for clips not yet generated and pushed to GitHub.
5. **Catalog Isolation:**
   - Keep `public/assets/pali/` excluded from discourse catalog scanning in **both** `vite.config.ts` (`walkAssetsDir`) and `server.ts` (`scanLocalAssets` + `fetchGitHubTreeEntries`), while allowing Vite to copy `public/assets/pali/` verbatim into `dist/assets/pali/`.
6. **Google Drive `/preview` Audio Embeds & Native `no-cors` Audio (`src/shared/audioCors.ts`):**
   - Google Drive direct download endpoints (`drive.usercontent.google.com/download`, `drive.google.com/uc`) return `HTTP 403` to real browsers sending `Sec-Fetch-Site: cross-site`. Google Drive audio tracks MUST render via Drive's official `/file/d/<id>/preview` `<iframe>` embed (`buildGoogleDrivePreviewEmbedUrl()` in `AudioDock.tsx` and `BurmeseProofreadPage.tsx`) with `frame-src https://drive.google.com`.
   - `raw.githubusercontent.com` returns `HTTP 403` on `OPTIONS`+`Range` preflight, so `resolveAudioCrossOrigin()` keeps native `<audio>` in default `no-cors` mode (`undefined`) for repo/CDN/future Cloudflare R2 tracks.
7. **Zero-404 Static Parity & Pāli Audio Manifest (`vite.config.ts` + `paliSpeech.ts`):**
   - Static production builds (`isStaticProductionBuild()`) MUST skip dev-only `/api/*` probes and skip unauthenticated `api.github.com` tree fetches whenever `assets-manifest.json` already supplies entries.
   - Vite emits `dist/pali-audio-manifest.json` (and Express serves `/pali-audio-manifest.json` locally) so `paliSpeech.ts` checks generated clips first and routes ungenerated clips directly to on-device Web Speech (`$0` cost, zero 404s).

---

## 3. Privacy, Proofreading & Linguistic Fidelity

- **Zero-Gmail-Leak Rule (ADR-009):** NEVER commit plaintext personal, owner, or Sayadaw Gmail addresses in client code, UI strings, `firestore.rules`, `security_spec.md`, tests, or `training/` datasets. Owner/bootstrap identity checks MUST use SHA-256 hex hashes (`sha256Hex()` + Firestore `hashing.sha256(...)`).
- **Earlier instant fixes (ADR-009, superseded by ADR-020):** Existing `burmese_live_patches` still overlay `*_burm.txt`, but nothing creates new ones. Corrections keep feeding `training/burmese_corrections.jsonl` & `training/gemini_burmese_correction_guide.md`.
- **Yogi Suggestions (`/proofread`, ADR-019/020; `/burmese_editing` links forward here):** Any verified Google account may propose; only owner/active proofreaders decide. Suggestions anchor to the source transcript and are never applied by mutation. Keep it free-plan friendly: no realtime listeners, no unbounded reads. Setup: `docs/BURMESE_EDITING_SETUP.md`.
- **Pāli & Burmese Pronunciation (Flashcards & TTS):** Preserve authentic Theravāda Pāli phonetics (short `a` as `uh`, long `ā` as `aa`, niggahīta `ṃ` before `s` as soft nasal `m/ng` → `Saṃsāra` = `sum-SAA-rah` / `Săm-sa-ra`, tapped `r` never `d/z`, `c` always `ch`, `ñ` as `ny`) AND spoken Burmese Sayadaw phonology (`သံသရာ` = `thun-dha-ya`, `သီလ` = `thee-la`, `သမာဓိ` = `tha-ma-dee`, `နိဗ္ဗာန်` = `nayk-ban`, `ရ` = `y` in spoken Dhamma loanwords). Never put raw Myanmar/Arabic/Thai script or dots inside `phoneticEn` / `phoneticMy` / `phoneticVi`.
- **Mandatory AI Feedback Loop (`training/gemini_burmese_correction_guide.md`):** Whenever running AI transcription, EN/VI translation, or Pāli flashcard extraction (`talks/` in `dhamma-viet-tts-pipeline`), ALWAYS inject `training/gemini_burmese_correction_guide.md` into the prompt so every verified Burmese ASR fix (e.g., `ရဟန္တာ`, `မဂ်/ဖိုလ်/နိဗ္ဗာန်`, `သမာဒိယာမိ`, `အနမတဂ္ဂ သံသရာ`, `ဗျသန`, `ဝါဆိုလဆန်း`, `လေးမျက်နှာ`, ME + 638 = Gregorian year), Vietnamese Theravāda phrasing rule (e.g., `ဘုရား တပည့်တော် တပည့်တော်မ တို့` / `ဒါယကာ ဒါယိကာမ` → `thiện nam tín nữ`; `ဘုရား/တရား/သံဃာ ရတနာ` → `Phật Bảo, Pháp Bảo, Tăng Bảo`, never `Phật/Pháp/Tăng Ratanā`), and pronunciation rule improves all future runs.
- **Mandatory Post-Talk Dictionary Sync (`npm run dict:sync` + `npm run audit:site`):** After adding or editing ANY Dhamma talk (`*_burm.txt`, `*_viet.txt`) or Pāli term:
  1. Log every newly discovered Burmese/Pāli ASR correction in `training/burmese_corrections.jsonl` and regenerate `training/gemini_burmese_correction_guide.md` via `npm run dict:sync -- --write-guide` (automated updates preserve Sections 2 & 3).
  2. Add new Pāli terms ONLY to `src/data/paliExtracted.json` (the SSOT) and run `npm run dict:sync` so `training/extracted_pali_terms.json` stays 100% synced.
  3. Add any new Pāli diacritic words or Burmese loanwords appearing in `*_viet.txt` to `training/pali_viet_tts_dictionary.csv` (CIT Voice Studio CSV format). CI (`npm run audit:site`) hard-fails on any unfixed `pali_loanword` Burmese misspelling, dictionary parity mismatch, or uncovered Pāli diacritic token.
- **Burmese Transcripts (`*_burm.txt`):** Previous proofreading labels do not establish full-source accuracy or completeness. Never overwrite or degrade Myanmar orthography or Pāli loanwords without explicit review.
- **Aung Thu Kha pre-publication linguistic gate (ADR-026; mandatory for every new or revised talk):** Before writing any official Aung Thu Kha transcript, translation, catalog record, or associated TTS to `main`, complete the source-to-text review in [`notebooklm_dhamma_translation_playbook.md`](https://github.com/theartofnoting/dhamma-viet-tts-pipeline/blob/main/talks/notebooklm_dhamma_translation_playbook.md) §3.5. Verify original recording identity, full beginning-to-end coverage, actual ordered content against existing talks, every Burmese paragraph for valid Myanmar vocabulary, grammatical intelligibility, contextual Pāli spelling and meaning, and all material ambiguities against the original audio. Do not infer words, speaker labels or timestamps from a summary, dictionary, or a second translation. Record actual reviewed audio ranges or source-index anchors (clearly distinguished), corrections and evidence, remaining uncertainties, independent review outcome, and exact final file hashes. A structural CI pass, a matching paragraph count or a dictionary scan is not linguistic approval. If any material word, meaning, gap, duplicate identity, private segment or source fullness remains unresolved, keep the draft outside the official catalog and withhold TTS; do not remove uncertainty markers to obtain a pass. Apply the existing verified dictionary workflow only to confirmed contextual corrections. When producing the EN/VI audio, splice the exact complete recorded Pāli chanting/recitation from the verified original, preserving actual repetitions and lead-and-response; never synthesize or substitute it. HOLD if the authentic audio boundaries cannot be established.
- **Original Burmese Drive Audio Streaming:** Folder 1 (`1.001`–`1.235`) original Burmese MP3s stay on public Google Drive (never committed to GitHub to protect the 1 GB repo limit) and stream directly into the app's audio player via `externalAudioUrls.burm` in `public/content/archive.json`.
- **No Unsolicited AI UI:** Never add chatbots, "Ask AI" widgets, or live LLM features unless explicitly requested.

---

## 4. Anti-Over-Engineering Guardrails

1. **No dead dual modes:** Never keep unused backend routes, unused auth modes, or experimental pages (`/live`, `/api/admin/*`, `serverAdmin.ts` were intentionally deleted — do not re-introduce).
2. **Public-first performance:** Keep `/admin`, `/proofread`, Firebase SDK, and PDF rendering behind `React.lazy(...)` / dynamic `import()`. Never block initial render on bulk transcript downloads.
3. **Right-sized modularity:** Keep orchestrator components ≤ ~550 lines; split along natural seams (copy, hooks, domain cards), never into trivial pass-through wrappers.
4. **Strict dependency hygiene:** Prefer Web APIs or existing libraries before installing any npm package.
5. **Security baseline:** Never hardcode keys/secrets or personal Gmail addresses; validate all file paths with `validateSafeAssetRelativePath`; keep `firestore.rules` strict allowlist intact (`npx eslint firestore.rules` must pass with 0 errors); keep `dist/` sourcemaps off.
6. **Asset, Transcript & Cleanup Hygiene SOP (Enforced by `npm run audit:site` + CI):**
   - Never commit `.py`/`.ts`/`.sh`/`.log`/`.tmp` scripts, 0-byte media files, `%20` directory names, or scratch PNGs inside `public/assets/`.
   - Keep all trilingual transcripts (`*_burm.txt`, `*_eng.txt`, `*_viet.txt`) strictly 1-to-1 line/timestamp aligned, max 1 `Title` header line, zero AI meta-notes, and pure Unicode scripts (zero Myanmar/foreign leaks in `eng`/`viet`).
   - Keep `phoneticEn`/`phoneticVi`/`phoneticMy` in `src/data/paliExtracted.json` and `training/extracted_pali_terms.json` purely Latin (zero Myanmar/Arabic/Thai/CJK characters or raw `.` dots).
   - Monitor repository size (`> 750 MB` warning, `> 950 MB` hard CI failure) and offload large media to external object storage (R2 / Internet Archive) before scaling Folder 1 audio.
7. **TTS Pre-Flight Existence Guard & Storage Routing (ADR-016):**
   - **ALWAYS check whether audio already exists BEFORE generating any new TTS file:** Check all 3 sources — (1) local disk (`public/assets/discourses/audio/...`), (2) GitHub `main` (`theartofnoting/dhamma_content`), and (3) `public/content/archive.json` (`externalAudioUrls`). Strictly skip any discourse already present in any of the 3 stores (never regenerate or overwrite existing audio).
   - **Short/medium files (`< 18 MB`, e.g., Folder 01 short talks, Folder 03 EN/VI, Folder 04 EN/VI) stay directly in GitHub** under `public/assets/discourses/audio/...`. **Long files (`>= 18 MB`, e.g., Folder 02, long Folder 01 talks, Burmese originals, Practice recordings) upload to Archive.org** and register their public `https://archive.org/download/...` URL in `public/content/archive.json`.
8. **Mandatory 3-Language Audio Completeness (`burm` + `eng` + `viet`) & `archive.json` Preservation (ADR-017):**
   - **ALWAYS verify all 3 languages (Burmese original `burm` + English `eng` + Vietnamese `viet`) are present and linked** for every completed discourse and practice talk before shipping or pushing.
   - `npm run audit:site` hard-fails if ANY discourse across Series 1, 2, 3, or 4 is missing its Burmese audio (`burm`), OR if ANY completed Series 3 (`001–012`), Series 4 (`4.001–4.012`), or Practice (`001`) entry is missing any of `burm`, `eng`, or `viet`.
   - **Never silently overwrite remote `archive.json` URLs:** Before modifying `public/content/archive.json` from a local workspace, always reconcile against `main`'s `public/content/archive.json` so previously migrated Internet Archive links (e.g., `theartofnoting-aung-thu-kha-burmese`, `theartofnoting-aung-thu-kha-viet`) are never dropped.
9. **Chirp 3: HD Ellipsis Sanitization & Hallucination Duration Guard (ADR-018):**
   - **NEVER send raw ellipses (`...`, `..`, `…`) to Google Cloud TTS Chirp 3: HD** (especially leading ellipses at paragraph/chunk starts, which trigger multi-second autoregressive babbling hallucinations).
   - `prepareVietnameseTextForChirp()` and `prepareEnglishTextForChirp()` in `src/server/cloudChirpTts.ts` MUST ALWAYS run `sanitizeEllipsesForChirp()` (rejoining `... \n ...` continuations seamlessly, stripping leading ellipses, converting mid-sentence ellipses to `, `, and trailing ellipses to `.`) without mutating source `.txt` transcripts.
   - `generateChirpDiscourseMp3()` MUST ALWAYS validate every synthesized chunk WAV with `evaluateChirpChunkDuration()` and automatically retry anomalous chunks (hallucination loops or truncations) up to 3 attempts before stitching.
10. **Listener-Safe Playback & No Dead Ends (ADR-021):**
   - Transcript times come from the Burmese recording. NEVER seek a Vietnamese or English reading with them.
   - The favorites playlist holds hearted talks only; a private note alone must never add a talk to it.
   - Public pages must not offer forms without a valid link, or finished events as open. Use `src/utils/publicContent.ts`; Admin still shows everything.
11. **Books (ADR-022, ADR-023):**
   - The books page is for real books only. Discourses stay under Discourses; never regroup them as a book.
   - A chapter or book plays in ONE language and MUST stop at its end. Never invent chapter divisions the source does not have.
   - List every talk of the source, recorded or not; the page marks missing audio. Use `label` for a foreword instead of a number.
   - New books are folders under `public/assets/books/` (ADR-023, rules in `docs/FILE_BOOKS.md`), never lists in `archive.json`. Do not hard-code a book anywhere.
   - No teacher, lineage, talk or book may be named in app code to give it special treatment. Put the fact in `archive.json` or in the files.
12. **Discourses page (ADR-024):**
   - It serves two goals together: find a talk fast, and keep listening. Keep search, the teacher/lineage/language/order filters and "play all" in view at the top.
   - Never delete a talk, its transcript or its audio unless the owner names that talk and asks for it.
   - Every talk stays in the list and should have at least one topic id in `discourseMeta[].topics` (ids in `src/shared/topicIds.ts`, main topic first). `audit:site` warns when it is missing and fails on an unknown id. Set topics from the transcript, never from the title alone.
   - Vietnamese and English texts, summaries and titles never carry claims that practice cures illness, or private matters of yogis. Leave only that claim out and mark the place in square brackets, for example `[Lược phần nói về khỏi bệnh]`. Keep the practice instruction itself, such as directing the mind to a painful place. Where the transcript is unclear, use general wording or leave the passage out the same way; never guess at body parts, numbers or strong claims. Never reword it into something the teacher did not say, and never change the Burmese source text for this.
   - Series numbers (`3.001`) lead every talk title in the list. Never remove them, the share button on each talk, or the labelled order menu (ADR-025).
   - Autoplay runs on across list pages, page changes and the end of a list, always in one language.

---

## 5. Mandatory Decision Trail (For GitHub History)

Whenever you make an architectural, workflow, or cost-affecting decision:

1. **Code comments:** Leave a brief `DECISION (ADR-XXX): ...` comment at the non-obvious boundary (why a route is absent, why a folder is excluded, why a fallback order exists).
2. **ADR log:** Append a short `Context → Decision → Consequences` entry in `ARCHITECTURE.md` Section 3.
3. **Update `CONTEXT.md`** if any permanent project rule changes.
4. **Commit message:** Summarize `Context` and `Key Changes & Decisions` so pushing to GitHub preserves the full rationale for future agents and maintainers.

---

## 6. Verification Checklist Before Finishing Any Change

```bash
# 1. Full local verification gate (type-check + Firestore rules lint + unit tests + integrity audit + production build)
npm run verify

# 2. Post-build static output audit (GitHub Pages parity)
npm run audit:site -- --check-dist
```
