import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { UI_DICTIONARY, type SiteLocale } from "./data/i18n";
import type {
  CatalogResponse,
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "./data/lectures";
import {
  detectDefaultRepoTarget,
  fetchArchiveStore,
  fetchCatalog,
  fetchDiscourseTranscripts,
  fetchSingleText,
  resolvePublicUrl,
} from "./services/catalogClient";
import { resetGitHubAdminCaches } from "./services/githubAdmin";
import {
  buildTeacherUrlSlug,
  findDiscourseByUrlParam,
  materializeCatalogCollection,
  resolveTeacherBySlug,
  type TextAssetRef,
} from "./shared/catalog";
import {
  buildBurmeseEditingPath,
  buildEditingHierarchy,
  findEditingPath,
  parseBurmeseEditingRoute,
  type BurmeseEditingRoute,
} from "./shared/burmeseEditingPortal";
import {
  pickLocalizedText,
  type AdminSession,
  type ArchiveStoreData,
  type GitHubRepoTarget,
  type PublicPageId,
  type PublicSectionId,
} from "./types/archive";
import { updatePageSeo } from "./utils/seo";
import { useMeditatorLibrary } from "./hooks/useMeditatorLibrary";
import { usePlaybackQueue } from "./hooks/usePlaybackQueue";
import {
  shareDiscourseRecord,
  shareTeacherPlaylist,
} from "./utils/shareDiscourse";
import { buildDiscourseCatalogPath, buildListSearch, DEFAULT_LIST_STATE, parseListSearch } from "./utils/listRoute";
import { latestPlayback, loadPlaybackMemory } from "./utils/playbackMemory";
import {
  applyThemeToDocument,
  loadInitialTheme,
  saveThemeMode,
  toggleThemeMode,
} from "./utils/theme";
import { getUsableForms, isPastEvent } from "./utils/publicContent";
import { countDiscourseRecordings, type DiscourseSortOption } from "./utils/archiveFilters";
import { NoteUndoToast } from "./components/NoteUndoToast";
import { TopBar } from "./components/TopBar";
import { HomeOverview } from "./components/HomeOverview";
import {
  ArchiveView,
  type AvailabilityFilter,
} from "./components/ArchiveView";
import { getDiscourseDisplayTitle } from "./utils/discourseTitle";
import {
  BilingualReader,
  localeToLangKey,
  type ReadingMode,
} from "./components/BilingualReader";
import { LineageSection } from "./components/LineageSection";
import { PracticeTipsSection } from "./components/PracticeTipsSection";
import { FavoritesSection } from "./components/FavoritesSection";
import { UtilitiesSection, type UtilityTabId } from "./components/UtilitiesSection";
import {
  REDISTRIBUTION_POLICY_COPY,
  RedistributionPolicySection,
} from "./components/RedistributionPolicySection";
import { BooksSection, findBookRecord } from "./components/BooksSection";
import { BOOKS_COPY, chapterLabel } from "./data/booksCopy";
import { getNextChapter, resolveAudioBooks } from "./utils/audioBooks";
import { Footer } from "./components/Footer";
import { AudioDock } from "./components/AudioDock";
import { BackToTopButton } from "./components/BackToTopButton";

const AdminPage = lazy(() =>
  import("./components/AdminPage").then((m) => ({ default: m.AdminPage }))
);
const BurmeseEditingPortal = lazy(() =>
  import("./components/BurmeseEditingPortal").then((m) => ({
    default: m.BurmeseEditingPortal,
  }))
);
const DriveAudioBackupPanel = lazy(() =>
  import("./components/DriveAudioBackupPanel").then((m) => ({
    default: m.DriveAudioBackupPanel,
  }))
);

const EMPTY_ARCHIVE: ArchiveStoreData = {
  version: 2,
  updatedAt: "",
  lineages: [],
  sayadaws: [],
  discourseMeta: {},
  practiceMeta: {},
  tips: [],
  visualGuides: [],
  audioBooks: [],
  bookWarnings: [],
  events: [],
  formTabs: [],
};

function hasAnyTranscriptContent(tr: LoadedTranscripts | undefined): boolean {
  if (!tr) return false;
  return Boolean(tr.raw.viet || tr.raw.eng || tr.raw.burm);
}

type AppViewMode =
  | "public"
  | "discourse-reader"
  | "practice-reader"
  | "admin"
  | "burmese-editing"
  | "drive-backup";

const SITE_LOCALE_STORAGE_KEY = "vb-site-locale-v1";

function loadInitialLocale(): SiteLocale {
  try {
    const raw = window.localStorage.getItem(SITE_LOCALE_STORAGE_KEY);
    if (raw === "vi" || raw === "en" || raw === "my") return raw;
  } catch {
    // ignore storage errors
  }
  return "vi";
}

export default function App() {
  const [locale, setLocale] = useState<SiteLocale>(() => loadInitialLocale());
  const [theme, setTheme] = useState(loadInitialTheme);
  useEffect(() => applyThemeToDocument(theme), [theme]);
  // Saved only on a press: until then the site follows the light/dark setting of the device.
  const handleToggleTheme = () => {
    const next = toggleThemeMode(theme);
    setTheme(next);
    saveThemeMode(next);
  };
  const dict = UI_DICTIONARY[locale];

  const [repoTarget, setRepoTarget] = useState<GitHubRepoTarget>(() =>
    detectDefaultRepoTarget()
  );
  const [adminSession, setAdminSession] = useState<AdminSession>(() => ({
    isAuthenticated: false,
    authMode: null,
    token: "",
    user: null,
    repoTarget: detectDefaultRepoTarget(),
    writableRepos: [],
  }));
  const [hasPendingAdminChanges, setHasPendingAdminChanges] = useState(false);

  const [viewMode, setViewMode] = useState<AppViewMode>("public");
  const [activePage, setActivePage] = useState<PublicPageId>("home");

  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [archive, setArchive] = useState<ArchiveStoreData>(EMPTY_ARCHIVE);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Discourse discovery filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLineageFilter, setSelectedLineageFilter] = useState("all");
  const [selectedSayadawFilter, setSelectedSayadawFilter] = useState("all");
  const [selectedTopicFilter, setSelectedTopicFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("all");
  const [listSort, setListSort] = useState<DiscourseSortOption>("recommended");
  const [listPage, setListPage] = useState(1);
  // Where the visitor left the discourse list, so the reader's back button returns there.
  const [listReturnUrl, setListReturnUrl] = useState<string | null>(null);

  // Cross-page Lineage/Sayadaw filter handoffs (Practice, Events, Forms)
  const [practiceLineageFilter, setPracticeLineageFilter] = useState("all");
  const [practiceSayadawFilter, setPracticeSayadawFilter] = useState("all");
  const [eventsLineageIdFilter, setEventsLineageIdFilter] = useState("all");
  const [eventsSayadawIdFilter, setEventsSayadawIdFilter] = useState("all");
  const [formsLineageIdFilter, setFormsLineageIdFilter] = useState("all");
  const [formsSayadawIdFilter, setFormsSayadawIdFilter] = useState("all");

  // Active reader & teacher playlist refs (clean slugs or legacy IDs)
  const [activeTeacherSlug, setActiveTeacherSlug] = useState<string | null>(
    null
  );
  const [activeDiscourseRef, setActiveDiscourseRef] = useState<string | null>(
    null
  );
  const [activePracticeRef, setActivePracticeRef] = useState<string | null>(
    null
  );
  const [activeBookPath, setActiveBookPath] = useState<string | null>(null);
  const [editingRoute, setEditingRoute] = useState<BurmeseEditingRoute>({
    lineage: null,
    sayadaw: null,
    discourse: null,
  });
  const [readingMode, setReadingMode] = useState<ReadingMode>("single");
  const [selectedSingleLang, setSelectedSingleLang] = useState<LanguageKey>(() =>
    localeToLangKey(loadInitialLocale())
  );
  const [parallelLangs, setParallelLangs] = useState<LanguageKey[]>([
    "viet",
    "eng",
    "burm",
  ]);

  const [activeFormTabId, setActiveFormTabId] = useState<string>("");
  const [activeUtilityTab, setActiveUtilityTab] =
    useState<UtilityTabId>("events");

  const {
    meditatorLibrary,
    setMeditatorLibrary,
    deletedNote,
    handleToggleFavorite,
    handleMovePlaylistItem,
    handleSavePersonalNote,
    handleClearPersonalNote,
    handleUndoClearNote,
    dismissDeletedNote,
  } = useMeditatorLibrary();

  const [transcriptCache, setTranscriptCache] = useState<
    Record<string, LoadedTranscripts>
  >({});
  const [loadingTranscriptId, setLoadingTranscriptId] = useState<string | null>(
    null
  );

  const loadGenerationRef = useRef(0);

  const loadAllData = useCallback(
    async (
      forceRefresh = false,
      targetOverride?: GitHubRepoTarget,
      githubTokenOverride?: string,
      ignorePendingGuard = false
    ) => {
      const generation = ++loadGenerationRef.current;
      const target = targetOverride ?? repoTarget;
      const ghToken =
        githubTokenOverride ??
        (adminSession.isAuthenticated && adminSession.authMode === "github"
          ? adminSession.token
          : undefined);

      if (forceRefresh) {
      } else {
        setIsLoadingInitial(true);
      }
      setLoadError(null);

      try {
        const [catalogData, archiveData] = await Promise.all([
          fetchCatalog(forceRefresh, target, ghToken),
          fetchArchiveStore(target, ghToken),
        ]);
        if (generation !== loadGenerationRef.current) return;

        setCatalog(catalogData);
        setArchive((prev) =>
          hasPendingAdminChanges && !ignorePendingGuard ? prev : archiveData
        );
        if (!activeFormTabId && archiveData.formTabs[0]) {
          setActiveFormTabId(archiveData.formTabs[0].id);
        }

        // Unblock first render immediately instead of waiting for every .txt file
        setIsLoadingInitial(false);

        // Hydrate transcript titles & previews in the background in small batches
        // Use the same metadata-aware, policy-checked records as the reader.
        // Otherwise the background cache can parse an independent transcript
        // as an aligned one and consume its first spoken paragraph as a title.
        const flatRecords = [
          ...materializeCatalogCollection(catalogData, archiveData.discourseMeta, "discourses"),
          ...materializeCatalogCollection(catalogData, archiveData.practiceMeta, "practice"),
        ].filter(d => Object.keys(d.textFiles).length > 0);
        const BATCH_SIZE = 10;
        for (let i = 0; i < flatRecords.length; i += BATCH_SIZE) {
          if (generation !== loadGenerationRef.current) return;
          const batch = flatRecords.slice(i, i + BATCH_SIZE);
          const loadedPairs = await Promise.all(
            batch.map(async (d) => {
              const tr = await fetchDiscourseTranscripts(
                d,
                target,
                ghToken,
                forceRefresh
              );
              return [d.id, tr] as const;
            })
          );
          if (generation !== loadGenerationRef.current) return;
          setTranscriptCache((prev) => {
            const next = { ...prev };
            for (const [id, tr] of loadedPairs) {
              if (
                hasAnyTranscriptContent(tr) ||
                !hasAnyTranscriptContent(prev[id])
              ) {
                next[id] = tr;
              }
            }
            return next;
          });
        }
      } catch (err) {
        if (generation !== loadGenerationRef.current) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Unable to load Vipassanā Bhāvanā archive."
        );
        setIsLoadingInitial(false);
      }
    },
    [
      activeFormTabId,
      adminSession.authMode,
      adminSession.isAuthenticated,
      adminSession.token,
      hasPendingAdminChanges,
      repoTarget,
    ]
  );

  useEffect(() => {
    void loadAllData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Strict separation: Discourses (assets/discourses/**) vs Practice Guides (assets/practice/**)
  const allDiscourses = useMemo<DiscourseRecord[]>(
    () => materializeCatalogCollection(catalog, archive.discourseMeta, "discourses"),
    [archive.discourseMeta, catalog],
  );

  const allPracticeGuides = useMemo<DiscourseRecord[]>(
    () => materializeCatalogCollection(catalog, archive.practiceMeta, "practice"),
    [archive.practiceMeta, catalog],
  );

  const {
    activeTrack,
    setActiveTrack,
    playlistQueue,
    playlistIndex,
    playMode,
    isAudioPlaying,
    heardIds,
    bookScope,
    isScopeEnded,
    handlePlayingChange,
    toggleNonce,
    seekRequest,
    setSeekRequest,
    handleCyclePlayMode,
    handleCloseDock,
    handleTogglePlayback,
    handlePlayAudio,
    handlePlayPlaylistQueue,
    handlePlayBook,
    handleTrackEnded,
    handlePlayPlaylistStep,
  } = usePlaybackQueue({
    dict,
    transcriptCache,
    allDiscourses,
    allPracticeGuides,
  });

  const allRecords = useMemo(
    () => [...allDiscourses, ...allPracticeGuides],
    [allDiscourses, allPracticeGuides]
  );

  // Kept apart from `allRecords`, so book tracks never enter the talks list, its search or its queue.
  const bookRecords = useMemo<DiscourseRecord[]>(
    () => (catalog?.books ?? []).flatMap((b) => b.records),
    [catalog]
  );

  const audioBooks = useMemo(
    () =>
      resolveAudioBooks(
        [
          ...(archive.audioBooks ?? []),
          ...(catalog?.books ?? []).map((b) => b.book),
        ],
        [...allDiscourses, ...bookRecords],
        archive.discourseMeta
      ),
    [
      allDiscourses,
      archive.audioBooks,
      archive.discourseMeta,
      bookRecords,
      catalog,
    ]
  );
  const activeBook =
    activePage === "books"
      ? audioBooks.find((b) => b.id === activeBookPath?.split("/")[0])
      : undefined;
  const activeBookRecord = findBookRecord(activeBook, activeBookPath ?? "");

  const favoriteIdSet = useMemo(
    () => new Set(Object.keys(meditatorLibrary.favorites)),
    [meditatorLibrary.favorites]
  );

  const noteIdSet = useMemo(
    () =>
      new Set(
        Object.entries(meditatorLibrary.notes)
          .filter(([, n]) => n.content.trim().length > 0)
          .map(([id]) => id)
      ),
    [meditatorLibrary.notes]
  );

  const totalSavedLibraryCount = useMemo(() => {
    const ids = new Set<string>([...favoriteIdSet, ...noteIdSet]);
    return allRecords.filter((r) => ids.has(r.id)).length;
  }, [allRecords, favoriteIdSet, noteIdSet]);

  const activeDiscourse = useMemo(
    () =>
      activeDiscourseRef
        ? findDiscourseByUrlParam(allDiscourses, activeDiscourseRef)
        : null,
    [activeDiscourseRef, allDiscourses]
  );

  const activePracticeGuide = useMemo(
    () =>
      activePracticeRef
        ? findDiscourseByUrlParam(allPracticeGuides, activePracticeRef)
        : null,
    [activePracticeRef, allPracticeGuides]
  );

  // DECISION (ADR-021): visitors only see activities that have not ended and forms that work.
  const upcomingEvents = useMemo(
    () => archive.events.filter((ev) => !isPastEvent(ev)),
    [archive.events]
  );
  const pastEvents = useMemo(
    () => archive.events.filter((ev) => isPastEvent(ev)),
    [archive.events]
  );
  const usableForms = useMemo(
    () => getUsableForms(archive.formTabs),
    [archive.formTabs]
  );

  const activeReaderRecord =
    viewMode === "discourse-reader"
      ? activeDiscourse
      : viewMode === "practice-reader"
        ? activePracticeGuide
        : null;

  const applyListSearch = useCallback((search: string) => {
    const state = parseListSearch(search);
    setSearchQuery(state.query);
    setSelectedLineageFilter(state.lineage);
    setAvailabilityFilter(state.availability);
    setListSort(state.sort);
    setListPage(state.page);
    setSelectedTopicFilter(state.topic);
  }, []);

  const syncFromLocationRef = useRef<() => void>(() => {});

  // Sync URL pathname & hash for multi-page routing, Discourse Reader, Practice Reader, and Admin
  useEffect(() => {
    const syncFromLocation = () => {
      const basePath = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
      let relPath = window.location.pathname;
      if (basePath && basePath !== "/" && relPath.startsWith(basePath)) {
        relPath = relPath.slice(basePath.length);
      }
      relPath = relPath.replace(/^\/+|\/+$/g, "");

      // Gracefully redirect legacy /dhamma_content/* URLs when served from custom domain root (/)
      if (
        (!basePath || basePath === "/") &&
        (relPath === "dhamma_content" || relPath.startsWith("dhamma_content/"))
      ) {
        relPath =
          relPath === "dhamma_content"
            ? ""
            : relPath.slice("dhamma_content/".length);
        const normalizedUrl = resolvePublicUrl(
          `/${relPath}${window.location.hash}`
        );
        window.history.replaceState(null, "", normalizedUrl);
      }

      const validSections: PublicSectionId[] = [
        "discourses",
        "books",
        "lineage",
        "tips",
        "favorites",
        "utilities",
        "events",
        "forms",
      ];

      if (relPath === "admin" || relPath.endsWith("/admin")) {
        setViewMode("admin");
        return;
      }
      if (relPath === "drive-backup" || relPath.endsWith("/drive-backup")) {
        setViewMode("drive-backup");
        return;
      }
      const editRoute = parseBurmeseEditingRoute(relPath);
      if (editRoute) {
        setEditingRoute(editRoute);
        // Upgrade shared links to the page's current address; `?slug=` is resolved after the catalog loads.
        const canonical = buildBurmeseEditingPath(editRoute);
        if (`/${relPath}` !== canonical) {
          window.history.replaceState(
            null,
            "",
            resolvePublicUrl(`${canonical}${window.location.search}`)
          );
        }
        setActiveTrack(null);
        setViewMode("burmese-editing");
        return;
      }
      if (relPath.startsWith("teacher/")) {
        const rawSlug = relPath.slice("teacher/".length).replace(/^\/+|\/+$/g, "");
        if (rawSlug) {
          setActiveTeacherSlug(rawSlug);
          setActiveDiscourseRef(null);
          setActivePracticeRef(null);
          applyListSearch(window.location.search);
          setActivePage("discourses");
          setViewMode("public");
          return;
        }
      }
      if (relPath.startsWith("discourse/")) {
        const ref = relPath.slice("discourse/".length);
        if (ref) {
          setActiveDiscourseRef(ref);
          setActivePage("discourses");
          setViewMode("discourse-reader");
          return;
        }
      }
      if (relPath.startsWith("practice/")) {
        const ref = relPath.slice("practice/".length);
        if (ref) {
          setActivePracticeRef(ref);
          setActivePage("tips");
          setViewMode("practice-reader");
          return;
        }
      }
      if (relPath === "books" || relPath.startsWith("books/")) {
        setActiveTeacherSlug(null);
        setActiveBookPath(relPath.slice("books/".length) || null);
        setActivePage("books");
        setViewMode("public");
        return;
      }
      if (relPath === "practice") {
        setActiveTeacherSlug(null);
        setViewMode("public");
        setActivePage("tips");
        return;
      }
      if (relPath === "playlist") {
        setActiveTeacherSlug(null);
        setViewMode("public");
        setActivePage("favorites");
        return;
      }
      if (relPath === "redistribution-policy") {
        setActiveTeacherSlug(null);
        setViewMode("public");
        setActivePage("redistribution-policy");
        return;
      }
      if (validSections.includes(relPath as PublicSectionId)) {
        const sec = relPath as PublicSectionId;
        setViewMode("public");
        if (sec === "discourses") {
          const params = new URLSearchParams(window.location.search);
          const sayadawParam = params.get("sayadaw")?.trim() || "";
          const lineageParam = params.get("lineage")?.trim() || "";
          applyListSearch(window.location.search);
          if (sayadawParam) {
            const teacherSlug = buildTeacherUrlSlug(sayadawParam);
            setActiveTeacherSlug(teacherSlug);
            setSelectedSayadawFilter(sayadawParam);
            setSelectedLineageFilter(lineageParam || "all");
            window.history.replaceState(
              null,
              "",
              resolvePublicUrl(`/teacher/${teacherSlug}`)
            );
          } else {
            setActiveTeacherSlug(null);
            setSelectedSayadawFilter("all");
          }
          setActivePage("discourses");
          return;
        }
        setActiveTeacherSlug(null);
        if (sec === "events" || sec === "forms") {
          setActiveUtilityTab(sec);
          setActivePage("utilities");
        } else {
          setActivePage(sec);
        }
        return;
      }

      // Backward compatibility: seamlessly accept legacy `#...` URLs and upgrade to clean indexable paths
      const hash = window.location.hash.replace(/^#/, "");
      if (hash === "admin") {
        setViewMode("admin");
        window.history.replaceState(null, "", resolvePublicUrl("/admin"));
        return;
      }
      if (hash === "drive-backup") {
        setViewMode("drive-backup");
        window.history.replaceState(null, "", resolvePublicUrl("/drive-backup"));
        return;
      }
      const [hashPath, hashQuery = ""] = hash.split("?");
      const hashEditRoute = parseBurmeseEditingRoute(hashPath);
      if (hashEditRoute) {
        setEditingRoute(hashEditRoute);
        setActiveTrack(null);
        setViewMode("burmese-editing");
        window.history.replaceState(
          null,
          "",
          resolvePublicUrl(
            `${buildBurmeseEditingPath(hashEditRoute)}${hashQuery ? `?${hashQuery}` : ""}`
          )
        );
        return;
      }
      if (hash.startsWith("teacher/")) {
        const rawSlug = hash.slice("teacher/".length).replace(/^\/+|\/+$/g, "");
        if (rawSlug) {
          setActiveTeacherSlug(rawSlug);
          setActiveDiscourseRef(null);
          setActivePracticeRef(null);
          setActivePage("discourses");
          setViewMode("public");
          window.history.replaceState(
            null,
            "",
            resolvePublicUrl(`/teacher/${rawSlug}`)
          );
          return;
        }
      }
      if (hash.startsWith("discourse/")) {
        const ref = hash.slice("discourse/".length);
        if (ref) {
          setActiveDiscourseRef(ref);
          setActivePage("discourses");
          setViewMode("discourse-reader");
          window.history.replaceState(
            null,
            "",
            resolvePublicUrl(`/discourse/${ref}`)
          );
        }
        return;
      }
      if (hash.startsWith("practice/")) {
        const ref = hash.slice("practice/".length);
        if (ref) {
          setActivePracticeRef(ref);
          setActivePage("tips");
          setViewMode("practice-reader");
          window.history.replaceState(
            null,
            "",
            resolvePublicUrl(`/practice/${ref}`)
          );
        }
        return;
      }
      if (hash === "practice") {
        setActiveTeacherSlug(null);
        setViewMode("public");
        setActivePage("tips");
        window.history.replaceState(null, "", resolvePublicUrl("/tips"));
        return;
      }
      if (hash === "playlist") {
        setActiveTeacherSlug(null);
        setViewMode("public");
        setActivePage("favorites");
        window.history.replaceState(null, "", resolvePublicUrl("/favorites"));
        return;
      }
      if (hash === "redistribution-policy") {
        setActiveTeacherSlug(null);
        setViewMode("public");
        setActivePage("redistribution-policy");
        window.history.replaceState(
          null,
          "",
          resolvePublicUrl("/redistribution-policy")
        );
        return;
      }
      if (validSections.includes(hash as PublicSectionId)) {
        const sec = hash as PublicSectionId;
        setActiveTeacherSlug(null);
        setViewMode("public");
        if (sec === "discourses") {
          setSelectedLineageFilter("all");
          setSelectedSayadawFilter("all");
        }
        if (sec === "events" || sec === "forms") {
          setActiveUtilityTab(sec);
          setActivePage("utilities");
        } else {
          setActivePage(sec);
        }
        window.history.replaceState(null, "", resolvePublicUrl(`/${sec}`));
        return;
      }

      setActiveTeacherSlug(null);
      setViewMode("public");
      setActivePage("home");
    };
    syncFromLocationRef.current = syncFromLocation;
    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener("popstate", syncFromLocation);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      window.removeEventListener("popstate", syncFromLocation);
    };
  }, [applyListSearch]);

  // DECISION (ADR-021): the list's search, filters, order and page live in the address, so Back,
  // reload and shared links all return to the same place.
  useEffect(() => {
    if (viewMode !== "public" || activePage !== "discourses") return;
    const search = buildListSearch({
      query: searchQuery,
      // On a teacher page the lineage follows from the teacher.
      lineage: activeTeacherSlug ? "all" : selectedLineageFilter,
      topic: selectedTopicFilter,
      availability: availabilityFilter,
      sort: listSort,
      page: listPage,
    });
    if (window.location.search !== search) {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${search}`
      );
    }
  }, [
    activePage,
    activeTeacherSlug,
    availabilityFilter,
    listPage,
    listSort,
    searchQuery,
    selectedLineageFilter,
    selectedTopicFilter,
    viewMode,
  ]);

  // Resolve `/teacher/<slug>` into exact Sayadaw & Lineage filters once archive/catalog load
  useEffect(() => {
    if (!activeTeacherSlug) return;
    const resolved = resolveTeacherBySlug(
      activeTeacherSlug,
      archive.sayadaws,
      archive.lineages,
      allDiscourses
    );
    if (!resolved) return;
    setSelectedSayadawFilter(resolved.sayadawName);
    setSelectedLineageFilter(resolved.lineageName || "all");
    if (viewMode === "public" && activePage === "discourses") {
      const expectedPath = resolvePublicUrl(`/teacher/${resolved.slug}`);
      if (window.location.pathname !== expectedPath || window.location.hash) {
        window.history.replaceState(
          window.history.state,
          "",
          `${expectedPath}${window.location.search}`
        );
      }
    }
  }, [
    activePage,
    activeTeacherSlug,
    allDiscourses,
    archive.lineages,
    archive.sayadaws,
    viewMode,
  ]);

  // Automatically normalize legacy encoded/hash URLs to clean canonical slugs
  useEffect(() => {
    if (viewMode === "discourse-reader" && activeDiscourse) {
      const expectedPath = resolvePublicUrl(
        `/discourse/${activeDiscourse.urlSlug}`
      );
      if (window.location.pathname !== expectedPath || window.location.hash) {
        window.history.replaceState(null, "", expectedPath);
      }
    } else if (viewMode === "practice-reader" && activePracticeGuide) {
      const expectedPath = resolvePublicUrl(
        `/practice/${activePracticeGuide.urlSlug}`
      );
      if (window.location.pathname !== expectedPath || window.location.hash) {
        window.history.replaceState(null, "", expectedPath);
      }
    }
  }, [activeDiscourse, activePracticeGuide, viewMode]);

  // On-demand transcript hydration when opening any Discourse or Practice Reader
  useEffect(() => {
    if (!activeReaderRecord) return;
    const existing = transcriptCache[activeReaderRecord.id];
    const hasFiles = Object.keys(activeReaderRecord.textFiles).length > 0;
    if (!hasFiles || hasAnyTranscriptContent(existing)) return;

    let cancelled = false;
    const ghToken =
      adminSession.isAuthenticated && adminSession.authMode === "github"
        ? adminSession.token
        : undefined;

    setLoadingTranscriptId(activeReaderRecord.id);
    fetchDiscourseTranscripts(activeReaderRecord, repoTarget, ghToken)
      .then((tr) => {
        if (!cancelled && hasAnyTranscriptContent(tr)) {
          setTranscriptCache((prev) => ({
            ...prev,
            [activeReaderRecord.id]: tr,
          }));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingTranscriptId((curr) =>
            curr === activeReaderRecord.id ? null : curr
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    activeReaderRecord,
    adminSession.authMode,
    adminSession.isAuthenticated,
    adminSession.token,
    repoTarget,
    transcriptCache,
  ]);

  // Dynamic SEO updates across all dedicated pages and readers
  useEffect(() => {
    if (activeReaderRecord) {
      const tr = transcriptCache[activeReaderRecord.id];
      const { primary } = getDiscourseDisplayTitle(
        activeReaderRecord,
        tr,
        locale
      );
      const excerpt =
        (locale === "vi"
          ? tr?.previews.viet || tr?.previews.eng
          : locale === "my"
            ? tr?.previews.burm || tr?.previews.eng
            : tr?.previews.eng || tr?.previews.viet) || dict.pageDescription;
      updatePageSeo({
        locale,
        pageTitle: `${primary} — ${dict.brand}`,
        pageDescription: excerpt.slice(0, 158),
        discourse: activeReaderRecord,
        transcripts: tr,
      });
      return;
    }

    const sectionTitleMap: Record<PublicSectionId, string> = {
      discourses: `${dict.navDiscourses} — ${dict.brand}`,
      books: `${
        activeBook
          ? [
              activeBookRecord &&
                getDiscourseDisplayTitle(activeBookRecord, undefined, locale)
                  .primary,
              pickLocalizedText(activeBook.title, locale),
            ]
              .filter(Boolean)
              .join(" — ")
          : BOOKS_COPY[locale].title
      } — ${dict.brand}`,
      lineage: `${dict.navLineage} — ${dict.brand}`,
      tips: `${dict.navTips} — ${dict.brand}`,
      favorites: `${dict.navMyLibrary} — ${dict.brand}`,
      utilities: `${dict.navUtilities} — ${dict.brand}`,
      events: `${dict.navEvents} — ${dict.brand}`,
      forms: `${dict.navForms} — ${dict.brand}`,
    };

    const isTeacherPlaylistView =
      viewMode === "public" &&
      activePage === "discourses" &&
      selectedSayadawFilter !== "all";

    const pageTitle =
      viewMode === "admin"
        ? `${dict.navAdmin} — ${dict.brand}`
        : viewMode === "drive-backup"
          ? `Google Drive Audio Backup — ${dict.brand}`
          : viewMode === "burmese-editing"
            ? `Burmese Proofreading — ${dict.brand}`
            : isTeacherPlaylistView
            ? `${selectedSayadawFilter} — ${dict.navDiscourses} — ${dict.brand}`
            : activePage === "home"
              ? dict.pageTitle
              : activePage === "redistribution-policy"
                ? `${REDISTRIBUTION_POLICY_COPY[locale].title} — ${dict.brand}`
                : sectionTitleMap[activePage];

    const pageDescription =
      activePage === "redistribution-policy"
        ? REDISTRIBUTION_POLICY_COPY[locale].seoDescription
        : isTeacherPlaylistView
          ? `${dict.navDiscourses} — ${selectedSayadawFilter}${
              selectedLineageFilter !== "all" ? ` (${selectedLineageFilter})` : ""
            } · ${dict.brand}`
          : activePage === "books"
            ? pickLocalizedText(activeBook?.description, locale) ||
              BOOKS_COPY[locale].subtitle
            : dict.pageDescription;

    updatePageSeo({
      locale,
      pageTitle,
      pageDescription,
      extraKeywords: isTeacherPlaylistView
        ? [
            selectedSayadawFilter,
            ...(selectedLineageFilter !== "all" ? [selectedLineageFilter] : []),
          ]
        : [],
      events: upcomingEvents,
      noIndex:
        viewMode === "admin" ||
        viewMode === "drive-backup" ||
        viewMode === "burmese-editing" ||
        activePage === "favorites",
    });
  }, [
    activeBook,
    activeBookRecord,
    activePage,
    activeReaderRecord,
    dict.brand,
    dict.navAdmin,
    dict.navDiscourses,
    dict.navEvents,
    dict.navForms,
    dict.navLineage,
    dict.navMyLibrary,
    dict.navTips,
    dict.navUtilities,
    dict.pageDescription,
    dict.pageTitle,
    locale,
    selectedLineageFilter,
    selectedSayadawFilter,
    transcriptCache,
    upcomingEvents,
    viewMode,
  ]);

  const handleChangeLocale = useCallback((nextLocale: SiteLocale) => {
    setLocale(nextLocale);
    setSelectedSingleLang(localeToLangKey(nextLocale));
    try {
      window.localStorage.setItem(SITE_LOCALE_STORAGE_KEY, nextLocale);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleGoHome = useCallback(() => {
    setViewMode("public");
    setActiveTeacherSlug(null);
    setActiveDiscourseRef(null);
    setActivePracticeRef(null);
    setSearchQuery("");
    setActivePage("home");
    window.history.pushState(null, "", resolvePublicUrl("/"));
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleOpenRedistributionPolicy = useCallback(() => {
    setViewMode("public");
    setActiveTeacherSlug(null);
    setActiveDiscourseRef(null);
    setActivePracticeRef(null);
    setActivePage("redistribution-policy");
    window.history.pushState(
      null,
      "",
      resolvePublicUrl("/redistribution-policy")
    );
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleNavigateSection = useCallback((section: PublicSectionId) => {
    setViewMode("public");
    setActiveTeacherSlug(null);
    setActiveDiscourseRef(null);
    setActivePracticeRef(null);
    // A menu press always opens the whole section. Links that carry a filter set it afterwards.
    setSelectedLineageFilter("all");
    setSelectedSayadawFilter("all");
    setSelectedTopicFilter("all");
    setAvailabilityFilter("all");
    setSearchQuery("");
    setListSort("recommended");
    setListPage(1);
    setPracticeLineageFilter("all");
    setPracticeSayadawFilter("all");
    setEventsLineageIdFilter("all");
    setEventsSayadawIdFilter("all");
    setFormsLineageIdFilter("all");
    setFormsSayadawIdFilter("all");
    setActiveBookPath(null);
    if (section === "events" || section === "forms") {
      setActiveUtilityTab(section);
      setActivePage("utilities");
      window.history.pushState(null, "", resolvePublicUrl(`/${section}`));
    } else {
      setActivePage(section);
      window.history.pushState(null, "", resolvePublicUrl(`/${section}`));
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  // Opening a topic is a step of its own, so Back returns to where the visitor chose it.
  const handleOpenTopic = useCallback(
    (topicId: string) => {
      handleNavigateSection("discourses");
      if (topicId === "all") return;
      setSelectedTopicFilter(topicId);
      window.history.replaceState(
        null,
        "",
        resolvePublicUrl(
          `/discourses${buildListSearch({ ...DEFAULT_LIST_STATE, topic: topicId })}`
        )
      );
    },
    [handleNavigateSection]
  );

  const handleOpenBook = useCallback((bookPath: string | null) => {
    setActiveBookPath(bookPath);
    setActivePage("books");
    setViewMode("public");
    window.history.pushState(
      null,
      "",
      resolvePublicUrl(bookPath ? `/books/${bookPath}` : "/books")
    );
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleOpenTeacherPlaylist = useCallback(
    (lineageName: string, sayadawName: string) => {
      const cleanSayadaw = sayadawName.trim();
      const cleanLineage = lineageName.trim();
      setViewMode("public");
      setActiveDiscourseRef(null);
      setActivePracticeRef(null);
      setActivePage("discourses");
      setSearchQuery("");
      setSelectedTopicFilter("all");
      setAvailabilityFilter("all");
      setListSort("recommended");
      setListPage(1);
      if (cleanSayadaw && cleanSayadaw !== "all") {
        const slug = buildTeacherUrlSlug(cleanSayadaw);
        setActiveTeacherSlug(slug);
        setSelectedLineageFilter(cleanLineage || "all");
        setSelectedSayadawFilter(cleanSayadaw);
        window.history.pushState(null, "", resolvePublicUrl(buildDiscourseCatalogPath(cleanLineage,cleanSayadaw)));
      } else {
        setActiveTeacherSlug(null);
        setSelectedLineageFilter(cleanLineage || "all");
        setSelectedSayadawFilter("all");
        window.history.pushState(null, "", resolvePublicUrl(buildDiscourseCatalogPath(cleanLineage)));
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    []
  );

  const handleSelectSayadawFilter = useCallback((nextSayadaw: string) => {
    setSelectedSayadawFilter(nextSayadaw);
    if (nextSayadaw && nextSayadaw !== "all") {
      const slug = buildTeacherUrlSlug(nextSayadaw);
      setActiveTeacherSlug(slug);
      const targetPath = resolvePublicUrl(`/teacher/${slug}`);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, "", targetPath);
      }
    } else {
      setActiveTeacherSlug(null);
      const targetPath = resolvePublicUrl("/discourses");
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, "", targetPath);
      }
    }
  }, []);

  const handleBackToList = useCallback(() => {
    if (!listReturnUrl) {
      handleNavigateSection("discourses");
      return;
    }
    window.history.pushState(null, "", listReturnUrl);
    syncFromLocationRef.current();
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [handleNavigateSection, listReturnUrl]);

  const handleOpenDiscourse = useCallback((discourse: DiscourseRecord) => {
    if (viewMode === "public") {
      setListReturnUrl(
        activePage === "discourses" || activePage === "books"
          ? `${window.location.pathname}${window.location.search}`
          : null
      );
    }
    setActiveDiscourseRef(discourse.urlSlug);
    setActivePracticeRef(null);
    setActivePage("discourses");
    setViewMode("discourse-reader");
    window.history.pushState(
      null,
      "",
      resolvePublicUrl(`/discourse/${discourse.urlSlug}`)
    );
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [activePage, viewMode]);

  const handleOpenPractice = useCallback((guide: DiscourseRecord) => {
    setActivePracticeRef(guide.urlSlug);
    setActiveDiscourseRef(null);
    setActivePage("tips");
    setViewMode("practice-reader");
    window.history.pushState(
      null,
      "",
      resolvePublicUrl(`/practice/${guide.urlSlug}`)
    );
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleOpenAdmin = useCallback(() => {
    setViewMode("admin");
    window.history.pushState(null, "", resolvePublicUrl("/admin"));
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleOpenDriveBackup = useCallback(() => {
    setViewMode("drive-backup");
    window.history.pushState(null, "", resolvePublicUrl("/drive-backup"));
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleNavigateEditingPath = useCallback((path: string) => {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const parsed = parseBurmeseEditingRoute(normalizedPath);
    if (parsed) {
      setEditingRoute(parsed);
    }
    setActiveTrack(null);
    setViewMode("burmese-editing");
    window.history.pushState(null, "", resolvePublicUrl(normalizedPath));
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const findProofreadPath = useCallback(
    (urlSlug: string) =>
      findEditingPath(
        buildEditingHierarchy(allRecords, archive.lineages, archive.sayadaws),
        urlSlug
      ),
    [archive.lineages, archive.sayadaws, allRecords]
  );

  const handleOpenBurmeseProofread = useCallback(
    (record?: DiscourseRecord) =>
      handleNavigateEditingPath(findProofreadPath(record?.urlSlug ?? "")),
    [findProofreadPath, handleNavigateEditingPath]
  );

  // Links from the previous proofread page: `/proofread?collection=…&slug=…`.
  useEffect(() => {
    if (viewMode !== "burmese-editing" || allRecords.length === 0) return;
    const slug = new URLSearchParams(window.location.search).get("slug")?.trim();
    if (!slug) return;
    const path = findProofreadPath(slug);
    window.history.replaceState(null, "", resolvePublicUrl(path));
    const target = parseBurmeseEditingRoute(path);
    if (target) setEditingRoute(target);
  }, [allRecords, findProofreadPath, viewMode]);

  const handleShareRecord = useCallback(
    (record: DiscourseRecord) => {
      const tr = transcriptCache[record.id];
      const { primary } = getDiscourseDisplayTitle(record, tr, locale);
      return shareDiscourseRecord({
        record,
        title: primary,
        sayadaw: record.sayadaw !== "Unknown" ? record.sayadaw : undefined,
      });
    },
    [locale, transcriptCache]
  );

  const handleShareTeacherPlaylist = useCallback(
    (sayadawName: string, lineageName?: string) => {
      return shareTeacherPlaylist({
        sayadawName,
        lineageName:
          lineageName && lineageName !== "all" ? lineageName : undefined,
        title: `${sayadawName} — ${dict.navDiscourses} — ${dict.brand}`,
      });
    },
    [dict.brand, dict.navDiscourses]
  );

  const handleOpenSavedRecord = useCallback(
    (record: DiscourseRecord) => {
      if (record.collection === "books") {
        handleOpenBook(record.urlSlug);
      } else if (record.collection === "practice") {
        handleOpenPractice(record);
      } else {
        handleOpenDiscourse(record);
      }
    },
    [handleOpenBook, handleOpenDiscourse, handleOpenPractice]
  );

  // ADR-021: original transcript cues default to Burmese. A verified language-specific
  // reading cue supplies its own language explicitly; never apply original time to that reading.
  const handleSeekAudio = useCallback(
    (seconds: number, lang: LanguageKey = "burm") => {
      if (!activeReaderRecord?.audioFiles[lang] || !Number.isFinite(seconds) || seconds < 0) return;
      if (activeTrack?.id !== `${activeReaderRecord.id}:${lang}`) {
        handlePlayAudio(activeReaderRecord, lang);
      }
      setSeekRequest({ seconds, nonce: Date.now() });
    },
    [activeReaderRecord, activeTrack, handlePlayAudio]
  );

  // On the discourse list the strip stays put once playback starts, so rows never jump under a finger.
  const canOfferContinue =
    viewMode === "public" &&
    (activePage === "discourses" || (activePage === "home" && !activeTrack));
  const continueItem = useMemo(() => {
    if (!canOfferContinue) return null;
    const last = latestPlayback(loadPlaybackMemory());
    if (!last) return null;
    const splitAt = last.trackId.lastIndexOf(":");
    const lang = last.trackId.slice(splitAt + 1) as LanguageKey;
    const record = [...allRecords, ...bookRecords].find(
      (r) => r.id === last.trackId.slice(0, splitAt)
    );
    return record?.audioFiles[lang]
      ? { record, lang, seconds: last.seconds, duration: last.duration }
      : null;
  }, [canOfferContinue, allRecords, bookRecords]);
  const continueSummary = continueItem && {
    trackId: `${continueItem.record.id}:${continueItem.lang}`,
    title: getDiscourseDisplayTitle(
      continueItem.record,
      transcriptCache[continueItem.record.id],
      locale
    ).primary,
    seconds: continueItem.seconds,
    duration: continueItem.duration,
  };

  // A book track goes on within its own chapter, not through a teacher's talks.
  const handleContinueListening = () => {
    if (!continueItem) return;
    const { record, lang } = continueItem;
    const book =
      record.collection === "books" &&
      audioBooks.find((b) => b.id === record.urlSlug.split("/")[0]);
    const chapter =
      book &&
      book.chapters.find((c) => c.records.some((r) => r.id === record.id));
    if (book && chapter) {
      handlePlayBook({ book, chapterId: chapter.id, lang }, record.id);
    } else {
      handlePlayAudio(record, lang);
    }
  };

  const loadBookText = useCallback(
    (ref: TextAssetRef) =>
      fetchSingleText(
        ref,
        repoTarget,
        adminSession.isAuthenticated && adminSession.authMode === "github"
          ? adminSession.token
          : undefined
      ),
    [
      adminSession.authMode,
      adminSession.isAuthenticated,
      adminSession.token,
      repoTarget,
    ]
  );

  const searchableRecords = useMemo(
    () => allDiscourses.filter((d) => Object.keys(d.textFiles).length > 0),
    [allDiscourses]
  );
  const searchProgress = {
    loaded: searchableRecords.filter((d) => transcriptCache[d.id]).length,
    total: searchableRecords.length,
  };

  const totalAudioCount = useMemo(
    () =>
      allDiscourses.reduce(
        (sum, d) => sum + countDiscourseRecordings(d),
        0
      ),
    [allDiscourses]
  );

  // Lineages that are still being prepared are listed on their page but not counted as available.
  const totalLineageCount = useMemo(
    () =>
      new Set(allDiscourses.map((d) => d.lineage.toLowerCase()).filter(Boolean))
        .size,
    [allDiscourses]
  );

  const handleAdminLogout = useCallback(() => {
    resetGitHubAdminCaches();
    setAdminSession((prev) => ({
      ...prev,
      isAuthenticated: false,
      authMode: null,
      token: "",
      githubToken: undefined,
      user: null,
    }));
    setHasPendingAdminChanges(false);
  }, []);

  const handleHydrateTranscript = useCallback(
    (discourseId: string, loaded: LoadedTranscripts) => {
      if (!hasAnyTranscriptContent(loaded)) return;
      setTranscriptCache((prev) => ({
        ...prev,
        [discourseId]: loaded,
      }));
    },
    []
  );

  const topBarViewMode: "public" | "reader" | "admin" =
    viewMode === "admin" || viewMode === "drive-backup"
      ? "admin"
      : viewMode === "public"
        ? "public"
        : "reader";

  const topBarActiveSection: PublicSectionId | "home" | "admin" =
    viewMode === "admin" || viewMode === "drive-backup"
      ? "admin"
      : viewMode === "discourse-reader"
        ? "discourses"
        : viewMode === "practice-reader"
          ? "tips"
          : activePage === "redistribution-policy"
            ? "home"
            : activePage;

  // The section joins the main menu only while it has something current to offer.
  const utilitiesNavLabel =
    usableForms.length > 0
      ? dict.navUtilities
      : upcomingEvents.length > 0
        ? dict.navEvents
        : undefined;

  const booksCopy = BOOKS_COPY[locale];
  const labelChapter = (chapterId: string | undefined) => {
    const chapter = bookScope?.book.chapters.find((c) => c.id === chapterId);
    return chapter ? chapterLabel(booksCopy, chapter, locale) : "";
  };
  const bookTitle = pickLocalizedText(bookScope?.book.title, locale);
  // Follows the talk, so "whole book" shows which chapter is being heard.
  const scopeLabel =
    bookScope &&
    (bookScope.book.chapters.length > 1
      ? labelChapter(
          bookScope.book.chapters.find((c) =>
            c.records.some((r) => r.id === activeTrack?.discourseId)
          )?.id
        )
      : bookTitle);
  const nextChapter = bookScope && getNextChapter(bookScope);
  const endNotice =
    bookScope && isScopeEnded
      ? {
          text: bookScope.chapterId && bookScope.book.chapters.length > 1
            ? booksCopy.chapterEnded(labelChapter(bookScope.chapterId))
            : booksCopy.bookEnded(bookTitle),
          ...(nextChapter && {
            actionLabel: booksCopy.playNextChapter(labelChapter(nextChapter.id)),
            onAction: () =>
              handlePlayBook({ ...bookScope, chapterId: nextChapter.id }),
          }),
        }
      : null;

  return (
    <div
      lang={locale}
      className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200"
    >
      {viewMode !== "burmese-editing" && (
        <TopBar
          dict={dict}
          locale={locale}
          viewMode={topBarViewMode}
          activeSection={topBarActiveSection}
          favoritesCount={totalSavedLibraryCount}
          utilitiesLabel={utilitiesNavLabel}
          booksLabel={audioBooks.length > 0 ? booksCopy.nav : undefined}
          adminSession={adminSession}
          hasPendingAdminChanges={hasPendingAdminChanges}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onChangeLocale={handleChangeLocale}
          onGoHome={handleGoHome}
          onNavigateSection={handleNavigateSection}
          onOpenAdmin={handleOpenAdmin}
          onLogoutAdmin={handleAdminLogout}
        />
      )}

      <main className="flex-1">
        {viewMode === "admin" ? (
          <Suspense
            fallback={
              <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-center px-5 py-28 text-center">
                <Loader2
                  className="h-6 w-6 animate-spin text-[var(--accent)]"
                  aria-hidden="true"
                />
              </div>
            }
          >
            <AdminPage
              dict={dict}
              locale={locale}
              session={adminSession}
              archive={archive}
              allDiscourses={allDiscourses}
              allPracticeGuides={allPracticeGuides}
              audioBooks={audioBooks}
              transcriptCache={transcriptCache}
              hasPendingChanges={hasPendingAdminChanges}
              onLoginSuccess={(nextSession) => {
                setAdminSession(nextSession);
                setRepoTarget(nextSession.repoTarget);
                if (nextSession.authMode === "github" && nextSession.token) {
                  void loadAllData(
                    true,
                    nextSession.repoTarget,
                    nextSession.token,
                    true
                  );
                }
              }}
              onChangeRepoTarget={(nextTarget) => {
                setRepoTarget(nextTarget);
                setAdminSession((prev) => ({ ...prev, repoTarget: nextTarget }));
                void loadAllData(true, nextTarget, undefined, true);
              }}
              onLogout={() => {
                handleAdminLogout();
                handleGoHome();
              }}
              onUpdateArchive={(nextArchive, markPending = true) => {
                setArchive(nextArchive);
                if (markPending) setHasPendingAdminChanges(true);
              }}
              onMarkPublished={() => setHasPendingAdminChanges(false)}
              onRefreshCatalog={() =>
                loadAllData(true, undefined, undefined, true)
              }
              onHydrateTranscript={handleHydrateTranscript}
              onBackToSite={handleGoHome}
              onOpenProofreadPage={() => handleOpenBurmeseProofread()}
              onOpenDriveBackup={handleOpenDriveBackup}
            />
          </Suspense>
        ) : isLoadingInitial ? (
          <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-center px-5 py-28 text-center">
            <Loader2
              className="h-6 w-6 animate-spin text-[var(--accent)]"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              {dict.loadingArchive}
            </p>
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-xl px-5 py-24 text-center">
            <p className="font-serif text-2xl font-medium text-[var(--text-primary)]">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void loadAllData(true)}
              className="mt-5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              {dict.retry}
            </button>
          </div>
        ) : viewMode === "drive-backup" ? (
          <Suspense
            fallback={
              <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-center px-5 py-28 text-center">
                <Loader2
                  className="h-6 w-6 animate-spin text-[var(--accent)]"
                  aria-hidden="true"
                />
              </div>
            }
          >
            <DriveAudioBackupPanel
              locale={locale}
              books={audioBooks}
              allDiscourses={allDiscourses}
              allPracticeGuides={allPracticeGuides}
              onBackToSite={handleGoHome}
            />
          </Suspense>
        ) : viewMode === "burmese-editing" ? (
          <Suspense
            fallback={
              <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-center px-5 py-28 text-center">
                <Loader2
                  className="h-6 w-6 animate-spin text-[var(--accent)]"
                  aria-hidden="true"
                />
              </div>
            }
          >
            <BurmeseEditingPortal
              locale={locale}
              onChangeLocale={handleChangeLocale}
              route={editingRoute}
              allDiscourses={allRecords}
              lineages={archive.lineages}
              sayadaws={archive.sayadaws}
              repoTarget={repoTarget}
              onNavigate={handleNavigateEditingPath}
              onExit={handleGoHome}
            />
          </Suspense>
        ) : viewMode === "discourse-reader" && activeDiscourse ? (
          <BilingualReader
            dict={dict}
            locale={locale}
            allDiscourses={allDiscourses}
            discourse={activeDiscourse}
            transcriptCache={transcriptCache}
            transcripts={transcriptCache[activeDiscourse.id]}
            isLoadingTranscript={loadingTranscriptId === activeDiscourse.id}
            readingMode={readingMode}
            selectedSingleLang={selectedSingleLang}
            parallelLangs={parallelLangs}
            onSelectSingleLanguage={(lang) => {
              setSelectedSingleLang(lang);
              setReadingMode("single");
            }}
            onSelectParallelMode={() => setReadingMode("parallel")}
            onToggleParallelColumn={(lang) => {
              setParallelLangs((prev) => {
                if (prev.includes(lang)) {
                  if (prev.length <= 2) return prev;
                  return prev.filter((l) => l !== lang);
                }
                return [...prev, lang];
              });
            }}
            onBackToIndex={handleBackToList}
            onBrowseCatalog={handleOpenTeacherPlaylist}
            backLabel={listReturnUrl ? dict.backToList : undefined}
            onSelectDiscourse={handleOpenDiscourse}
            onPlayAudio={handlePlayAudio}
            onSeekAudio={handleSeekAudio}
            activeAudioId={activeTrack?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            isFavorite={favoriteIdSet.has(activeDiscourse.id)}
            personalNote={meditatorLibrary.notes[activeDiscourse.id]?.content ?? ""}
            onToggleFavorite={handleToggleFavorite}
            onSavePersonalNote={handleSavePersonalNote}
            onClearPersonalNote={handleClearPersonalNote}
            onShareDiscourse={handleShareRecord}
            linkedVisualGuides={(archive.visualGuides ?? []).filter(
              (vg) => vg.linkedRecordId === activeDiscourse.id
            )}
            repoTarget={repoTarget}
            onOpenBurmeseProofread={handleOpenBurmeseProofread}
            onOpenRedistributionPolicy={handleOpenRedistributionPolicy}
          />
        ) : viewMode === "practice-reader" && activePracticeGuide ? (
          <BilingualReader
            dict={dict}
            locale={locale}
            allDiscourses={allPracticeGuides}
            discourse={activePracticeGuide}
            transcriptCache={transcriptCache}
            transcripts={transcriptCache[activePracticeGuide.id]}
            isLoadingTranscript={loadingTranscriptId === activePracticeGuide.id}
            readingMode={readingMode}
            selectedSingleLang={selectedSingleLang}
            parallelLangs={parallelLangs}
            onSelectSingleLanguage={(lang) => {
              setSelectedSingleLang(lang);
              setReadingMode("single");
            }}
            onSelectParallelMode={() => setReadingMode("parallel")}
            onToggleParallelColumn={(lang) => {
              setParallelLangs((prev) => {
                if (prev.includes(lang)) {
                  if (prev.length <= 2) return prev;
                  return prev.filter((l) => l !== lang);
                }
                return [...prev, lang];
              });
            }}
            onBackToIndex={() => handleNavigateSection("tips")}
            onSelectDiscourse={handleOpenPractice}
            onPlayAudio={handlePlayAudio}
            onSeekAudio={handleSeekAudio}
            activeAudioId={activeTrack?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            isFavorite={favoriteIdSet.has(activePracticeGuide.id)}
            personalNote={
              meditatorLibrary.notes[activePracticeGuide.id]?.content ?? ""
            }
            onToggleFavorite={handleToggleFavorite}
            onSavePersonalNote={handleSavePersonalNote}
            onClearPersonalNote={handleClearPersonalNote}
            onShareDiscourse={handleShareRecord}
            backLabel={dict.allPracticeBack}
            relatedTitle={dict.relatedPracticeTitle}
            jumpSelectLabel="Jump to practice guide"
            linkedVisualGuides={(archive.visualGuides ?? []).filter(
              (vg) => vg.linkedRecordId === activePracticeGuide.id
            )}
            repoTarget={repoTarget}
            onOpenBurmeseProofread={handleOpenBurmeseProofread}
            onOpenRedistributionPolicy={handleOpenRedistributionPolicy}
          />
        ) : activePage === "home" ? (
          <HomeOverview
            dict={dict}
            totalDiscourses={allDiscourses.length}
            totalAudioFiles={totalAudioCount}
            totalLineages={totalLineageCount}
            totalEvents={upcomingEvents.length}
            quickQuery={searchQuery}
            onChangeQuickQuery={setSearchQuery}
            onSearchDiscourses={() => {
              handleNavigateSection("discourses");
              setSearchQuery(searchQuery);
            }}
            continueItem={continueSummary}
            onContinueListening={handleContinueListening}
            onNavigateSection={handleNavigateSection}
          />
        ) : activePage === "discourses" ? (
          <ArchiveView
            dict={dict}
            locale={locale}
            allDiscourses={allDiscourses}
            lineages={archive.lineages}
            transcriptCache={transcriptCache}
            activeAudioId={activeTrack?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            query={searchQuery}
            onChangeQuery={setSearchQuery}
            selectedLineage={selectedLineageFilter}
            onSelectLineage={setSelectedLineageFilter}
            selectedSayadaw={selectedSayadawFilter}
            onSelectSayadaw={handleSelectSayadawFilter}
            selectedTopic={selectedTopicFilter}
            onOpenTopic={handleOpenTopic}
            availabilityFilter={availabilityFilter}
            onChangeAvailabilityFilter={setAvailabilityFilter}
            page={listPage}
            onChangePage={setListPage}
            sortBy={listSort}
            onChangeSortBy={setListSort}
            searchProgress={searchProgress}
            onOpenDiscourse={handleOpenDiscourse}
            onPlayAudio={handlePlayAudio}
            favoriteIds={favoriteIdSet}
            noteIds={noteIdSet}
            onToggleFavorite={handleToggleFavorite}
            onShareDiscourse={handleShareRecord}
            onShareTeacherPlaylist={handleShareTeacherPlaylist}
            heardIds={heardIds}
            onClearFilters={() => handleNavigateSection("discourses")}
            continueItem={continueSummary}
            onContinueListening={handleContinueListening}
          />
        ) : activePage === "books" ? (
          <BooksSection
            dict={dict}
            locale={locale}
            books={audioBooks}
            warnings={archive.bookWarnings ?? []}
            sayadaws={archive.sayadaws}
            activeBookPath={activeBookPath}
            onLoadText={loadBookText}
            transcriptCache={transcriptCache}
            activeAudioId={activeTrack?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            bookScope={bookScope}
            isScopeEnded={isScopeEnded}
            onOpenBook={handleOpenBook}
            onOpenDiscourse={handleOpenSavedRecord}
            onPlayBook={handlePlayBook}
            onTogglePlayback={handleTogglePlayback}
          />
        ) : activePage === "lineage" ? (
          <LineageSection
            dict={dict}
            locale={locale}
            lineages={archive.lineages}
            sayadaws={archive.sayadaws}
            books={audioBooks}
            onOpenBook={handleOpenBook}
            allDiscourses={allDiscourses}
            allPracticeGuides={allPracticeGuides}
            events={upcomingEvents}
            formTabs={usableForms}
            transcriptCache={transcriptCache}
            activeAudioId={activeTrack?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            onOpenDiscourse={handleOpenDiscourse}
            onPlayAudio={handlePlayAudio}
            onTogglePlayback={handleTogglePlayback}
            onFilterByLineage={(lineageName) => {
              handleNavigateSection("discourses");
              setSelectedLineageFilter(lineageName || "all");
            }}
            onFilterBySayadaw={handleOpenTeacherPlaylist}
            onShareTeacherPlaylist={handleShareTeacherPlaylist}
            onFilterPracticeBySayadaw={(linName, sayadawName) => {
              handleNavigateSection("tips");
              setPracticeLineageFilter(linName || "all");
              setPracticeSayadawFilter(sayadawName || "all");
            }}
            onFilterEventsByLineage={(linId, sayId) => {
              handleNavigateSection("events");
              setEventsLineageIdFilter(linId || "all");
              setEventsSayadawIdFilter(sayId || "all");
            }}
            onFilterFormsByLineage={(linId, sayId) => {
              handleNavigateSection("forms");
              setFormsLineageIdFilter(linId || "all");
              setFormsSayadawIdFilter(sayId || "all");
            }}
          />
        ) : activePage === "tips" ? (
          <PracticeTipsSection
            dict={dict}
            locale={locale}
            lineages={archive.lineages}
            sayadaws={archive.sayadaws}
            practiceGuides={allPracticeGuides}
            tips={archive.tips}
            visualGuides={archive.visualGuides ?? []}
            transcriptCache={transcriptCache}
            activeAudioId={activeTrack?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            initialLineageFilter={practiceLineageFilter}
            initialSayadawFilter={practiceSayadawFilter}
            repoTarget={repoTarget}
            favoriteIds={favoriteIdSet}
            noteIds={noteIdSet}
            onToggleFavorite={handleToggleFavorite}
            onOpenPractice={handleOpenPractice}
            onPlayAudio={handlePlayAudio}
          />
        ) : activePage === "favorites" ? (
          <FavoritesSection
            dict={dict}
            locale={locale}
            allRecords={allRecords}
            transcriptCache={transcriptCache}
            library={meditatorLibrary}
            activeAudioId={activeTrack?.id ?? null}
            isAudioPlaying={isAudioPlaying}
            onTogglePlayback={handleTogglePlayback}
            onOpenRecord={handleOpenSavedRecord}
            onPlayPlaylistQueue={handlePlayPlaylistQueue}
            onToggleFavorite={handleToggleFavorite}
            onMovePlaylistItem={handleMovePlaylistItem}
            onSavePersonalNote={handleSavePersonalNote}
            onClearPersonalNote={handleClearPersonalNote}
            onChangeLibrary={setMeditatorLibrary}
            onBrowseDiscourses={() => handleNavigateSection("discourses")}
          />
        ) : activePage === "redistribution-policy" ? (
          <RedistributionPolicySection
            locale={locale}
            onBackToDiscourses={() => handleNavigateSection("discourses")}
            onOpenForms={
              usableForms.length > 0
                ? () => handleNavigateSection("forms")
                : undefined
            }
          />
        ) : (
          <UtilitiesSection
            dict={dict}
            locale={locale}
            activeTab={activeUtilityTab}
            lineages={archive.lineages}
            sayadaws={archive.sayadaws}
            events={upcomingEvents}
            pastEvents={pastEvents}
            formTabs={usableForms}
            activeFormTabId={activeFormTabId}
            initialLineageId={
              activeUtilityTab === "events"
                ? eventsLineageIdFilter
                : formsLineageIdFilter
            }
            initialSayadawId={
              activeUtilityTab === "events"
                ? eventsSayadawIdFilter
                : formsSayadawIdFilter
            }
            onChangeTab={(tab) => {
              setActiveUtilityTab(tab);
              window.history.replaceState(
                null,
                "",
                resolvePublicUrl(`/${tab}`)
              );
            }}
            onSelectFormTab={setActiveFormTabId}
            onRegisterWithForm={(formId) => {
              setActiveFormTabId(formId);
              setActiveUtilityTab("forms");
              window.history.replaceState(null, "", resolvePublicUrl("/forms"));
            }}
          />
        )}
      </main>

      {viewMode !== "admin" &&
        viewMode !== "burmese-editing" &&
        !isLoadingInitial &&
        !loadError && (
          <Footer
            dict={dict}
            hasAudioDock={Boolean(activeTrack)}
            locale={locale}
            onGoHome={handleGoHome}
            onOpenEvents={
              utilitiesNavLabel ? undefined : () => handleNavigateSection("events")
            }
            onOpenRedistributionPolicy={handleOpenRedistributionPolicy}
          />
        )}

      {viewMode !== "admin" &&
        viewMode !== "burmese-editing" && (
        <BackToTopButton
          label={dict.backToTop}
          hasAudioDock={Boolean(activeTrack)}
        />
      )}

      {deletedNote && (
        <NoteUndoToast
          key={deletedNote.at}
          dict={dict}
          hasAudioDock={Boolean(activeTrack)}
          onUndo={handleUndoClearNote}
          onDismiss={dismissDeletedNote}
        />
      )}

      <AudioDock
        dict={dict}
        track={activeTrack}
        seekRequest={seekRequest}
        toggleNonce={toggleNonce}
        onPlayingChange={handlePlayingChange}
        onClose={handleCloseDock}
        playlistPosition={
          playlistQueue.length > 1 && playlistIndex >= 0
            ? { index: playlistIndex, total: playlistQueue.length }
            : null
        }
        canPrevTrack={
          playlistQueue.length > 1 && (playMode === "loop" || playlistIndex > 0)
        }
        canNextTrack={
          playlistQueue.length > 1 &&
          (playMode === "loop" || playlistIndex < playlistQueue.length - 1)
        }
        playMode={playMode}
        onPrevTrack={() => handlePlayPlaylistStep(-1, playMode === "loop")}
        onNextTrack={() => handlePlayPlaylistStep(1, playMode === "loop")}
        onCyclePlayMode={handleCyclePlayMode}
        onTrackEnded={handleTrackEnded}
        scopeLabel={scopeLabel}
        endNotice={endNotice}
        onOpenTrackDiscourse={() => {
          const target = [...allRecords, ...bookRecords].find(
            (r) => r.id === activeTrack?.discourseId
          );
          if (target) handleOpenSavedRecord(target);
        }}
      />
    </div>
  );
}
