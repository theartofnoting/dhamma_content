# Architecture, Anti-Over-Engineering Conventions & Decision Log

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

---

## 4. Commit Message Convention (For Human & AI Agent Traceability)

Every architectural commit should include `Context`, `Changes`, and `Decisions / Guardrails` in its commit body:

```text
refactor(architecture): remove over-engineering, split proofread modules, and add guardrails

Context:
- Previous iterations accumulated unreachable local-server admin code, unused
  dependencies/TTS exports, eager admin/Firebase imports on public boot,
  duplicate mobile navigation, and 1,500-line proofread monoliths.

Key Changes & Decisions:
- [ADR-001] Removed experimental /live & /live/host pages, stores, rules, and WS/AI deps.
- [ADR-002] Guarded optional Firebase init (isFirebaseConfigured) and added root ErrorBoundary.
- [ADR-003] Deleted dead serverAdmin.ts & /api/admin/* write routes; server.ts is now read-only.
- [ADR-004] Lazy-loaded /admin and /proofread routes; unblocked initial render with batched
  background transcript hydration.
- [ADR-005] Pruned unused packages (@google/genai, ws, @types/ws, motion, autoprefixer),
  removed legacy TTS exports in lectures.ts, and removed duplicate mobile drawer in TopBar.
- [ADR-006] Split BurmeseProofreadPage into proofreadCopy.ts, useBurmeseAudioPlayer.ts,
  and ProofreadAuthGate.tsx; split AdminProofreadTab into ProofreaderAllowlistSection.tsx,
  RevisionProposalCard.tsx, and GeminiCorrectionDatasetCard.tsx; removed dead local-server
  warning banner.
- Added ARCHITECTURE.md with 7 anti-over-engineering rules and ADR-001..ADR-006 so future
  contributors and AI agents can trace architectural intent.
```
