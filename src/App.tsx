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
  resolvePublicUrl,
} from "./services/catalogClient";
import { resetGitHubAdminCaches } from "./services/githubAdmin";
import {
  buildTeacherUrlSlug,
  findDiscourseByUrlParam,
  materializeDiscoursesWithMeta,
  resolveTeacherBySlug,
} from "./shared/catalog";
import {
  parseBurmeseEditingRoute,
  type BurmeseEditingRoute,
} from "./shared/burmeseEditingPortal";
import type {
  AdminSession,
  ArchiveStoreData,
  GitHubRepoTarget,
  PublicPageId,
  PublicSectionId,
} from "./types/archive";
import { updatePageSeo } from "./utils/seo";
import {
  loadMeditatorLibrary,
  movePlaylistItem,
  saveMeditatorLibrary,
  toggleFavoriteRecord,
  upsertMeditatorNote,
  type MeditatorLibraryState,
} from "./utils/meditatorLibrary";
import {
  shareDiscourseRecord,
  shareTeacherPlaylist,
} from "./utils/shareDiscourse";
import {
  buildAutoPlayQueue,
  getNextQueueIndex,
  loadAutoPlayPreference,
  saveAutoPlayPreference,
} from "./utils/audioQueue";
import { primeTransitionBell } from "./utils/transitionBell";
import { TopBar } from "./components/TopBar";
import { HomeOverview } from "./components/HomeOverview";
import {
  ArchiveView,
  getDiscourseDisplayTitle,
  type AvailabilityFilter,
} from "./components/ArchiveView";
import {
  BilingualReader,
  localeToLangKey,
  type ReadingMode,
} from "./components/BilingualReader";
import { LineageSection } from "./components/LineageSection";
import { PracticeTipsSection } from "./components/PracticeTipsSection";
import {
  FavoritesSection,
  type PlaylistQueueItem,
} from "./components/FavoritesSection";
import { UtilitiesSection, type UtilityTabId } from "./components/UtilitiesSection";
import {
  REDISTRIBUTION_POLICY_COPY,
  RedistributionPolicySection,
} from "./components/RedistributionPolicySection";
import { Footer } from "./components/Footer";
import { AudioDock, type ActiveAudioTrack } from "./components/AudioDock";
import { BackToTopButton } from "./components/BackToTopButton";

const AdminPage = lazy(() =>
  import("./components/AdminPage").then((m) => ({ default: m.AdminPage }))
);
const BurmeseProofreadPage = lazy(() =>
  import("./components/BurmeseProofreadPage").then((m) => ({
    default: m.BurmeseProofreadPage,
  }))
);
const BurmeseEditingPortal = lazy(() =>
  import("./components/BurmeseEditingPortal").then((m) => ({
    default: m.BurmeseEditingPortal,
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
  | "proofread"
  | "burmese-editing";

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
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Discourse discovery filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLineageFilter, setSelectedLineageFilter] = useState("all");
  const [selectedSayadawFilter, setSelectedSayadawFilter] = useState("all");
  const [selectedTopicFilter, setSelectedTopicFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("all");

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
  const [proofreadTarget, setProofreadTarget] = useState<{
    collection: "discourses" | "practice";
    slug: string | null;
  }>({ collection: "discourses", slug: null });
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

  const [meditatorLibrary, setMeditatorLibrary] =
    useState<MeditatorLibraryState>(() => loadMeditatorLibrary());

  const [transcriptCache, setTranscriptCache] = useState<
    Record<string, LoadedTranscripts>
  >({});
  const [loadingTranscriptId, setLoadingTranscriptId] = useState<string | null>(
    null
  );

  const [activeTrack, setActiveTrack] = useState<ActiveAudioTrack | null>(null);
  const [playlistQueue, setPlaylistQueue] = useState<PlaylistQueueItem[]>([]);
  const [playlistIndex, setPlaylistIndex] = useState<number>(-1);
  const [isPlaylistLoopEnabled, setIsPlaylistLoopEnabled] = useState(false);
  const [isAutoPlayEnabled, setIsAutoPlayEnabled] = useState<boolean>(() =>
    loadAutoPlayPreference()
  );
  const [seekRequest, setSeekRequest] = useState<{
    seconds: number;
    nonce: number;
  } | null>(null);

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
        setIsRefreshing(true);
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
        setIsRefreshing(false);

        // Hydrate transcript titles & previews in the background in small batches
        const flatRecords = catalogData.teachers.flatMap((t) => t.discourses);
        const BATCH_SIZE = 4;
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
            : "Unable to load Vipassana Bhavana archive."
        );
        setIsLoadingInitial(false);
        setIsRefreshing(false);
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

  useEffect(() => {
    saveMeditatorLibrary(meditatorLibrary);
  }, [meditatorLibrary]);

  // Strict separation: Discourses (assets/discourses/**) vs Practice Guides (assets/practice/**)
  const allDiscourses = useMemo<DiscourseRecord[]>(() => {
    const rawList = (catalog?.teachers.flatMap((t) => t.discourses) ?? []).filter(
      (d) => d.collection !== "practice"
    );
    return materializeDiscoursesWithMeta(
      rawList,
      archive.discourseMeta,
      "discourses"
    );
  }, [archive.discourseMeta, catalog]);

  const allPracticeGuides = useMemo<DiscourseRecord[]>(() => {
    const rawList = (catalog?.teachers.flatMap((t) => t.discourses) ?? []).filter(
      (d) => d.collection === "practice"
    );
    return materializeDiscoursesWithMeta(
      rawList,
      archive.practiceMeta,
      "practice"
    );
  }, [archive.practiceMeta, catalog]);

  const allSavedEligibleRecords = useMemo(
    () => [...allDiscourses, ...allPracticeGuides],
    [allDiscourses, allPracticeGuides]
  );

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
    return allSavedEligibleRecords.filter((r) => ids.has(r.id)).length;
  }, [allSavedEligibleRecords, favoriteIdSet, noteIdSet]);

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

  const activeReaderRecord =
    viewMode === "discourse-reader"
      ? activeDiscourse
      : viewMode === "practice-reader"
        ? activePracticeGuide
        : null;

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
      const editRoute = parseBurmeseEditingRoute(relPath);
      if (editRoute) {
        setEditingRoute(editRoute);
        setActiveTrack(null);
        setViewMode("burmese-editing");
        return;
      }
      if (
        relPath === "proofread" ||
        relPath.endsWith("/proofread") ||
        relPath === "proof_read" ||
        relPath.endsWith("/proof_read")
      ) {
        const params = new URLSearchParams(window.location.search);
        const colParam = params.get("collection");
        const slugParam = params.get("slug");
        setProofreadTarget({
          collection: colParam === "practice" ? "practice" : "discourses",
          slug: slugParam ? slugParam.trim() : null,
        });
        setViewMode("proofread");
        return;
      }
      if (relPath.startsWith("teacher/")) {
        const rawSlug = relPath.slice("teacher/".length).replace(/^\/+|\/+$/g, "");
        if (rawSlug) {
          setActiveTeacherSlug(rawSlug);
          setActiveDiscourseRef(null);
          setActivePracticeRef(null);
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
            setSelectedLineageFilter(lineageParam || "all");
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
      const hashEditRoute = parseBurmeseEditingRoute(hash);
      if (hashEditRoute) {
        setEditingRoute(hashEditRoute);
        setActiveTrack(null);
        setViewMode("burmese-editing");
        window.history.replaceState(
          null,
          "",
          resolvePublicUrl(`/${hash.replace(/^\/+/, "")}`)
        );
        return;
      }
      if (
        hash === "proofread" ||
        hash.startsWith("proofread?") ||
        hash === "proof_read" ||
        hash.startsWith("proof_read?")
      ) {
        const qIndex = hash.indexOf("?");
        const params = new URLSearchParams(
          qIndex >= 0 ? hash.slice(qIndex + 1) : window.location.search
        );
        const colParam = params.get("collection");
        const slugParam = params.get("slug");
        const col = colParam === "practice" ? "practice" : "discourses";
        setProofreadTarget({
          collection: col,
          slug: slugParam ? slugParam.trim() : null,
        });
        setViewMode("proofread");
        const querySuffix = slugParam
          ? `?collection=${col}&slug=${encodeURIComponent(slugParam)}`
          : "";
        window.history.replaceState(
          null,
          "",
          resolvePublicUrl(`/proofread${querySuffix}`)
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
    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener("popstate", syncFromLocation);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      window.removeEventListener("popstate", syncFromLocation);
    };
  }, []);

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
        window.history.replaceState(null, "", expectedPath);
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
      lineage: `${dict.navLineage} — ${dict.brand}`,
      tips: `${dict.navTips} — ${dict.brand}`,
      favorites: `${dict.navFavorites} — ${dict.brand}`,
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
        : viewMode === "proofread"
          ? `Burmese Proofreading — ${dict.brand}`
          : viewMode === "burmese-editing"
            ? `Burmese Editing Portal — ${dict.brand}`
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
      events: archive.events,
      noIndex:
        viewMode === "admin" ||
        viewMode === "proofread" ||
        viewMode === "burmese-editing" ||
        activePage === "favorites",
    });
  }, [
    activePage,
    activeReaderRecord,
    archive.events,
    dict.brand,
    dict.navAdmin,
    dict.navDiscourses,
    dict.navEvents,
    dict.navFavorites,
    dict.navForms,
    dict.navLineage,
    dict.navTips,
    dict.navUtilities,
    dict.pageDescription,
    dict.pageTitle,
    locale,
    selectedLineageFilter,
    selectedSayadawFilter,
    transcriptCache,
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
    if (section === "discourses") {
      setSelectedLineageFilter("all");
      setSelectedSayadawFilter("all");
    }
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
      if (cleanSayadaw && cleanSayadaw !== "all") {
        const slug = buildTeacherUrlSlug(cleanSayadaw);
        setActiveTeacherSlug(slug);
        setSelectedLineageFilter(cleanLineage || "all");
        setSelectedSayadawFilter(cleanSayadaw);
        window.history.pushState(null, "", resolvePublicUrl(`/teacher/${slug}`));
      } else {
        setActiveTeacherSlug(null);
        setSelectedLineageFilter(cleanLineage || "all");
        setSelectedSayadawFilter("all");
        window.history.pushState(null, "", resolvePublicUrl("/discourses"));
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

  const handleOpenDiscourse = useCallback((discourse: DiscourseRecord) => {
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
  }, []);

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

  const handleOpenBurmeseProofread = useCallback(
    (record?: DiscourseRecord) => {
      // Stop global bottom AudioDock so it never overlaps the integrated Burmese audio double-check player
      setActiveTrack(null);
      if (record) {
        const col: "discourses" | "practice" =
          record.collection === "practice" ? "practice" : "discourses";
        setProofreadTarget({ collection: col, slug: record.urlSlug });
        setViewMode("proofread");
        window.history.pushState(
          null,
          "",
          resolvePublicUrl(
            `/proofread?collection=${col}&slug=${encodeURIComponent(record.urlSlug)}`
          )
        );
      } else {
        setProofreadTarget({ collection: "discourses", slug: null });
        setViewMode("proofread");
        window.history.pushState(null, "", resolvePublicUrl("/proofread"));
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    []
  );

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

  const buildAudioTrack = useCallback(
    (discourse: DiscourseRecord, lang: LanguageKey): ActiveAudioTrack | null => {
      const audio = discourse.audioFiles[lang];
      if (!audio) return null;

      const tr = transcriptCache[discourse.id];
      const customForLang =
        lang === "viet"
          ? discourse.customTitle?.vi
          : lang === "burm"
            ? discourse.customTitle?.my
            : discourse.customTitle?.en;
      const transcriptTitle =
        lang === "viet"
          ? tr?.titles.viet
          : lang === "burm"
            ? tr?.titles.burm
            : tr?.titles.eng;
      const label =
        customForLang?.trim() ||
        transcriptTitle ||
        `${discourse.number ? `${discourse.number}. ` : ""}${discourse.slugTitle}`;

      const languageLabel =
        lang === "burm"
          ? dict.audioBurm
          : lang === "eng"
            ? dict.audioEng
            : dict.audioViet;

      return {
        id: `${discourse.id}:${lang}`,
        discourseId: discourse.id,
        label,
        languageLabel,
        filename: audio.filename,
        url: audio.url,
      };
    },
    [dict.audioBurm, dict.audioEng, dict.audioViet, transcriptCache]
  );

  const handleToggleAutoPlay = useCallback(() => {
    setIsAutoPlayEnabled((prev) => {
      const next = !prev;
      saveAutoPlayPreference(next);
      return next;
    });
  }, []);

  const handlePlayAudio = useCallback(
    (
      discourse: DiscourseRecord,
      lang: LanguageKey,
      contextRecords?: DiscourseRecord[]
    ) => {
      const nextTrack = buildAudioTrack(discourse, lang);
      if (!nextTrack) return;

      let sourceRecords: DiscourseRecord[];
      if (contextRecords && contextRecords.length > 0) {
        sourceRecords = contextRecords;
      } else if (discourse.collection === "practice") {
        sourceRecords = allPracticeGuides;
      } else {
        const sameTeacherRecords = allDiscourses.filter(
          (d) =>
            d.sayadaw.toLowerCase() === discourse.sayadaw.toLowerCase() &&
            d.lineage.toLowerCase() === discourse.lineage.toLowerCase()
        );
        const sameTeacherPlayable = sameTeacherRecords.filter(
          (d) => Object.keys(d.audioFiles).length > 0
        );
        sourceRecords =
          sameTeacherPlayable.length >= 2 ? sameTeacherRecords : allDiscourses;
      }

      const { queue, startIndex } = buildAutoPlayQueue({
        records: sourceRecords,
        startRecordId: discourse.id,
        preferredLang: lang,
        matchLanguageOnly: true,
      });

      primeTransitionBell();
      setPlaylistQueue(queue);
      setPlaylistIndex(startIndex);
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [allDiscourses, allPracticeGuides, buildAudioTrack]
  );

  const handlePlayPlaylistQueue = useCallback(
    (queue: PlaylistQueueItem[], startIndex: number) => {
      if (queue.length === 0) return;
      const safeIndex = Math.max(0, Math.min(queue.length - 1, startIndex));
      const target = queue[safeIndex];
      const nextTrack = buildAudioTrack(target.record, target.lang);
      if (!nextTrack) return;
      primeTransitionBell();
      setPlaylistQueue(queue);
      setPlaylistIndex(safeIndex);
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [buildAudioTrack]
  );

  const handlePlayPlaylistStep = useCallback(
    (delta: -1 | 1, allowLoop = false) => {
      const nextIdx = getNextQueueIndex(
        playlistIndex,
        playlistQueue.length,
        delta,
        allowLoop
      );
      if (nextIdx < 0) return;
      const target = playlistQueue[nextIdx];
      if (!target) return;
      const nextTrack = buildAudioTrack(target.record, target.lang);
      if (!nextTrack) return;
      setPlaylistIndex(nextIdx);
      setSeekRequest(null);
      setActiveTrack(nextTrack);
    },
    [buildAudioTrack, playlistIndex, playlistQueue]
  );

  const handleToggleFavorite = useCallback((recordId: string) => {
    setMeditatorLibrary((prev) => toggleFavoriteRecord(prev, recordId));
  }, []);

  const handleMovePlaylistItem = useCallback(
    (recordId: string, direction: "up" | "down") => {
      setMeditatorLibrary((prev) => movePlaylistItem(prev, recordId, direction));
    },
    []
  );

  const handleSavePersonalNote = useCallback(
    (recordId: string, content: string) => {
      setMeditatorLibrary((prev) => upsertMeditatorNote(prev, recordId, content));
    },
    []
  );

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
      if (record.collection === "practice") {
        handleOpenPractice(record);
      } else {
        handleOpenDiscourse(record);
      }
    },
    [handleOpenDiscourse, handleOpenPractice]
  );

  const handleSeekAudio = useCallback(
    (seconds: number) => {
      if (
        activeReaderRecord &&
        (!activeTrack || activeTrack.discourseId !== activeReaderRecord.id)
      ) {
        const order: LanguageKey[] = [
          selectedSingleLang,
          localeToLangKey(locale),
          "viet",
          "eng",
          "burm",
        ];
        const firstAvailable = order.find((l) =>
          Boolean(activeReaderRecord.audioFiles[l])
        );
        if (firstAvailable) {
          handlePlayAudio(activeReaderRecord, firstAvailable);
        }
      }
      setSeekRequest({ seconds, nonce: Date.now() });
    },
    [activeReaderRecord, activeTrack, handlePlayAudio, locale, selectedSingleLang]
  );

  const totalAudioCount = useMemo(
    () =>
      allDiscourses.reduce(
        (sum, d) => sum + Object.keys(d.audioFiles).length,
        0
      ),
    [allDiscourses]
  );

  const totalLineageCount = useMemo(() => {
    const names = new Set<string>(
      archive.lineages.map((l) => l.name.toLowerCase())
    );
    for (const d of allDiscourses) {
      if (d.lineage) names.add(d.lineage.toLowerCase());
    }
    return names.size;
  }, [allDiscourses, archive.lineages]);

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
    viewMode === "admin"
      ? "admin"
      : viewMode === "public"
        ? "public"
        : "reader";

  const topBarActiveSection: PublicSectionId | "home" | "admin" =
    viewMode === "admin"
      ? "admin"
      : viewMode === "discourse-reader"
        ? "discourses"
        : viewMode === "practice-reader"
          ? "tips"
          : activePage === "redistribution-policy"
            ? "home"
            : activePage;

  return (
    <div
      lang={locale}
      className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200"
    >
      {viewMode !== "proofread" && viewMode !== "burmese-editing" && (
        <TopBar
          dict={dict}
          locale={locale}
          viewMode={topBarViewMode}
          activeSection={topBarActiveSection}
          favoritesCount={totalSavedLibraryCount}
          adminSession={adminSession}
          hasPendingAdminChanges={hasPendingAdminChanges}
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
              allDiscourses={allDiscourses}
              lineages={archive.lineages}
              sayadaws={archive.sayadaws}
              repoTarget={repoTarget}
              onNavigate={handleNavigateEditingPath}
              onExit={handleGoHome}
            />
          </Suspense>
        ) : viewMode === "proofread" ? (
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
            <BurmeseProofreadPage
              allDiscourses={allDiscourses}
              allPracticeGuides={allPracticeGuides}
              initialCollection={proofreadTarget.collection}
              initialSlug={proofreadTarget.slug}
              repoTarget={repoTarget}
              defaultLocale="my"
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
            onBackToIndex={() => handleNavigateSection("discourses")}
            onSelectDiscourse={handleOpenDiscourse}
            onPlayAudio={handlePlayAudio}
            onSeekAudio={handleSeekAudio}
            activeAudioId={activeTrack?.id ?? null}
            hasActiveAudioForDiscourse={
              activeTrack?.discourseId === activeDiscourse.id
            }
            isFavorite={favoriteIdSet.has(activeDiscourse.id)}
            personalNote={meditatorLibrary.notes[activeDiscourse.id]?.content ?? ""}
            onToggleFavorite={handleToggleFavorite}
            onSavePersonalNote={handleSavePersonalNote}
            onShareDiscourse={handleShareRecord}
            onOpenFavorites={() => handleNavigateSection("favorites")}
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
            hasActiveAudioForDiscourse={
              activeTrack?.discourseId === activePracticeGuide.id
            }
            isFavorite={favoriteIdSet.has(activePracticeGuide.id)}
            personalNote={
              meditatorLibrary.notes[activePracticeGuide.id]?.content ?? ""
            }
            onToggleFavorite={handleToggleFavorite}
            onSavePersonalNote={handleSavePersonalNote}
            onShareDiscourse={handleShareRecord}
            onOpenFavorites={() => handleNavigateSection("favorites")}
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
            totalEvents={archive.events.length}
            quickQuery={searchQuery}
            onChangeQuickQuery={setSearchQuery}
            onNavigateSection={handleNavigateSection}
          />
        ) : activePage === "discourses" ? (
          <ArchiveView
            dict={dict}
            locale={locale}
            allDiscourses={allDiscourses}
            transcriptCache={transcriptCache}
            activeAudioId={activeTrack?.id ?? null}
            isRefreshing={isRefreshing}
            query={searchQuery}
            onChangeQuery={setSearchQuery}
            selectedLineage={selectedLineageFilter}
            onSelectLineage={setSelectedLineageFilter}
            selectedSayadaw={selectedSayadawFilter}
            onSelectSayadaw={handleSelectSayadawFilter}
            selectedTopic={selectedTopicFilter}
            onSelectTopic={setSelectedTopicFilter}
            availabilityFilter={availabilityFilter}
            onChangeAvailabilityFilter={setAvailabilityFilter}
            onRefresh={() => void loadAllData(true)}
            onOpenDiscourse={handleOpenDiscourse}
            onPlayAudio={handlePlayAudio}
            favoriteIds={favoriteIdSet}
            noteIds={noteIdSet}
            onToggleFavorite={handleToggleFavorite}
            onShareDiscourse={handleShareRecord}
            onShareTeacherPlaylist={handleShareTeacherPlaylist}
            pageSize={10}
            isStandalonePage
          />
        ) : activePage === "lineage" ? (
          <LineageSection
            dict={dict}
            locale={locale}
            lineages={archive.lineages}
            sayadaws={archive.sayadaws}
            allDiscourses={allDiscourses}
            allPracticeGuides={allPracticeGuides}
            events={archive.events}
            formTabs={archive.formTabs}
            transcriptCache={transcriptCache}
            activeAudioId={activeTrack?.id ?? null}
            onOpenDiscourse={handleOpenDiscourse}
            onPlayAudio={handlePlayAudio}
            onFilterByLineage={(lineageName) => {
              setSelectedLineageFilter(lineageName || "all");
              setSelectedSayadawFilter("all");
              setSelectedTopicFilter("all");
              setActiveTeacherSlug(null);
              handleNavigateSection("discourses");
            }}
            onFilterBySayadaw={handleOpenTeacherPlaylist}
            onShareTeacherPlaylist={handleShareTeacherPlaylist}
            onFilterPracticeBySayadaw={(linName, sayadawName) => {
              setPracticeLineageFilter(linName || "all");
              setPracticeSayadawFilter(sayadawName || "all");
              handleNavigateSection("tips");
            }}
            onFilterEventsByLineage={(linId, sayId) => {
              setEventsLineageIdFilter(linId || "all");
              setEventsSayadawIdFilter(sayId || "all");
              handleNavigateSection("events");
            }}
            onFilterFormsByLineage={(linId, sayId) => {
              setFormsLineageIdFilter(linId || "all");
              setFormsSayadawIdFilter(sayId || "all");
              handleNavigateSection("forms");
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
            isRefreshing={isRefreshing}
            initialLineageFilter={practiceLineageFilter}
            initialSayadawFilter={practiceSayadawFilter}
            repoTarget={repoTarget}
            favoriteIds={favoriteIdSet}
            noteIds={noteIdSet}
            onToggleFavorite={handleToggleFavorite}
            onShareRecord={handleShareRecord}
            onRefresh={() => void loadAllData(true)}
            onOpenPractice={handleOpenPractice}
            onPlayAudio={handlePlayAudio}
          />
        ) : activePage === "favorites" ? (
          <FavoritesSection
            dict={dict}
            locale={locale}
            allRecords={allSavedEligibleRecords}
            transcriptCache={transcriptCache}
            library={meditatorLibrary}
            activeAudioId={activeTrack?.id ?? null}
            isPlaylistLoopEnabled={isPlaylistLoopEnabled}
            onTogglePlaylistLoop={() =>
              setIsPlaylistLoopEnabled((prev) => !prev)
            }
            onOpenRecord={handleOpenSavedRecord}
            onPlayPlaylistQueue={handlePlayPlaylistQueue}
            onToggleFavorite={handleToggleFavorite}
            onMovePlaylistItem={handleMovePlaylistItem}
            onSavePersonalNote={handleSavePersonalNote}
            onShareRecord={handleShareRecord}
            onBrowseDiscourses={() => handleNavigateSection("discourses")}
          />
        ) : activePage === "redistribution-policy" ? (
          <RedistributionPolicySection
            locale={locale}
            onBackToDiscourses={() => handleNavigateSection("discourses")}
            onOpenForms={() => handleNavigateSection("forms")}
          />
        ) : (
          <UtilitiesSection
            dict={dict}
            locale={locale}
            activeTab={activeUtilityTab}
            lineages={archive.lineages}
            sayadaws={archive.sayadaws}
            events={archive.events}
            formTabs={archive.formTabs}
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
        viewMode !== "proofread" &&
        viewMode !== "burmese-editing" &&
        !isLoadingInitial &&
        !loadError && (
          <Footer
            dict={dict}
            locale={locale}
            onGoHome={handleGoHome}
            onNavigateSection={handleNavigateSection}
            onOpenRedistributionPolicy={handleOpenRedistributionPolicy}
          />
        )}

      {viewMode !== "admin" &&
        viewMode !== "proofread" &&
        viewMode !== "burmese-editing" && (
        <BackToTopButton
          label={dict.backToTop}
          hasAudioDock={Boolean(activeTrack)}
        />
      )}

      <AudioDock
        track={activeTrack}
        seekRequest={seekRequest}
        onClose={() => {
          setActiveTrack(null);
          setSeekRequest(null);
          setPlaylistQueue([]);
          setPlaylistIndex(-1);
        }}
        errorMessage={dict.audioLoadError}
        retryLabel={dict.retry}
        openExternalLabel={dict.audioOpenOnDrive}
        playlistPosition={
          playlistQueue.length > 1 && playlistIndex >= 0
            ? { index: playlistIndex, total: playlistQueue.length }
            : null
        }
        canPrevTrack={
          playlistQueue.length > 1 &&
          (isPlaylistLoopEnabled || playlistIndex > 0)
        }
        canNextTrack={
          playlistQueue.length > 1 &&
          (isPlaylistLoopEnabled || playlistIndex < playlistQueue.length - 1)
        }
        isLoopEnabled={isPlaylistLoopEnabled}
        isAutoPlayEnabled={isAutoPlayEnabled}
        onPrevTrack={() =>
          handlePlayPlaylistStep(-1, isPlaylistLoopEnabled)
        }
        onNextTrack={() =>
          handlePlayPlaylistStep(1, isPlaylistLoopEnabled)
        }
        onToggleLoop={() => setIsPlaylistLoopEnabled((prev) => !prev)}
        onToggleAutoPlay={handleToggleAutoPlay}
        onTrackEnded={() => {
          if (
            isAutoPlayEnabled &&
            playlistQueue.length > 1 &&
            playlistIndex >= 0
          ) {
            handlePlayPlaylistStep(1, isPlaylistLoopEnabled);
          }
        }}
        onOpenTrackDiscourse={() => {
          if (!activeTrack) return;
          const target = allSavedEligibleRecords.find(
            (r) => r.id === activeTrack.discourseId
          );
          if (target) {
            handleOpenSavedRecord(target);
          }
        }}
        prevTrackLabel={dict.playlistPrevTrack}
        nextTrackLabel={dict.playlistNextTrack}
        loopLabel={dict.playlistLoopLabel}
        autoPlayLabel={dict.autoPlayLabel}
        autoPlayHint={
          isAutoPlayEnabled ? dict.autoPlayOnHint : dict.autoPlayOffHint
        }
        openTrackHint={dict.openCurrentDiscourseHint}
      />
    </div>
  );
}
