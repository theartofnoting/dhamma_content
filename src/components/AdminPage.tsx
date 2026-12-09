import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { LanguageKey } from "../data/lectures";
import {
  commitFileToGitHub,
  publishArchiveStoreToGitHub,
  verifyGitHubToken,
} from "../services/githubAdmin";
import {
  buildLineageAssetPath,
  UNKNOWN_SAYADAW_KEY,
} from "../shared/catalog";
import type {
  ActivityEvent,
  ActivityEventStatus,
  ActivityEventType,
  AdminSession,
  ArchiveStoreData,
  GitHubRepoTarget,
  GoogleFormTab,
  LineageProfile,
  PracticeTip,
  SayadawProfile,
  TipCategory,
} from "../types/archive";
import {
  fileToBase64,
  normalizeGoogleFormUrl,
  slugifyId,
  utf8ToBase64,
} from "../utils/helpers";

interface AdminPageProps {
  dict: UiDictionary;
  locale: SiteLocale;
  session: AdminSession;
  archive: ArchiveStoreData;
  hasPendingChanges: boolean;
  onLoginSuccess: (nextSession: AdminSession) => void;
  onChangeRepoTarget: (target: GitHubRepoTarget) => void;
  onLogout: () => void;
  onUpdateArchive: (nextArchive: ArchiveStoreData) => void;
  onMarkPublished: () => void;
  onRefreshCatalog: () => Promise<void>;
  onBackToSite: () => void;
}

type AdminTab = "publish" | "lineage" | "events" | "forms";

const EVENT_TYPES: ActivityEventType[] = [
  "Retreat Course",
  "Group Sitting",
  "Dhamma Talk",
  "Study Circle",
];
const EVENT_STATUSES: ActivityEventStatus[] = [
  "Registration Open",
  "Upcoming",
  "Completed",
];
const TIP_CATEGORIES: TipCategory[] = [
  "Sitting",
  "Walking",
  "Daily Life",
  "Mindfulness",
  "Abhidhamma",
];

export function AdminPage({
  dict,
  session,
  archive,
  hasPendingChanges,
  onLoginSuccess,
  onChangeRepoTarget,
  onLogout,
  onUpdateArchive,
  onMarkPublished,
  onRefreshCatalog,
  onBackToSite,
}: AdminPageProps) {
  const [tokenInput, setTokenInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>("publish");
  const [syncBusy, setSyncBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionsUrl, setActionsUrl] = useState<string | null>(null);

  // --- Publish Discourse Form State ---
  const [lineageMode, setLineageMode] = useState<string>(
    archive.lineages[0]?.name || "__new__"
  );
  const [newLineageName, setNewLineageName] = useState("");
  const [sayadawMode, setSayadawMode] = useState<string>(
    archive.sayadaws[0]?.name || UNKNOWN_SAYADAW_KEY
  );
  const [newSayadawName, setNewSayadawName] = useState("");
  const [newSayadawMonastery, setNewSayadawMonastery] = useState("");
  const [discourseNumber, setDiscourseNumber] = useState("");
  const [discourseTitle, setDiscourseTitle] = useState("");
  const [discourseDate, setDiscourseDate] = useState("");
  const [discourseKeywords, setDiscourseKeywords] = useState("");

  const [textContent, setTextContent] = useState<Record<LanguageKey, string>>({
    viet: "",
    eng: "",
    burm: "",
  });
  const [audioFiles, setAudioFiles] = useState<
    Partial<Record<LanguageKey, File | null>>
  >({});

  // --- Lineage / Sayadaw / Book / Tip Quick Add State ---
  const [bookSayadawId, setBookSayadawId] = useState(
    archive.sayadaws[0]?.id || ""
  );
  const [bookTitle, setBookTitle] = useState("");
  const [bookUrl, setBookUrl] = useState("");
  const [tipCategory, setTipCategory] = useState<TipCategory>("Sitting");
  const [tipTitleVi, setTipTitleVi] = useState("");
  const [tipTitleEn, setTipTitleEn] = useState("");
  const [tipBodyVi, setTipBodyVi] = useState("");
  const [tipBodyEn, setTipBodyEn] = useState("");

  // --- Activity Event Form State ---
  const [evTitle, setEvTitle] = useState("");
  const [evType, setEvType] = useState<ActivityEventType>("Dhamma Talk");
  const [evStatus, setEvStatus] =
    useState<ActivityEventStatus>("Registration Open");
  const [evStartDate, setEvStartDate] = useState("");
  const [evEndDate, setEvEndDate] = useState("");
  const [evTimeRange, setEvTimeRange] = useState("");
  const [evTeacher, setEvTeacher] = useState("");
  const [evLocation, setEvLocation] = useState("");
  const [evDesc, setEvDesc] = useState("");
  const [evFormId, setEvFormId] = useState("");

  // --- Google Form Tab Add State ---
  const [newFormLabel, setNewFormLabel] = useState("");
  const [newFormDesc, setNewFormDesc] = useState("");
  const [newFormUrl, setNewFormUrl] = useState("");
  const [newFormHeight, setNewFormHeight] = useState(720);

  const resolvedLineageName =
    lineageMode === "__new__" ? newLineageName.trim() : lineageMode;

  const sayadawsInSelectedLineage = useMemo(() => {
    const lin = archive.lineages.find(
      (l) => l.name.toLowerCase() === resolvedLineageName.toLowerCase()
    );
    if (!lin) return archive.sayadaws;
    return archive.sayadaws.filter((s) => s.lineageId === lin.id);
  }, [archive.lineages, archive.sayadaws, resolvedLineageName]);

  const resolvedSayadawName =
    sayadawMode === "__new__"
      ? newSayadawName.trim() || UNKNOWN_SAYADAW_KEY
      : sayadawMode;

  const baseFileStem = useMemo(() => {
    const parts = [
      discourseNumber.trim(),
      discourseTitle.trim() || "Discourse",
      discourseDate.trim(),
    ].filter(Boolean);
    return parts.join("_");
  }, [discourseDate, discourseNumber, discourseTitle]);

  const previewUploadPaths = useMemo(() => {
    if (!resolvedLineageName) return [];
    const paths: string[] = [];
    (["viet", "eng", "burm"] as LanguageKey[]).forEach((lang) => {
      if (textContent[lang].trim()) {
        paths.push(
          buildLineageAssetPath({
            lineageName: resolvedLineageName,
            sayadawName: resolvedSayadawName,
            baseFilename: baseFileStem,
            lang,
            extension: "txt",
          })
        );
      }
      const audio = audioFiles[lang];
      if (audio) {
        const ext = audio.name.split(".").pop() || "mp3";
        paths.push(
          buildLineageAssetPath({
            lineageName: resolvedLineageName,
            sayadawName: resolvedSayadawName,
            baseFilename: baseFileStem,
            lang,
            extension: ext,
          })
        );
      }
    });
    return paths;
  }, [
    audioFiles,
    baseFileStem,
    resolvedLineageName,
    resolvedSayadawName,
    textContent,
  ]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { user, writableRepos } = await verifyGitHubToken(tokenInput);
      const token = tokenInput.trim();
      setTokenInput("");

      const matched = writableRepos.find(
        (r) =>
          r.owner.toLowerCase() === session.repoTarget.owner.toLowerCase() &&
          r.name.toLowerCase() === session.repoTarget.repo.toLowerCase()
      );
      const chosenRepo: GitHubRepoTarget = matched
        ? {
            owner: matched.owner,
            repo: matched.name,
            branch: matched.defaultBranch,
          }
        : writableRepos[0]
          ? {
              owner: writableRepos[0].owner,
              repo: writableRepos[0].name,
              branch: writableRepos[0].defaultBranch,
            }
          : session.repoTarget;

      onLoginSuccess({
        isAuthenticated: true,
        token,
        user,
        repoTarget: chosenRepo,
        writableRepos,
      });
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Unable to verify GitHub token."
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePublishArchiveOnly = async () => {
    setSyncBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await publishArchiveStoreToGitHub({
        token: session.token,
        target: session.repoTarget,
        archive,
        commitMessage: "Update Vipassana Bhavana archive content",
      });
      setActionsUrl(result.actionsUrl);
      setStatusMessage(
        `Committed public/content/archive.json to ${session.repoTarget.owner}/${session.repoTarget.repo}.`
      );
      onMarkPublished();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to commit archive.json."
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePublishDiscourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!resolvedLineageName) {
      setErrorMessage("Please select or enter a Lineage name.");
      return;
    }
    if (!discourseTitle.trim()) {
      setErrorMessage("Please enter a discourse title or filename.");
      return;
    }
    if (previewUploadPaths.length === 0) {
      setErrorMessage(
        "Please provide at least one transcript (.txt) or audio file."
      );
      return;
    }

    setSyncBusy(true);
    try {
      // 1. Commit every provided text and audio file to public/assets/[Lineage_name]/[Sayadaw_name]_[filename]_[lang].[ext]
      const langs: LanguageKey[] = ["viet", "eng", "burm"];
      for (const lang of langs) {
        const rawTxt = textContent[lang].trim();
        if (rawTxt) {
          const targetPath = buildLineageAssetPath({
            lineageName: resolvedLineageName,
            sayadawName: resolvedSayadawName,
            baseFilename: baseFileStem,
            lang,
            extension: "txt",
          });
          await commitFileToGitHub({
            token: session.token,
            target: session.repoTarget,
            filePath: targetPath,
            base64Content: utf8ToBase64(rawTxt + "\n"),
            commitMessage: `Add ${lang} transcript: ${resolvedSayadawName} - ${discourseTitle.trim()}`,
          });
        }

        const audioFile = audioFiles[lang];
        if (audioFile) {
          const ext = audioFile.name.split(".").pop() || "mp3";
          const targetPath = buildLineageAssetPath({
            lineageName: resolvedLineageName,
            sayadawName: resolvedSayadawName,
            baseFilename: baseFileStem,
            lang,
            extension: ext,
          });
          const b64 = await fileToBase64(audioFile);
          await commitFileToGitHub({
            token: session.token,
            target: session.repoTarget,
            filePath: targetPath,
            base64Content: b64,
            commitMessage: `Add ${lang} audio: ${resolvedSayadawName} - ${discourseTitle.trim()}`,
          });
        }
      }

      // 2. Update archive.json with any newly created Lineage, Sayadaw, or SEO keywords
      const nextLineages = [...archive.lineages];
      let targetLineage = nextLineages.find(
        (l) => l.name.toLowerCase() === resolvedLineageName.toLowerCase()
      );
      if (!targetLineage) {
        targetLineage = {
          id: slugifyId(resolvedLineageName),
          name: resolvedLineageName,
          description: {},
        };
        nextLineages.push(targetLineage);
      }

      const nextSayadaws = [...archive.sayadaws];
      if (
        resolvedSayadawName !== UNKNOWN_SAYADAW_KEY &&
        !nextSayadaws.some(
          (s) =>
            s.name.toLowerCase() === resolvedSayadawName.toLowerCase() &&
            s.lineageId === targetLineage!.id
        )
      ) {
        nextSayadaws.push({
          id: slugifyId(`${resolvedLineageName}-${resolvedSayadawName}`),
          lineageId: targetLineage.id,
          name: resolvedSayadawName,
          honorific: "Sayadaw",
          monastery: newSayadawMonastery.trim() || resolvedLineageName,
          bio: {},
          books: [],
        });
      }

      const parsedKeywords = discourseKeywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);

      const groupKey = discourseNumber.trim()
        ? `${resolvedLineageName}::${resolvedSayadawName}::${discourseNumber.trim().padStart(3, "0")}`
        : `${resolvedLineageName}::${resolvedSayadawName}::${baseFileStem}`;

      const nextArchive: ArchiveStoreData = {
        ...archive,
        updatedAt: new Date().toISOString(),
        lineages: nextLineages,
        sayadaws: nextSayadaws,
        discourseMeta: {
          ...archive.discourseMeta,
          ...(parsedKeywords.length > 0
            ? {
                [groupKey]: {
                  keywords: parsedKeywords,
                  lineage: resolvedLineageName,
                  sayadaw: resolvedSayadawName,
                },
              }
            : {}),
        },
      };

      onUpdateArchive(nextArchive);

      const pubRes = await publishArchiveStoreToGitHub({
        token: session.token,
        target: session.repoTarget,
        archive: nextArchive,
        commitMessage: `Publish discourse metadata: ${discourseTitle.trim()}`,
      });
      setActionsUrl(pubRes.actionsUrl);
      onMarkPublished();
      await onRefreshCatalog();

      setDiscourseNumber("");
      setDiscourseTitle("");
      setDiscourseDate("");
      setDiscourseKeywords("");
      setTextContent({ viet: "", eng: "", burm: "" });
      setAudioFiles({});
      setStatusMessage(
        `Published ${previewUploadPaths.length} asset file(s) to ${session.repoTarget.owner}/${session.repoTarget.repo}.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to publish discourse."
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleLoadTextFile = async (
    lang: LanguageKey,
    file: File | undefined
  ) => {
    if (!file) return;
    const content = await file.text();
    setTextContent((prev) => ({ ...prev, [lang]: content }));
  };

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookSayadawId || !bookTitle.trim() || !bookUrl.trim()) return;
    const nextSayadaws: SayadawProfile[] = archive.sayadaws.map((s) =>
      s.id === bookSayadawId
        ? {
            ...s,
            books: [
              ...s.books,
              {
                id: slugifyId(bookTitle),
                title: bookTitle.trim(),
                url: bookUrl.trim(),
              },
            ],
          }
        : s
    );
    onUpdateArchive({ ...archive, sayadaws: nextSayadaws });
    setBookTitle("");
    setBookUrl("");
    setStatusMessage("Book added locally — click Publish to GitHub to save.");
  };

  const handleAddTip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipTitleVi.trim() && !tipTitleEn.trim()) return;
    const nextTip: PracticeTip = {
      id: `tip-${Date.now()}`,
      category: tipCategory,
      title: {
        vi: tipTitleVi.trim() || tipTitleEn.trim(),
        en: tipTitleEn.trim() || tipTitleVi.trim(),
      },
      body: {
        vi: tipBodyVi.trim() || tipBodyEn.trim(),
        en: tipBodyEn.trim() || tipBodyVi.trim(),
      },
    };
    onUpdateArchive({ ...archive, tips: [...archive.tips, nextTip] });
    setTipTitleVi("");
    setTipTitleEn("");
    setTipBodyVi("");
    setTipBodyEn("");
    setStatusMessage(
      "Practice tip added locally — click Publish to GitHub to save."
    );
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evStartDate) return;
    const nextEvent: ActivityEvent = {
      id: `evt-${slugifyId(evTitle)}-${Date.now().toString().slice(-4)}`,
      title: evTitle.trim(),
      eventType: evType,
      status: evStatus,
      startDate: evStartDate,
      endDate: evEndDate || evStartDate,
      timeRange: evTimeRange.trim(),
      teacher: evTeacher.trim(),
      locationOrLink: evLocation.trim(),
      description: evDesc.trim(),
      ...(evFormId ? { linkedFormTabId: evFormId } : {}),
    };
    onUpdateArchive({ ...archive, events: [...archive.events, nextEvent] });
    setEvTitle("");
    setEvStartDate("");
    setEvEndDate("");
    setEvTimeRange("");
    setEvTeacher("");
    setEvLocation("");
    setEvDesc("");
    setEvFormId("");
    setStatusMessage(
      "Activity added locally — click Publish to GitHub to save."
    );
  };

  const handleAddFormTab = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!newFormLabel.trim()) return;
    const normalized = normalizeGoogleFormUrl(newFormUrl);
    if (!normalized.valid) {
      setErrorMessage(normalized.error || "Invalid Google Form URL.");
      return;
    }
    const nextTab: GoogleFormTab = {
      id: `form-${slugifyId(newFormLabel)}-${Date.now().toString().slice(-4)}`,
      label: newFormLabel.trim(),
      description: newFormDesc.trim(),
      rawUrl: normalized.cleanRawUrl,
      embedUrl: normalized.embedUrl,
      heightPx: newFormHeight,
    };
    onUpdateArchive({
      ...archive,
      formTabs: [...archive.formTabs, nextTab],
    });
    setNewFormLabel("");
    setNewFormDesc("");
    setNewFormUrl("");
    setStatusMessage(
      "Google Form tab added locally — click Publish to GitHub to save."
    );
  };

  const handleUpdateExistingFormUrl = (tabId: string, urlValue: string) => {
    setErrorMessage(null);
    const normalized = normalizeGoogleFormUrl(urlValue);
    if (!normalized.valid) {
      setErrorMessage(normalized.error || "Invalid Google Form URL.");
      return;
    }
    const nextTabs = archive.formTabs.map((t) =>
      t.id === tabId
        ? {
            ...t,
            rawUrl: normalized.cleanRawUrl,
            embedUrl: normalized.embedUrl,
          }
        : t
    );
    onUpdateArchive({ ...archive, formTabs: nextTabs });
    setStatusMessage("Form URL updated locally — click Publish to GitHub.");
  };

  // --- Unauthenticated GitHub PAT Login Screen ---
  if (!session.isAuthenticated) {
    return (
      <section className="mx-auto max-w-xl px-5 py-16 sm:px-8">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{dict.allDiscoursesBack}</span>
        </button>

        <div className="mt-6 rounded-xl border border-[#E5DFD3] bg-white p-7 sm:p-9">
          <p className="text-xs font-medium tracking-wider uppercase text-[#78716C]">
            Static GitHub Publishing
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917]">
            {dict.footerAdminLink}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#57534E]">
            Sign in with your GitHub Personal Access Token to publish discourses
            into Lineage &amp; Sayadaw folders, update the activities schedule,
            or configure embedded Google Forms. Your token stays strictly in
            active browser memory and is cleared on refresh or sign-out.
          </p>

          <form onSubmit={handleSignIn} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="github-pat-input"
                className="block text-xs font-medium text-[#1C1917]"
              >
                GitHub Personal Access Token (contents: write)
              </label>
              <input
                id="github-pat-input"
                type="password"
                autoComplete="off"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_... or github_pat_..."
                className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 font-mono text-xs text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            {authError && (
              <p className="rounded-lg border border-[#9A3412]/30 bg-[#9A3412]/5 px-3.5 py-2.5 text-xs text-[#9A3412]">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy || !tokenInput.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E4D3B] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#173D2E] disabled:opacity-50"
            >
              {authBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>Verify Token &amp; Open Admin Console</span>
            </button>
          </form>
        </div>
      </section>
    );
  }

  // --- Authenticated Admin Console ---
  return (
    <section className="mx-auto max-w-[1200px] px-5 pb-32 pt-9 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] pb-6">
        <div>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{dict.allDiscoursesBack}</span>
          </button>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917]">
            {dict.footerAdminLink}
          </h1>
          <p className="mt-1 flex items-center gap-2 text-xs text-[#57534E]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#1E4D3B]" />
            <span>
              Signed in as{" "}
              <strong className="font-mono">@{session.user?.login}</strong>
            </span>
          </p>
        </div>

        {/* Dynamic Repository Selector + Publish Button */}
        <div className="flex flex-wrap items-center gap-3">
          {session.writableRepos.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs">
              <FolderGit2 className="h-3.5 w-3.5 text-[#1E4D3B]" />
              <select
                aria-label="Target GitHub repository"
                value={`${session.repoTarget.owner}/${session.repoTarget.repo}`}
                onChange={(e) => {
                  const chosen = session.writableRepos.find(
                    (r) => r.fullName === e.target.value
                  );
                  if (chosen) {
                    onChangeRepoTarget({
                      owner: chosen.owner,
                      repo: chosen.name,
                      branch: chosen.defaultBranch,
                    });
                  }
                }}
                className="bg-transparent font-mono text-xs text-[#1C1917] focus:outline-none"
              >
                {session.writableRepos.map((r) => (
                  <option key={r.fullName} value={r.fullName}>
                    {r.fullName} ({r.defaultBranch})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            disabled={syncBusy}
            onClick={() => void handlePublishArchiveOnly()}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50 ${
              hasPendingChanges
                ? "bg-[#1E4D3B] hover:bg-[#173D2E]"
                : "bg-[#57534E] hover:bg-[#1C1917]"
            }`}
          >
            {syncBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>
              {dict.adminBannerPublish}
              {hasPendingChanges ? " *" : ""}
            </span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-white px-3 py-2 text-xs text-[#57534E] hover:text-[#9A3412]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{dict.adminBannerLogout}</span>
          </button>
        </div>
      </div>

      {/* Status / Error Alerts */}
      {statusMessage && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E4D3B]/30 bg-[#1E4D3B]/5 px-4 py-3 text-xs text-[#1E4D3B]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </span>
          {actionsUrl && (
            <a
              href={actionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium underline"
            >
              <span>View GitHub Actions</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="mt-5 rounded-lg border border-[#9A3412]/30 bg-[#9A3412]/5 px-4 py-3 text-xs text-[#9A3412]">
          {errorMessage}
        </div>
      )}

      {/* 4 Focused Admin Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-[#E5DFD3] pb-4">
        {(
          [
            { id: "publish", label: "Publish Discourse (Đăng bài mới)" },
            { id: "lineage", label: `${dict.navLineage} & ${dict.navTips}` },
            { id: "events", label: dict.navEvents },
            { id: "forms", label: dict.navForms },
          ] as { id: AdminTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-[#1C1917] text-white"
                : "border border-[#E5DFD3] bg-white text-[#57534E] hover:text-[#1C1917]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PUBLISH DISCOURSE (Lineage -> Sayadaw / Unknown -> public/assets/[Lineage]/[Sayadaw]_file_[lang]) */}
      {activeTab === "publish" && (
        <form
          onSubmit={handlePublishDiscourse}
          className="mt-7 space-y-6 rounded-xl border border-[#E5DFD3] bg-white p-6 sm:p-8"
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Step 1: Select or Create Lineage */}
            <div>
              <label className="block text-xs font-medium text-[#1C1917]">
                1. {dict.lineageLabel} (Dòng thiền)
              </label>
              <select
                value={lineageMode}
                onChange={(e) => setLineageMode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs text-[#1C1917]"
              >
                {archive.lineages.map((l) => (
                  <option key={l.id} value={l.name}>
                    {l.name}
                  </option>
                ))}
                <option value="__new__">+ Create new lineage...</option>
              </select>
              {lineageMode === "__new__" && (
                <input
                  type="text"
                  value={newLineageName}
                  onChange={(e) => setNewLineageName(e.target.value)}
                  placeholder="e.g. Aung Thu Kha, Mahasi..."
                  className="mt-2 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs text-[#1C1917]"
                />
              )}
            </div>

            {/* Step 2: Select Sayadaw, Unknown, or Create New */}
            <div>
              <label className="block text-xs font-medium text-[#1C1917]">
                2. {dict.sayadawLabel} (Thiền sư)
              </label>
              <select
                value={sayadawMode}
                onChange={(e) => setSayadawMode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs text-[#1C1917]"
              >
                {sayadawsInSelectedLineage.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
                <option value={UNKNOWN_SAYADAW_KEY}>
                  Unknown ({dict.unknownSayadaw})
                </option>
                <option value="__new__">+ Create new Sayadaw profile...</option>
              </select>
              {sayadawMode === "__new__" && (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newSayadawName}
                    onChange={(e) => setNewSayadawName(e.target.value)}
                    placeholder="Sayadaw name"
                    className="rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newSayadawMonastery}
                    onChange={(e) => setNewSayadawMonastery(e.target.value)}
                    placeholder="Monastery (optional)"
                    className="rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Step 3: Discourse Number, Filename/Title, Date, SEO Keywords */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#1C1917]">
                Number (optional)
              </label>
              <input
                type="text"
                value={discourseNumber}
                onChange={(e) => setDiscourseNumber(e.target.value)}
                placeholder="007"
                className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#1C1917]">
                Title / Filename stem
              </label>
              <input
                type="text"
                value={discourseTitle}
                onChange={(e) => setDiscourseTitle(e.target.value)}
                placeholder="Ovada_Katha"
                required
                className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1C1917]">
                Date (D.M.YYYY)
              </label>
              <input
                type="text"
                value={discourseDate}
                onChange={(e) => setDiscourseDate(e.target.value)}
                placeholder="21.9.2025"
                className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C1917]">
              Topics &amp; SEO Keywords (comma-separated)
            </label>
            <input
              type="text"
              value={discourseKeywords}
              onChange={(e) => setDiscourseKeywords(e.target.value)}
              placeholder="Ovada Katha, chánh niệm, sati, phiền não, vipassana"
              className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs"
            />
          </div>

          {/* Step 4: Any Available Subset of Trilingual Texts & Audio */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {(
              [
                { key: "viet", label: "Vietnamese (_viet)" },
                { key: "eng", label: "English (_eng)" },
                { key: "burm", label: "Burmese (_burm)" },
              ] as { key: LanguageKey; label: string }[]
            ).map(({ key, label }) => (
              <div
                key={key}
                className="rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#1C1917]">{label}</p>
                  <label className="cursor-pointer text-[11px] font-medium text-[#1E4D3B] hover:underline">
                    Load .txt
                    <input
                      type="file"
                      accept=".txt"
                      className="hidden"
                      onChange={(e) =>
                        void handleLoadTextFile(key, e.target.files?.[0])
                      }
                    />
                  </label>
                </div>

                <textarea
                  rows={5}
                  value={textContent[key]}
                  onChange={(e) =>
                    setTextContent((prev) => ({
                      ...prev,
                      [key]: e.target.value,
                    }))
                  }
                  placeholder={`Optional ${label} transcript with [mm:ss] timestamps...`}
                  className="w-full rounded-md border border-[#E5DFD3] bg-white p-2.5 text-xs text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
                />

                <div>
                  <label className="block text-[11px] text-[#57534E]">
                    Audio file (.mp3 / .m4a / .wav — optional)
                  </label>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) =>
                      setAudioFiles((prev) => ({
                        ...prev,
                        [key]: e.target.files?.[0] || null,
                      }))
                    }
                    className="mt-1 block w-full text-[11px] text-[#57534E]"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Live Canonical GitHub Path Preview */}
          {previewUploadPaths.length > 0 && (
            <div className="rounded-lg border border-[#E5DFD3] bg-[#F4EFE6]/70 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                Target Repository Paths ({session.repoTarget.owner}/
                {session.repoTarget.repo})
              </p>
              <ul className="mt-2 space-y-1 font-mono text-xs text-[#1C1917]">
                {previewUploadPaths.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={syncBusy}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E4D3B] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#173D2E] disabled:opacity-50"
            >
              {syncBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>Commit &amp; Publish Discourse to GitHub</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: LINEAGES, SAYADAWS BOOKS & PRACTICE TIPS */}
      {activeTab === "lineage" && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Add Book to Sayadaw */}
          <form
            onSubmit={handleAddBook}
            className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Add Dhamma Book to Sayadaw Profile
            </h2>
            <select
              value={bookSayadawId}
              onChange={(e) => setBookSayadawId(e.target.value)}
              className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs"
            >
              {archive.sayadaws.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              placeholder="Book title"
              required
              className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
            />
            <input
              type="url"
              value={bookUrl}
              onChange={(e) => setBookUrl(e.target.value)}
              placeholder="https://... (PDF or book URL)"
              required
              className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Book</span>
            </button>
          </form>

          {/* Add Practice Tip */}
          <form
            onSubmit={handleAddTip}
            className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-3"
          >
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Add {dict.navTips}
            </h2>
            <select
              value={tipCategory}
              onChange={(e) => setTipCategory(e.target.value as TipCategory)}
              className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs"
            >
              {TIP_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={tipTitleVi}
                onChange={(e) => setTipTitleVi(e.target.value)}
                placeholder="Tiêu đề (Tiếng Việt)"
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={tipTitleEn}
                onChange={(e) => setTipTitleEn(e.target.value)}
                placeholder="Title (English)"
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={tipBodyVi}
              onChange={(e) => setTipBodyVi(e.target.value)}
              placeholder="Nội dung thực hành (Tiếng Việt)"
              className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
            />
            <textarea
              rows={2}
              value={tipBodyEn}
              onChange={(e) => setTipBodyEn(e.target.value)}
              placeholder="Practice guidance (English)"
              className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Practice Tip</span>
            </button>
          </form>

          {/* Existing Tips List with Delete */}
          <div className="lg:col-span-2 rounded-xl border border-[#E5DFD3] bg-white p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
              Current {dict.navTips} ({archive.tips.length})
            </h3>
            <div className="mt-4 divide-y divide-[#EFEAE0]">
              {archive.tips.map((tip) => (
                <div
                  key={tip.id}
                  className="flex items-center justify-between gap-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-mono text-[11px] text-[#78716C]">
                      [{tip.category}]
                    </span>{" "}
                    <strong className="text-[#1C1917]">
                      {tip.title.vi || tip.title.en}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateArchive({
                        ...archive,
                        tips: archive.tips.filter((t) => t.id !== tip.id),
                      })
                    }
                    className="text-[#9A3412] hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CALENDAR & ACTIVITIES SCHEDULE */}
      {activeTab === "events" && (
        <div className="mt-7 space-y-6">
          <form
            onSubmit={handleAddEvent}
            className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Add Activity / Reminder ({dict.navEvents})
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <input
                type="text"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Activity title"
                required
                className="md:col-span-2 rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <select
                value={evType}
                onChange={(e) => setEvType(e.target.value as ActivityEventType)}
                className="rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <input
                type="date"
                value={evStartDate}
                onChange={(e) => setEvStartDate(e.target.value)}
                required
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={evEndDate}
                onChange={(e) => setEvEndDate(e.target.value)}
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={evTimeRange}
                onChange={(e) => setEvTimeRange(e.target.value)}
                placeholder="e.g. 05:00 – 06:30"
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <select
                value={evStatus}
                onChange={(e) =>
                  setEvStatus(e.target.value as ActivityEventStatus)
                }
                className="rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs"
              >
                {EVENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <input
                type="text"
                value={evTeacher}
                onChange={(e) => setEvTeacher(e.target.value)}
                placeholder="Sayadaw / Facilitator"
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Location or Zoom link"
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <select
                value={evFormId}
                onChange={(e) => setEvFormId(e.target.value)}
                className="rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs"
              >
                <option value="">No linked form</option>
                {archive.formTabs.map((f) => (
                  <option key={f.id} value={f.id}>
                    Link Form: {f.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Activity details"
              className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Activity</span>
            </button>
          </form>

          <div className="rounded-xl border border-[#E5DFD3] bg-white p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
              Scheduled Activities ({archive.events.length})
            </h3>
            <div className="mt-4 divide-y divide-[#EFEAE0]">
              {archive.events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-mono text-[11px] text-[#78716C]">
                      {ev.startDate}
                    </span>{" "}
                    <strong className="text-[#1C1917]">{ev.title}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateArchive({
                        ...archive,
                        events: archive.events.filter((x) => x.id !== ev.id),
                      })
                    }
                    className="inline-flex items-center gap-1 text-[#9A3412] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EMBEDDED GOOGLE FORMS MANAGER */}
      {activeTab === "forms" && (
        <div className="mt-7 space-y-6">
          <div className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Existing Google Form Tabs ({archive.formTabs.length})
            </h2>
            <div className="space-y-4">
              {archive.formTabs.map((tab) => (
                <div
                  key={tab.id}
                  className="rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-[#1C1917]">
                      {tab.label}
                    </strong>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateArchive({
                          ...archive,
                          formTabs: archive.formTabs.filter(
                            (t) => t.id !== tab.id
                          ),
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs text-[#9A3412] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                  <input
                    type="url"
                    defaultValue={tab.rawUrl}
                    onBlur={(e) =>
                      handleUpdateExistingFormUrl(tab.id, e.target.value)
                    }
                    placeholder="https://docs.google.com/forms/d/e/.../viewform"
                    className="w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleAddFormTab}
            className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-4"
          >
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
              Add New Google Form Tab
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <input
                type="text"
                value={newFormLabel}
                onChange={(e) => setNewFormLabel(e.target.value)}
                placeholder="Tab label"
                required
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <input
                type="url"
                value={newFormUrl}
                onChange={(e) => setNewFormUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/d/e/.../viewform"
                className="rounded-lg border border-[#D6CEBE] px-3 py-2 font-mono text-xs"
              />
              <select
                value={newFormHeight}
                onChange={(e) => setNewFormHeight(Number(e.target.value))}
                className="rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs"
              >
                <option value={560}>Compact (560px)</option>
                <option value={720}>Standard (720px)</option>
                <option value={920}>Tall (920px)</option>
              </select>
            </div>
            <input
              type="text"
              value={newFormDesc}
              onChange={(e) => setNewFormDesc(e.target.value)}
              placeholder="Short description for visitors"
              className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Form Tab</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
