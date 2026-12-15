import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GitPullRequest,
  Layers,
  Loader2,
  LogOut,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  auth,
  formatFirebaseAuthError,
  isFirebaseConfigured,
  signInWithGooglePopup,
  signOutFirebase,
  testFirebaseConnection,
} from "../../services/firebaseClient";
import {
  createBatchedBurmeseProofreadPullRequest,
  createBurmeseProofreadPullRequest,
} from "../../services/githubAdmin";
import {
  addAuthorizedProofreader,
  deleteBurmeseRevision,
  listAllBurmeseRevisions,
  listAuthorizedProofreaders,
  markRevisionPrCreated,
  markRevisionRejected,
  removeAuthorizedProofreader,
  updateAuthorizedProofreader,
  type AuthorizedProofreaderRecord,
  type BurmeseRevisionRecord,
  type BurmeseRevisionStatus,
} from "../../services/proofreadStore";
import {
  buildBurmeseCorrectionEntries,
  buildGeminiBurmeseCorrectionGuideMarkdown,
  consolidateRevisionsForBatchPr,
  extractRecurringMistakePatterns,
  GEMINI_CORRECTIONS_GUIDE_PATH,
  GEMINI_CORRECTIONS_JSONL_PATH,
  mergeBurmeseCorrectionsJsonl,
} from "../../shared/burmeseCorrectionLog";
import {
  computeRawTranscriptDiffs,
  DEFAULT_AUTHORIZED_PROOFREADER_EMAILS,
  isOwnerEmail,
  OWNER_ADMIN_EMAIL,
} from "../../shared/burmeseProofread";
import type { AdminSession } from "../../types/archive";

interface AdminProofreadTabProps {
  session: AdminSession;
  onNotify: (
    kind: "success" | "error",
    message: string,
    actionsUrl?: string
  ) => void;
  onOpenProofreadPage: () => void;
}

type StatusFilter = "pending" | "pr_created" | "rejected" | "all";

function formatDateTime(ms: number): string {
  if (!ms) return "Just now";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdminProofreadTab({
  session,
  onNotify,
  onOpenProofreadPage,
}: AdminProofreadTabProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [proofreaders, setProofreaders] = useState<
    AuthorizedProofreaderRecord[]
  >([]);
  const [revisions, setRevisions] = useState<BurmeseRevisionRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Add allowlist editor form state
  const [newEmail, setNewEmail] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [isAddingEditor, setIsAddingEditor] = useState(false);
  const [busyEditorId, setBusyEditorId] = useState<string | null>(null);
  const [confirmRemoveEditorId, setConfirmRemoveEditorId] = useState<
    string | null
  >(null);

  // Revision review state
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [expandedRevisionId, setExpandedRevisionId] = useState<string | null>(
    null
  );
  const [reviewerNotes, setReviewerNotes] = useState<Record<string, string>>(
    {}
  );
  const [busyRevisionId, setBusyRevisionId] = useState<string | null>(null);
  const [confirmDeleteRevId, setConfirmDeleteRevId] = useState<string | null>(
    null
  );
  const [copiedLink, setCopiedLink] = useState(false);

  // Batch PR & Gemini correction dataset state
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [includeGeminiTrainingFiles, setIncludeGeminiTrainingFiles] =
    useState(true);
  const [isCreatingBatchPr, setIsCreatingBatchPr] = useState(false);
  const [copiedGeminiPrompt, setCopiedGeminiPrompt] = useState(false);

  const isOwnerSignedIn = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      isOwnerEmail(firebaseUser.email)
  );

  const loadOwnerData = useCallback(async () => {
    setIsLoadingData(true);
    setDataError(null);
    try {
      const [editorsList, revisionsList] = await Promise.all([
        listAuthorizedProofreaders(),
        listAllBurmeseRevisions(),
      ]);
      setProofreaders(editorsList);
      setRevisions(revisionsList);
      setExpandedRevisionId((prev) => {
        if (prev && revisionsList.some((r) => r.id === prev)) return prev;
        const firstPending = revisionsList.find((r) => r.status === "pending");
        return firstPending?.id ?? revisionsList[0]?.id ?? null;
      });
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : "Unable to load Burmese proofreading data from Firestore."
      );
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthError(
        "Firebase is not configured in this environment. Add firebase-applet-config.json or VITE_FIREBASE_* variables to manage Burmese proofreaders and review proposals."
      );
      setAuthReady(true);
      return;
    }
    void testFirebaseConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified || !isOwnerEmail(user.email)) {
        const attempted = user.email ?? "unknown account";
        try {
          await signOutFirebase();
        } catch {
          // ignore
        }
        setFirebaseUser(null);
        setAuthError(
          `Signed out "${attempted}". Only the archive owner (${OWNER_ADMIN_EMAIL}) can manage Burmese proofreaders and review proposals.`
        );
        setAuthReady(true);
        return;
      }

      setAuthError(null);
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (isOwnerSignedIn) {
      void loadOwnerData();
    } else {
      setProofreaders([]);
      setRevisions([]);
    }
  }, [isOwnerSignedIn, loadOwnerData]);

  const handleOwnerGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const user = await signInWithGooglePopup();
      if (!user.emailVerified || !isOwnerEmail(user.email)) {
        await signOutFirebase();
        setAuthError(
          `Signed out "${user.email ?? "unknown account"}". Please sign in with ${OWNER_ADMIN_EMAIL}.`
        );
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err ?? "");
      if (!raw.includes("popup-closed-by-user")) {
        setAuthError(formatFirebaseAuthError(err));
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleOwnerFirebaseSignOut = async () => {
    try {
      await signOutFirebase();
      setFirebaseUser(null);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to sign out of Firebase."
      );
    }
  };

  const handleCopyProofreadUrl = async () => {
    const shareUrl = `${window.location.origin}/proofread`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify("error", `Copy link manually: ${shareUrl}`);
    }
  };

  const handleAddProofreader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setIsAddingEditor(true);
    try {
      const created = await addAuthorizedProofreader({
        email: newEmail,
        displayName: newDisplayName,
        notes: newNotes,
        addedByUid: firebaseUser.uid,
      });
      setProofreaders((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      setNewEmail("");
      setNewDisplayName("");
      setNewNotes("");
      onNotify(
        "success",
        `Authorized ${created.displayName} (${created.email}) for Burmese proofreading.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not authorize editor."
      );
    } finally {
      setIsAddingEditor(false);
    }
  };

  const handleToggleEditorActive = async (
    editor: AuthorizedProofreaderRecord
  ) => {
    setBusyEditorId(editor.id);
    try {
      const nextActive = !editor.active;
      await updateAuthorizedProofreader(editor.id, {
        displayName: editor.displayName,
        active: nextActive,
        notes: editor.notes,
      });
      setProofreaders((prev) =>
        prev.map((item) =>
          item.id === editor.id ? { ...item, active: nextActive } : item
        )
      );
      onNotify(
        "success",
        nextActive
          ? `Resumed access for ${editor.email}.`
          : `Paused access for ${editor.email} (effective immediately).`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not update editor status."
      );
    } finally {
      setBusyEditorId(null);
    }
  };

  const handleRemoveEditor = async (editor: AuthorizedProofreaderRecord) => {
    setBusyEditorId(editor.id);
    try {
      await removeAuthorizedProofreader(editor.id);
      setProofreaders((prev) => prev.filter((item) => item.id !== editor.id));
      setConfirmRemoveEditorId(null);
      onNotify(
        "success",
        `Removed ${editor.email} from authorized Burmese proofreaders.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not remove editor."
      );
    } finally {
      setBusyEditorId(null);
    }
  };

  const handleCreateGitHubPr = async (rev: BurmeseRevisionRecord) => {
    if (session.authMode !== "github" || !session.token) {
      onNotify(
        "error",
        "Sign into Archive Studio with your GitHub Personal Access Token to create a Pull Request."
      );
      return;
    }

    setBusyRevisionId(rev.id);
    try {
      const correctionEntries = buildBurmeseCorrectionEntries([rev], {
        includePending: true,
      });

      const result = await createBurmeseProofreadPullRequest({
        token: session.token,
        target: session.repoTarget,
        filePath: rev.targetFilePath,
        proposedText: rev.proposedText,
        urlSlug: rev.urlSlug,
        itemTitle: rev.itemTitle,
        authorName: rev.authorName,
        authorEmail: rev.authorEmail,
        changedSegmentCount: rev.changedSegmentCount,
        proofreaderNote: rev.proofreaderNote,
        correctionEntries,
        includeGeminiTrainingFiles,
      });

      const reviewerNote = (reviewerNotes[rev.id] ?? rev.reviewerNote).trim();
      await markRevisionPrCreated(rev.id, {
        prUrl: result.prUrl,
        prBranch: result.branch,
        prNumber: result.prNumber,
        reviewerNote,
      });

      setRevisions((prev) =>
        prev.map((item) =>
          item.id === rev.id
            ? {
                ...item,
                status: "pr_created",
                prUrl: result.prUrl,
                prBranch: result.branch,
                prNumber: result.prNumber,
                reviewerNote,
                updatedAtMs: Date.now(),
              }
            : item
        )
      );
      setSelectedPendingIds((prev) => prev.filter((id) => id !== rev.id));

      onNotify(
        "success",
        result.trainingFilesUpdated
          ? `Opened PR #${result.prNumber} for ${rev.itemTitle} (+ updated Gemini correction files: ${result.totalCumulativeCorrections} total fixes).`
          : `Opened GitHub Pull Request #${result.prNumber} for ${rev.itemTitle}.`,
        result.prUrl
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? err.message
          : "Failed to create GitHub Pull Request."
      );
    } finally {
      setBusyRevisionId(null);
    }
  };

  const handleToggleSelectPending = (revId: string) => {
    setSelectedPendingIds((prev) =>
      prev.includes(revId)
        ? prev.filter((id) => id !== revId)
        : [...prev, revId]
    );
  };

  const handleToggleSelectAllPending = () => {
    const allPendingIds = revisions
      .filter((r) => r.status === "pending")
      .map((r) => r.id);
    if (
      allPendingIds.length > 0 &&
      allPendingIds.every((id) => selectedPendingIds.includes(id))
    ) {
      setSelectedPendingIds([]);
    } else {
      setSelectedPendingIds(allPendingIds);
    }
  };

  const handleCreateCombinedGitHubPr = async () => {
    if (session.authMode !== "github" || !session.token) {
      onNotify(
        "error",
        "Sign into Archive Studio with your GitHub Personal Access Token to create a combined Pull Request."
      );
      return;
    }

    const chosenRevisions = revisions.filter(
      (r) => r.status === "pending" && selectedPendingIds.includes(r.id)
    );
    if (chosenRevisions.length === 0) {
      onNotify("error", "Select at least one pending revision to combine.");
      return;
    }

    setIsCreatingBatchPr(true);
    try {
      const fileUpdates = consolidateRevisionsForBatchPr(chosenRevisions);
      const correctionEntries = buildBurmeseCorrectionEntries(chosenRevisions, {
        includePending: true,
      });

      const result = await createBatchedBurmeseProofreadPullRequest({
        token: session.token,
        target: session.repoTarget,
        fileUpdates,
        correctionEntries,
        includeGeminiTrainingFiles,
      });

      const now = Date.now();
      await Promise.all(
        chosenRevisions.map((rev) =>
          markRevisionPrCreated(rev.id, {
            prUrl: result.prUrl,
            prBranch: result.branch,
            prNumber: result.prNumber,
            reviewerNote: (reviewerNotes[rev.id] ?? rev.reviewerNote).trim(),
          })
        )
      );

      const chosenIdSet = new Set(chosenRevisions.map((r) => r.id));
      setRevisions((prev) =>
        prev.map((item) =>
          chosenIdSet.has(item.id)
            ? {
                ...item,
                status: "pr_created",
                prUrl: result.prUrl,
                prBranch: result.branch,
                prNumber: result.prNumber,
                reviewerNote: (
                  reviewerNotes[item.id] ?? item.reviewerNote
                ).trim(),
                updatedAtMs: now,
              }
            : item
        )
      );
      setSelectedPendingIds([]);

      const fileSummary = `${fileUpdates.length} transcript${fileUpdates.length === 1 ? "" : "s"}`;
      const trainingSuffix = result.trainingFilesUpdated
        ? ` + updated Gemini correction files (${result.totalCumulativeCorrections} total fixes)`
        : "";
      onNotify(
        "success",
        `Opened combined PR #${result.prNumber} (${fileSummary} in 1 build${trainingSuffix}).`,
        result.prUrl
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? err.message
          : "Failed to create combined GitHub Pull Request."
      );
    } finally {
      setIsCreatingBatchPr(false);
    }
  };

  const handleRejectRevision = async (rev: BurmeseRevisionRecord) => {
    setBusyRevisionId(rev.id);
    try {
      const reviewerNote = (reviewerNotes[rev.id] ?? rev.reviewerNote).trim();
      await markRevisionRejected(rev.id, reviewerNote);
      setRevisions((prev) =>
        prev.map((item) =>
          item.id === rev.id
            ? {
                ...item,
                status: "rejected",
                reviewerNote,
                updatedAtMs: Date.now(),
              }
            : item
        )
      );
      onNotify("success", `Marked proposal for "${rev.itemTitle}" as rejected.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not reject proposal."
      );
    } finally {
      setBusyRevisionId(null);
    }
  };

  const handleDeleteRevision = async (rev: BurmeseRevisionRecord) => {
    setBusyRevisionId(rev.id);
    try {
      await deleteBurmeseRevision(rev.id);
      setRevisions((prev) => prev.filter((item) => item.id !== rev.id));
      setConfirmDeleteRevId(null);
      onNotify("success", `Deleted proposal record for "${rev.itemTitle}".`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not delete proposal."
      );
    } finally {
      setBusyRevisionId(null);
    }
  };

  const counts = useMemo(() => {
    const summary: Record<BurmeseRevisionStatus | "all", number> = {
      pending: 0,
      pr_created: 0,
      rejected: 0,
      all: revisions.length,
    };
    for (const r of revisions) {
      summary[r.status] += 1;
    }
    return summary;
  }, [revisions]);

  const pendingRevisions = useMemo(
    () => revisions.filter((r) => r.status === "pending"),
    [revisions]
  );

  const selectedPendingRevisions = useMemo(
    () => pendingRevisions.filter((r) => selectedPendingIds.includes(r.id)),
    [pendingRevisions, selectedPendingIds]
  );

  const consolidatedSelectedFiles = useMemo(
    () => consolidateRevisionsForBatchPr(selectedPendingRevisions),
    [selectedPendingRevisions]
  );

  const allPendingSelected =
    pendingRevisions.length > 0 &&
    pendingRevisions.every((r) => selectedPendingIds.includes(r.id));

  const allCorrectionEntries = useMemo(
    () => buildBurmeseCorrectionEntries(revisions, { includePending: true }),
    [revisions]
  );

  const recurringMistakes = useMemo(
    () => extractRecurringMistakePatterns(allCorrectionEntries),
    [allCorrectionEntries]
  );

  const handleCopyGeminiPrompt = async () => {
    const markdown =
      buildGeminiBurmeseCorrectionGuideMarkdown(allCorrectionEntries);
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedGeminiPrompt(true);
      window.setTimeout(() => setCopiedGeminiPrompt(false), 2200);
    } catch {
      onNotify(
        "error",
        "Clipboard access was blocked. Use Download .md Guide instead."
      );
    }
  };

  const handleDownloadGeminiMarkdown = () => {
    const markdown =
      buildGeminiBurmeseCorrectionGuideMarkdown(allCorrectionEntries);
    downloadTextFile(
      "gemini_burmese_correction_guide.md",
      markdown,
      "text/markdown;charset=utf-8"
    );
  };

  const handleDownloadGeminiJsonl = () => {
    const jsonl = mergeBurmeseCorrectionsJsonl(null, allCorrectionEntries);
    downloadTextFile(
      "burmese_corrections.jsonl",
      jsonl,
      "application/x-ndjson;charset=utf-8"
    );
  };

  const filteredRevisions = useMemo(() => {
    if (statusFilter === "all") return revisions;
    return revisions.filter((r) => r.status === statusFilter);
  }, [revisions, statusFilter]);

  if (!authReady) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  if (!isOwnerSignedIn) {
    return (
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 sm:p-8">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Owner Authorization Required</span>
          </div>
          <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--text-primary)]">
            Burmese Proofreading Queue & Editor Allowlist
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            Sign in with your Owner Google account (
            <span className="font-mono text-xs text-[var(--text-primary)]">
              {OWNER_ADMIN_EMAIL}
            </span>
            ) to authorize specific Sayadaw / proofreader Gmail addresses and
            review their Burmese transcript edits before opening a GitHub Pull
            Request.
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleOwnerGoogleSignIn()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>Sign in with Owner Google Account</span>
            </button>

            <button
              type="button"
              onClick={onOpenProofreadPage}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
            >
              <span>Preview /proofread workspace</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      {/* Owner Connected Strip */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Firestore Owner Session Active</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
            Signed in as{" "}
            <span className="font-mono text-[var(--text-primary)]">
              {firebaseUser?.email}
            </span>{" "}
            · Only allowlisted emails can sign into{" "}
            <span className="font-mono text-[var(--text-primary)]">
              /proofread
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyProofreadUrl()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Copied /proofread URL</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span>Copy /proofread Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProofreadPage}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <span>Open /proofread</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={isLoadingData}
            onClick={() => void loadOwnerData()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingData ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOwnerFirebaseSignOut()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[#DC2626]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out Google</span>
          </button>
        </div>
      </section>

      {dataError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{dataError}</span>
        </div>
      )}

      {/* Section A: Authorized Burmese Proofreaders Allowlist */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
        <div className="flex flex-col gap-1 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
              Authorized Burmese Editors Allowlist
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Only active Gmail accounts listed below (plus pre-authorized{" "}
              <span className="font-mono">
                {DEFAULT_AUTHORIZED_PROOFREADER_EMAILS.join(", ")}
              </span>
              ) can sign into <span className="font-mono">/proofread</span>. Any
              other Google account is signed out immediately and blocked by
              Firestore Rules.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
            {proofreaders.filter((p) => p.active).length} active /{" "}
            {proofreaders.length} total
          </span>
        </div>

        {/* Add Editor Form */}
        <form
          onSubmit={(e) => void handleAddProofreader(e)}
          className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-4 md:grid-cols-[1.2fr_1fr_1fr_auto] md:items-end"
        >
          <div>
            <label
              htmlFor="proofreader-email"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Google / Gmail Address
            </label>
            <input
              id="proofreader-email"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="sayadaw@gmail.com"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="proofreader-name"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Display Name
            </label>
            <input
              id="proofreader-name"
              type="text"
              required
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="Sayadaw U ..."
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="proofreader-note"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Note (optional)
            </label>
            <input
              id="proofreader-note"
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="e.g. Aung Thu Kha Burmese check"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isAddingEditor}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 whitespace-nowrap"
          >
            {isAddingEditor ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
            <span>Authorize</span>
          </button>
        </form>

        {/* Allowlist Table */}
        <div className="mt-4 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
          {proofreaders.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
              No external Burmese editors added yet. Add Sayadaw&apos;s Gmail
              above to grant read/propose access to Burmese transcripts.
            </p>
          ) : (
            proofreaders.map((editor) => {
              const isBusy = busyEditorId === editor.id;
              const isConfirmingRemove = confirmRemoveEditorId === editor.id;
              return (
                <div
                  key={editor.id}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {editor.displayName}
                      </p>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          editor.active
                            ? "bg-[#ECFDF5] text-[#065F46]"
                            : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                        }`}
                      >
                        {editor.active ? "Active" : "Paused"}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                      {editor.email}
                    </p>
                    {editor.notes && (
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {editor.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleEditorActive(editor)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-50"
                    >
                      {editor.active ? (
                        <>
                          <PauseCircle className="h-3.5 w-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span>Resume</span>
                        </>
                      )}
                    </button>

                    {isConfirmingRemove ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRemoveEditor(editor)}
                          className="inline-flex min-h-[34px] items-center rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
                        >
                          Confirm Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveEditorId(null)}
                          className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmRemoveEditorId(editor.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:text-[#DC2626] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Section B: Burmese Revision Queue + 1-Click GitHub PR */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
              Burmese Revision Proposals
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Inspect exact Burmese segment diffs below, then click{" "}
              <strong className="font-semibold text-[var(--text-primary)]">
                Create GitHub Pull Request
              </strong>{" "}
              to open a safe single-file PR on{" "}
              <span className="font-mono">
                {session.repoTarget.owner}/{session.repoTarget.repo}
              </span>
              .
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
            {(
              [
                { id: "pending", label: "Pending" },
                { id: "pr_created", label: "PR Created" },
                { id: "rejected", label: "Rejected" },
                { id: "all", label: "All" },
              ] as Array<{ id: StatusFilter; label: string }>
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? "text-white/80" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {counts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {session.authMode !== "github" && (
          <div className="mt-4 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E]">
            You are currently in local-server Admin mode. To use{" "}
            <strong>1-Click Create GitHub Pull Request</strong>, sign out of
            Admin Studio and connect with your GitHub Personal Access Token
            (with <span className="font-mono">Contents: Read & Write</span> and{" "}
            <span className="font-mono">Pull requests: Read & Write</span>).
          </div>
        )}

        {/* Batch Single-PR & Build-Saving Controls */}
        {pendingRevisions.length > 0 && (
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={allPendingSelected}
                      onChange={handleToggleSelectAllPending}
                      className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                    />
                    <span>
                      Select all pending ({pendingRevisions.length})
                    </span>
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={includeGeminiTrainingFiles}
                      onChange={(e) =>
                        setIncludeGeminiTrainingFiles(e.target.checked)
                      }
                      className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                    />
                    <span>
                      Also update Gemini correction files (
                      <span className="font-mono text-[11px]">training/*</span>)
                      in PR
                    </span>
                  </label>
                </div>

                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  Sayadaw &amp; yogi submissions stay in Firestore (0 GitHub
                  builds). Combine multiple pending edits into 1 Pull Request to
                  publish everything in a single GitHub Pages build.
                </p>
              </div>

              <button
                type="button"
                disabled={
                  isCreatingBatchPr ||
                  selectedPendingRevisions.length === 0 ||
                  session.authMode !== "github"
                }
                onClick={() => void handleCreateCombinedGitHubPr()}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {isCreatingBatchPr ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Layers className="h-3.5 w-3.5" />
                )}
                <span>
                  {selectedPendingRevisions.length > 0
                    ? `Create 1 Combined PR (${selectedPendingRevisions.length} selected → ${consolidatedSelectedFiles.length} file${consolidatedSelectedFiles.length === 1 ? "" : "s"})`
                    : "Select Pending Revisions to Batch"}
                </span>
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 space-y-3">
          {filteredRevisions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-10 text-center text-xs text-[var(--text-muted)]">
              No Burmese revision proposals in this status view.
            </div>
          ) : (
            filteredRevisions.map((rev) => {
              const isExpanded = expandedRevisionId === rev.id;
              const isBusy = busyRevisionId === rev.id || isCreatingBatchPr;
              const isConfirmingDelete = confirmDeleteRevId === rev.id;
              const isSelectedForBatch = selectedPendingIds.includes(rev.id);
              const diffs = isExpanded
                ? computeRawTranscriptDiffs(rev.originalText, rev.proposedText)
                : [];

              return (
                <article
                  key={rev.id}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                >
                  {/* Revision Header */}
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      {rev.status === "pending" && (
                        <input
                          type="checkbox"
                          aria-label={`Select revision for ${rev.itemTitle} into combined PR`}
                          checked={isSelectedForBatch}
                          onChange={() => handleToggleSelectPending(rev.id)}
                          className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--border-strong)] accent-[var(--accent)]"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                            {rev.collection === "practice"
                              ? "Practice"
                              : "Discourse"}
                          </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            rev.status === "pending"
                              ? "bg-[#FFFBEB] text-[#92400E]"
                              : rev.status === "pr_created"
                                ? "bg-[#ECFDF5] text-[#065F46]"
                                : "bg-[#FEF2F2] text-[#991B1B]"
                          }`}
                        >
                          {rev.status === "pending"
                            ? "Pending Review"
                            : rev.status === "pr_created"
                              ? `PR #${rev.prNumber || ""}`
                              : "Rejected"}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                          {rev.changedSegmentCount} edit
                          {rev.changedSegmentCount === 1 ? "" : "s"} ·{" "}
                          {formatDateTime(rev.createdAtMs)}
                        </span>
                      </div>

                      <h3 className="mt-1.5 font-serif text-lg font-medium text-[var(--text-primary)]">
                        {rev.itemTitle}
                      </h3>

                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Proposed by{" "}
                        <strong className="font-medium text-[var(--text-primary)]">
                          {rev.authorName}
                        </strong>{" "}
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          ({rev.authorEmail})
                        </span>
                      </p>

                      <p className="mt-1 break-all font-mono text-[11px] text-[var(--text-muted)]">
                        {rev.targetFilePath}
                      </p>

                      {rev.proofreaderNote && (
                        <p className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-3 py-2 text-xs text-[var(--text-secondary)]">
                          <span className="font-medium text-[var(--text-primary)]">
                            Note:{" "}
                          </span>
                          {rev.proofreaderNote}
                        </p>
                      )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {rev.status === "pr_created" && rev.prUrl && (
                        <a
                          href={rev.prUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                        >
                          <GitPullRequest className="h-3.5 w-3.5" />
                          <span>Open PR #{rev.prNumber}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRevisionId(isExpanded ? null : rev.id)
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
                      >
                        <span>{isExpanded ? "Hide Diff" : "Inspect Diff"}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Diff & Review Controls */}
                  {isExpanded && (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/40 p-4 space-y-4">
                      <div className="space-y-3">
                        <p className="text-xs font-semibold text-[var(--text-secondary)]">
                          Changed Burmese Segments ({diffs.length})
                        </p>
                        {diffs.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)]">
                            No text differences detected between original and
                            proposed content.
                          </p>
                        ) : (
                          diffs.map((diff, diffIdx) => (
                            <div
                              key={`${rev.id}-${diff.kind}-${diff.label}-${diffIdx}`}
                              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                            >
                              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-3.5 py-2 text-[11px] font-mono text-[var(--text-muted)]">
                                <span>
                                  {diff.kind === "title"
                                    ? "Title"
                                    : `Segment ${diff.label}`}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                                <div className="bg-[#FEF2F2]/60 p-3.5">
                                  <p className="text-[11px] font-semibold text-[#991B1B]">
                                    Before (Current)
                                  </p>
                                  <p
                                    lang="my"
                                    className="mt-1.5 whitespace-pre-wrap text-[15px] leading-[1.85] text-[var(--text-primary)]"
                                  >
                                    {diff.before || "—"}
                                  </p>
                                </div>
                                <div className="bg-[#ECFDF5]/60 p-3.5">
                                  <p className="text-[11px] font-semibold text-[#065F46]">
                                    After (Proposed)
                                  </p>
                                  <p
                                    lang="my"
                                    className="mt-1.5 whitespace-pre-wrap text-[15px] leading-[1.85] text-[var(--text-primary)]"
                                  >
                                    {diff.after || "—"}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Review Actions */}
                      <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-end sm:justify-between">
                        {rev.status === "pending" ? (
                          <div className="flex-1">
                            <label
                              htmlFor={`reviewer-note-${rev.id}`}
                              className="block text-xs font-medium text-[var(--text-secondary)]"
                            >
                              Reviewer Note (optional)
                            </label>
                            <input
                              id={`reviewer-note-${rev.id}`}
                              type="text"
                              value={reviewerNotes[rev.id] ?? rev.reviewerNote}
                              onChange={(e) =>
                                setReviewerNotes((prev) => ({
                                  ...prev,
                                  [rev.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note for history..."
                              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                            />
                          </div>
                        ) : (
                          <div className="text-xs text-[var(--text-muted)]">
                            {rev.prBranch && (
                              <p className="font-mono">
                                Branch: {rev.prBranch}
                              </p>
                            )}
                            {rev.reviewerNote && (
                              <p className="mt-0.5 text-[var(--text-secondary)]">
                                Reviewer note: {rev.reviewerNote}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {rev.status === "pending" && (
                            <>
                              <button
                                type="button"
                                disabled={
                                  isBusy || session.authMode !== "github"
                                }
                                onClick={() => void handleCreateGitHubPr(rev)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <GitPullRequest className="h-3.5 w-3.5" />
                                )}
                                <span>Create GitHub Pull Request</span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleRejectRevision(rev)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[#DC2626]/40 hover:text-[#DC2626] disabled:opacity-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}

                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteRevision(rev)}
                                className="inline-flex min-h-[36px] items-center rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRevId(null)}
                                className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteRevId(rev.id)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:border-[#DC2626]/40 hover:text-[#DC2626] disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Section C: Gemini Burmese Transcription Correction Dataset */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
              Gemini Burmese Transcription Correction Log
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              Automatically captures every verified before/after Burmese edit
              from Sayadaw &amp; yogis (with zero emails or personal IDs) so you
              can feed the glossary and examples directly into Gemini when
              transcribing new talks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={allCorrectionEntries.length === 0}
              onClick={() => void handleCopyGeminiPrompt()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {copiedGeminiPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied Gemini Prompt</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Gemini Prompt</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={allCorrectionEntries.length === 0}
              onClick={handleDownloadGeminiMarkdown}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>Download .md Guide</span>
            </button>

            <button
              type="button"
              disabled={allCorrectionEntries.length === 0}
              onClick={handleDownloadGeminiJsonl}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>Download .jsonl</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics & Repo Paths */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-4 py-3">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              Captured Segment Corrections
            </p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--text-primary)]">
              {allCorrectionEntries.length}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-4 py-3">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              Unique Burmese / Pāli Mistake Pairs
            </p>
            <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--text-primary)]">
              {recurringMistakes.length}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-4 py-3">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              Auto-Updated GitHub Files (on PR)
            </p>
            <p className="mt-1 truncate font-mono text-[11px] text-[var(--text-secondary)]">
              {GEMINI_CORRECTIONS_GUIDE_PATH}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
              {GEMINI_CORRECTIONS_JSONL_PATH}
            </p>
          </div>
        </div>

        {/* Top Recurring Burmese / Pali Mistakes Preview Table */}
        <div className="mt-4">
          {recurringMistakes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
              No Burmese correction pairs captured yet. As soon as Sayadaw or
              yogis submit edits via <span className="font-mono">/proofread</span>
              , recurring misheard Burmese/Pāli words will appear here ready for
              Gemini.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 text-[11px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-3.5 py-2.5">
                      Avoid (AI Misheard / Misspelled)
                    </th>
                    <th className="px-3.5 py-2.5">
                      Use Instead (Sayadaw Verified)
                    </th>
                    <th className="px-3.5 py-2.5 text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {recurringMistakes.slice(0, 12).map((pattern) => (
                    <tr
                      key={`${pattern.misheard}=>${pattern.corrected}`}
                      className="bg-[var(--bg-canvas)]"
                    >
                      <td
                        lang="my"
                        className="px-3.5 py-2.5 leading-[1.8] text-[#991B1B]"
                      >
                        {pattern.misheard}
                      </td>
                      <td
                        lang="my"
                        className="px-3.5 py-2.5 font-medium leading-[1.8] text-[#065F46]"
                      >
                        {pattern.corrected}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {pattern.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {recurringMistakes.length > 12 && (
                <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 px-3.5 py-2 text-[11px] text-[var(--text-muted)]">
                  Showing top 12 of {recurringMistakes.length} unique mistake
                  patterns. Download the <span className="font-mono">.md</span>{" "}
                  or <span className="font-mono">.jsonl</span> file for the full
                  list.
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
