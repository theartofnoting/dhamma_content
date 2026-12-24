import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Headphones,
  Highlighter,
  Loader2,
  LogOut,
  Pause,
  PencilLine,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  Undo2,
  Volume2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord, LoadedTranscripts } from "../data/lectures";
import { fetchDiscourseTranscripts } from "../services/catalogClient";
import {
  auth,
  formatFirebaseAuthError,
  isFirebaseConfigured,
  signInWithGooglePopup,
  signOutFirebase,
  testFirebaseConnection,
} from "../services/firebaseClient";
import {
  listActiveBurmesePatchesForFile,
  setBurmeseLivePatchActive,
  submitBurmeseLivePatch,
  submitBurmeseRevision,
  verifyEditorAuthorization,
  type EditorAccessResult,
} from "../services/proofreadStore";
import {
  buildGoogleDriveFallbackOpenUrl,
  buildGoogleDrivePreviewEmbedUrl,
  resolveAudioCrossOrigin,
} from "../shared/audioCors";
import { extractMinimalPhraseChange } from "../shared/burmeseCorrectionLog";
import {
  applyBurmeseLivePatches,
  extractContextSnippet,
  MAX_PATCH_WRONG_LENGTH,
  parseBurmeseEditableDocument,
  serializeBurmeseEditableDocument,
  type BurmeseErrorType,
  type BurmeseLivePatchRecord,
  type EditableBurmeseDocument,
} from "../shared/burmeseProofread";
import {
  formatDiscourseNumberLabel,
  isDatedTeacherNumber,
} from "../shared/catalog";
import type { GitHubRepoTarget } from "../types/archive";
import { getDiscourseDisplayTitle } from "./ArchiveView";
import {
  HighlightFixBar,
  type ActiveHighlightSelection,
} from "./proofread/HighlightFixBar";
import { ProofreadAuthGate } from "./proofread/ProofreadAuthGate";
import {
  formatDuration,
  PROOFREAD_COPY,
  type ProofreadUiLocale,
} from "./proofread/proofreadCopy";
import { useBurmeseAudioPlayer } from "./proofread/useBurmeseAudioPlayer";

interface BurmeseProofreadPageProps {
  allDiscourses: DiscourseRecord[];
  allPracticeGuides: DiscourseRecord[];
  initialCollection?: "discourses" | "practice";
  initialSlug?: string | null;
  repoTarget: GitHubRepoTarget;
  defaultLocale?: SiteLocale;
  onExit: () => void;
}

export function BurmeseProofreadPage({
  allDiscourses,
  allPracticeGuides,
  initialCollection = "discourses",
  initialSlug = null,
  repoTarget,
  defaultLocale = "my",
  onExit,
}: BurmeseProofreadPageProps) {
  const [uiLang, setUiLang] = useState<ProofreadUiLocale>(
    defaultLocale === "vi" || defaultLocale === "en" ? defaultLocale : "my"
  );
  const t = PROOFREAD_COPY[uiLang];

  // Auth & Strict Allowlist State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [accessState, setAccessState] = useState<EditorAccessResult | null>(
    null
  );
  const [isVerifyingAccess, setIsVerifyingAccess] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [deniedInfo, setDeniedInfo] = useState<{
    email: string;
    reason?: "unverified_email" | "not_allowlisted" | "inactive";
  } | null>(null);

  // Item Selection
  const [collectionTab, setCollectionTab] = useState<"discourses" | "practice">(
    initialCollection
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string>("");

  // Loaded Transcripts & Live Patched Document
  const [loadedTranscripts, setLoadedTranscripts] =
    useState<LoadedTranscripts | null>(null);
  const [editableDoc, setEditableDoc] =
    useState<EditableBurmeseDocument | null>(null);
  const [currentRawBurm, setCurrentRawBurm] = useState<string>("");
  const [activePatches, setActivePatches] = useState<BurmeseLivePatchRecord[]>(
    []
  );
  const [isLoadingItem, setIsLoadingItem] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showReference, setShowReference] = useState(false);

  // Highlight-to-Fix State (ADR-009)
  const [activeSelection, setActiveSelection] =
    useState<ActiveHighlightSelection | null>(null);
  const [editingWholeSegIndex, setEditingWholeSegIndex] = useState<
    number | null
  >(null);
  const [wholeSegDraft, setWholeSegDraft] = useState("");
  const [isSavingFix, setIsSavingFix] = useState(false);
  const [undoingPatchId, setUndoingPatchId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // Listen to Firebase auth & enforce Strict Allowlist (auto sign-out unauthorized accounts)
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      setAuthError(
        "Firebase Authentication is not configured in this environment. Add firebase-applet-config.json or VITE_FIREBASE_* environment variables to enable Burmese proofreading."
      );
      return;
    }
    void testFirebaseConnection();
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setAuthReady(true);

      if (!user) {
        setFirebaseUser(null);
        setAccessState(null);
        setIsVerifyingAccess(false);
        return;
      }

      setIsVerifyingAccess(true);
      setAuthError(null);
      try {
        const result = await verifyEditorAuthorization(user);
        if (!active) return;

        if (!result.authorized) {
          setDeniedInfo({ email: result.email, reason: result.reason });
          setFirebaseUser(null);
          setAccessState(null);
          await signOutFirebase();
          return;
        }

        setDeniedInfo(null);
        setFirebaseUser(user);
        setAccessState(result);
      } catch (err) {
        if (!active) return;
        setAuthError(
          err instanceof Error
            ? err.message
            : "Unable to verify editor access."
        );
        await signOutFirebase();
      } finally {
        if (active) setIsVerifyingAccess(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const burmeseDiscourses = useMemo(
    () => allDiscourses.filter((d) => Boolean(d.textFiles.burm)),
    [allDiscourses]
  );

  const burmesePractice = useMemo(
    () => allPracticeGuides.filter((d) => Boolean(d.textFiles.burm)),
    [allPracticeGuides]
  );

  // Auto-select initial item from URL query or first available Burmese record
  useEffect(() => {
    const pool =
      collectionTab === "practice" ? burmesePractice : burmeseDiscourses;
    if (pool.length === 0) return;

    if (initialSlug && !selectedItemId) {
      const targetLower = initialSlug.toLowerCase();
      const matchedInPool = pool.find(
        (item) =>
          item.urlSlug.toLowerCase() === targetLower ||
          item.id.toLowerCase() === targetLower
      );
      if (matchedInPool) {
        setSelectedItemId(matchedInPool.id);
        return;
      }
      const otherPool =
        collectionTab === "practice" ? burmeseDiscourses : burmesePractice;
      const matchedInOther = otherPool.find(
        (item) =>
          item.urlSlug.toLowerCase() === targetLower ||
          item.id.toLowerCase() === targetLower
      );
      if (matchedInOther) {
        setCollectionTab(
          matchedInOther.collection === "practice" ? "practice" : "discourses"
        );
        setSelectedItemId(matchedInOther.id);
        return;
      }
    }

    if (!pool.some((item) => item.id === selectedItemId)) {
      setSelectedItemId(pool[0].id);
    }
  }, [
    burmeseDiscourses,
    burmesePractice,
    collectionTab,
    initialSlug,
    selectedItemId,
  ]);

  const filteredPool = useMemo(() => {
    const pool =
      collectionTab === "practice" ? burmesePractice : burmeseDiscourses;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter((item) => {
      const haystack = [
        item.number,
        item.slugTitle,
        item.lineage,
        item.sayadaw,
        item.customTitle?.my,
        item.customTitle?.vi,
        item.customTitle?.en,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [burmeseDiscourses, burmesePractice, collectionTab, searchQuery]);

  const selectedItem = useMemo(() => {
    const pool =
      collectionTab === "practice" ? burmesePractice : burmeseDiscourses;
    return pool.find((item) => item.id === selectedItemId) ?? pool[0] ?? null;
  }, [burmeseDiscourses, burmesePractice, collectionTab, selectedItemId]);

  const audio = useBurmeseAudioPlayer({
    selectedItem,
    repoTarget,
    editableDoc,
    unavailableMessage: t.audioUnavailable,
  });
  const { resetAudio } = audio;

  const reloadCurrentTranscript = useCallback(
    async (item: DiscourseRecord) => {
      const burmPath = item.textFiles.burm?.path;
      const [tr, patches] = await Promise.all([
        fetchDiscourseTranscripts(item, repoTarget, undefined, true),
        burmPath
          ? listActiveBurmesePatchesForFile(burmPath, true)
          : Promise.resolve([] as BurmeseLivePatchRecord[]),
      ]);
      setLoadedTranscripts(tr);
      const burmRaw = tr.raw.burm ?? "";
      setCurrentRawBurm(burmRaw);
      setEditableDoc(parseBurmeseEditableDocument(burmRaw));
      setActivePatches(patches);
    },
    [repoTarget]
  );

  // Load selected item's transcripts & active live patches whenever authorized and item changes
  useEffect(() => {
    if (!accessState?.authorized || !selectedItem) return;
    let cancelled = false;

    setIsLoadingItem(true);
    setLoadError(null);
    setStatusBanner(null);
    setActiveSelection(null);
    setEditingWholeSegIndex(null);
    resetAudio();

    reloadCurrentTranscript(selectedItem)
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Unable to load Burmese transcript."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingItem(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessState?.authorized, reloadCurrentTranscript, resetAudio, selectedItem]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setDeniedInfo(null);
    setIsVerifyingAccess(true);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setIsVerifyingAccess(false);
      const raw = err instanceof Error ? err.message : String(err ?? "");
      if (!raw.includes("popup-closed-by-user")) {
        setAuthError(formatFirebaseAuthError(err));
      }
    }
  };

  const itemDisplayTitle = selectedItem
    ? getDiscourseDisplayTitle(
        selectedItem,
        loadedTranscripts ?? undefined,
        uiLang
      ).primary
    : "";

  const patchedSegmentSet = useMemo(
    () => new Set(activePatches.map((p) => p.segmentIndex)),
    [activePatches]
  );

  /**
   * Captures the user's highlighted Burmese word/phrase inside the title or a paragraph.
   */
  const handleCaptureSelection = (
    segmentIndex: number,
    timestamp: string,
    fullText: string
  ) => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const rawPicked = sel.toString().replace(/\s+/g, " ").trim();
    if (!rawPicked || rawPicked.length > MAX_PATCH_WRONG_LENGTH) return;
    if (!fullText.includes(rawPicked)) return;

    setEditingWholeSegIndex(null);
    setStatusBanner(null);
    setActiveSelection({
      segmentIndex,
      timestamp,
      wrongText: rawPicked,
      contextSnippet: extractContextSnippet(fullText, rawPicked),
    });
  };

  /**
   * Publishes a highlight-to-fix patch LIVE immediately (zero PR review required).
   */
  const handleApplyHighlightPatch = async (payload: {
    rightText: string;
    errorType: BurmeseErrorType;
    note: string;
  }) => {
    if (!selectedItem || !activeSelection) return;
    const burmPath = selectedItem.textFiles.burm?.path;
    if (!burmPath) return;

    setIsSavingFix(true);
    setStatusBanner(null);
    try {
      const created = await submitBurmeseLivePatch({
        collection: selectedItem.collection,
        itemId: selectedItem.id,
        urlSlug: selectedItem.urlSlug,
        itemTitle: itemDisplayTitle || selectedItem.urlSlug,
        targetFilePath: burmPath,
        segmentIndex: activeSelection.segmentIndex,
        timestamp: activeSelection.timestamp,
        wrongText: activeSelection.wrongText,
        rightText: payload.rightText,
        contextSnippet: activeSelection.contextSnippet,
        errorType: payload.errorType,
        note: payload.note,
      });

      const nextRaw = applyBurmeseLivePatches(currentRawBurm, [created]);
      setCurrentRawBurm(nextRaw);
      setEditableDoc(parseBurmeseEditableDocument(nextRaw));
      setActivePatches((prev) => [...prev, created]);
      setActiveSelection(null);
      window.getSelection()?.removeAllRanges();
      setStatusBanner({ kind: "success", text: t.liveSuccessBanner });
    } catch (err) {
      setStatusBanner({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to publish Burmese fix right now.",
      });
    } finally {
      setIsSavingFix(false);
    }
  };

  /**
   * Secondary fallback: saves a full-paragraph edit live immediately if the
   * changed span fits inside a live patch (<= 400 chars), or falls back to
   * burmese_revisions for unusually massive rewrites.
   */
  const handleApplyWholeSegmentEdit = async (
    segIndex: number,
    timestamp: string,
    originalText: string
  ) => {
    if (!selectedItem || !editableDoc) return;
    const burmPath = selectedItem.textFiles.burm?.path;
    if (!burmPath) return;
    const nextText = wholeSegDraft.trim();
    if (!nextText || nextText === originalText.trim()) {
      setEditingWholeSegIndex(null);
      return;
    }

    setIsSavingFix(true);
    setStatusBanner(null);
    try {
      const minimal = extractMinimalPhraseChange(originalText, nextText);
      const wrongCandidate =
        minimal && minimal.misheard.length <= MAX_PATCH_WRONG_LENGTH
          ? minimal.misheard
          : originalText.trim();
      const rightCandidate =
        minimal && minimal.misheard.length <= MAX_PATCH_WRONG_LENGTH
          ? minimal.corrected
          : nextText;

      if (
        wrongCandidate.length <= MAX_PATCH_WRONG_LENGTH &&
        rightCandidate.length <= 600
      ) {
        const created = await submitBurmeseLivePatch({
          collection: selectedItem.collection,
          itemId: selectedItem.id,
          urlSlug: selectedItem.urlSlug,
          itemTitle: itemDisplayTitle || selectedItem.urlSlug,
          targetFilePath: burmPath,
          segmentIndex: segIndex,
          timestamp,
          wrongText: wrongCandidate,
          rightText: rightCandidate,
          contextSnippet: extractContextSnippet(originalText, wrongCandidate),
          errorType: "missing_phrase",
          note: "",
        });
        const nextRaw = applyBurmeseLivePatches(currentRawBurm, [created]);
        setCurrentRawBurm(nextRaw);
        setEditableDoc(parseBurmeseEditableDocument(nextRaw));
        setActivePatches((prev) => [...prev, created]);
      } else if (firebaseUser && accessState) {
        const updatedDoc: EditableBurmeseDocument = {
          ...editableDoc,
          segments: editableDoc.segments.map((s) =>
            s.index === segIndex ? { ...s, text: nextText } : s
          ),
        };
        const proposedText = serializeBurmeseEditableDocument(updatedDoc);
        await submitBurmeseRevision({
          collection: selectedItem.collection,
          itemId: selectedItem.id,
          urlSlug: selectedItem.urlSlug,
          itemTitle: itemDisplayTitle || selectedItem.urlSlug,
          targetFilePath: burmPath,
          originalText: currentRawBurm,
          proposedText,
          changedSegmentCount: 1,
          proofreaderNote: "Long paragraph rewrite",
          authorUid: firebaseUser.uid,
          authorEmail: accessState.email,
          authorName: accessState.displayName,
        });
        setCurrentRawBurm(proposedText);
        setEditableDoc(parseBurmeseEditableDocument(proposedText));
      }

      setEditingWholeSegIndex(null);
      setStatusBanner({ kind: "success", text: t.liveSuccessBanner });
    } catch (err) {
      setStatusBanner({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to save paragraph correction.",
      });
    } finally {
      setIsSavingFix(false);
    }
  };

  /**
   * 1-click Undo for any live patch on the current talk.
   */
  const handleUndoLivePatch = async (patch: BurmeseLivePatchRecord) => {
    if (!selectedItem) return;
    setUndoingPatchId(patch.id);
    setStatusBanner(null);
    try {
      await setBurmeseLivePatchActive(patch.id, false, patch.targetFilePath);
      await reloadCurrentTranscript(selectedItem);
      setStatusBanner({ kind: "success", text: t.livePatchUndone });
    } catch (err) {
      setStatusBanner({
        kind: "error",
        text:
          err instanceof Error ? err.message : "Unable to undo live patch.",
      });
    } finally {
      setUndoingPatchId(null);
    }
  };

  const getReferenceTextForSegment = (segIndex: number): string => {
    if (!loadedTranscripts) return "";
    const row = loadedTranscripts.rows[segIndex];
    if (!row) return "";
    if (uiLang === "vi") {
      return row.viet?.text || row.eng?.text || "";
    }
    return row.eng?.text || row.viet?.text || "";
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Clean top bar aligned to the unified 1240px frame */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.backToLibrary}</span>
            </button>
            <div className="min-w-0">
              <p className="truncate font-serif text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                {t.pageTitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* UI language switcher (Burmese default) */}
            <div
              role="group"
              aria-label="Proofread UI language"
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs"
            >
              {(["my", "vi", "en"] as ProofreadUiLocale[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setUiLang(code)}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    uiLang === code
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {code === "my" ? "မြန်မာ" : code === "vi" ? "VI" : "EN"}
                </button>
              ))}
            </div>

            {accessState?.authorized && (
              <button
                type="button"
                onClick={() => void signOutFirebase()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.signOut}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-8 sm:py-10">
        {!authReady || isVerifyingAccess || !accessState?.authorized ? (
          <ProofreadAuthGate
            t={t}
            isChecking={!authReady || isVerifyingAccess}
            deniedInfo={deniedInfo}
            authError={authError}
            onGoogleSignIn={() => void handleGoogleSignIn()}
          />
        ) : (
          /* Authorized Highlight-to-Fix Workspace (70/30 Unified 1240px Sanctuary) */
          <div className="space-y-6">
            {/* Compact Editor Context + Item Selector Bar */}
            <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <div className="flex flex-wrap items-center gap-2">
                  <span>{t.signedInAs}:</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {accessState.displayName}
                  </span>
                </div>
                <span>{t.scopeNotice}</span>
              </div>

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setCollectionTab("discourses")}
                      className={`min-h-[36px] rounded-md px-3.5 py-1.5 font-medium transition-colors ${
                        collectionTab === "discourses"
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t.tabDiscourses} ({burmeseDiscourses.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCollectionTab("practice")}
                      className={`min-h-[36px] rounded-md px-3.5 py-1.5 font-medium transition-colors ${
                        collectionTab === "practice"
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t.tabPractice} ({burmesePractice.length})
                    </button>
                  </div>

                  <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-1 items-center gap-2 lg:max-w-md lg:justify-end">
                  <select
                    aria-label="Select Burmese item to proofread"
                    value={selectedItem?.id ?? ""}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {filteredPool.map((item) => {
                      const label =
                        item.customTitle?.my ||
                        item.customTitle?.vi ||
                        item.customTitle?.en ||
                        `${item.number && !isDatedTeacherNumber(item.number) ? `${item.number}. ` : ""}${item.slugTitle}`;
                      return (
                        <option key={item.id} value={item.id}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>

            {!selectedItem ? (
              <p className="py-12 text-center text-sm text-[var(--text-secondary)]">
                {t.noItems}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-10">
                {/* LEFT 70%: Clean Book-Like Burmese Prose with Highlight-to-Fix */}
                <div className="min-w-0 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--text-muted)]">
                        {selectedItem.lineage}
                        {selectedItem.sayadaw &&
                        selectedItem.sayadaw !== "Unknown"
                          ? ` · ${selectedItem.sayadaw}`
                          : ""}
                        {selectedItem.number
                          ? ` · ${isDatedTeacherNumber(selectedItem.number) ? formatDiscourseNumberLabel(selectedItem.number) : `No. ${selectedItem.number}`}`
                          : ""}
                      </p>
                      <h1 className="mt-1 font-serif text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
                        {itemDisplayTitle}
                      </h1>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowReference((prev) => !prev)}
                      className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                    >
                      {showReference ? t.hideReference : t.showReference}
                    </button>
                  </div>

                  {/* Serene Highlight-to-Fix Guidance Strip */}
                  <div className="flex items-start gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/35 px-4 py-3">
                    <Highlighter
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {t.highlightBannerTitle}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {t.highlightBannerBody}
                      </p>
                    </div>
                  </div>

                  {statusBanner && (
                    <div
                      role="status"
                      className={`rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                        statusBanner.kind === "success"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-red-200 bg-red-50 text-red-700"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {statusBanner.kind === "success" && (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>{statusBanner.text}</span>
                      </div>
                    </div>
                  )}

                  {isLoadingItem ? (
                    <div className="flex items-center gap-3 py-12 text-sm text-[var(--text-secondary)]">
                      <Loader2
                        className="h-5 w-5 animate-spin text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>{t.loadingText}</span>
                    </div>
                  ) : loadError ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                      {loadError}
                    </div>
                  ) : editableDoc ? (
                    <div className="space-y-4">
                      {/* Selectable Burmese Title */}
                      {editableDoc.title && (
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 p-4">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-[var(--text-muted)]">
                              {t.titleLabel}
                            </span>
                            {patchedSegmentSet.has(-1) && (
                              <span className="text-[11px] font-medium text-[#065F46]">
                                {t.editedMarker}
                              </span>
                            )}
                          </div>
                          <p
                            lang="my"
                            onMouseUp={() =>
                              handleCaptureSelection(-1, "", editableDoc.title)
                            }
                            onTouchEnd={() =>
                              handleCaptureSelection(-1, "", editableDoc.title)
                            }
                            className="cursor-text select-text font-serif text-lg font-medium leading-[1.9] text-[var(--text-primary)] selection:bg-[var(--accent-soft)] selection:text-[var(--accent)]"
                          >
                            {editableDoc.title}
                          </p>
                          {activeSelection?.segmentIndex === -1 && (
                            <HighlightFixBar
                              selection={activeSelection}
                              copy={t}
                              isSaving={isSavingFix}
                              onSubmit={handleApplyHighlightPatch}
                              onCancel={() => setActiveSelection(null)}
                            />
                          )}
                        </div>
                      )}

                      {/* Clean Selectable Burmese Paragraphs synced with Burmese audio */}
                      <div className="space-y-3.5">
                        {editableDoc.segments.map((seg) => {
                          const isCurrentAudioSeg =
                            audio.activePlayingSegmentIndex === seg.index;
                          const hasLivePatch = patchedSegmentSet.has(seg.index);
                          const isSelectingHere =
                            activeSelection?.segmentIndex === seg.index;
                          const isEditingWhole =
                            editingWholeSegIndex === seg.index;
                          const refText = showReference
                            ? getReferenceTextForSegment(seg.index)
                            : "";

                          return (
                            <div
                              key={seg.id}
                              className={`rounded-xl border p-4 transition-colors ${
                                isCurrentAudioSeg
                                  ? "border-[var(--accent)] bg-[var(--accent-soft)]/25"
                                  : isSelectingHere
                                    ? "border-[var(--accent-border)] bg-[var(--bg-canvas)]"
                                    : hasLivePatch
                                      ? "border-emerald-200/80 bg-[var(--bg-canvas)]"
                                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                              }`}
                            >
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[96px_minmax(0,1fr)] sm:items-start">
                                {/* Timestamp + Listen trigger + Secondary whole-segment button */}
                                <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-2">
                                  <button
                                    type="button"
                                    disabled={!audio.activeAudioSrc}
                                    onClick={() =>
                                      audio.handlePlayFromTimestamp(seg.seconds)
                                    }
                                    title={t.playFromHere}
                                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                                      !audio.activeAudioSrc
                                        ? "cursor-default border-[var(--border-subtle)] text-[var(--text-muted)]"
                                        : isCurrentAudioSeg
                                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                                    }`}
                                  >
                                    {audio.activeAudioSrc ? (
                                      <Play
                                        className="h-3 w-3 shrink-0"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Clock
                                        className="h-3 w-3 shrink-0"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>
                                      {seg.timestamp || `#${seg.index + 1}`}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-2 text-[11px] sm:flex-col sm:items-start sm:gap-1">
                                    {isCurrentAudioSeg && (
                                      <span className="font-medium text-[var(--accent)]">
                                        {t.playingNow}
                                      </span>
                                    )}
                                    {hasLivePatch && (
                                      <span className="font-medium text-[#065F46]">
                                        {t.editedMarker}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isEditingWhole) {
                                          setEditingWholeSegIndex(null);
                                        } else {
                                          setActiveSelection(null);
                                          setEditingWholeSegIndex(seg.index);
                                          setWholeSegDraft(seg.text);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent)]"
                                    >
                                      <PencilLine
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {isEditingWhole
                                          ? t.closeWholeSegment
                                          : t.editWholeSegment}
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                {/* Selectable Burmese Prose (Highlight-to-Fix) */}
                                <div className="min-w-0 space-y-2.5">
                                  {isEditingWhole ? (
                                    <div className="space-y-2.5">
                                      <textarea
                                        lang="my"
                                        rows={Math.max(
                                          3,
                                          Math.min(
                                            9,
                                            Math.ceil(wholeSegDraft.length / 64)
                                          )
                                        )}
                                        value={wholeSegDraft}
                                        onChange={(e) =>
                                          setWholeSegDraft(e.target.value)
                                        }
                                        className="w-full resize-y rounded-lg border border-[var(--accent)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[17px] leading-[1.95] text-[var(--text-primary)] focus:outline-none"
                                      />
                                      <div className="flex items-center justify-end gap-2">
                                        <button
                                          type="button"
                                          disabled={isSavingFix}
                                          onClick={() =>
                                            setEditingWholeSegIndex(null)
                                          }
                                          className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                                        >
                                          {t.cancelFix}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={
                                            isSavingFix ||
                                            wholeSegDraft.trim() ===
                                              seg.text.trim()
                                          }
                                          onClick={() =>
                                            void handleApplyWholeSegmentEdit(
                                              seg.index,
                                              seg.timestamp ?? "",
                                              seg.text
                                            )
                                          }
                                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                                        >
                                          {isSavingFix ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Check className="h-3.5 w-3.5" />
                                          )}
                                          <span>{t.applySegmentFix}</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p
                                      lang="my"
                                      onMouseUp={() =>
                                        handleCaptureSelection(
                                          seg.index,
                                          seg.timestamp ?? "",
                                          seg.text
                                        )
                                      }
                                      onKeyUp={() =>
                                        handleCaptureSelection(
                                          seg.index,
                                          seg.timestamp ?? "",
                                          seg.text
                                        )
                                      }
                                      onTouchEnd={() =>
                                        handleCaptureSelection(
                                          seg.index,
                                          seg.timestamp ?? "",
                                          seg.text
                                        )
                                      }
                                      className="cursor-text select-text text-[17.5px] leading-[2.0] text-[var(--text-primary)] selection:bg-[var(--accent-soft)] selection:text-[var(--accent)]"
                                    >
                                      {seg.text}
                                    </p>
                                  )}

                                  {isSelectingHere && activeSelection && (
                                    <HighlightFixBar
                                      selection={activeSelection}
                                      copy={t}
                                      isSaving={isSavingFix}
                                      onSubmit={handleApplyHighlightPatch}
                                      onCancel={() => setActiveSelection(null)}
                                    />
                                  )}

                                  {showReference && refText && (
                                    <div className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                                      <span className="mr-1.5 font-medium text-[var(--text-muted)]">
                                        {t.referenceLabel}:
                                      </span>
                                      {refText}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* RIGHT 340px STICKY RAIL: Burmese Audio Player + Live Fixes History (with 1-click Undo) */}
                <aside className="space-y-5 lg:sticky lg:top-24">
                  {/* 1. Integrated Burmese Audio Double-Check Player */}
                  <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <Headphones
                        className="h-4 w-4 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <h2>{t.audioHeading}</h2>
                    </div>

                    {audio.activeAudioSrc ? (
                      buildGoogleDrivePreviewEmbedUrl(audio.activeAudioSrc) ? (
                        <div className="mt-4 space-y-3">
                          <iframe
                            key={buildGoogleDrivePreviewEmbedUrl(audio.activeAudioSrc)!}
                            src={buildGoogleDrivePreviewEmbedUrl(audio.activeAudioSrc)!}
                            title={t.audioHeading}
                            allow="autoplay; encrypted-media"
                            className="h-[96px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                          />
                          {buildGoogleDriveFallbackOpenUrl(audio.activeAudioSrc) && (
                            <div className="flex items-center justify-end">
                              <a
                                href={
                                  buildGoogleDriveFallbackOpenUrl(
                                    audio.activeAudioSrc
                                  )!
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] underline underline-offset-2 hover:opacity-80"
                              >
                                <span>Google Drive</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            </div>
                          )}
                          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                            {t.audioTip}
                          </p>
                        </div>
                      ) : (
                      <div className="mt-4 space-y-3.5">
                        <audio
                          key={resolveAudioCrossOrigin(audio.activeAudioSrc) ?? "default"}
                          ref={audio.audioRef}
                          src={audio.activeAudioSrc}
                          crossOrigin={resolveAudioCrossOrigin(audio.activeAudioSrc)}
                          preload="metadata"
                          onPlay={audio.audioEventHandlers.onPlay}
                          onPause={audio.audioEventHandlers.onPause}
                          onEnded={audio.audioEventHandlers.onEnded}
                          onLoadedMetadata={(e) =>
                            audio.audioEventHandlers.onLoadedMetadata(
                              e.currentTarget.duration
                            )
                          }
                          onTimeUpdate={(e) =>
                            audio.audioEventHandlers.onTimeUpdate(
                              e.currentTarget.currentTime
                            )
                          }
                          onError={audio.handleAudioError}
                        />

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => audio.handleJumpRelative(-5)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                          >
                            <RotateCcw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>{t.replay5s}</span>
                          </button>

                          <button
                            type="button"
                            onClick={audio.handleTogglePlay}
                            aria-label={
                              audio.isPlaying ? "Pause audio" : "Play audio"
                            }
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white transition-colors hover:bg-[var(--accent-hover)]"
                          >
                            {audio.isPlaying ? (
                              <Pause className="h-5 w-5" aria-hidden="true" />
                            ) : (
                              <Play
                                className="ml-0.5 h-5 w-5"
                                aria-hidden="true"
                              />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => audio.handleJumpRelative(5)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                          >
                            <span>{t.forward5s}</span>
                            <RotateCw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <div className="space-y-1">
                          <input
                            type="range"
                            min={0}
                            max={audio.duration || 100}
                            step={0.5}
                            value={Math.min(
                              audio.currentTime,
                              audio.duration || 100
                            )}
                            onChange={(e) =>
                              audio.handleSeek(Number(e.target.value))
                            }
                            aria-label="Audio timeline"
                            className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
                          />
                          <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                            <span>{formatDuration(audio.currentTime)}</span>
                            <span>
                              {audio.duration
                                ? formatDuration(audio.duration)
                                : "--:--"}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                            <Volume2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {t.speedLabel}
                          </span>
                          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs">
                            {[0.75, 1, 1.25].map((speed) => (
                              <button
                                key={speed}
                                type="button"
                                onClick={() => audio.setPlaybackRate(speed)}
                                className={`rounded-md px-2.5 py-1 font-mono tabular-nums transition-colors ${
                                  audio.playbackRate === speed
                                    ? "bg-[var(--accent)] text-white"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                }`}
                              >
                                {speed}x
                              </button>
                            ))}
                          </div>
                        </div>

                        {audio.audioError && (
                          <div className="space-y-1 text-xs text-amber-700">
                            <p>{audio.audioError}</p>
                            {buildGoogleDriveFallbackOpenUrl(audio.activeAudioSrc) && (
                              <a
                                href={
                                  buildGoogleDriveFallbackOpenUrl(
                                    audio.activeAudioSrc
                                  )!
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:opacity-80"
                              >
                                <span>Google Drive</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        )}
                        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                          {t.audioTip}
                        </p>
                      </div>
                      )
                    ) : (
                      <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                        {t.audioUnavailable}
                      </p>
                    )}
                  </section>

                  {/* 2. Live Fixes Applied on This Talk (with 1-Click Undo) */}
                  <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {t.livePatchesHeading}
                      </h2>
                      <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {activePatches.length}
                      </span>
                    </div>

                    {activePatches.length === 0 ? (
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                        {t.livePatchesEmpty}
                      </p>
                    ) : (
                      <ul className="divide-y divide-[var(--border-subtle)]">
                        {[...activePatches].reverse().map((patch) => (
                          <li
                            key={patch.id}
                            className="space-y-1.5 py-2.5 first:pt-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                              <span className="font-mono">
                                {patch.timestamp
                                  ? `[${patch.timestamp}]`
                                  : patch.segmentIndex === -1
                                    ? t.titleLabel
                                    : `#${patch.segmentIndex + 1}`}
                              </span>
                              <button
                                type="button"
                                disabled={undoingPatchId === patch.id}
                                onClick={() => void handleUndoLivePatch(patch)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[#DC2626] disabled:opacity-50"
                              >
                                {undoingPatchId === patch.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Undo2 className="h-3 w-3" aria-hidden="true" />
                                )}
                                <span>{t.undoLivePatch}</span>
                              </button>
                            </div>
                            <p lang="my" className="text-xs leading-[1.8]">
                              <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[#991B1B] line-through">
                                {patch.wrongText}
                              </span>
                              <span className="mx-1.5 text-[var(--text-muted)]">
                                →
                              </span>
                              <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-medium text-[#065F46]">
                                {patch.rightText}
                              </span>
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </aside>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
