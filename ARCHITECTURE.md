# Architecture, Anti-Over-Engineering Conventions & Decision Log

> **Quick-start rules for AI agents:** Read [`CONTEXT.md`](./CONTEXT.md) first for hard project constraints (including the **$0 runtime AI cost / GitHub-stored static audio** policy).

This document is the single source of truth for architectural boundaries, anti-over-engineering rules, and historical decisions in the **Theravāda Dhamma Library** (`tala`) repository. Future contributors and AI agents must consult this file before adding dependencies, backend routes, auth flows, or new top-level pages.

---

## 1. System Architecture (What Actually Runs)

1. **Public Static SPA (GitHub Pages)**
   - Built with Vite + React + TypeScript + Tailwind CSS (`dist/` deployed to GitHub Pages).
   - Serves trilingual Theravāda discourses and practice guides (`public/content/archive.json`, `public/assets/discourses/*`, `public/assets/practice/*`).
   - Initial render unblocks immediately once catalog + `archive.json` load; full `.txt` transcripts hydrate in bounded background batches (`4` at a time) or on demand when opening a discourse.
2. **Read-Only Dev / Preview Server (`server.ts`)**
   - Express server wrapping Vite dev middleware (or serving `dist/` in preview).
   - Exposes only read-only catalog/text helpers (`/api/catalog`, `/api/text`) plus security headers, CSP, dotfile blocking, and symlink confinement.
   - **No write routes, no server-side admin auth, no server-side file mutations.**
3. **Admin CMS (`/admin` — Lazy-Loaded)**
   - Authenticated strictly via GitHub Personal Access Token (`AdminAuthMode = "github"`).
   - Publishes catalog edits, transcripts, visual guides, and Burmese proofread Pull Requests directly through the GitHub REST API (`src/services/githubAdmin.ts`).
4. **Burmese Proofread Workflow (`/proofread` — Lazy-Loaded, Optional Firebase)**
   - Uses Firebase Auth + Firestore (`src/services/firebaseClient.ts`, `src/services/proofreadStore.ts`, `firestore.rules`) where any Google account can suggest fixes and only the owner or allowlisted reviewers decide, enforced in Firestore Rules (ADR-019, ADR-020).
   - Safe fallback when Firebase credentials are absent: `isFirebaseConfigured === false` disables proofread sign-in cleanly without crashing the public site.

---

## 2. Anti-Over-Engineering Conventions (Mandatory Guardrails)

Follow these 7 rules on every PR or AI-assisted change:

### Rule 1 — No Dead Dual Modes or Speculative Fallbacks
- Never keep a second backend, auth mode, or storage driver that has no active UI entry point or real deployment target.
- When retiring a mode or feature, delete its routes, client services, types, UI branches, `.env.example` keys, and security rules in the **same commit**.

### Rule 2 — Cohesive Component & Hook Boundaries (Neither Monoliths Nor Micro-Files)
- Target **≤ 450–550 lines** for stateful page/tab orchestrators.
- Once a component crosses ~600 lines and mixes unrelated concerns, split along **natural cohesion seams**:
  - Static copy dictionaries / formatters (`*Copy.ts`)
  - Stateful media/IO logic into a dedicated hook (`use*.ts`)
  - Self-contained UI sections with local form/export state (e.g., `ProofreaderAllowlistSection`, `RevisionProposalCard`, `GeminiCorrectionDatasetCard`)
- **Anti-pattern to avoid:** Do not shatter cohesive logic into 20-line pass-through wrappers or premature generic abstractions (`BaseCard`, `AbstractManager`, multi-layer DI containers). Only abstract when 2+ real callers share the exact contract.

### Rule 3 — Public-First Bundle Discipline
- Public readers should never pay the download/parse cost of internal tools.
- Every non-public route or heavy optional tool (`/admin`, `/proofread`, Firebase SDK, PDF rendering) MUST remain behind `React.lazy(...)` + `<Suspense>` (or dynamic `import()`).

### Rule 4 — Non-Blocking First Paint & Bounded Background Work
- Never block initial render on bulk transcript/media fetches (`Promise.all` over the full archive).
- Load metadata first, render the library immediately, and hydrate text content on demand or in small, cancellable background batches.

### Rule 5 — Strict Dependency & Dead-Code Hygiene
- Before installing any npm package, verify whether standard Web APIs, existing dependencies, or < 30 lines of TypeScript already solve the problem.
- When removing a feature, immediately prune any packages, types, and utility exports that only served that feature.

### Rule 6 — Single Navigation Pattern per Breakpoint
- Never render two competing navigation controls for the same destinations on the same viewport (e.g., both a mobile hamburger drawer and a horizontal section tab bar).

### Rule 7 — Mandatory Decision Trail in Commits & ADRs
- Every architectural addition, removal, or structural refactor MUST:
  1. Append a short ADR entry to Section 3 of `ARCHITECTURE.md` recording **Context → Decision → Consequences**.
  2. Include a structured commit message body explaining **Why** (not just *What*) so future developers and AI agents can trace intent without re-introducing deleted complexity.

---

## 3. Architecture Decision Records (ADRs)

### ADR-001: Revert Experimental `/live` Translation Feature
- **Date:** 2026-12-15
- **Context:** A live real-time translation page (`/live` and `/live/host`) introduced WebSocket/PCM audio utilities, extra Firestore collections, SEO/route wiring, and `@google/genai` dependencies that were outside the core static Dhamma archive mission.
- **Decision:** Fully removed `/live` and `/live/host` pages, stores, audio helpers, tests, routes, CSP/SEO entries, and Firestore rules.
- **Consequences:** Smaller attack surface, simpler Firestore rules, and removal of `@google/genai`, `ws`, and `@types/ws`.

### ADR-002: Guard Optional Firebase Initialization & Add Root ErrorBoundary
- **Date:** 2026-12-15
- **Context:** Calling `initializeApp` / `getAuth` unconditionally threw `FirebaseError (auth/invalid-api-key)` on startup whenever `firebase-applet-config.json` or `VITE_FIREBASE_*` env vars were absent, breaking the entire public library.
- **Decision:** Added `isFirebaseConfigured` guard and nullable `db`/`auth` exports in `src/services/firebaseClient.ts` (with `requireFirebaseDb()`/`requireFirebaseAuth()` helpers), guarded proofread views gracefully, and wrapped `<App />` in `src/components/ErrorBoundary.tsx`.
- **Consequences:** Public archive boots reliably in any static/local environment even without Firebase credentials; unexpected runtime crashes degrade gracefully instead of showing a blank page.

### ADR-003: Remove Dead Local-Server Admin Backend (`serverAdmin.ts` & `/api/admin/*`)
- **Date:** 2026-12-15
- **Context:** `server.ts` (~803 lines) maintained a full custom password-hashing, HMAC token, and filesystem-mutation admin API (`/api/admin/*`) plus `src/services/serverAdmin.ts`, even though the production app is deployed on GitHub Pages and `AdminAuthCard` only exposes GitHub PAT authentication.
- **Decision:** Deleted `src/services/serverAdmin.ts`, stripped all `/api/admin/*` routes and `ADMIN_PASSCODE` handling from `server.ts` (~270 lines read-only), narrowed `AdminAuthMode` to `"github"`, and removed all unreachable `authMode === "server"` UI branches (including the stale local-server warning banner in `AdminProofreadTab`).
- **Consequences:** Eliminated ~700 lines of unreachable security-sensitive backend code and established GitHub PAT as the single CMS write path.

### ADR-004: Code-Split Admin/Proofread Routes & Unblock Initial Archive Render
- **Date:** 2026-12-15
- **Context:** `App.tsx` eagerly imported `AdminPage` and `BurmeseProofreadPage` (pulling Firebase and admin code into the main public bundle) and awaited full `.txt` downloads for every discourse before showing the landing page.
- **Decision:** Lazy-loaded `AdminPage` and `BurmeseProofreadPage` via `React.lazy` + `<Suspense>`, unblocked initial render immediately after catalog + `archive.json` load, and moved full transcript hydration to cancellable background batches of 4.
- **Consequences:** Faster First Contentful Paint for public readers and smaller initial JavaScript payload.

### ADR-005: Prune Unused Dependencies, Legacy TTS Code, and Duplicate Mobile Navigation
- **Date:** 2026-12-15
- **Context:** `src/data/lectures.ts` retained 168 lines of unused prototype TTS/code-block exports; `package.json` carried 5 unused packages (`@google/genai`, `ws`, `@types/ws`, `motion`, `autoprefixer`); and `TopBar.tsx` rendered both a mobile hamburger drawer and a horizontal section tab strip for the same links.
- **Decision:** Deleted the legacy TTS exports, removed all 5 unused packages, and removed the redundant mobile hamburger drawer from `TopBar.tsx`.
- **Consequences:** Leaner dependency tree, cleaner mobile header, and less cognitive overhead when reading data models.

### ADR-006: Modularize Proofread Workspace & Admin Proofread Review Queue
- **Date:** 2026-12-15
- **Context:** `BurmeseProofreadPage.tsx` (1,463 lines) and `AdminProofreadTab.tsx` (1,586 lines) had grown into monoliths combining i18n copy, audio playback fallback state, allowlist CRUD, diff rendering, batch PR orchestration, and Gemini dataset export in two files.
- **Decision:** Split each page along natural domain boundaries without over-fragmenting:
  - `src/components/proofread/proofreadCopy.ts` (trilingual UI copy & `formatDuration`)
  - `src/components/proofread/useBurmeseAudioPlayer.ts` (local → raw GitHub audio fallback, playback & timestamp sync)
  - `src/components/proofread/ProofreadAuthGate.tsx` (loading, allowlist-denied, and Google sign-in states)
  - `src/components/admin/proofread/ProofreaderAllowlistSection.tsx` (allowlist add/pause/remove UI & state)
  - `src/components/admin/proofread/RevisionProposalCard.tsx` (segment diff inspection & per-revision review actions)
  - `src/components/admin/proofread/GeminiCorrectionDatasetCard.tsx` (correction metrics, copy/download `.md` & `.jsonl`, recurring mistakes table)
- **Consequences:** Both parent views dropped by ~65–70% in length while preserving 100% of behavior, accessibility, and strict allowlist enforcement.

### ADR-007: Offline Gemini TTS Generation for Discourses (`007`–`012`) & Full Burmese Proofreading
- **Date:** 2026-12-15
- **Context:** Discourses `007`–`012` lacked English and Vietnamese `.wav` narrations, and all 13 `*_burm.txt` transcripts (`001`–`012` discourses + `001_Aloke_Pay_Tayar`) contained ASR transcription spelling errors.
- **Decision:**
  1. Ported the Pāli phonetic narration pipeline (`make_tts.py`) into `src/server/geminiTts.ts` and `scripts/generate-gemini-tts.ts` using free-tier Gemini TTS (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts`) with silence trimming, micro-fades, and duration/loudness QA audits.
  2. Generated all missing `007`–`012` EN/VI `.wav` files offline and saved them directly under `public/assets/discourses/audio/Aung Thu Kha/{3_eng,3_viet}/` so they are committed permanently to GitHub.
  3. Audited and corrected Burmese orthography and Pāli loanword spelling across all 13 `*_burm.txt` files.
- **Consequences:** Complete trilingual audio & verified Burmese text across all 12 discourses, hosted statically on GitHub Pages at $0 ongoing AI cost.

### ADR-008: Pāli Study Toolkit & GitHub-Backed Static 4-Language Audio (Zero Runtime AI Cost)
- **Date:** 2026-12-15
- **Context:** Yogis needed inline Pāli term highlighting, quick-look definitions, flip flashcards, and quizzes with 4-language pronunciation (Pāli, Burmese, English, Vietnamese). An initial runtime `/api/pali/pronounce` route would have called Gemini TTS on visitor clicks—breaking parity with static GitHub Pages (`theartofnoting.com`) and risking recurring AI billing on ephemeral servers.
- **Decision:**
  1. **No Runtime AI Generation:** Removed `/api/pali/pronounce` from `server.ts`. Production and dev browsers NEVER trigger paid/metered AI API calls when users click pronunciation buttons.
  2. **Generate Once Offline, Commit to GitHub Forever:** Extended `scripts/generate-gemini-tts.ts` with a resumable `--pali` mode (`npm run tts:pali`) that writes clips to `public/assets/pali/audio/<termId>_<lang>.wav`, strictly skips existing files, and stops cleanly on free-tier quota limits (`429`) so generation can be resumed without ever regenerating completed clips.
  3. **Static GitHub-First Playback + Free Browser Fallback:** `src/utils/paliSpeech.ts` loads `resolvePublicUrl("/assets/pali/audio/<id>_<lang>.wav")`, falls back to `raw.githubusercontent.com/.../public/assets/pali/audio/<id>_<lang>.wav`, and only uses the free on-device browser Web Speech API (`window.speechSynthesis`, $0 cost, no API call) if a clip has not yet been generated and pushed to GitHub.
  4. **Catalog Isolation:** Excluded `public/assets/pali/` from discourse discovery in BOTH `vite.config.ts` (`walkAssetsDir`) and `server.ts` (`scanLocalAssets` / `fetchGitHubTreeEntries`), while Vite still copies `public/assets/pali/` verbatim into `dist/assets/pali/` for GitHub Pages.
- **Consequences:** Guaranteed $0 runtime AI cost, instant static playback from GitHub Pages/CDN, clean separation from the discourse catalog, and full resilience even before all 144 clips finish generating.

### ADR-009: Highlight-to-Fix Instant Auto-Live Burmese Proofreading & Zero-Gmail-Leak Privacy
- **Date:** 2026-12-15
- **Context:** Full-paragraph `<textarea>` editing on `/proofread` was cumbersome for Sayadaw, and requiring manual GitHub PR review for every spelling fix created an unnecessary bottleneck for the maintainer ("sửa sao lên vậy"). Additionally, hardcoded owner/proofreader Gmail strings in client JS, UI prompts, tests, and `firestore.rules` risked exposing personal Gmail addresses in the public GitHub repository.
- **Decision:**
  1. **Highlight-to-Fix UX (`BurmeseProofreadPage.tsx` + `HighlightFixBar.tsx`):** Render Burmese transcripts as clean selectable prose (`lang="my"`, generous line-height). Highlighting any misspelled Burmese word/phrase opens an inline fix bar pre-filled with the selection (`wrongText → rightText`, `errorType`, optional note) plus an optional secondary "Edit full paragraph" toggle.
  2. **Instant Auto-Live Publishing (`burmese_live_patches`):** Submitting a fix writes a strictly **PII-free** document (`collection`, `targetFilePath`, `segmentIndex`, `timestamp`, `wrongText`, `rightText`, `contextSnippet`, `errorType`, `note`, `active`, server timestamps — ZERO `authorEmail`, `authorUid`, or `authorName` allowed by `hasOnly`) to `/burmese_live_patches/{patchId}`. `fetchDiscourseTranscripts()` overlays active patches via `applyBurmeseLivePatches()` immediately for every public reader on `theartofnoting.com` with zero PR review needed; Sayadaw or the owner can undo any patch in 1 click (`active: false`).
  3. **Zero-Gmail-Leak Hashing:** Replaced all plaintext owner/bootstrap Gmail constants in `src/shared/burmeseProofread.ts`, `AdminProofreadTab.tsx`, `ProofreaderAllowlistSection.tsx`, unit tests, `security_spec.md`, and `firestore.rules` with SHA-256 hex digests (`sha256Hex()` in TypeScript and `hashing.sha256(...)` in Firestore Rules v2). Zero real Gmail addresses appear anywhere in the public GitHub repository or client JS bundle.
- **Consequences:** Sayadaw fixes Burmese spelling in 3 seconds and sees it live immediately; zero manual PR review overhead; zero personal Gmail leakage in GitHub or browser DevTools.

### ADR-010: AI-Ready Burmese ASR Correction Dataset & Sequential ("Cuốn Chiếu") 235-Talk Drive Pipeline
- **Date:** 2026-12-15
- **Context:** Processing 235 Burmese MP3 talks from Sayadaw's public Google Drive folder requires (a) systematically capturing Burmese ASR mistakes `{ wrongText -> rightText }` with context to improve future Gemini transcriptions without burdening public users, (b) respecting free-tier Gemini TTS daily quotas strictly one talk at a time ("cuốn chiếu"), and (c) keeping 235 talks × 2 languages comfortably under GitHub's 1 GB soft repository limit.
- **Decision:**
  1. **Structured ASR Correction Dataset (`burmeseCorrectionLog.ts` + `/training/`):** Upgraded correction extraction to ingest atomic `BurmeseLivePatchRecord` highlight fixes directly (preserving `wrongText`, `rightText`, `contextSnippet`, and `errorType`: `pali_loanword | homophone | spelling | punctuation | missing_phrase`) with zero PII. Seeded `training/burmese_corrections.jsonl` and `training/gemini_burmese_correction_guide.md` with verified Dhamma ASR pairs.
  2. **Strict Sequential ("Cuốn Chiếu") CLI (`npm run drive:process` -> `scripts/process-drive-discourses.ts`):** Crawls the public Drive folder (skipping macOS `._*` stubs) and completes ALL 6 stages for Talk `N` (`burm.txt` with `training/gemini_burmese_correction_guide.md` injected → `eng.txt` → `viet.txt` → new Pāli flashcard extraction into `training/extracted_pali_terms.json` → EN 64kbps `.mp3` → VI 64kbps `.mp3`) before touching Talk `N+1`. Progress persists in `training/drive_pipeline_state.json`, and mid-talk TTS chunks persist in gitignored `training/.tts_resume/` so hitting free daily quota (`429`) resumes at the exact next chunk the following day.
  3. **GitHub Storage Optimization (`encodeWavToMp3` in `src/server/geminiTts.ts`):** Compresses synthesized EN/VI 24kHz mono WAV into **64kbps mono `.mp3`** via `ffmpeg` (~12× smaller than WAV, ~0.8–2 MB/talk) for permanent GitHub hosting, while downloading original Burmese Drive MP3s only to `/tmp/` during transcription (never committed to GitHub).
- **Consequences:** Every highlight fix by Sayadaw simultaneously fixes the live site AND sharpens Gemini's Burmese transcription accuracy for upcoming Drive talks; free daily quota is never wasted; GitHub storage stays lean and $0/month.

### ADR-011: Google Drive `/preview` Audio Embeds vs. Native HTML5 `<audio>` Playback
- **Date:** 2026-12-16
- **Context:** Folder 1 Burmese discourses (`1.001`–`1.010`) hosted on Google Drive (`drive.usercontent.google.com`) failed to play in visitors' browsers. Real Chromium QA + `Sec-Fetch-Site` curl isolation uncovered the exact root cause: Google Drive permanently rejects all cross-site direct download subresources (`drive.usercontent.google.com/download`, `drive.google.com/uc`, `docs.google.com/uc`) with **HTTP/2 403 Forbidden** whenever browsers automatically attach `Sec-Fetch-Site: cross-site`—regardless of `crossOrigin` (`cors` or `no-cors`; Google Issue #319531488, `Won't Fix — Intended Behavior`). Conversely, `https://drive.google.com/file/d/<id>/preview` returns `HTTP/2 200` with zero `X-Frame-Options` or `frame-ancestors` restrictions, and `raw.githubusercontent.com` works reliably in `no-cors` mode while rejecting `OPTIONS`+`Range` preflights (`HTTP 403`) if `crossOrigin="anonymous"` is set.
- **Decision:**
  1. **Dual Playback Routing (`src/shared/audioCors.ts`):** Added `buildGoogleDrivePreviewEmbedUrl(rawUrl)` returning `https://drive.google.com/file/d/<id>/preview` for Drive URLs, plus `buildGoogleDriveFallbackOpenUrl(rawUrl)` for direct tab opening. Kept `resolveAudioCrossOrigin()` returning `undefined` so GitHub Raw and CDN hosts never trigger `OPTIONS`+`Range` preflight `403`s.
  2. **Embedded Drive Player (`AudioDock.tsx` + `BurmeseProofreadPage.tsx` + `server.ts` CSP):** Added `https://drive.google.com` to `frame-src` in `server.ts`. When playing a Drive URL, both `AudioDock` and `/proofread` mount Drive's official `/preview` `<iframe>` embed (alongside a target timestamp badge and direct Drive open link) instead of calling `<audio>` against a blocked cross-site download URL; all repo/CDN/future Cloudflare R2 tracks keep native HTML5 `<audio>` with full click-to-seek, speed control, and explicit retry recovery.
- **Consequences:** Folder 1 Burmese Drive tracks stream directly inside `theartofnoting.com` at `$0` GitHub storage cost with zero 403/CORS console errors; future migration of Folder 1 audio to **Cloudflare R2** (10 GB free, `$0` egress, `audio/mpeg` + byte-range) will unlock programmatic click-to-seek timestamps on Folder 1 as well.

### ADR-012: Zero-404 Static Runtime Parity & Build-Time Pāli Audio Manifest
- **Date:** 2026-12-16
- **Context:** Live inspection of `https://theartofnoting.com` uncovered recurring console errors and unnecessary network requests: probing `/api/catalog` on static GitHub Pages, firing unauthenticated `api.github.com/repos/.../git/trees/main` lookups on every public visit, probing ungenerated `public/assets/pali/audio/*.wav` files (4/364 generated so far, creating noisy `404`s), and missing `/favicon.ico`. Furthermore, the Hero banner still used an older dim monastery photograph while `public/assets/aistudio/` contained brighter high-resolution monastery photography alongside scratch `.py`/`.png` files.
- **Decision:**
  1. **Static Runtime Parity (`src/services/catalogClient.ts`):** Added `isStaticProductionBuild()` (`import.meta.env.PROD && import.meta.env.VITE_STATIC_SITE === "true"` or GitHub Pages host detection) to skip dev-only `/api/catalog` and `/api/text` calls completely on static production, and avoid unauthenticated `api.github.com` tree fetches whenever `assets-manifest.json` already supplies entries.
  2. **Build & Dev Pāli Audio Manifest (`vite.config.ts` + `server.ts` + `src/utils/paliSpeech.ts`):** Emitted `dist/pali-audio-manifest.json` during Vite build (and exposed `GET /pali-audio-manifest.json` in `server.ts`) listing only actually generated `.mp3`/`.wav` clips under `public/assets/pali/audio/`. `loadAvailablePaliAudioFiles()` consults that manifest first and routes ungenerated clips directly to on-device Web Speech API (`$0` cost, zero HTTP 404s).
  3. **Favicon & Sunlit Hero Refresh (`public/favicon.svg`, `index.html`, `HeroSection.tsx`, `seoBuild.ts`):** Added vector `public/favicon.svg` and promoted the sunlit monastery garden photo (`939705623_122154095427110394_7672531894338171166_n_83643bd7.jpg`) as both the Hero focal banner and default OG/Twitter preview image.
- **Consequences:** Clean browser console with zero 404 spam, no risk of unauthenticated GitHub API rate limiting for public readers, instant fallback for ungenerated Pāli flashcards, and cohesive visual identity.

### ADR-013: Automated Site Integrity Safeguard & Mandatory CI Deploy Gate
- **Date:** 2026-12-16
- **Context:** Series 3 discourse `3.009` lacked EN/VI audio and `3.010` lacked EN audio despite ADR-007 stating `007`–`012` were complete because `generate-gemini-tts.ts` had omitted `009` and `010_eng`, exited `0` silently on skipped/failed paths, and no CI test verified audio completeness or transcript quality before deployment. At the same time, duplicate cross-language `Title` headers in `007_eng` / `012_viet` broke preview excerpts, `1.002` / `1.003` accumulated untranslated lines and stray Tibetan/CJK/Hangul/Armenian leaks, and scratch `.py` / unused PNG files remained in `public/assets/aistudio/`.
- **Decision:**
  1. **7-Layer Integrity Audit (`scripts/audit-site-integrity.ts` -> `npm run audit:site`):** Enforces (1) zero `%20` paths under `public/`, (2) zero disallowed code/temp extensions or 0-byte assets under `public/assets/`, (3) Zero-Gmail-Leak across all repo dirs/docs, (4) full transcript Unicode script purity + zero duplicate `Title` headers/meta-leaks + exact 1-to-1 line counts and monotonically unique timestamps across `burm`/`eng`/`viet`, (5) 100% Series 3 3-language audio completeness, Folder 1 Drive URL coverage, and valid Hero/OG/Archive image paths, (6) clean Pāli JSON phonetics, and (7) repository size monitoring (`> 750 MB` warn, `> 950 MB` hard fail) + `--check-dist` verification of `dist/` manifests, `favicon.svg`, `robots.txt`, `sitemap.xml`, and `404.html`.
  2. **Unified Local & CI Gate (`package.json` + `.github/workflows/pages.yml`):** Added `npm run test`, `npm run audit:site`, and `npm run verify`; updated `.github/workflows/pages.yml` to run typecheck, `firestore.rules` eslint, unit tests, and pre-build `audit:site` BEFORE Vite build, and post-build `audit:site -- --check-dist` AFTER `cp dist/index.html dist/404.html`.
  3. **Parser & CLI Hardening (`lectures.ts`, `generate-gemini-tts.ts`):** Updated `parseTranscript()` to skip redundant secondary `Title (...):` headers cleanly, and updated `generate-gemini-tts.ts` to detect both `.mp3` and `.wav` existing clips and exit non-zero (`1`) on any job failure.
- **Consequences:** Missing audio tracks, broken transcripts, accidental `%20` folders, stray dev scripts in `public/`, or privacy leaks now fail deterministically in CI before ever reaching `theartofnoting.com`.

### ADR-014: Series 3 Missing Audio Completion & Storage Scaling Roadmap
- **Date:** 2026-12-16
- **Context:** Immediate restoration was required for `3.009` (EN & VI) and `3.010` (EN) while Gemini TTS API quota/key remained exhausted, and total `public/assets/` size had grown to ~780 MB (primarily 515 MB Burmese MP3s + 108 MB uncompressed WAVs across 21 files in `3_eng`/`3_viet`), approaching GitHub's 1 GB soft repo limit ahead of Folder 1's 235 talks.
- **Decision:**
  1. **Immediate Neural TTS Completion ($0 Cost):** Generated `009_Ovada_Katha_21.12.2025_eng.mp3`, `009_Ovada_Katha_21.12.2025_viet.mp3`, and `010_Ovada_Katha_22.12.2025_eng.mp3` as 24kHz mono 64kbps `.mp3` files with `loudnorm` and phonetic Pāli respellings (`vee-ree-yah`, `dham-ma pee-tee`, `up-pah-mah-da`, etc.), auditor-verified by listening directly to every output clip.
  2. **Unified 64kbps MP3 Compression Across Series 3:** Following explicit user approval, converted all 21 legacy Series 3 EN/VI `.wav` files (`108.28 MB` total) to 24kHz mono 64kbps `.mp3` (`18.05 MB` total, saving **90.23 MB**; verified duration delta ≤ 0.07s via `ffprobe` and audio clarity via spot listening), bringing all 24 Series 3 EN/VI tracks uniformly to `.mp3` and reducing `public/assets/` from `779.3 MB` to **`689.1 MB`** (safely under the 750 MB warning threshold).
  3. **External Object Storage Target Before Folder 1 Scale-Up:** Kept EN/VI MP3s in Git while total assets stay under 750–950 MB, and standardized **Cloudflare R2** (10 GB free storage, `$0` egress, `audio/mpeg` + byte-range + custom domain CORS) or Internet Archive as the planned CDN offload target before bulk Folder 1 audio generation exceeds GitHub's 1 GB envelope—which will also restore programmatic native `<audio>` timestamp click-to-seek for Folder 1 talks (replacing the Drive `/preview` iframe embed).
- **Consequences:** All 12 Series 3 discourses now provide complete, fast-loading 3-language MP3 audio under 700 MB total assets, and future scaling is guarded by clear CI thresholds instead of hitting a sudden GitHub push block.

### ADR-015: Offline CIT Voice Studio Vietnamese TTS & Enforced Dictionary SSOT
- **Date:** 2026-12-16
- **Context:** Generating free, high-quality offline Vietnamese audio for Folder 1 (`1.001`, `1.002`, `1.004`) via **CIT Voice Studio (`Cuongyd196/cit-voice-studio` / `vieneu` v3.3.0)** requires accurate Theravāda Pāli and Burmese pronunciation preprocessing because `sea-g2p` otherwise interprets unmapped Pāli/foreign words as English and spells/reads them awkwardly (`<en>...</en>`). Simultaneously, an audit of prior commits uncovered systemic dictionary drift: `training/burmese_corrections.jsonl` remained frozen at 12 Series-3 entries across Folder 1 and Folder 2 transcriptions, manual edits to `training/gemini_burmese_correction_guide.md` were overwritten or omitted, `src/data/paliExtracted.json` and `training/extracted_pali_terms.json` had diverged (97 field diffs), and known Burmese ASR errors (`ပဌာန်း`, `ကမ္မဌာန်း`, `အထကထာ`, `သတိပဌာန်`) still existed in committed transcripts.
- **Decision:**
  1. **Unified Dictionary SSOT (`scripts/sync-dictionaries.ts` -> `npm run dict:sync`):** Made `training/burmese_corrections.jsonl` (35 entries) the SSOT for Burmese ASR rules (updating `buildGeminiBurmeseCorrectionGuideMarkdown()` so automated regeneration preserves Translation & Pronunciation Rules sections), made `src/data/paliExtracted.json` (75 entries) the SSOT for extracted Pāli flashcards (`training/extracted_pali_terms.json` synced deterministically), and added `training/pali_viet_tts_dictionary.csv` in native CIT Voice Studio CSV format (`Từ gốc,Cách đọc,Phân biệt hoa thường`) covering 100% of Pāli diacritic words across all transcripts plus `1.001`/`1.002`/`1.004` Burmese/monastic loanwords.
  2. **Three Hard CI Audit Gates (`scripts/audit-site-integrity.ts`):** Enforced automated checks on every `npm run verify` and GitHub Pages deploy: (A) Burmese ASR `pali_loanword` guard across all `*_burm.txt` files, (B) JSONL ↔ guide and `paliExtracted` ↔ `extracted_pali_terms` parity guard, and (C) `training/pali_viet_tts_dictionary.csv` schema validation (`<= 2000` rows, `<= 64` char keys) and 100% Pāli diacritic token coverage across all `*_viet.txt` files.
  3. **Offline CIT Voice Studio Pipeline (`scripts/generate-cit-viet-tts.py`):** Resumable offline Vietnamese synthesis script applying `PronunciationDict` from `training/pali_viet_tts_dictionary.csv`, chunk audio QA + silence trimming/micro-fades, and `ffmpeg` 24 kHz mono `loudnorm` MP3 export directly into `public/assets/discourses/audio/Aung Thu Kha/1_viet/` at `$0` runtime cost.
- **Consequences:** Dictionary drift and lingering Burmese Pāli-loanword errors fail deterministically in CI instead of silently regressing across new talks, and Vietnamese TTS pronounces Pāli liturgical chants and Burmese Dhamma terms naturally offline.

### ADR-016: Cloud TTS Chirp 3: HD Storytelling Pipeline, 18 MB Storage Split & 3-Way Pre-Flight Guard
- **Date:** 2026-12-20
- **Context:** Scaling EN/VI audio across Folder 04 (`4.001`–`4.012`), Folder 02 (`2.001`–`2.012`), and long Folder 01 talks required warmer storytelling narration (`Charon` via Google Cloud TTS Chirp 3: HD), strict Pāli IPA / Vietnamese phonetic fidelity (`training/pali_viet_tts_dictionary.csv`), automatic splitting of overlong sentences (`breakOverlongSentences`), and zero wasted synthesis credits on already-generated tracks. At the same time, GitHub Pages enforces a 1 GB artifact limit (`950 MB` CI hard gate).
- **Decision:**
  1. **Mandatory 3-Way Pre-Flight Existence Check:** Before generating any TTS file, always check all 3 stores — (1) local disk (`public/assets/discourses/audio/...`), (2) GitHub `main`, and (3) `public/content/archive.json` (`externalAudioUrls`). Strictly skip any track already present in any store (`HTTP 409` in dev loopback API).
  2. **18 MB Storage Routing Boundary:** Short/medium audio files (`< 18 MB`, e.g., Folder 01 short talks, Folder 03 EN/VI, Folder 04 EN/VI) stay directly in GitHub (`public/assets/discourses/audio/...`). Long audio files (`>= 18 MB`, e.g., Folder 02, long Folder 01 talks, original Burmese recordings, Practice tracks) upload to Internet Archive (`archive.org`) and register their HTTPS download URL in `public/content/archive.json`.
  3. **Build-Time Offload Deduplication (`vite.config.ts` + `audit-site-integrity.ts`):** When a `>= 18 MB` local audio copy already has a verified HTTPS `externalAudioUrls` entry in `archive.json`, Vite prunes the duplicate from `dist/` and `dist/assets-manifest.json` so GitHub Pages stays comfortably below 1 GB.
- **Consequences:** Zero duplicate TTS spending, warm storytelling voices with authentic Theravāda Pāli pronunciation, and predictable GitHub Pages deploys well under 1 GB.

### ADR-017: Mandatory 3-Language Audio Completeness (`burm` + `eng` + `viet`) & Remote `archive.json` Preservation
- **Date:** 2026-12-20
- **Context:** A stale local `public/content/archive.json` imported prior to PR #7 (`acc212c`) silently overwrote the Internet Archive Burmese links (`theartofnoting-aung-thu-kha-burmese`) for `4.001`–`4.012` (and reverted `1.xxx`/`2.xxx` back to Google Drive URLs). Because `scripts/audit-site-integrity.ts` previously only checked `externalAudioUrls.burm` on Series `1.xxx`/`2.xxx` (omitting Series `4.xxx`), CI did not block the regression.
- **Decision:**
  1. **Full `archive.json` Restoration:** Restored all 46 verified `theartofnoting-aung-thu-kha-burmese` Burmese links (Series 1, 2, 3, and 4) plus `1.001`/`1.002` Vietnamese Archive.org links and `practice::Ang Thu Kha::Ang Thu Kha::001` 3-language Archive.org links.
  2. **Hard 3-Language CI Gate (`scripts/audit-site-integrity.ts`):** Updated `npm run audit:site` to hard-fail if ANY discourse in Series 1, 2, 3, or 4 lacks Burmese audio (`burm`), OR if ANY completed Series 3 (`001–012`), Series 4 (`4.001–4.012`), or Practice (`001`) talk lacks any of the 3 languages (`burm`, `eng`, `viet`).
  3. **Mandatory Remote Reconciliation Rule (`CONTEXT.md` Section 4.8):** Before editing `public/content/archive.json`, always reconcile against `main` so previously migrated external links are never lost.
- **Consequences:** Missing Burmese, English, or Vietnamese audio tracks on any completed series now fail `npm run audit:site` deterministically before deployment.

### ADR-018: Chirp 3: HD Ellipsis Sanitization & Runtime Hallucination Duration Guard
- **Date:** 2026-12-21
- **Context:** Forensic audio inspection of `2.005_Naya_Katha_20.8.2025_viet.mp3` at `3:12–3:40` and `5:19–5:23` revealed multi-second autoregressive gibberish loops (`"cù lúc cha lê..."` for ~20s, `"sao chao chao..."` for ~4s) triggered directly whenever a Cloud TTS Chirp 3: HD chunk started with a raw ellipsis (`...khi tâm an trú...`, `...thì còn có bốn bậc thiền vô sắc...`). A full 92-file transcript scan found leading ellipses across 7 Folder 02 talks and 4 upcoming Folder 01 talks (`1.001`–`1.010`).
- **Decision:**
  1. **Root-Cause Preprocessing (`sanitizeEllipsesForChirp` in `src/server/cloudChirpTts.ts`):** Applied unconditionally inside both `prepareVietnameseTextForChirp()` and `prepareEnglishTextForChirp()` without altering `.txt` transcripts on disk. Rejoins `... \n ...` split continuations cleanly, removes leading ellipses at line/quote starts, converts mid-sentence ellipses to `, `, and converts trailing ellipses to `.` — guaranteeing zero `..` or `…` ever reach Chirp 3: HD.
  2. **Runtime Hallucination Guard (`evaluateChirpChunkDuration` in `generateChirpDiscourseMp3`):** Checks each synthesized 24 kHz PCM chunk against expected duration (~0.070 s/char scaled by `speakingRate`), rejecting cached or newly synthesized chunks that exceed `maxAllowedSec` (babbling loops) or fall below `minAllowedSec` (truncations) and retrying up to 3 attempts while selecting the closest-to-expected candidate.
  3. **Permanent Rule & Tests:** Locked with unit tests in `src/server/cloudChirpTts.test.ts` and documented in `CONTEXT.md` Section 4.9.
- **Consequences:** All future Cloud TTS Chirp 3: HD syntheses (both CLI `scripts/generate-chirp-tts.ts` and localhost dev route `/api/tts/chirp-generate`) are permanently protected against ellipsis-induced hallucinations and duration anomalies.

### ADR-019: Shared Yogi Suggestions on `/burmese_editing` with Overlap Handling at $0
- **Date:** 2026-12-24
- **Context:** The first `/burmese_editing` page saved suggestions only in each yogi's browser although its button said "send": nobody else, including the maintainer, could ever see them, so overlap could not be detected and "delete" could not withdraw anything. It also mutated the transcript locally, always changed the FIRST occurrence of a repeated phrase, mixed demo suggestions into a real talk, and offered bulk deletion of call-and-response chanting. The maintainer requires zero recurring cost.
- **Decision:**
  1. **Anchored, derived model (`src/shared/burmeseSuggestions.ts`):** a suggestion stores segment, exact offset, phrase and surrounding text of the SOURCE transcript. Accepted text is always derived, never mutated. If the transcript changes, a suggestion follows its phrase only when the surrounding text proves it; otherwise it is listed as no longer matching.
  2. **Overlap rules:** same resulting sentence = agreement (one vote), different wording on an overlapping range = alternative on the same spot, own overlap = edit the existing one. Accepting one closes the overlapping ones in a single transaction; reopening it brings them back. Withdrawn and rejected suggestions free the passage immediately.
  3. **Lifecycle:** `pending -> accepted | rejected | withdrawn`. Authors edit or withdraw only while pending; changing the wording clears earlier agreement; a reviewer cannot accept wording that changed after they saw it. Any verified Google account may propose; only the owner or an active proofreader decides (`firestore.rules`, `burmese_editing_talks/{talk}/suggestions`). No emails are stored.
  4. **Free-plan budget:** no realtime listeners. A visit downloads only suggestions changed since the last one (`updatedAt > lastSync`, cached per account and cleared on sign-out). The talk list reads one marker document per active talk. When the daily quota or the network fails, work stays on the device and can be sent later.
  5. **No Firebase = still useful:** without credentials the page says so and lets yogis share a suggestion file that a reviewer opens on the same page.
  6. **Publishing is unchanged:** reviewers send the finished text to `/admin` as a revision, which becomes a Pull Request. `consolidateRevisionsForBatchPr` now merges different editors' changes line by line and refuses to guess when they clash (previously the newest silently overwrote the others).
- **Consequences:** Yogis no longer duplicate or overwrite each other. Maintainer setup is described in `docs/BURMESE_EDITING_SETUP.md`; `firestore.rules` must be published in Firebase before online sending works.

### ADR-020: One Proofread Page at `/proofread`
- **Date:** 2026-12-24
- **Context:** The invite-only `/proofread` page and the open `/burmese_editing` page did the same job with different rules. Fixes on the first went live without review and were invisible on the second.
- **Decision:** Serve the ADR-019 page at `/proofread` and remove the old page. `/burmese_editing/...`, `/proof_read` and `/proofread?collection=...&slug=...` links are upgraded to the new address. Practice transcripts are included, since only the old page could edit them. This supersedes the highlight-to-fix page and instant publishing of ADR-009: every fix is now suggested, approved, then published by Pull Request. Live patches that already exist are still applied and can be turned off in `/admin`. Firestore collection names and `firestore.rules` are unchanged, so nothing needs republishing.
- **Consequences:** Allowlisted reviewers no longer publish instantly; they approve on the same page as everyone else.

### ADR-021: Listener-Safe Playback, Address-Backed Lists & No Dead Ends
- **Date:** 2026-12-24
- **Context:** A full review of the public site found that transcript times jumped to a different talk (they come from the Burmese recording, but were applied to much shorter VI/EN readings), Back lost the list page and filters, phones had no scrubber, talks with only a private note played as part of the favorites playlist, and visitors were offered empty forms and a finished event marked "Registration Open".
- **Decision:**
  1. **Times belong to the Burmese recording.** Selecting one opens the Burmese audio there. Times are locked while the VI or EN reading of that talk is loaded, and `AudioDock` ignores any time past the end of a file.
  2. **Position, speed and end-of-talk mode are remembered** in `localStorage` (`src/utils/playbackMemory.ts`), per talk and per language. One button cycles next / repeat list / stop.
  3. **The discourse list lives in the address** (`src/utils/listRoute.ts`: `q`, `lineage`, `lang`, `sort`, `page`).
  4. **Search ignores missing diacritics** (`src/utils/searchText.ts`); a query typed with diacritics stays exact. No build-time index was added: transcripts still load in the background and the list says so while a search is incomplete.
  5. **The playlist holds hearted talks only.** Note-only talks sit in their own group; deleting a note can be undone; favorites and notes can be exported and imported.
  6. **Visitors only see what works** (`src/utils/publicContent.ts`): forms with a valid link, events that have not ended, lineages with material. The utilities menu entry returns by itself once a form or a current event is published. Admin still shows everything.
  7. Filters and sorting are hidden for lists of 8 items or fewer.
- **Consequences:** `archive.json` and transcripts are unchanged. Player state moved to `src/hooks/usePlaybackQueue.ts` and favorites/notes to `src/hooks/useMeditatorLibrary.ts`. VI/EN texts far shorter than the original talk carry a "may be a condensed version" note computed from their length (`src/utils/condensedText.ts`), not from an editor's confirmation.

### ADR-022: Listening Books — Talks Grouped into Chapters
- **Date:** 2026-12-25
- **Context:** Talks could only be played as one long list per teacher. Nothing grouped them into chapters, and playback did not know where a chapter ended.
- **Decision:**
  1. **Books are data.** `archive.json` → `audioBooks[]`: `{ id, title, description?, sayadawId?, chapters: [{ id, label?, title, recordIds[] }] }`. `recordIds` are `discourseMeta` keys in listening order; ids use `a-z0-9-` because they form `/books/<id>`. Talks themselves are not changed or copied.
  2. **A scope is one chapter or the whole book, in one language** (`src/utils/audioBooks.ts`). Talks without that language are skipped, never replaced by another language.
  3. **Playback stops at the end of the scope**, whatever end-of-talk mode is saved. The player then says so and offers the next chapter. The mode button works during a book but does not change the saved choice.
  4. Pressing a single talk on a book page plays from there to the end of its chapter.
  5. The menu entry appears only while a book is published. A book with one chapter shows no chapter heading or button.
  6. **The source's table of contents is never shortened.** A listed talk without audio stays on the page, marked as having no audio, and is skipped while listening. Chapter numbers follow the source order, whatever is recorded. `label` (e.g. "Lời tựa") replaces "Chapter N" for a part the source does not number, and does not use up a number.
- **Consequences:** Admin publishes keep `audioBooks` but there is no Admin form for it yet; edit `archive.json`. `npm run audit:site` (`src/shared/audioBookAudit.ts`) fails on bad or repeated ids, missing titles, empty chapters, unknown or repeated talks, an unknown teacher or a talk of another teacher, an audio URL used twice, a file whose `_burm|_eng|_viet` suffix contradicts its language, and Google Drive links (their player cannot go on to the next talk). A talk not recorded yet is allowed. First books: Ven. Thantitharra (series 2, 3 and 4 as chapters) and the 22 Luang Por Pramote recordings, undivided because the source gives no chapters.
- **Update (2026-12-25):** The first two books were discourses regrouped for listening, not books. They were removed from the books page; the talks stay under Discourses. `archive.json` now has no `audioBooks`; new books are folders (ADR-023).
- **Open risks:** The Burmese interface text in `src/data/booksCopy.ts` is pending native review.

### ADR-023: Books Kept as Files, Found by Scanning
- **Date:** 2026-12-25
- **Context:** Books such as a translated volume start as text only and have dozens of tracks. Listing each track in `archive.json` by hand is slow and error-prone, and that file can be overwritten by an Admin.
- **Decision:**
  1. **A folder is a book:** `public/assets/books/<book>/`, with `book.json` (title, author, rights, chapter titles), an optional `audio.json`, and `chapters/<NN>-<chapter>/<NNN>-<track>_<lang>.txt|mp3|m4a`. Full rules for editors: `docs/FILE_BOOKS.md`.
  2. **One scanner, `src/shared/fileBooks.ts`,** serves the build, the audit and the dev server. Order comes from the numbers in the names, titles of tracks from the first line of each text. `audit:site` fails on any problem; the build leaves out a book that has one.
  3. **Ids use names, not numbers** (`books::<book>/<chapter>/<track>`), so inserting or renumbering a track keeps links and saved listening places. Renaming a slug does change them.
  4. **Audio joins a track only through the exact same name** and language suffix, either committed or listed in `audio.json` under one base address. Nothing is matched by resemblance.
  5. Text is shown exactly as written. Book tracks stay out of the talks list, search and teacher queues; playback keeps the ADR-022 scopes.
- **Consequences:** New books need no code and no `archive.json` edit. Books listed in `archive.json` keep working unchanged. The published list is `assets-manifest.json` → `books`, so a new book appears after the next deploy.

### ADR-024: Discourses Found by Need, with Listening That Goes On
- **Date:** 2026-12-25
- **Context:** The discourses page listed ten tall rows a page, each with up to four buttons. No talk had a usable topic, many talks are titled only by date, and listening stopped at the end of the current list.
- **Decision:**
  1. **Topics are data.** `discourseMeta[].topics` holds ids from `src/shared/topicIds.ts`, main topic first; `summary.vi` says in one sentence what the talk is about. Labels, in the visitor's own words ("Ngồi lâu bị đau"), are in `src/data/listeningTopics.ts`.
  2. **One play button per talk**, in the site language or the closest one, tagged when it differs. The language filter picks another. Teacher, lineage, language and order filters stay visible.
  3. **Search** ranks title, then summary, then transcript, shows the matching passage, suggests the matching topic, and accepts words in any order for titles and summaries.
  4. **Autoplay** queues the whole filtered list, not one page. The list turns its page with the talk. At the end of a list, listening goes on with other talks in the same language. Books still stop at the end of their scope (ADR-022). The saved "stop" and "repeat" modes still win.
  5. Talks heard to the end are remembered on the device only (`vb_heard_talks_v1`).
  6. `topic` joined the list address (`src/utils/listRoute.ts`). Practice guides keep their own list (`PracticeGuideList.tsx`).
- **Consequences:** Topics and summaries were drafted by AI, offline, from the transcripts and need the maintainer's review; a few talks with unclear transcripts have no summary, and one has no transcript, so its topics come from its title. Admin keeps both fields when it saves but has no form for them yet. A new talk without topics still shows in the full list, search and filters; the audit warns about it. English and Burmese summaries are not written.

### ADR-025: Two Themes, and Talk Numbers, Order and Sharing Always in View
- **Date:** 2026-12-25
- **Context:** The robe-brown palette had replaced the white and jade one, which left the site with one warm colour and no accent. The new discourses page (ADR-024) had moved the series numbers into small print, shown sharing only on a teacher's page, and left the order menu without a sign of what it was.
- **Decision:**
  1. **The white and jade version is the light theme; the robe-brown version that was live on 2026-12-25 is the dark theme, unchanged.** Both live as tokens in `src/index.css`. The brown one keeps its pale ground (`#f3f2ed`) and `#803c29` accent: the owner rejected a dark-brown page and a jade band. The switch is in the top bar; without a choice the site follows the device.
  2. **Components use tokens only.** Both accents carry white text. Do not add `dark:` variants: neither theme has a dark ground.
  3. **Series numbers (`1.xxx`, `2.xxx`, `3.xxx`, `4.xxx` and later ones) lead the title of every talk in the list.** Never remove them or move them into small print.
  4. **Every talk row has a share button,** and the order menu says "Sắp xếp" with its icon.
- **Consequences:** `src/components/DiscourseRow.test.ts` fails if the number, the order menu or a share button goes away.

### ADR-026: Aung Thu Kha — Source-Backed Burmese Linguistic Approval Before Publication
- **Date:** 2026-12-28
- **Context:** Owner received feedback that transcribed Burmese words were not vocabulary-correct, and requested independent review and listening before any official GitHub upload. The current audit also found that 12 Ovāda Kathā Burmese originals last 42–51 minutes, while their English/Vietnamese reading files last only 1–4 minutes; earlier proofreading labels and structural CI cannot establish full content.
- **Decision:** Every new or revised Aung Thu Kha talk must pass the source-backed linguistic gate in `CONTEXT.md` §3 and `talks/notebooklm_dhamma_translation_playbook.md` (repository `dhamma-viet-tts-pipeline`) §3.5 before official publication. Preserve exact recording/raw index; check every Burmese paragraph for real vocabulary, grammatical intelligibility, correct contextual Pāli/meaning and coverage; independently review and listen to material uncertainties against original audio, record evidence and hashes, then translate full text from the approved Burmese. Distinguish actual audio evidence from indexed review. No publishing or TTS with material unresolved questions, missing teaching, or unresolved duplication. Verified glossary corrections only, via existing dictionary process.
- **Consequences:** A review draft remains separate from public assets until its QA passes. A matching line count or an automated syntax/dictionary audit is necessary but not sufficient. No special-case logic or new runtime AI path; published originals are preserved, and historical talks are re-audited rather than assumed correct. For EN/VI audio, reuse the complete actual original Pāli chant with verified boundaries and repetitions, never synthetic chanting.

### ADR-027: Book Warnings Are Data, Edited in Admin
- **Date:** 2027-01-01
- **Context:** Some books are meant for experienced teachers or for practice under a teacher. Readers should be told before they begin.
- **Decision:** `archive.json` → `bookWarnings[]`: `{ bookId, text: { vi?, en?, my? } }`, at most one per book, edited under Admin → Book Warnings. `BookWarningGate` stands in place of the book page and of every lesson page until the reader accepts. No book id appears in code. Acceptance is kept in the browser with a fingerprint of the wording, so an edited warning is asked again.
- **Consequences:** The gate informs; it does not protect the text, whose files stay public. Every reader and writer of `archive.json` must pass `bookWarnings` through `sanitizeBookWarnings`, or an Admin save would drop it. The audit fails on a malformed entry and warns on an unknown book.

### ADR-028: Translation Lives in the Pipeline Repository, Voice Stays Here
- **Date:** 2027-01-01
- **Context:** Talk transcription and translation, book importers, the Gemini batch workflow, translation guides and text checks had gathered among the website's own scripts.
- **Decision:** Translation and its checks live in [`dhamma-viet-tts-pipeline`](https://github.com/theartofnoting/dhamma-viet-tts-pipeline/): `talks/` for talks (stages 1–4 of ADR-010) and `books/` for books. Voice generation (stages 5–6) stays here. `npm run audit:site` also stays, because it decides whether the site can be deployed.
- **Consequences:** Finished text arrives here as a pull request. The pipeline reads `training/gemini_burmese_correction_guide.md` from here.

### ADR-029: One Voice Flow for Talks and Books, at the Lowest Cost
- **Date:** 2027-01-01
- **Context:** The owner found the Vietnamese WaveNet accent northern and its Pāli unclear, asked for southern voices, and wants to spend as little as possible.
- **Decision:** `npm run voices` (`scripts/make-voices.ts`) and the workflow "Make voices" make all new discourse and book audio. Vietnamese uses VieNeu-TTS v3 Turbo (Apache-2.0) with the southern voices Thái Sơn and Thục Đoan. It runs on GitHub's own computer without a key. English uses WaveNet `en-US-Wavenet-J`, and `training/wavenet_usage.json` keeps each month under Google's free amount. Voices are chosen in `training/voices.json`. Talks under 18 MB stay on GitHub and longer ones go to Archive.org (ADR-016). Books always go to Archive.org, because together they are larger than the 950 MB a site may hold.
- **Consequences:** Vietnamese takes time instead of money, so each run stops after five hours and the next one continues. The nightly run covers books only and stays off until the repository variable `VOICES_NIGHTLY` is `on`. A talk needs a person to confirm ADR-026 and that it holds no original chant to splice. The Drive workflow is removed.

---

## 4. Commit Message Convention (For Human & AI Agent Traceability)

Every architectural commit should include `Context`, `Changes`, and `Decisions / Guardrails` in its commit body.

Example for pushing the Pāli Study & Static Audio updates to GitHub:

```text
feat(pali-audio): add 4-language Pali study flashcards with GitHub-backed static audio

Context:
- Added inline Pali highlighting, quick-look modal, flashcards, and quiz for 36 core
  Theravada terms across discourses and practice guides, plus 4-language pronunciation
  (Pali, Burmese, English, Vietnamese).
- Production is static GitHub Pages (theartofnoting.com) with a strict $0 runtime AI
  cost requirement: generated voice clips must be saved once in GitHub, never re-generated
  repeatedly at runtime.

Key Changes & Decisions:
- [ADR-007] Generated EN/VI discourse WAVs (007-012) via offline Gemini TTS CLI and
  proofread all 13 Burmese transcripts (*_burm.txt).
- [ADR-008] Removed runtime /api/pali/pronounce endpoint from server.ts so visitor clicks
  never trigger AI API calls or billing.
- [ADR-008] Added resumable offline CLI (`npm run tts:pali`) saving WAV clips into
  public/assets/pali/audio/<termId>_<lang>.wav (skips existing files, resumes cleanly
  across free-tier quota windows).
- [ADR-008] Updated src/utils/paliSpeech.ts to resolve static local/GitHub Pages URLs
  first, then raw.githubusercontent.com, with free on-device Web Speech API fallback
  only for clips not yet generated and committed.
- [ADR-008] Excluded public/assets/pali/ from discourse manifest scanning in both
  vite.config.ts and server.ts while preserving static dist/assets/pali/ deployment.
```
