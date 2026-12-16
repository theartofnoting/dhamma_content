import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Layers,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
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
  deleteBurmeseRevision,
  listAllBurmeseLivePatches,
  listAllBurmeseRevisions,
  listAuthorizedProofreaders,
  markRevisionPrCreated,
  markRevisionRejected,
  setBurmeseLivePatchActive,
  type AuthorizedProofreaderRecord,
  type BurmeseRevisionRecord,
  type BurmeseRevisionStatus,
} from "../../services/proofreadStore";
import {
  buildBurmeseCorrectionEntries,
  consolidateRevisionsForBatchPr,
} from "../../shared/burmeseCorrectionLog";
import {
  isOwnerEmail,
  type BurmeseLivePatchRecord,
} from "../../shared/burmeseProofread";
import type { AdminSession } from "../../types/archive";
import { GeminiCorrectionDatasetCard } from "./proofread/GeminiCorrectionDatasetCard";
import { ProofreaderAllowlistSection } from "./proofread/ProofreaderAllowlistSection";
import { RevisionProposalCard } from "./proofread/RevisionProposalCard";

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
  const [livePatches, setLivePatches] = useState<BurmeseLivePatchRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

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

  // Batch PR state
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [includeGeminiTrainingFiles, setIncludeGeminiTrainingFiles] =
    useState(true);
  const [isCreatingBatchPr, setIsCreatingBatchPr] = useState(false);

  const isOwnerSignedIn = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      isOwnerEmail(firebaseUser.email)
  );
  const hasGitHubToken = Boolean(session.token);

  const loadOwnerData = useCallback(async () => {
    setIsLoadingData(true);
    setDataError(null);
    try {
      const [editorsList, revisionsList, patchesList] = await Promise.all([
        listAuthorizedProofreaders(),
        listAllBurmeseRevisions(),
        listAllBurmeseLivePatches().catch(() => [] as BurmeseLivePatchRecord[]),
      ]);
      setProofreaders(editorsList);
      setRevisions(revisionsList);
      setLivePatches(patchesList);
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
          `Signed out "${attempted}". Only the archive owner account can manage Burmese proofreaders and live patches.`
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
          `Signed out "${user.email ?? "unknown account"}". Please sign in with the archive owner Google account.`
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

  const handleCreateGitHubPr = async (rev: BurmeseRevisionRecord) => {
    if (!session.token) {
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
    if (!session.token) {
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
            Burmese Proofreading Queue &amp; Editor Allowlist
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            Sign in with your archive owner Google account to authorize specific
            Sayadaw / proofreader Gmail addresses, inspect instant live Burmese
            patches, and export Gemini ASR correction datasets.
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/50 px-4 py-3 text-xs leading-relaxed text-rose-200"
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
              className="cta-gradient inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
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
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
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
      <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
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
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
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
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <span>Open /proofread</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={isLoadingData}
            onClick={() => void loadOwnerData()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingData ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOwnerFirebaseSignOut()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:border-rose-400/50 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out Google</span>
          </button>
        </div>
      </section>

      {dataError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{dataError}</span>
        </div>
      )}

      {/* Section A: Authorized Burmese Proofreaders Allowlist */}
      <ProofreaderAllowlistSection
        proofreaders={proofreaders}
        ownerUid={firebaseUser?.uid ?? ""}
        onProofreadersChange={setProofreaders}
        onNotify={onNotify}
      />

      {/* Section B: Burmese Revision Queue + 1-Click GitHub PR */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-card)] sm:p-6">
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
                      ? "cta-gradient font-semibold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? "opacity-80" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {counts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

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
                  !hasGitHubToken
                }
                onClick={() => void handleCreateCombinedGitHubPr()}
                className="cta-gradient inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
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
            filteredRevisions.map((rev) => (
              <RevisionProposalCard
                key={rev.id}
                revision={rev}
                isExpanded={expandedRevisionId === rev.id}
                isBusy={busyRevisionId === rev.id || isCreatingBatchPr}
                isSelectedForBatch={selectedPendingIds.includes(rev.id)}
                isConfirmingDelete={confirmDeleteRevId === rev.id}
                canCreatePr={hasGitHubToken}
                reviewerNote={reviewerNotes[rev.id] ?? rev.reviewerNote}
                onToggleExpand={() =>
                  setExpandedRevisionId(
                    expandedRevisionId === rev.id ? null : rev.id
                  )
                }
                onToggleSelectForBatch={() =>
                  handleToggleSelectPending(rev.id)
                }
                onReviewerNoteChange={(nextNote) =>
                  setReviewerNotes((prev) => ({
                    ...prev,
                    [rev.id]: nextNote,
                  }))
                }
                onCreatePr={() => void handleCreateGitHubPr(rev)}
                onReject={() => void handleRejectRevision(rev)}
                onRequestDelete={() => setConfirmDeleteRevId(rev.id)}
                onConfirmDelete={() => void handleDeleteRevision(rev)}
                onCancelDelete={() => setConfirmDeleteRevId(null)}
              />
            ))
          )}
        </div>
      </section>

      {/* Section C: Instant Live Highlight Patches Overview (Auto-Live, Zero PR needed) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-2 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
              Instant Auto-Live Burmese Highlight Patches
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Fixes submitted by authorized Sayadaws via highlight-to-fix on{" "}
              <span className="font-mono">/proofread</span> go live immediately
              for public readers (no PR review needed). Toggle active status
              below if you ever need to undo a patch.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
            {livePatches.filter((p) => p.active).length} live /{" "}
            {livePatches.length} total
          </span>
        </div>

        <div className="mt-4 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
          {livePatches.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
              No highlight patches submitted yet. When Sayadaw highlights a word
              in <span className="font-mono">/proofread</span> and clicks Apply
              Now, it goes live instantly and appears here.
            </p>
          ) : (
            livePatches.slice(0, 25).map((patch) => (
              <div
                key={patch.id}
                className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-primary)]">
                      {patch.itemTitle}
                    </span>
                    {patch.timestamp && (
                      <span className="font-mono">[{patch.timestamp}]</span>
                    )}
                    <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">
                      {patch.errorType}
                    </span>
                    <span
                      className={`font-medium ${
                        patch.active
                          ? "text-emerald-300"
                          : "text-[var(--text-muted)] line-through"
                      }`}
                    >
                      {patch.active ? "Live" : "Disabled"}
                    </span>
                  </div>
                  <p lang="my" className="text-sm leading-[1.8]">
                    <span className="rounded border border-rose-400/25 bg-rose-950/50 px-1.5 py-0.5 text-rose-200 line-through">
                      {patch.wrongText}
                    </span>
                    <span className="mx-2 text-[var(--text-muted)]">→</span>
                    <span className="rounded border border-emerald-400/25 bg-emerald-950/50 px-1.5 py-0.5 font-medium text-emerald-200">
                      {patch.rightText}
                    </span>
                  </p>
                  {patch.note && (
                    <p className="text-xs text-[var(--text-muted)]">
                      {patch.note}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const nextActive = !patch.active;
                      await setBurmeseLivePatchActive(
                        patch.id,
                        nextActive,
                        patch.targetFilePath
                      );
                      setLivePatches((prev) =>
                        prev.map((p) =>
                          p.id === patch.id ? { ...p, active: nextActive } : p
                        )
                      );
                      onNotify(
                        "success",
                        nextActive
                          ? "Re-enabled live Burmese patch."
                          : "Disabled live Burmese patch immediately."
                      );
                    } catch (err) {
                      onNotify(
                        "error",
                        err instanceof Error
                          ? err.message
                          : "Unable to toggle live patch."
                      );
                    }
                  }}
                  className="inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
                >
                  {patch.active ? "Disable" : "Re-enable"}
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Section D: Gemini Burmese Transcription Correction Dataset */}
      <GeminiCorrectionDatasetCard
        revisions={revisions}
        livePatches={livePatches}
        onNotify={onNotify}
      />
    </div>
  );
}
