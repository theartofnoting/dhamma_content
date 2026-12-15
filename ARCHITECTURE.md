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
   - Uses Firebase Auth + Firestore (`src/services/firebaseClient.ts`, `src/services/proofreadStore.ts`, `firestore.rules`) with a strict Gmail allowlist enforced both client-side and in Firestore Rules.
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
