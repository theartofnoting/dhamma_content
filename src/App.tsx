import { useCallback, useEffect, useMemo, useState } from "react";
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
import { mergeDiscourseWithMeta } from "./shared/catalog";
import type {
  AdminSession,
  ArchiveStoreData,
  GitHubRepoTarget,
  PublicSectionId,
} from "./types/archive";
import { updatePageSeo } from "./utils/seo";
import { TopBar } from "./components/TopBar";
import { HeroSection } from "./components/HeroSection";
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
import { EventsCalendarSection } from "./components/EventsCalendarSection";
import { FormsEmbedSection } from "./components/FormsEmbedSection";
import { Footer } from "./components/Footer";
import { AdminPage } from "./components/AdminPage";
import { AudioDock, type ActiveAudioTrack } from "./components/AudioDock";

const EMPTY_ARCHIVE: ArchiveStoreData = {
  version: 2,
  updatedAt: "",
  lineages: [],
  sayadaws: [],
  discourseMeta: {},
  tips: [],
  events: [],
  formTabs: [],
};

export default function App() {
  const [locale, setLocale] = useState<SiteLocale>("vi");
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

  const [viewMode, setViewMode] = useState<"public" | "reader" | "admin">(
    "public"
  );
  const [activeSection, setActiveSection] =
    useState<PublicSectionId>("discourses");

  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [archive, setArchive] = useState<ArchiveStoreData>(EMPTY_ARCHIVE);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Article-first casual discovery filters (default: ALL discourses visible!)
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLineageFilter, setSelectedLineageFilter] = useState("all");
  const [selectedSayadawFilter, setSelectedSayadawFilter] = useState("all");
  const [selectedTopicFilter, setSelectedTopicFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("all");

  // Active discourse & fixed reading language controls
  const [activeDiscourseId, setActiveDiscourseId] = useState<string | null>(
    null
  );
  const [readingMode, setReadingMode] = useState<ReadingMode>("single");
  const [selectedSingleLang, setSelectedSingleLang] = useState<LanguageKey>(
    localeToLangKey("vi")
  );
  const [parallelLangs, setParallelLangs] = useState<LanguageKey[]>([
    "viet",
    "eng",
    "burm",
  ]);

  const [activeFormTabId, setActiveFormTabId] = useState<string>("");

  const [transcriptCache, setTranscriptCache] = useState<
    Record<string, LoadedTranscripts>
  >({});
  const [loadingTranscriptId, setLoadingTranscriptId] = useState<string | null>(
    null
  );

  const [activeTrack, setActiveTrack] = useState<ActiveAudioTrack | null>(null);
  const [seekRequest, setSeekRequest] = useState<{
    seconds: number;
    nonce: number;
  } | null>(null);

  const loadAllData = useCallback(
    async (
      forceRefresh = false,
      targetOverride?: GitHubRepoTarget,
      githubTokenOverride?: string,
      ignorePendingGuard = false
    ) => {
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
        setCatalog(catalogData);
        setArchive((prev) =>
          hasPendingAdminChanges && !ignorePendingGuard ? prev : archiveData
        );
        if (!activeFormTabId && archiveData.formTabs[0]) {
          setActiveFormTabId(archiveData.formTabs[0].id);
        }

        // Preload transcripts so full-text trilingual search & summaries work immediately
        const flatDiscourses = catalogData.teachers.flatMap(
          (t) => t.discourses
        );
        const loadedPairs = await Promise.all(
          flatDiscourses.map(async (d) => {
            const tr = await fetchDiscourseTranscripts(d, target);
            return [d.id, tr] as const;
          })
        );
        setTranscriptCache((prev) => {
          const next = { ...prev };
          for (const [id, tr] of loadedPairs) {
            next[id] = tr;
          }
          return next;
        });
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : "Unable to load Vipassana Bhavana archive."
        );
      } finally {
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

  // Merge discovered discourses with all editable Admin metadata overrides
  const allDiscourses = useMemo<DiscourseRecord[]>(() => {
    const rawList = catalog?.teachers.flatMap((t) => t.discourses) ?? [];
    return rawList.map((d) =>
      mergeDiscourseWithMeta(d, archive.discourseMeta[d.id])
    );
  }, [archive.discourseMeta, catalog]);

  const activeDiscourse = useMemo(
    () =>
      activeDiscourseId
        ? allDiscourses.find((d) => d.id === activeDiscourseId) ?? null
        : null,
    [activeDiscourseId, allDiscourses]
  );

  // Sync both URL pathname (/admin, /dhamma_content/admin) and hash (#admin, #discourse/<id>, #lineage, etc.)
  useEffect(() => {
    const syncFromLocation = () => {
      const basePath = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
      let relPath = window.location.pathname;
      if (basePath && basePath !== "/" && relPath.startsWith(basePath)) {
        relPath = relPath.slice(basePath.length);
      }
      relPath = relPath.replace(/^\/+|\/+$/g, "");

      if (relPath === "admin" || relPath.endsWith("/admin")) {
        setViewMode("admin");
        return;
      }
      if (relPath.startsWith("discourse/")) {
        const id = decodeURIComponent(relPath.slice("discourse/".length));
        if (id) {
          setActiveDiscourseId(id);
          setViewMode("reader");
          return;
        }
      }

      const hash = window.location.hash.replace(/^#/, "");
      if (hash === "admin") {
        setViewMode("admin");
        return;
      }
      if (hash.startsWith("discourse/")) {
        const id = decodeURIComponent(hash.slice("discourse/".length));
        if (id) {
          setActiveDiscourseId(id);
          setViewMode("reader");
        }
        return;
      }
      const validSections: PublicSectionId[] = [
        "discourses",
        "lineage",
        "tips",
        "events",
        "forms",
      ];
      if (validSections.includes(hash as PublicSectionId)) {
        setViewMode("public");
        setActiveSection(hash as PublicSectionId);
        return;
      }
      setViewMode("public");
    };
    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener("popstate", syncFromLocation);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      window.removeEventListener("popstate", syncFromLocation);
    };
  }, []);

  // Ensure active discourse transcript is loaded if not yet cached
  useEffect(() => {
    if (!activeDiscourse || transcriptCache[activeDiscourse.id]) return;
    let cancelled = false;
    setLoadingTranscriptId(activeDiscourse.id);
    fetchDiscourseTranscripts(activeDiscourse, repoTarget)
      .then((tr) => {
        if (!cancelled) {
          setTranscriptCache((prev) => ({
            ...prev,
            [activeDiscourse.id]: tr,
          }));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingTranscriptId((curr) =>
            curr === activeDiscourse.id ? null : curr
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeDiscourse, repoTarget, transcriptCache]);

  // Dynamic static SEO update whenever locale, discourse, or events change
  useEffect(() => {
    if (viewMode === "reader" && activeDiscourse) {
      const tr = transcriptCache[activeDiscourse.id];
      const { primary } = getDiscourseDisplayTitle(activeDiscourse, tr, locale);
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
        discourse: activeDiscourse,
        transcripts: tr,
      });
      return;
    }

    updatePageSeo({
      locale,
      pageTitle: dict.pageTitle,
      pageDescription: dict.pageDescription,
      events: archive.events,
    });
  }, [
    activeDiscourse,
    archive.events,
    dict.brand,
    dict.pageDescription,
    dict.pageTitle,
    locale,
    transcriptCache,
    viewMode,
  ]);

  // Changing website language immediately aligns the Reader's active single transcript language!
  const handleChangeLocale = useCallback((nextLocale: SiteLocale) => {
    setLocale(nextLocale);
    setSelectedSingleLang(localeToLangKey(nextLocale));
  }, []);

  const handleNavigateSection = useCallback((section: PublicSectionId) => {
    setViewMode("public");
    setActiveDiscourseId(null);
    setActiveSection(section);
    window.history.pushState(null, "", resolvePublicUrl(`/#${section}`));
    requestAnimationFrame(() => {
      const el = document.getElementById(`${section}-section`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }, []);

  const handleOpenDiscourse = useCallback((discourse: DiscourseRecord) => {
    setActiveDiscourseId(discourse.id);
    setViewMode("reader");
    window.history.pushState(
      null,
      "",
      resolvePublicUrl(`/#discourse/${encodeURIComponent(discourse.id)}`)
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenAdmin = useCallback(() => {
    setViewMode("admin");
    window.history.pushState(null, "", resolvePublicUrl("/admin"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handlePlayAudio = useCallback(
    (discourse: DiscourseRecord, lang: LanguageKey) => {
      const audio = discourse.audioFiles[lang];
      if (!audio) return;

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

      setActiveTrack({
        id: `${discourse.id}:${lang}`,
        discourseId: discourse.id,
        label,
        languageLabel,
        filename: audio.filename,
        url: audio.url,
      });
    },
    [dict.audioBurm, dict.audioEng, dict.audioViet, transcriptCache]
  );

  const handleSeekAudio = useCallback(
    (seconds: number) => {
      if (
        activeDiscourse &&
        (!activeTrack || activeTrack.discourseId !== activeDiscourse.id)
      ) {
        const order: LanguageKey[] = [
          selectedSingleLang,
          localeToLangKey(locale),
          "viet",
          "eng",
          "burm",
        ];
        const firstAvailable = order.find((l) =>
          Boolean(activeDiscourse.audioFiles[l])
        );
        if (firstAvailable) {
          handlePlayAudio(activeDiscourse, firstAvailable);
        }
      }
      setSeekRequest({ seconds, nonce: Date.now() });
    },
    [activeDiscourse, activeTrack, handlePlayAudio, locale, selectedSingleLang]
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

  return (
    <div lang={locale} className="min-h-screen bg-[#FBF9F5] text-[#1C1917]">
      <TopBar
        dict={dict}
        locale={locale}
        viewMode={viewMode}
        activeSection={viewMode === "admin" ? "admin" : activeSection}
        adminSession={adminSession}
        hasPendingAdminChanges={hasPendingAdminChanges}
        onChangeLocale={handleChangeLocale}
        onNavigateSection={handleNavigateSection}
        onOpenAdmin={handleOpenAdmin}
        onLogoutAdmin={handleAdminLogout}
      />

      <main>
        {viewMode === "admin" ? (
          <AdminPage
            dict={dict}
            locale={locale}
            session={adminSession}
            archive={archive}
            allDiscourses={allDiscourses}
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
              handleNavigateSection("discourses");
            }}
            onUpdateArchive={(nextArchive, markPending = true) => {
              setArchive(nextArchive);
              if (markPending) setHasPendingAdminChanges(true);
            }}
            onMarkPublished={() => setHasPendingAdminChanges(false)}
            onRefreshCatalog={() => loadAllData(true, undefined, undefined, true)}
            onBackToSite={() => handleNavigateSection("discourses")}
          />
        ) : isLoadingInitial ? (
          <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-center px-5 py-28 text-center">
            <Loader2
              className="h-6 w-6 animate-spin text-[#1E4D3B]"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm text-[#57534E]">{dict.loadingArchive}</p>
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-xl px-5 py-24 text-center">
            <p className="font-serif text-2xl font-semibold text-[#1C1917]">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void loadAllData(true)}
              className="mt-5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D2E]"
            >
              {dict.retry}
            </button>
          </div>
        ) : viewMode === "reader" && activeDiscourse ? (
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
            onSelectParallelMode={() => {
              setReadingMode("parallel");
            }}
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
          />
        ) : (
          <>
            <HeroSection
              dict={dict}
              locale={locale}
              totalDiscourses={allDiscourses.length}
              totalAudioFiles={totalAudioCount}
              totalLineages={totalLineageCount}
              totalEvents={archive.events.length}
              quickQuery={searchQuery}
              onChangeQuickQuery={setSearchQuery}
              onJumpToDiscourses={() => handleNavigateSection("discourses")}
              onJumpToSchedule={() => handleNavigateSection("events")}
              onChangeLocale={handleChangeLocale}
            />

            {/* PRIORITY 1: Articles & Discourses immediately open for casual browsing */}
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
              onSelectSayadaw={setSelectedSayadawFilter}
              selectedTopic={selectedTopicFilter}
              onSelectTopic={setSelectedTopicFilter}
              availabilityFilter={availabilityFilter}
              onChangeAvailabilityFilter={setAvailabilityFilter}
              onRefresh={() => void loadAllData(true)}
              onOpenDiscourse={handleOpenDiscourse}
              onPlayAudio={handlePlayAudio}
            />

            {/* PRIORITY 2: Dòng thiền (Lineage) -> Sayadaw Profiles -> Books/Audio/Articles */}
            <LineageSection
              dict={dict}
              locale={locale}
              lineages={archive.lineages}
              sayadaws={archive.sayadaws}
              allDiscourses={allDiscourses}
              transcriptCache={transcriptCache}
              activeAudioId={activeTrack?.id ?? null}
              onOpenDiscourse={handleOpenDiscourse}
              onPlayAudio={handlePlayAudio}
              onFilterBySayadaw={(linName, sayadawName) => {
                setSelectedLineageFilter(linName || "all");
                setSelectedSayadawFilter(sayadawName || "all");
                handleNavigateSection("discourses");
              }}
            />

            {/* PRIORITY 3: Sổ tay thực hành / Practice tips */}
            <PracticeTipsSection
              dict={dict}
              locale={locale}
              tips={archive.tips}
            />

            {/* PRIORITY 4: Lịch các hoạt động / Activities schedule & reminders */}
            <EventsCalendarSection
              dict={dict}
              locale={locale}
              events={archive.events}
              onRegisterWithForm={(formId) => {
                setActiveFormTabId(formId);
                handleNavigateSection("forms");
              }}
            />

            {/* PRIORITY 5: Biểu mẫu / Embedded Google Forms */}
            <FormsEmbedSection
              dict={dict}
              formTabs={archive.formTabs}
              activeTabId={activeFormTabId}
              onSelectTab={setActiveFormTabId}
            />

            <Footer
              dict={dict}
              locale={locale}
              onChangeLocale={handleChangeLocale}
              onNavigateSection={handleNavigateSection}
              onOpenAdmin={handleOpenAdmin}
            />
          </>
        )}
      </main>

      <AudioDock
        track={activeTrack}
        seekRequest={seekRequest}
        onClose={() => setActiveTrack(null)}
      />
    </div>
  );
}
