import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Headphones,
  Loader2,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Undo2,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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
  listMyBurmeseRevisions,
  submitBurmeseRevision,
  verifyEditorAuthorization,
  type BurmeseRevisionRecord,
  type EditorAccessResult,
} from "../services/proofreadStore";
import {
  computeEditableDocumentDiffs,
  parseBurmeseEditableDocument,
  serializeBurmeseEditableDocument,
  type EditableBurmeseDocument,
} from "../shared/burmeseProofread";
import type { GitHubRepoTarget } from "../types/archive";
import { getDiscourseDisplayTitle } from "./ArchiveView";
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

  // Loaded Transcripts & Editor Document
  const [loadedTranscripts, setLoadedTranscripts] =
    useState<LoadedTranscripts | null>(null);
  const [editableDoc, setEditableDoc] =
    useState<EditableBurmeseDocument | null>(null);
  const [originalRawBurm, setOriginalRawBurm] = useState<string>("");
  const [isLoadingItem, setIsLoadingItem] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showReference, setShowReference] = useState(false);

  // Submission State
  const [proofreaderNote, setProofreaderNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [myRevisions, setMyRevisions] = useState<BurmeseRevisionRecord[]>([]);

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
        setMyRevisions([]);
        setIsVerifyingAccess(false);
        return;
      }

      setIsVerifyingAccess(true);
      setAuthError(null);
      try {
        const result = await verifyEditorAuthorization(user);
        if (!active) return;

        if (!result.authorized) {
          // STRICT ALLOWLIST ENFORCEMENT: immediately sign out unauthorized users
          setDeniedInfo({ email: result.email, reason: result.reason });
          setFirebaseUser(null);
          setAccessState(null);
          await signOutFirebase();
          return;
        }

        setDeniedInfo(null);
        setFirebaseUser(user);
        setAccessState(result);

        try {
          const mine = await listMyBurmeseRevisions(user.uid);
          if (active) setMyRevisions(mine);
        } catch {
          // Non-blocking history read
        }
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

  // Load selected item's transcripts whenever authorized and item changes
  useEffect(() => {
    if (!accessState?.authorized || !selectedItem) return;
    let cancelled = false;

    setIsLoadingItem(true);
    setLoadError(null);
    setSubmitBanner(null);
    setProofreaderNote("");
    resetAudio();

    fetchDiscourseTranscripts(selectedItem, repoTarget)
      .then((tr) => {
        if (cancelled) return;
        setLoadedTranscripts(tr);
        const burmRaw = tr.raw.burm ?? "";
        setOriginalRawBurm(burmRaw);
        setEditableDoc(parseBurmeseEditableDocument(burmRaw));
      })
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
  }, [accessState?.authorized, repoTarget, resetAudio, selectedItem]);

  const diffs = useMemo(
    () => (editableDoc ? computeEditableDocumentDiffs(editableDoc) : []),
    [editableDoc]
  );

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

  const handleUpdateTitle = (nextTitle: string) => {
    setEditableDoc((prev) => (prev ? { ...prev, title: nextTitle } : prev));
    setSubmitBanner(null);
  };

  const handleUpdateSegment = (segIndex: number, nextText: string) => {
    setEditableDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        segments: prev.segments.map((seg) =>
          seg.index === segIndex ? { ...seg, text: nextText } : seg
        ),
      };
    });
    setSubmitBanner(null);
  };

  const handleRevertSegment = (segIndex: number) => {
    setEditableDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        segments: prev.segments.map((seg) =>
          seg.index === segIndex ? { ...seg, text: seg.originalText } : seg
        ),
      };
    });
  };

  const handleResetAll = () => {
    setEditableDoc(parseBurmeseEditableDocument(originalRawBurm));
    setSubmitBanner(null);
  };

  const handleSubmitCorrections = async () => {
    if (
      !firebaseUser ||
      !accessState?.authorized ||
      !selectedItem ||
      !editableDoc ||
      diffs.length === 0
    ) {
      return;
    }

    const burmPath = selectedItem.textFiles.burm?.path;
    if (!burmPath) {
      setSubmitBanner({
        kind: "error",
        text: "Burmese file path is missing for this item.",
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitBanner(null);

    try {
      const proposedText = serializeBurmeseEditableDocument(editableDoc);
      const { primary } = getDiscourseDisplayTitle(
        selectedItem,
        loadedTranscripts ?? undefined,
        uiLang
      );

      const created = await submitBurmeseRevision({
        collection: selectedItem.collection,
        itemId: selectedItem.id,
        urlSlug: selectedItem.urlSlug,
        itemTitle: primary,
        targetFilePath: burmPath,
        originalText: originalRawBurm || proposedText,
        proposedText,
        changedSegmentCount: diffs.length,
        proofreaderNote,
        authorUid: firebaseUser.uid,
        authorEmail: accessState.email,
        authorName: accessState.displayName,
      });

      setMyRevisions((prev) => [created, ...prev]);
      setProofreaderNote("");
      // Keep current edited state visible as baseline so accidental double-submits cannot happen
      setOriginalRawBurm(proposedText);
      setEditableDoc(parseBurmeseEditableDocument(proposedText));
      setSubmitBanner({ kind: "success", text: t.submitSuccess });
    } catch (err) {
      setSubmitBanner({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to submit corrections. Please check your connection and authorization.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const itemDisplayTitle = selectedItem
    ? getDiscourseDisplayTitle(
        selectedItem,
        loadedTranscripts ?? undefined,
        uiLang
      ).primary
    : "";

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
          /* Authorized Editor Workspace (70/30 Unified 1240px Sanctuary) */
          <div className="space-y-6">
            {/* Compact Editor Context + Item Selector Bar */}
            <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <div className="flex flex-wrap items-center gap-2">
                  <span>{t.signedInAs}:</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {accessState.displayName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{accessState.email}</span>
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
                        `${item.number ? `${item.number}. ` : ""}${item.slugTitle}`;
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
                {/* LEFT 70%: Burmese Paragraph-by-Paragraph Editor */}
                <div className="min-w-0 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--text-muted)]">
                        {selectedItem.lineage}
                        {selectedItem.sayadaw &&
                        selectedItem.sayadaw !== "Unknown"
                          ? ` · ${selectedItem.sayadaw}`
                          : ""}
                        {selectedItem.number
                          ? ` · No. ${selectedItem.number}`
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
                    <div className="space-y-5">
                      {/* Editable Burmese Title */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 p-4">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <label
                            htmlFor="burmese-title-input"
                            className="text-xs font-medium text-[var(--text-secondary)]"
                          >
                            {t.titleLabel}
                          </label>
                          {editableDoc.title.trim() !==
                            editableDoc.originalTitle.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateTitle(editableDoc.originalTitle)
                              }
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                            >
                              <Undo2 className="h-3 w-3" aria-hidden="true" />
                              {t.revertSegment}
                            </button>
                          )}
                        </div>
                        <input
                          id="burmese-title-input"
                          type="text"
                          lang="my"
                          value={editableDoc.title}
                          onChange={(e) => handleUpdateTitle(e.target.value)}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-base font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                          style={{
                            fontFamily: "'Noto Serif Myanmar', serif",
                            lineHeight: 1.8,
                          }}
                        />
                      </div>

                      {/* Paragraph-by-paragraph Burmese rows synced with Burmese audio */}
                      <div className="space-y-4">
                        {editableDoc.segments.map((seg) => {
                          const isEdited =
                            seg.text.trim() !== seg.originalText.trim();
                          const isCurrentAudioSeg =
                            audio.activePlayingSegmentIndex === seg.index;
                          const refText = showReference
                            ? getReferenceTextForSegment(seg.index)
                            : "";
                          const estimatedRows = Math.max(
                            2,
                            Math.min(10, Math.ceil(seg.text.length / 64))
                          );

                          return (
                            <div
                              key={seg.id}
                              className={`rounded-xl border p-4 transition-colors ${
                                isCurrentAudioSeg
                                  ? "border-[var(--accent)] bg-[var(--accent-soft)]/30"
                                  : isEdited
                                    ? "border-[var(--accent-border)] bg-[var(--bg-surface)]/70"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                              }`}
                            >
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[96px_minmax(0,1fr)] sm:items-start">
                                {/* Timestamp + Listen trigger */}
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

                                  <div className="flex items-center gap-2 text-[11px]">
                                    {isCurrentAudioSeg && (
                                      <span className="font-medium text-[var(--accent)]">
                                        {t.playingNow}
                                      </span>
                                    )}
                                    {isEdited && (
                                      <>
                                        <span className="font-medium text-[var(--accent)]">
                                          {t.editedMarker}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRevertSegment(seg.index)
                                          }
                                          className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                        >
                                          <Undo2
                                            className="h-3 w-3"
                                            aria-hidden="true"
                                          />
                                          <span className="sr-only sm:not-sr-only">
                                            {t.revertSegment}
                                          </span>
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {/* Editable Burmese Textarea + Optional Read-Only Reference */}
                                <div className="min-w-0 space-y-2.5">
                                  <textarea
                                    lang="my"
                                    rows={estimatedRows}
                                    value={seg.text}
                                    onChange={(e) =>
                                      handleUpdateSegment(
                                        seg.index,
                                        e.target.value
                                      )
                                    }
                                    aria-label={`Burmese paragraph ${seg.timestamp || seg.index + 1}`}
                                    className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[17px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                                    style={{
                                      fontFamily:
                                        "'Noto Sans Myanmar', sans-serif",
                                      lineHeight: 1.95,
                                    }}
                                  />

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

                {/* RIGHT 340px STICKY RAIL: Integrated Burmese Audio Double-Check Player + Submit Panel */}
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
                      <div className="mt-4 space-y-3.5">
                        <audio
                          ref={audio.audioRef}
                          src={audio.activeAudioSrc}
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

                        {/* Primary playback controls: -5s, Play/Pause, +5s */}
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

                        {/* Scrubber + Tabular time readout */}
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

                        {/* Speed selector */}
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
                          <p className="text-xs text-amber-700">
                            {audio.audioError}
                          </p>
                        )}
                        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                          {t.audioTip}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                        {t.audioUnavailable}
                      </p>
                    )}
                  </section>

                  {/* 2. Submit Corrections Panel */}
                  <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {t.submitHeading}
                      </h2>
                      {diffs.length > 0 && (
                        <button
                          type="button"
                          onClick={handleResetAll}
                          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          {t.resetAll}
                        </button>
                      )}
                    </div>

                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {diffs.length > 0
                        ? t.changesCount(diffs.length)
                        : t.noChangesYet}
                    </p>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="proofreader-note"
                        className="block text-xs text-[var(--text-secondary)]"
                      >
                        {t.noteLabel}
                      </label>
                      <textarea
                        id="proofreader-note"
                        rows={2}
                        maxLength={1000}
                        value={proofreaderNote}
                        onChange={(e) => setProofreaderNote(e.target.value)}
                        placeholder={t.notePlaceholder}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    {submitBanner && (
                      <div
                        className={`rounded-lg border px-3 py-2.5 text-xs leading-relaxed ${
                          submitBanner.kind === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {submitBanner.kind === "success" && (
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>{submitBanner.text}</span>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={diffs.length === 0 || isSubmitting}
                      onClick={() => void handleSubmitCorrections()}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{isSubmitting ? t.submitting : t.submitButton}</span>
                    </button>
                  </section>

                  {/* 3. Proofreader's Own Submission History */}
                  <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {t.mySubmissionsHeading}
                    </h2>
                    {myRevisions.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        {t.noSubmissionsYet}
                      </p>
                    ) : (
                      <ul className="divide-y divide-[var(--border-subtle)]">
                        {myRevisions.slice(0, 6).map((rev) => (
                          <li
                            key={rev.id}
                            className="py-2.5 first:pt-0 last:pb-0"
                          >
                            <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                              {rev.itemTitle}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                              <span>
                                {rev.changedSegmentCount} ·{" "}
                                {rev.status === "pr_created"
                                  ? t.statusPrCreated
                                  : rev.status === "rejected"
                                    ? t.statusRejected
                                    : t.statusPending}
                              </span>
                              {rev.prUrl && (
                                <a
                                  href={rev.prUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                                >
                                  {t.viewPr}
                                  <ExternalLink
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </a>
                              )}
                            </div>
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
