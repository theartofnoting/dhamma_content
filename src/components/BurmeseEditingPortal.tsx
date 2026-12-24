import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Highlighter,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord } from "../data/lectures";
import { fetchDiscourseTranscripts, resolvePublicUrl } from "../services/catalogClient";
import {
  applySuggestionToText,
  buildBurmeseEditingPath,
  buildCorrectionJsonlLines,
  buildDiffPreviewLines,
  buildEditingHierarchy,
  createDemoKelasaSuggestions,
  detectRepeatedPhraseSuggestions,
  findAutoFixCandidates,
  getSegmentAnchorTag,
  parseBurmeseDraftSegments,
  resolveEditingHierarchyRoute,
  serializeBurmeseDraftSegments,
  splitSegmentIntoRuns,
  type AutoFixCandidate,
  type BurmeseEditingRoute,
  type DraftSegment,
  type EditingDiscourseItem,
  type EditingErrorCategory,
  type EditingLineageNode,
  type SuggestionStatus,
  type TextSuggestion,
} from "../shared/burmeseEditingPortal";
import type {
  GitHubRepoTarget,
  LineageProfile,
  SayadawProfile,
} from "../types/archive";
import { AutoFixPanel } from "./editing/AutoFixPanel";
import { EDITING_PORTAL_COPY } from "./editing/editingCopy";
import { EditingAudioRail } from "./editing/EditingAudioRail";

interface BurmeseEditingPortalProps {
  locale: SiteLocale;
  onChangeLocale: (locale: SiteLocale) => void;
  route: BurmeseEditingRoute;
  allDiscourses: DiscourseRecord[];
  lineages: LineageProfile[];
  sayadaws: SayadawProfile[];
  repoTarget: GitHubRepoTarget;
  onNavigate: (path: string) => void;
  onExit: () => void;
}

type WorkbenchTab = "editor" | "autofix" | "export";

const STORAGE_PREFIX = "vb-burmese-editing-v1::";

const LOCALE_OPTIONS: { id: SiteLocale; short: string; native: string }[] = [
  { id: "vi", short: "VI", native: "Tiếng Việt" },
  { id: "en", short: "EN", native: "English" },
  { id: "my", short: "MY", native: "မြန်မာ" },
];

function getLocalizedDiscourseLabel(
  item: EditingDiscourseItem,
  locale: SiteLocale
): string {
  const ct = item.record.customTitle;
  if (locale === "my") {
    return ct?.my?.trim() || item.burmeseTitle || item.label;
  }
  if (locale === "en") {
    return ct?.en?.trim() || ct?.vi?.trim() || item.label;
  }
  return ct?.vi?.trim() || ct?.en?.trim() || item.label;
}

function getLocalizedLineageDescription(
  lin: EditingLineageNode,
  locale: SiteLocale,
  fallback: string
): string {
  const d = lin.descriptions;
  if (locale === "my") return d?.my?.trim() || fallback;
  if (locale === "en") return d?.en?.trim() || fallback;
  return d?.vi?.trim() || fallback;
}

interface SavedDocumentState {
  suggestions: TextSuggestion[];
  rawTextOverride?: string;
}

function loadSavedDocState(storageKey: string): SavedDocumentState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedDocumentState;
    if (!parsed || !Array.isArray(parsed.suggestions)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveDocState(storageKey: string, state: SavedDocumentState): void {
  try {
    window.localStorage.setItem(
      STORAGE_PREFIX + storageKey,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota failures
  }
}

function countSavedSuggestions(storageKey: string, isDemoDefault = false): number {
  const saved = loadSavedDocState(storageKey);
  if (saved) return saved.suggestions.length;
  if (isDemoDefault) {
    return createDemoKelasaSuggestions().length;
  }
  return 0;
}

function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function BurmeseEditingPortal({
  locale,
  onChangeLocale,
  route,
  allDiscourses,
  lineages,
  sayadaws,
  repoTarget,
  onNavigate,
  onExit,
}: BurmeseEditingPortalProps) {
  const copy = EDITING_PORTAL_COPY[locale];

  // Single source of truth driven by archive.json + materialized catalog
  const hierarchy = useMemo(
    () => buildEditingHierarchy(allDiscourses, lineages, sayadaws),
    [allDiscourses, lineages, sayadaws]
  );

  const resolved = useMemo(
    () => resolveEditingHierarchyRoute(hierarchy, route),
    [hierarchy, route]
  );

  const selectedLineage = resolved.lineage;
  const selectedSayadaw = resolved.sayadaw;
  const selectedDiscourse = resolved.discourse;

  const isWorkbenchView = Boolean(
    selectedLineage && selectedSayadaw && selectedDiscourse
  );

  const hasUnresolvedRoute = Boolean(
    (route.lineage && !selectedLineage) ||
      (route.sayadaw && !selectedSayadaw) ||
      (route.discourse && !selectedDiscourse)
  );

  const storageKey = useMemo(() => {
    if (!selectedLineage || !selectedSayadaw || !selectedDiscourse) return "";
    return `${selectedLineage.slug}/${selectedSayadaw.slug}/${selectedDiscourse.slug}`;
  }, [selectedDiscourse, selectedLineage, selectedSayadaw]);

  // Workbench state
  const [segments, setSegments] = useState<DraftSegment[]>([]);
  const [suggestions, setSuggestions] = useState<TextSuggestion[]>([]);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [docSourceMeta, setDocSourceMeta] = useState<{
    fileLabel: string;
    segmentCount: number;
    savedLocally: boolean;
  } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>("editor");
  const [showTrackChanges, setShowTrackChanges] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | SuggestionStatus>("all");
  const [focusedSuggestionId, setFocusedSuggestionId] = useState<string | null>(null);
  const [activeAnchorTag, setActiveAnchorTag] = useState<string | null>(null);
  const [seekRequest, setSeekRequest] = useState<{
    seconds: number;
    nonce: number;
  } | null>(null);

  // Composer state for Word-style highlight + comment
  const [composer, setComposer] = useState<{
    segmentIndex: number;
    anchorTag: string;
    wrongText: string;
    rightText: string;
    comment: string;
    errorType: EditingErrorCategory;
    promoteToRule: boolean;
  } | null>(null);
  const [authorName, setAuthorName] = useState<string>(() => {
    try {
      return window.localStorage.getItem("vb-editing-author") || "Yogi Demo";
    } catch {
      return "Yogi Demo";
    }
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const persistState = useCallback(
    (nextSegments: DraftSegment[], nextSuggestions: TextSuggestion[]) => {
      if (!storageKey) return;
      saveDocState(storageKey, {
        suggestions: nextSuggestions,
        rawTextOverride: serializeBurmeseDraftSegments(nextSegments),
      });
    },
    [storageKey]
  );

  const loadDiscourseDocument = useCallback(
    async (
      item: NonNullable<typeof selectedDiscourse>,
      key: string,
      ignoreSaved = false
    ) => {
      setIsLoadingDoc(true);
      setLoadFailed(false);
      const saved = ignoreSaved ? null : loadSavedDocState(key);
      const isKelasaDemo = item.slug === "20260802-sayadaw-kelasa";

      try {
        const tr = await fetchDiscourseTranscripts(item.record, repoTarget);
        const rawText = saved?.rawTextOverride || tr.raw.burm || "";
        const parsed = parseBurmeseDraftSegments(rawText);
        setSegments(parsed);
        setSuggestions(
          saved?.suggestions ?? (isKelasaDemo ? createDemoKelasaSuggestions() : [])
        );
        const fileLabel = item.record.textFiles.burm?.filename || item.slug;
        setDocSourceMeta({
          fileLabel,
          segmentCount: parsed.length,
          savedLocally: Boolean(saved?.rawTextOverride),
        });
      } catch {
        setSegments([]);
        setSuggestions(saved?.suggestions ?? []);
        setDocSourceMeta(null);
        setLoadFailed(true);
      } finally {
        setIsLoadingDoc(false);
      }
    },
    [repoTarget]
  );

  // Hydrate workbench whenever resolved discourse changes
  useEffect(() => {
    if (!selectedDiscourse || !storageKey) return;
    setWorkbenchTab("editor");
    setComposer(null);
    setFocusedSuggestionId(null);
    setStatusFilter("all");
    void loadDiscourseDocument(selectedDiscourse, storageKey, false);
  }, [loadDiscourseDocument, selectedDiscourse, storageKey]);

  const pendingCount = useMemo(
    () => suggestions.filter((s) => s.status === "pending").length,
    [suggestions]
  );
  const acceptedCount = useMemo(
    () => suggestions.filter((s) => s.status === "accepted").length,
    [suggestions]
  );
  const rejectedCount = useMemo(
    () => suggestions.filter((s) => s.status === "rejected").length,
    [suggestions]
  );

  const ruleCandidates = useMemo(
    () => findAutoFixCandidates(segments, suggestions),
    [segments, suggestions]
  );

  const repeatedMatches = useMemo(
    () => detectRepeatedPhraseSuggestions(segments, suggestions),
    [segments, suggestions]
  );

  const diffPreview = useMemo(() => buildDiffPreviewLines(segments), [segments]);

  const jsonlPreview = useMemo(
    () =>
      buildCorrectionJsonlLines(suggestions, {
        lineage: selectedLineage?.label || route.lineage || "",
        sayadaw: selectedSayadaw?.label || route.sayadaw || "",
        filename:
          selectedDiscourse?.record.textFiles.burm?.filename ||
          selectedDiscourse?.slug ||
          route.discourse ||
          "",
        targetFilePath:
          selectedDiscourse?.record.textFiles.burm?.path ||
          `public/assets/discourses/text/${selectedDiscourse?.slug || ""}_burm.txt`,
      }),
    [
      route.discourse,
      route.lineage,
      route.sayadaw,
      selectedDiscourse,
      selectedLineage,
      selectedSayadaw,
      suggestions,
    ]
  );

  // Capture highlighted Burmese text inside any paragraph
  const handleHighlightInSegment = (seg: DraftSegment) => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const picked = sel.toString().replace(/\s+/g, " ").trim();
    if (!picked || picked.length > 260) return;
    if (!seg.text.includes(picked)) return;

    setActiveAnchorTag(getSegmentAnchorTag(seg));
    setComposer({
      segmentIndex: seg.index,
      anchorTag: getSegmentAnchorTag(seg),
      wrongText: picked,
      rightText: picked,
      comment: "",
      errorType: "spelling",
      promoteToRule: true,
    });
  };

  const handleOpenManualComposer = (seg: DraftSegment) => {
    setActiveAnchorTag(getSegmentAnchorTag(seg));
    setComposer({
      segmentIndex: seg.index,
      anchorTag: getSegmentAnchorTag(seg),
      wrongText: "",
      rightText: "",
      comment: "",
      errorType: "spelling",
      promoteToRule: true,
    });
  };

  const handleSubmitSuggestion = () => {
    if (!composer) return;
    const wrong = composer.wrongText.trim();
    const right = composer.rightText.trim();
    if (!wrong || !right || wrong === right) return;

    const cleanAuthor = authorName.trim() || "Yogi";
    try {
      window.localStorage.setItem("vb-editing-author", cleanAuthor);
    } catch {
      // Ignore
    }

    const nextSuggestion: TextSuggestion = {
      id: `sug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      segmentIndex: composer.segmentIndex,
      anchorTag: composer.anchorTag,
      wrongText: wrong,
      rightText: right,
      comment: composer.comment.trim(),
      errorType: composer.errorType,
      author: cleanAuthor,
      status: "pending",
      createdAt: new Date().toISOString(),
      promoteToRule: composer.promoteToRule,
      source: "yogi",
    };

    const nextList = [nextSuggestion, ...suggestions];
    setSuggestions(nextList);
    persistState(segments, nextList);
    setFocusedSuggestionId(nextSuggestion.id);
    setComposer(null);
    window.getSelection()?.removeAllRanges();
    showToast(copy.toastSuggestionAdded(nextSuggestion.anchorTag));
  };

  const handleAcceptSuggestion = (sug: TextSuggestion) => {
    const nextSegments = segments.map((s) =>
      s.index === sug.segmentIndex
        ? { ...s, text: applySuggestionToText(s.text, sug.wrongText, sug.rightText) }
        : s
    );
    const nextSuggestions = suggestions.map((s) =>
      s.id === sug.id ? { ...s, status: "accepted" as const } : s
    );
    setSegments(nextSegments);
    setSuggestions(nextSuggestions);
    persistState(nextSegments, nextSuggestions);
    showToast(copy.toastSuggestionAccepted(sug.anchorTag));
  };

  const handleRejectSuggestion = (sug: TextSuggestion) => {
    const nextSuggestions = suggestions.map((s) =>
      s.id === sug.id ? { ...s, status: "rejected" as const } : s
    );
    setSuggestions(nextSuggestions);
    persistState(segments, nextSuggestions);
    showToast(copy.toastSuggestionRejected(sug.anchorTag));
  };

  const handleReopenSuggestion = (sug: TextSuggestion) => {
    const nextSegments =
      sug.status === "accepted"
        ? segments.map((s) =>
            s.index === sug.segmentIndex
              ? {
                  ...s,
                  text: applySuggestionToText(s.text, sug.rightText, sug.wrongText),
                }
              : s
          )
        : segments;
    const nextSuggestions = suggestions.map((s) =>
      s.id === sug.id ? { ...s, status: "pending" as const } : s
    );
    setSegments(nextSegments);
    setSuggestions(nextSuggestions);
    persistState(nextSegments, nextSuggestions);
  };

  const handleDeleteSuggestion = (sug: TextSuggestion) => {
    const nextSuggestions = suggestions.filter((s) => s.id !== sug.id);
    setSuggestions(nextSuggestions);
    persistState(segments, nextSuggestions);
  };

  const handleApplySingleRule = (cand: AutoFixCandidate) => {
    const nextSegments = segments.map((s) =>
      s.index === cand.segmentIndex
        ? { ...s, text: applySuggestionToText(s.text, cand.wrongText, cand.rightText) }
        : s
    );
    const newRecord: TextSuggestion = {
      id: `auto-rule-${Date.now()}-${cand.segmentIndex}`,
      segmentIndex: cand.segmentIndex,
      anchorTag: cand.anchorTag,
      wrongText: cand.wrongText,
      rightText: cand.rightText,
      comment: copy.autoRuleComment,
      errorType: cand.errorType,
      author: "Auto-Fix Engine",
      status: "accepted",
      createdAt: new Date().toISOString(),
      source: "auto_rule",
    };
    const nextSuggestions = [newRecord, ...suggestions];
    setSegments(nextSegments);
    setSuggestions(nextSuggestions);
    persistState(nextSegments, nextSuggestions);
    showToast(copy.toastSingleAutoFixed(cand.anchorTag));
  };

  const handleApplyAllRules = () => {
    if (ruleCandidates.length === 0) return;
    let nextSegments = [...segments];
    const created: TextSuggestion[] = [];
    for (const cand of ruleCandidates) {
      nextSegments = nextSegments.map((s) =>
        s.index === cand.segmentIndex
          ? {
              ...s,
              text: applySuggestionToText(s.text, cand.wrongText, cand.rightText),
            }
          : s
      );
      created.push({
        id: `auto-rule-${Date.now()}-${cand.segmentIndex}-${Math.random().toString(36).slice(2, 5)}`,
        segmentIndex: cand.segmentIndex,
        anchorTag: cand.anchorTag,
        wrongText: cand.wrongText,
        rightText: cand.rightText,
        comment: copy.autoRuleComment,
        errorType: cand.errorType,
        author: "Auto-Fix Engine",
        status: "accepted",
        createdAt: new Date().toISOString(),
        source: "auto_rule",
      });
    }
    const nextSuggestions = [...created, ...suggestions];
    setSegments(nextSegments);
    setSuggestions(nextSuggestions);
    persistState(nextSegments, nextSuggestions);
    showToast(copy.toastBatchRuleApplied(created.length));
  };

  const handleCreateSuggestionsFromRepeats = () => {
    if (repeatedMatches.length === 0) return;
    const created: TextSuggestion[] = repeatedMatches.map((rep) => ({
      id: `sug-rep-${Date.now()}-${rep.segmentIndex}-${Math.random().toString(36).slice(2, 5)}`,
      segmentIndex: rep.segmentIndex,
      anchorTag: rep.anchorTag,
      wrongText: rep.wrongText,
      rightText: rep.rightText,
      comment: copy.autoRepeatDetectComment,
      errorType: "asr_repetition",
      author: "ASR Repetition Detector",
      status: "pending",
      createdAt: new Date().toISOString(),
      promoteToRule: true,
      source: "auto_repeat",
    }));
    const nextSuggestions = [...created, ...suggestions];
    setSuggestions(nextSuggestions);
    persistState(segments, nextSuggestions);
    setWorkbenchTab("editor");
    setStatusFilter("pending");
    showToast(copy.toastRepeatsQueued(created.length));
  };

  const handleApplyAllRepeatsDirectly = () => {
    if (repeatedMatches.length === 0) return;
    let nextSegments = [...segments];
    const created: TextSuggestion[] = [];
    for (const rep of repeatedMatches) {
      nextSegments = nextSegments.map((s) =>
        s.index === rep.segmentIndex
          ? {
              ...s,
              text: applySuggestionToText(s.text, rep.wrongText, rep.rightText),
            }
          : s
      );
      created.push({
        id: `auto-rep-${Date.now()}-${rep.segmentIndex}-${Math.random().toString(36).slice(2, 5)}`,
        segmentIndex: rep.segmentIndex,
        anchorTag: rep.anchorTag,
        wrongText: rep.wrongText,
        rightText: rep.rightText,
        comment: copy.autoRepeatCleanComment,
        errorType: "asr_repetition",
        author: "Auto-Fix Engine",
        status: "accepted",
        createdAt: new Date().toISOString(),
        source: "auto_repeat",
      });
    }
    const nextSuggestions = [...created, ...suggestions];
    setSegments(nextSegments);
    setSuggestions(nextSuggestions);
    persistState(nextSegments, nextSuggestions);
    showToast(copy.toastRepeatsCleaned(created.length));
  };

  const handleResetDemo = () => {
    if (!storageKey || !selectedDiscourse) return;
    window.localStorage.removeItem(STORAGE_PREFIX + storageKey);
    void loadDiscourseDocument(selectedDiscourse, storageKey, true);
    showToast(copy.toastRestoredOriginal);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast(copy.toastCopyFailed);
    }
  };

  const canonicalPath = buildBurmeseEditingPath({
    lineage: selectedLineage?.slug ?? undefined,
    sayadaw: selectedSayadaw?.slug ?? undefined,
    discourse: selectedDiscourse?.slug ?? undefined,
  });

  const shareCurrentUrl = `${window.location.origin}${resolvePublicUrl(
    canonicalPath
  )}`;

  const activeDiscourseLabel = selectedDiscourse
    ? getLocalizedDiscourseLabel(selectedDiscourse, locale)
    : "";

  const docSourceLabel = docSourceMeta
    ? `${docSourceMeta.fileLabel} · ${copy.segmentsCountLabel(
        docSourceMeta.segmentCount,
        docSourceMeta.savedLocally
      )}`
    : "";

  // Breadcrumb nodes using real archive.json labels
  const breadcrumbs: Array<{ label: string; path: string | null }> = [
    { label: copy.portalName, path: "/burmese_editing" },
  ];
  if (selectedLineage) {
    breadcrumbs.push({
      label: selectedLineage.label,
      path: buildBurmeseEditingPath({ lineage: selectedLineage.slug }),
    });
  }
  if (selectedLineage && selectedSayadaw) {
    breadcrumbs.push({
      label: selectedSayadaw.label,
      path: buildBurmeseEditingPath({
        lineage: selectedLineage.slug,
        sayadaw: selectedSayadaw.slug,
      }),
    });
  }
  if (selectedLineage && selectedSayadaw && selectedDiscourse) {
    breadcrumbs.push({
      label: activeDiscourseLabel,
      path: null,
    });
  }

  const demoTargetPath = useMemo(() => {
    const mz = hierarchy.find((l) => l.slug === "myay-zin-tradition");
    const kelasa = mz?.sayadaws.find((s) => s.slug === "u-kelasa");
    const talk =
      kelasa?.discourses.find((d) => d.slug === "20260802-sayadaw-kelasa") ??
      kelasa?.discourses[0] ??
      hierarchy[0]?.sayadaws[0]?.discourses[0];
    if (!talk) return null;
    const parentLin =
      hierarchy.find((l) =>
        l.sayadaws.some((s) => s.discourses.some((d) => d.slug === talk.slug))
      ) ?? hierarchy[0];
    const parentSay = parentLin?.sayadaws.find((s) =>
      s.discourses.some((d) => d.slug === talk.slug)
    );
    if (!parentLin || !parentSay) return null;
    return buildBurmeseEditingPath({
      lineage: parentLin.slug,
      sayadaw: parentSay.slug,
      discourse: talk.slug,
    });
  }, [hierarchy]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Unified Minimal Portal Top Bar with VI / EN / MY Language Switcher */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.backToLibrary}</span>
            </button>

            <nav
              aria-label={copy.breadcrumbAria}
              className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-xs no-scrollbar"
            >
              {breadcrumbs.map((bc, idx) => (
                <div key={`${bc.label}-${idx}`} className="flex min-w-0 shrink-0 items-center gap-1">
                  {idx > 0 && (
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                  )}
                  {bc.path ? (
                    <button
                      type="button"
                      onClick={() => onNavigate(bc.path!)}
                      className="max-w-[110px] truncate whitespace-nowrap font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] sm:max-w-none"
                    >
                      {bc.label}
                    </button>
                  ) : (
                    <span className="max-w-[150px] truncate font-mono text-[11.5px] font-medium text-[var(--text-primary)] sm:max-w-[280px]">
                      {bc.label}
                    </span>
                  )}
                </div>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* VI | EN | MY Interface Language Switcher */}
            <div
              role="group"
              aria-label={copy.languageSwitchAria}
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
            >
              {LOCALE_OPTIONS.map((item) => {
                const isActive = locale === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onChangeLocale(item.id)}
                    title={item.native}
                    className={`rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:px-2.5 ${
                      isActive
                        ? "bg-[var(--bg-canvas)] text-[var(--accent)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="hidden md:inline">{item.native}</span>
                    <span className="md:hidden font-mono">{item.short}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void handleCopyText("url", shareCurrentUrl)}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
            >
              {copiedKey === "url" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span className="hidden text-[var(--accent)] sm:inline">{copy.linkCopied}</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{copy.shareLink}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8 sm:py-10">
        {toastMsg && (
          <div
            role="status"
            className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-medium text-[var(--accent)]"
          >
            <span>{toastMsg}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              aria-label={copy.closeNoticeAria}
              className="text-[var(--accent)] hover:opacity-75"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* 3-STEP CASCADING SELECTOR BAR (Lineage -> Sayadaw -> Discourse from archive.json) */}
        <section
          aria-label={copy.selectorAria}
          className="mb-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                {copy.stepLineageLabel}
              </span>
              <select
                aria-label={copy.stepLineageAria}
                value={selectedLineage?.slug ?? ""}
                onChange={(e) => {
                  const nextLin = e.target.value;
                  onNavigate(
                    nextLin
                      ? buildBurmeseEditingPath({ lineage: nextLin })
                      : buildBurmeseEditingPath({})
                  );
                }}
                className="w-full min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)]"
              >
                <option value="">{copy.allLineagesOption(hierarchy.length)}</option>
                {hierarchy.map((lin) => (
                  <option key={lin.slug} value={lin.slug}>
                    {lin.label} ({lin.editableCount})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                {copy.stepSayadawLabel}
              </span>
              <select
                aria-label={copy.stepSayadawAria}
                value={selectedSayadaw?.slug ?? ""}
                disabled={!selectedLineage}
                onChange={(e) => {
                  if (!selectedLineage) return;
                  const nextSay = e.target.value;
                  onNavigate(
                    nextSay
                      ? buildBurmeseEditingPath({
                          lineage: selectedLineage.slug,
                          sayadaw: nextSay,
                        })
                      : buildBurmeseEditingPath({ lineage: selectedLineage.slug })
                  );
                }}
                className="w-full min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <option value="">
                  {selectedLineage
                    ? copy.selectSayadawOption(selectedLineage.sayadaws.length)
                    : copy.selectLineageFirst}
                </option>
                {(selectedLineage?.sayadaws ?? []).map((say) => (
                  <option key={say.slug} value={say.slug}>
                    {say.label} ({say.discourses.length})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                {copy.stepDiscourseLabel}
              </span>
              <select
                aria-label={copy.stepDiscourseAria}
                value={selectedDiscourse?.slug ?? ""}
                disabled={!selectedLineage || !selectedSayadaw}
                onChange={(e) => {
                  if (!selectedLineage || !selectedSayadaw) return;
                  const nextDisc = e.target.value;
                  onNavigate(
                    nextDisc
                      ? buildBurmeseEditingPath({
                          lineage: selectedLineage.slug,
                          sayadaw: selectedSayadaw.slug,
                          discourse: nextDisc,
                        })
                      : buildBurmeseEditingPath({
                          lineage: selectedLineage.slug,
                          sayadaw: selectedSayadaw.slug,
                        })
                  );
                }}
                className="w-full min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <option value="">
                  {selectedSayadaw
                    ? copy.selectDiscourseOption(selectedSayadaw.discourses.length)
                    : copy.selectSayadawFirst}
                </option>
                {(selectedSayadaw?.discourses ?? []).map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.numberBadge ? `${item.numberBadge} · ` : ""}
                    {getLocalizedDiscourseLabel(item, locale)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {hasUnresolvedRoute && (
            <p className="mt-3 text-xs text-amber-700">
              {copy.unresolvedRouteNotice}
            </p>
          )}
        </section>

        {/* LEVEL 1: LINEAGE INDEX (/burmese_editing) */}
        {!selectedLineage && (
          <div className="space-y-8">
            <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[38px]">
                  {copy.heroTitle}
                </h1>
                <p className="mt-2.5 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  {copy.heroSubtitle}
                </p>
              </div>
              {demoTargetPath && (
                <button
                  type="button"
                  onClick={() => onNavigate(demoTargetPath)}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.openDemoBtn}</span>
                </button>
              )}
            </div>

            {hierarchy.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-8 text-center text-sm text-[var(--text-secondary)]">
                {copy.emptyCatalog}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {hierarchy.map((lin, idx) => (
                  <article
                    key={lin.slug}
                    className={`flex flex-col justify-between rounded-2xl p-6 ${
                      idx === 0
                        ? "border-2 border-[var(--accent-border)] bg-[var(--bg-surface)]/55"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium text-[var(--accent)]">
                          {copy.sayadawCount(lin.sayadaws.length)}
                        </span>
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          {copy.burmeseTalkCount(lin.editableCount)}
                        </span>
                      </div>
                      <h2 className="mt-2 font-serif text-2xl font-medium text-[var(--text-primary)]">
                        {lin.label}
                      </h2>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {getLocalizedLineageDescription(
                          lin,
                          locale,
                          copy.defaultLineageDesc(lin.label)
                        )}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
                        {lin.sayadaws.map((say) => (
                          <button
                            key={say.slug}
                            type="button"
                            onClick={() =>
                              onNavigate(
                                buildBurmeseEditingPath({
                                  lineage: lin.slug,
                                  sayadaw: say.slug,
                                })
                              )
                            }
                            className="font-medium text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4 hover:text-[var(--accent)]"
                          >
                            {say.label} ({say.discourses.length})
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            buildBurmeseEditingPath({ lineage: lin.slug })
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline underline-offset-4"
                      >
                        <span>{copy.viewSayadawsCta(lin.sayadaws.length)}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* LEVEL 2: SAYADAW LIST (/burmese_editing/<lineage-slug>) */}
        {selectedLineage && !selectedSayadaw && (
          <div className="space-y-6">
            <div className="border-b border-[var(--border-subtle)] pb-5">
              <p className="text-xs font-medium text-[var(--accent)]">
                {copy.lineageBadge(selectedLineage.editableCount)}
              </p>
              <h1 className="mt-1 font-serif text-3xl font-medium text-[var(--text-primary)]">
                {selectedLineage.label}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                {copy.level2Subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {selectedLineage.sayadaws.map((say) => (
                <button
                  key={say.slug}
                  type="button"
                  onClick={() =>
                    onNavigate(
                      buildBurmeseEditingPath({
                        lineage: selectedLineage.slug,
                        sayadaw: say.slug,
                      })
                    )
                  }
                  className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-left transition-colors hover:border-[var(--accent)]"
                >
                  <div>
                    <FolderOpen
                      className="h-5 w-5 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <h2 className="mt-3 font-serif text-xl font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {say.label}
                    </h2>
                    <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                      {copy.burmeseTextCount(say.discourses.length)}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                    <span>{copy.openTalkListCta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* LEVEL 3: DISCOURSE LIST (/burmese_editing/<lineage-slug>/<sayadaw-slug>) */}
        {selectedLineage && selectedSayadaw && !selectedDiscourse && (
          <div className="space-y-6">
            <div className="border-b border-[var(--border-subtle)] pb-5">
              <p className="text-xs font-medium text-[var(--accent)]">
                {copy.sayadawBadge(selectedLineage.label, selectedSayadaw.discourses.length)}
              </p>
              <h1 className="mt-1 font-serif text-3xl font-medium text-[var(--text-primary)]">
                {selectedSayadaw.label}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                {copy.level3Subtitle}
              </p>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
              {selectedSayadaw.discourses.map((item) => {
                const isDemo = item.slug === "20260802-sayadaw-kelasa";
                const savedCount = countSavedSuggestions(
                  `${selectedLineage.slug}/${selectedSayadaw.slug}/${item.slug}`,
                  isDemo
                );
                const itemLabel = getLocalizedDiscourseLabel(item, locale);
                return (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() =>
                      onNavigate(
                        buildBurmeseEditingPath({
                          lineage: selectedLineage.slug,
                          sayadaw: selectedSayadaw.slug,
                          discourse: item.slug,
                        })
                      )
                    }
                    className="group flex w-full flex-col gap-2 px-5 py-4 text-left transition-colors hover:bg-[var(--bg-surface)]/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText
                          className="h-4 w-4 shrink-0 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                        {item.numberBadge && (
                          <span className="font-mono text-xs font-medium text-[var(--text-muted)] tabular-nums">
                            {item.numberBadge}
                          </span>
                        )}
                        <span className="font-serif text-[17px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                          {itemLabel}
                        </span>
                        {isDemo && (
                          <span className="font-mono text-[11px] font-medium text-[var(--accent)]">
                            {copy.demoReadyTag}
                          </span>
                        )}
                      </div>
                      {item.burmeseTitle && item.burmeseTitle !== itemLabel && (
                        <p
                          lang="my"
                          className="mt-0.5 pl-6 text-xs text-[var(--text-secondary)]"
                        >
                          {item.burmeseTitle}
                        </p>
                      )}
                      <p className="mt-1 pl-6 font-mono text-[11.5px] text-[var(--text-muted)]">
                        {item.record.textFiles.burm?.filename || item.record.baseFilename}
                        {item.record.audioFiles.burm ? ` ${copy.audioAvailableTag}` : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-4 pl-6 text-xs sm:pl-0">
                      <span className="tabular-nums text-[var(--text-secondary)]">
                        {copy.suggestionCount(savedCount)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--accent)]">
                        <span>{copy.openEditorCta}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* LEVEL 4: SPLIT WORKBENCH (LEFT AUDIO | RIGHT WORD-STYLE SUGGESTION EDITOR) */}
        {isWorkbenchView && selectedLineage && selectedSayadaw && selectedDiscourse && (
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-[336px_minmax(0,1fr)] lg:items-start lg:gap-9">
            {/* LEFT: Sticky Audio Player + Summary + Auto-Fix Trigger */}
            <EditingAudioRail
              copy={copy}
              title={activeDiscourseLabel}
              initialAudioUrl={selectedDiscourse.record.audioFiles.burm?.url ?? null}
              pendingCount={pendingCount}
              acceptedCount={acceptedCount}
              rejectedCount={rejectedCount}
              autoFixReadyCount={ruleCandidates.length}
              repeatDetectedCount={repeatedMatches.length}
              statusFilter={statusFilter}
              onChangeStatusFilter={(f) => {
                setStatusFilter(f);
                setWorkbenchTab("editor");
              }}
              onOpenAutoFix={() => setWorkbenchTab("autofix")}
              activeAnchorTag={activeAnchorTag}
              seekRequest={seekRequest}
            />

            {/* RIGHT: Word-Style Suggestion Editor / Auto-Fix / Export */}
            <div className="min-w-0 space-y-5">
              {/* Document Header */}
              <div className="border-b border-[var(--border-subtle)] pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11.5px] text-[var(--text-muted)]">
                      {selectedLineage.label} · {selectedSayadaw.label}
                      {docSourceLabel ? ` · ${docSourceLabel}` : ""}
                    </p>
                    <h1 className="mt-1 font-serif text-2xl font-medium text-[var(--text-primary)] sm:text-[26px]">
                      {activeDiscourseLabel}
                    </h1>
                    {selectedDiscourse.burmeseTitle &&
                      selectedDiscourse.burmeseTitle !== activeDiscourseLabel && (
                        <p
                          lang="my"
                          className="mt-1 text-sm text-[var(--text-secondary)]"
                        >
                          {selectedDiscourse.burmeseTitle}
                        </p>
                      )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.restoreOriginalBtn}</span>
                    </button>
                  </div>
                </div>

                {/* Clean Mode Underline Tabs */}
                <div className="mt-5 flex items-center gap-6 overflow-x-auto no-scrollbar">
                  {[
                    {
                      id: "editor" as const,
                      label: copy.tabEditor(suggestions.length),
                    },
                    {
                      id: "autofix" as const,
                      label: copy.tabAutoFix(
                        ruleCandidates.length + repeatedMatches.length
                      ),
                    },
                    {
                      id: "export" as const,
                      label: copy.tabExport(diffPreview.length),
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setWorkbenchTab(tab.id)}
                      className={`relative whitespace-nowrap pb-2.5 text-[13px] font-medium transition-colors ${
                        workbenchTab === tab.id
                          ? "text-[var(--accent)] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[var(--accent)]"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadFailed && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                  {copy.loadErrorNotice}
                </div>
              )}

              {isLoadingDoc && segments.length === 0 ? (
                <div className="flex items-center gap-2.5 py-16 text-sm text-[var(--text-secondary)]">
                  <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
                  <span>{copy.loadingDraft}</span>
                </div>
              ) : workbenchTab === "editor" ? (
                <div className="space-y-4">
                  {/* Guidance Strip & Track-Changes Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-4 py-3">
                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <Highlighter
                        className="h-4 w-4 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        {copy.guidancePrefix}
                        <strong className="font-semibold text-[var(--text-primary)]">
                          {copy.guidanceStrong}
                        </strong>
                        {copy.guidanceSuffix}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowTrackChanges((prev) => !prev)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
                    >
                      {showTrackChanges
                        ? copy.hideTrackChanges
                        : copy.showTrackChanges}
                    </button>
                  </div>

                  {/* Paragraphs + Word-Style Inline Track-Changes */}
                  <div className="space-y-3.5">
                    {segments.map((seg) => {
                      const anchor = getSegmentAnchorTag(seg);
                      const segSuggestionsAll = suggestions.filter(
                        (s) => s.segmentIndex === seg.index
                      );
                      const segSuggestionsVisible = segSuggestionsAll.filter((s) =>
                        statusFilter === "all" ? true : s.status === statusFilter
                      );
                      const runs = showTrackChanges
                        ? splitSegmentIntoRuns(seg.text, segSuggestionsAll)
                        : [{ kind: "plain" as const, text: seg.text }];
                      const isComposerHere = composer?.segmentIndex === seg.index;
                      const isUncertainSpeaker =
                        seg.speakerTag?.toLowerCase() === "uncertain";

                      return (
                        <article
                          key={seg.id}
                          className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
                            isComposerHere
                              ? "border-[var(--accent)] bg-[var(--bg-canvas)]"
                              : segSuggestionsAll.some((s) => s.status === "pending")
                                ? "border-amber-200/90 bg-[var(--bg-canvas)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                          }`}
                        >
                          {/* Segment Header */}
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              {seg.seconds !== null ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveAnchorTag(anchor);
                                    setSeekRequest({
                                      seconds: seg.seconds!,
                                      nonce: Date.now(),
                                    });
                                  }}
                                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent)] hover:border-[var(--accent)]"
                                >
                                  [{anchor}]
                                </button>
                              ) : (
                                <span className="font-mono text-[11px] font-medium text-[var(--text-muted)]">
                                  [{anchor}]
                                </span>
                              )}
                              {seg.speakerTag && (
                                <span
                                  className={`text-[11px] ${
                                    isUncertainSpeaker
                                      ? "font-medium text-amber-700"
                                      : "text-[var(--text-muted)]"
                                  }`}
                                >
                                  {isUncertainSpeaker
                                    ? copy.uncertainSpeaker
                                    : seg.speakerTag}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleOpenManualComposer(seg)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--accent)]"
                            >
                              <MessageSquarePlus
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>{copy.suggestEditBtn}</span>
                            </button>
                          </div>

                          {/* Selectable Burmese Text with Word-style Inline Markup (always kept in Burmese) */}
                          <p
                            lang="my"
                            onMouseUp={() => handleHighlightInSegment(seg)}
                            onTouchEnd={() => handleHighlightInSegment(seg)}
                            className="cursor-text select-text text-[17.5px] leading-[2.05] text-[var(--text-primary)] selection:bg-[var(--accent-soft)] selection:text-[var(--accent)]"
                          >
                            {runs.map((run, rIdx) => {
                              if (run.kind === "plain") {
                                return <span key={rIdx}>{run.text}</span>;
                              }
                              const isFocused =
                                focusedSuggestionId === run.suggestion.id;
                              return (
                                <button
                                  key={run.suggestion.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFocusedSuggestionId(run.suggestion.id);
                                  }}
                                  className={`mx-0.5 inline rounded px-1 py-0.5 text-left transition-colors ${
                                    isFocused
                                      ? "ring-2 ring-[var(--accent)] ring-offset-1"
                                      : ""
                                  } bg-amber-50/90 hover:bg-amber-100/80`}
                                >
                                  <span className="text-[#991B1B] line-through decoration-[#991B1B]/80">
                                    {run.text}
                                  </span>
                                  <span className="mx-1 text-[11px] text-[var(--text-muted)]">
                                    →
                                  </span>
                                  <span className="font-medium text-[var(--accent)]">
                                    {run.suggestion.rightText}
                                  </span>
                                </button>
                              );
                            })}
                          </p>

                          {/* Inline Word-style Suggestion Composer */}
                          {isComposerHere && composer && (
                            <div className="mt-4 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-surface)] p-4">
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold text-[var(--text-primary)]">
                                  {copy.composerTitle(composer.anchorTag)}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setComposer(null)}
                                  aria-label={copy.closeComposerAria}
                                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                  <X className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>

                              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                  <label
                                    htmlFor={`wrong-${seg.index}`}
                                    className="block text-[11px] font-medium text-[var(--text-muted)]"
                                  >
                                    {copy.wrongTextLabel}
                                  </label>
                                  <input
                                    id={`wrong-${seg.index}`}
                                    type="text"
                                    lang="my"
                                    value={composer.wrongText}
                                    onChange={(e) =>
                                      setComposer({
                                        ...composer,
                                        wrongText: e.target.value,
                                      })
                                    }
                                    placeholder={copy.wrongTextPlaceholder}
                                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[#FEF2F2]/60 px-3 py-2 text-[15px] text-[#991B1B] focus:border-[var(--accent)] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`right-${seg.index}`}
                                    className="block text-[11px] font-medium text-[var(--text-muted)]"
                                  >
                                    {copy.rightTextLabel}
                                  </label>
                                  <input
                                    id={`right-${seg.index}`}
                                    type="text"
                                    lang="my"
                                    value={composer.rightText}
                                    onChange={(e) =>
                                      setComposer({
                                        ...composer,
                                        rightText: e.target.value,
                                      })
                                    }
                                    placeholder={copy.rightTextPlaceholder}
                                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[15px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="mt-3">
                                <label
                                  htmlFor={`comment-${seg.index}`}
                                  className="block text-[11px] font-medium text-[var(--text-muted)]"
                                >
                                  {copy.commentLabel}
                                </label>
                                <textarea
                                  id={`comment-${seg.index}`}
                                  rows={2}
                                  value={composer.comment}
                                  onChange={(e) =>
                                    setComposer({
                                      ...composer,
                                      comment: e.target.value,
                                    })
                                  }
                                  placeholder={copy.commentPlaceholder}
                                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                                />
                              </div>

                              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                  <label
                                    htmlFor={`cat-${seg.index}`}
                                    className="block text-[11px] font-medium text-[var(--text-muted)]"
                                  >
                                    {copy.categoryLabel}
                                  </label>
                                  <select
                                    id={`cat-${seg.index}`}
                                    value={composer.errorType}
                                    onChange={(e) =>
                                      setComposer({
                                        ...composer,
                                        errorType: e.target
                                          .value as EditingErrorCategory,
                                      })
                                    }
                                    className="mt-1 min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                                  >
                                    {Object.entries(copy.errorCategories).map(
                                      ([k, label]) => (
                                        <option key={k} value={k}>
                                          {label}
                                        </option>
                                      )
                                    )}
                                  </select>
                                </div>
                                <div>
                                  <label
                                    htmlFor={`author-${seg.index}`}
                                    className="block text-[11px] font-medium text-[var(--text-muted)]"
                                  >
                                    {copy.authorLabel}
                                  </label>
                                  <input
                                    id={`author-${seg.index}`}
                                    type="text"
                                    value={authorName}
                                    onChange={(e) => setAuthorName(e.target.value)}
                                    className="mt-1 min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                                  <input
                                    type="checkbox"
                                    checked={composer.promoteToRule}
                                    onChange={(e) =>
                                      setComposer({
                                        ...composer,
                                        promoteToRule: e.target.checked,
                                      })
                                    }
                                    className="h-4 w-4 accent-[var(--accent)]"
                                  />
                                  <span>{copy.promoteRuleLabel}</span>
                                </label>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setComposer(null)}
                                    className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
                                  >
                                    {copy.cancelBtn}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      !composer.wrongText.trim() ||
                                      !composer.rightText.trim() ||
                                      composer.wrongText.trim() ===
                                        composer.rightText.trim()
                                    }
                                    onClick={handleSubmitSuggestion}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{copy.submitSuggestionBtn}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Comment / Suggestion Cards attached to this Paragraph */}
                          {segSuggestionsVisible.length > 0 && (
                            <div className="mt-3.5 space-y-2 border-t border-[var(--border-subtle)] pt-3.5">
                              {segSuggestionsVisible.map((sug) => {
                                const isFocused = focusedSuggestionId === sug.id;
                                return (
                                  <div
                                    key={sug.id}
                                    className={`rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                                      isFocused
                                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/35"
                                        : sug.status === "accepted"
                                          ? "border-emerald-200/80 bg-emerald-50/40"
                                          : sug.status === "rejected"
                                            ? "border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 opacity-75"
                                            : "border-amber-200/80 bg-amber-50/35"
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-semibold text-[var(--text-primary)]">
                                            {sug.author}
                                          </span>
                                          <span className="text-[var(--text-muted)]">·</span>
                                          <span className="text-[11px] text-[var(--text-muted)]">
                                            {copy.errorCategories[sug.errorType]}
                                          </span>
                                          <span className="text-[var(--text-muted)]">·</span>
                                          <span
                                            className={`font-medium ${
                                              sug.status === "accepted"
                                                ? "text-[#065F46]"
                                                : sug.status === "rejected"
                                                  ? "text-[var(--text-muted)]"
                                                  : "text-amber-700"
                                            }`}
                                          >
                                            {sug.status === "accepted"
                                              ? copy.statusAccepted
                                              : sug.status === "rejected"
                                                ? copy.statusRejected
                                                : copy.statusPending}
                                          </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 text-[14px]">
                                          <span
                                            lang="my"
                                            className="text-[#991B1B] line-through"
                                          >
                                            {sug.wrongText}
                                          </span>
                                          <span className="text-xs text-[var(--text-muted)]">
                                            →
                                          </span>
                                          <span
                                            lang="my"
                                            className="font-medium text-[var(--accent)]"
                                          >
                                            {sug.rightText}
                                          </span>
                                        </div>

                                        {sug.comment && (
                                          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                                            “{sug.comment}”
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex shrink-0 items-center gap-1.5">
                                        {sug.status === "pending" && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => handleAcceptSuggestion(sug)}
                                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 text-[11px] font-semibold text-white hover:bg-[var(--accent-hover)]"
                                            >
                                              <Check className="h-3 w-3" aria-hidden="true" />
                                              <span>{copy.acceptBtn}</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleRejectSuggestion(sug)}
                                              className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                            >
                                              {copy.rejectBtn}
                                            </button>
                                          </>
                                        )}
                                        {sug.status !== "pending" && (
                                          <button
                                            type="button"
                                            onClick={() => handleReopenSuggestion(sug)}
                                            className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
                                          >
                                            {copy.reopenBtn}
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteSuggestion(sug)}
                                          aria-label={copy.deleteSuggestionAria}
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-50 hover:text-red-700"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              ) : workbenchTab === "autofix" ? (
                <AutoFixPanel
                  copy={copy}
                  ruleCandidates={ruleCandidates}
                  repeatedMatches={repeatedMatches}
                  onApplyAllRules={handleApplyAllRules}
                  onApplySingleRule={handleApplySingleRule}
                  onCreateSuggestionsFromRepeats={handleCreateSuggestionsFromRepeats}
                  onApplyAllRepeatsDirectly={handleApplyAllRepeatsDirectly}
                />
              ) : (
                /* Tab 3: Export JSONL / Fixed TXT / PR Diff */
                <div className="space-y-5">
                  <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                          {copy.exportTxtTitle}
                        </h2>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {copy.exportTxtDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            selectedDiscourse.record.textFiles.burm?.filename ||
                              `${selectedDiscourse.slug}_burm.txt`,
                            serializeBurmeseDraftSegments(segments)
                          )
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{copy.exportTxtBtn}</span>
                      </button>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                          {copy.exportJsonlTitle}
                        </h2>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {copy.exportJsonlDesc}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!jsonlPreview}
                          onClick={() =>
                            void handleCopyText("jsonl", jsonlPreview)
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] disabled:opacity-40"
                        >
                          {copiedKey === "jsonl" ? (
                            <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedKey === "jsonl" ? copy.copiedBtn : copy.copyJsonlBtn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!jsonlPreview}
                          onClick={() =>
                            downloadTextFile(
                              "burmese_corrections.jsonl",
                              `${jsonlPreview}\n`,
                              "application/x-ndjson;charset=utf-8"
                            )
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] disabled:opacity-40"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{copy.downloadJsonlBtn}</span>
                        </button>
                      </div>
                    </div>
                    <pre className="mt-3 max-h-64 overflow-auto rounded-xl bg-[#11201b] p-4 font-mono text-[11.5px] leading-relaxed text-[#e8f5f0]">
                      {jsonlPreview || copy.emptyJsonlComment}
                    </pre>
                  </section>

                  <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:p-6">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {copy.exportDiffTitle(diffPreview.length)}
                    </h2>
                    {diffPreview.length === 0 ? (
                      <p className="mt-3 rounded-xl bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-muted)]">
                        {copy.emptyDiffNotice}
                      </p>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {diffPreview.map((diff) => (
                          <div
                            key={diff.anchorTag}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 p-3.5 text-xs"
                          >
                            <p className="font-mono font-semibold text-[var(--text-muted)]">
                              [{diff.anchorTag}]
                            </p>
                            <p
                              lang="my"
                              className="mt-1.5 rounded bg-[#FEF2F2] px-2.5 py-1.5 leading-relaxed text-[#991B1B]"
                            >
                              - {diff.before}
                            </p>
                            <p
                              lang="my"
                              className="mt-1.5 rounded bg-[var(--accent-soft)] px-2.5 py-1.5 leading-relaxed text-[var(--accent)]"
                            >
                              + {diff.after}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
