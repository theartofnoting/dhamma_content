# Firestore Security Specification — Vipassana Bhavana Burmese Proofreader

## 1. Data Invariants
1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` denies all reads and writes.
2. **Verified Identity**: Every authenticated read/write requires `request.auth != null`, `request.auth.token.email is string`, and `request.auth.token.email_verified == true`.
3. **Owner Singleton**: Only `theartofnoting@gmail.com` (verified) can manage `authorized_proofreaders`, list all `burmese_revisions`, update review status (`pr_created` / `rejected`), or delete documents.
4. **Synchronous Allowlist Enforcement**: A proofreader's access is checked synchronously via `get()` on `/authorized_proofreaders/{callerEmailKey()}` verifying `active == true` AND matching `email.lower() == request.auth.token.email.lower()`. Disabling or deleting their allowlist document revokes access immediately.
5. **PII Isolation**: Proofreaders may ONLY `get` their own allowlist document (`emailKey == callerEmailKey()`) and may NEVER `list` `authorized_proofreaders` or read another user's document.
6. **Strict Burmese-Only File Path Constraint**: Every `burmese_revisions` document must have `targetFilePath` matching `^public/assets/(discourses|practice)/text/[a-zA-Z0-9._/\- ]+_burm\.txt$` with no `..` traversal.
7. **Immutable Audit Fields & Server Timestamps**: `createdAt == request.time` on create; `updatedAt == request.time` on create/update; `authorUid`, `authorEmail`, `collection`, `itemId`, `targetFilePath`, `originalText`, and `createdAt` are immutable after create.
8. **Secure List Queries**: Non-owner `list` queries on `burmese_revisions` strictly enforce `resource.data.authorUid == request.auth.uid && isActiveProofreader()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read**: Unauthenticated user attempts `get` on `/authorized_proofreaders/sayadaw_gmail_com`.
2. **Unverified email spoof**: Token with `email: "theartofnoting@gmail.com"` and `email_verified: false` attempts to list `authorized_proofreaders`.
3. **Non-allowlisted Gmail submission**: Verified user `stranger@gmail.com` (not in `authorized_proofreaders`) attempts to create a `burmese_revisions` doc.
4. **Revoked/inactive proofreader submission**: Verified user in `authorized_proofreaders` with `active: false` attempts to create a `burmese_revisions` doc.
5. **PII scraping**: Active proofreader attempts `list` on `authorized_proofreaders` or `get` on another editor's allowlist doc.
6. **Self-privilege escalation**: Active proofreader attempts to `create` or `update` their own `authorized_proofreaders` doc to keep `active: true`.
7. **Non-Burmese file tampering**: Active proofreader submits `targetFilePath: "public/assets/discourses/text/Aung Thu Kha/001_Ovada_Katha_21.9.2024_viet.txt"` or `"public/content/archive.json"`.
8. **Path traversal injection**: Active proofreader submits `targetFilePath: "public/assets/discourses/text/../../../index_burm.txt"`.
9. **Identity spoofing on create**: Active proofreader sets `authorUid: "someone-else-uid"` or `authorEmail: "other@gmail.com"`.
10. **Status shortcutting / shadow field**: Active proofreader creates a revision with `status: "pr_created"` or extra ghost field `isApproved: true`.
11. **Proofreader self-approval update**: Active proofreader attempts `update` on their own revision to set `status: "pr_created"` and `prUrl: "https://github.com/..."`.
12. **ID poisoning & fake timestamp**: Active proofreader uses document ID containing `/` or `..` or 200 chars, or passes a backdated client `createdAt` instead of `request.time`.
