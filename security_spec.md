# Firestore Security Specification — Vipassana Bhavana Burmese Proofreader

## 1. Data Invariants
1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` denies all reads and writes.
2. **Verified Identity**: Every authenticated read/write requires `request.auth != null`, `request.auth.token.email is string`, and `request.auth.token.email_verified == true`.
3. **Owner Singleton (Zero-Gmail-Leak)**: Only the archive owner account—verified via SHA-256 hash of `request.auth.token.email.lower()` (`hashing.sha256(...)`) so no plaintext Gmail address appears in public source files—can manage `authorized_proofreaders`, list all `burmese_revisions`, update review status (`pr_created` / `rejected`), or hard-delete documents.
4. **Synchronous Allowlist Enforcement**: A proofreader's access is checked synchronously via `get()` on `/authorized_proofreaders/{callerEmailKey()}` verifying `active == true` AND matching `email.lower() == request.auth.token.email.lower()`. Disabling or deleting their allowlist document revokes access immediately.
5. **PII Isolation**: Proofreaders may ONLY `get` their own allowlist document (`emailKey == callerEmailKey()`) and may NEVER `list` `authorized_proofreaders` or read another user's document. Public-readable `burmese_live_patches` documents contain **zero PII** (no `authorEmail`, `authorUid`, or `authorName` fields allowed by `hasOnly`).
6. **Strict Burmese-Only File Path Constraint**: Every `burmese_live_patches` and `burmese_revisions` document must have `targetFilePath` matching `^public/assets/(discourses|practice)/[a-zA-Z0-9._/\- ]+_burm\.txt$` with no `..` traversal, no `/audio/`, and no `/visuals/`.
7. **Immutable Audit Fields & Server Timestamps**: `createdAt == request.time` on create; `updatedAt == request.time` on create/update; content fields on `burmese_live_patches` are immutable after create (only `active` and `updatedAt` can be toggled for soft-undo).
8. **Secure List Queries**: Public `list` queries on `burmese_live_patches` strictly enforce `resource.data.active == true`; non-owner `list` queries on `burmese_revisions` strictly enforce `resource.data.authorUid == request.auth.uid && isActiveProofreader()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated private read**: Unauthenticated user attempts `get` on `/authorized_proofreaders/editor_example_com` or inactive patch in `/burmese_live_patches/{id}`.
2. **Unverified email spoof**: Token with owner email and `email_verified: false` attempts to list `authorized_proofreaders`.
3. **Non-allowlisted Gmail submission**: Verified user `stranger@example.com` (not in `authorized_proofreaders`) attempts to create a `burmese_live_patches` or `burmese_revisions` doc.
4. **Revoked/inactive proofreader submission**: Verified user in `authorized_proofreaders` with `active: false` attempts to create a `burmese_live_patches` doc.
5. **PII scraping**: Active proofreader attempts `list` on `authorized_proofreaders` or `get` on another editor's allowlist doc.
6. **Self-privilege escalation**: Active proofreader attempts to `create` or `update` their own `authorized_proofreaders` doc to keep `active: true`.
7. **Non-Burmese file tampering**: Active proofreader submits `targetFilePath: "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_viet.txt"` or `"public/content/archive.json"`.
8. **Path traversal injection**: Active proofreader submits `targetFilePath: "public/assets/discourses/text/../../../index_burm.txt"`.
9. **PII injection into public patch**: Active proofreader attempts to include extra field `authorEmail` or `authorUid` inside `burmese_live_patches` (blocked by `hasOnly`).
10. **Status shortcutting / shadow field**: Active proofreader creates a revision with `status: "pr_created"` or extra ghost field `isApproved: true`.
11. **Patch content mutation**: Active proofreader attempts to rewrite `wrongText` or `rightText` on an existing `burmese_live_patches` document instead of toggling `active` and creating a fresh patch.
12. **ID poisoning & fake timestamp**: Active proofreader uses document ID containing `/` or `..` or 200 chars, or passes a backdated client `createdAt` instead of `request.time`.

## 3. Yogi Suggestions (`burmese_editing_talks/{talk}/suggestions`, ADR-019)
1. **Open to propose, closed to decide**: any verified account may read, propose and agree; only the owner or an active proofreader may accept, reject or reopen.
2. **Authors own their proposal while it is pending**: only the author edits or withdraws it, only while `pending`. Changing the wording must clear `supporterUids`.
3. **One vote each**: agreement may only add or remove the caller's own UID, never on their own suggestion.
4. **No PII**: no email field exists and display names containing `@` are refused.
5. **Must be denied**: unauthenticated reads, creating with a status other than `pending`, writing under someone else's `authorUid`, a yogi accepting any suggestion, editing after a decision, setting `reviewedAt` as a non-reviewer, client-supplied timestamps.
