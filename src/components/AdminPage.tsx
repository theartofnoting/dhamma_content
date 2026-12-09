import {
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FolderGit2,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import { fetchDiscourseTranscripts } from "../services/catalogClient";
import {
  commitFileToGitHub,
  deleteFileFromGitHub,
  publishArchiveStoreToGitHub,
  verifyGitHubToken,
} from "../services/githubAdmin";
import {
  deleteDiscourseFilesOnServer,
  fetchServerAdminStatus,
  loginServerAdmin,
  saveArchiveToServer,
  saveDiscourseFilesToServer,
  setupServerAdminPassword,
  type ServerAdminStatus,
} from "../services/serverAdmin";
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
  allDiscourses: DiscourseRecord[];
  transcriptCache: Record<string, LoadedTranscripts>;
  hasPendingChanges: boolean;
  onLoginSuccess: (nextSession: AdminSession) => void;
  onChangeRepoTarget: (target: GitHubRepoTarget) => void;
  onLogout: () => void;
  onUpdateArchive: (nextArchive: ArchiveStoreData, markPending?: boolean) => void;
  onMarkPublished: () => void;
  onRefreshCatalog: () => Promise<void>;
  onBackToSite: () => void;
}

type AdminTab = "discourses" | "lineage" | "tips" | "events" | "forms";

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
  allDiscourses,
  transcriptCache,
  hasPendingChanges,
  onLoginSuccess,
  onChangeRepoTarget,
  onLogout,
  onUpdateArchive,
  onMarkPublished,
  onRefreshCatalog,
  onBackToSite,
}: AdminPageProps) {
  // --- Auth State ---
  const [serverStatus, setServerStatus] = useState<ServerAdminStatus | null>(
    null
  );
  const [loginMethod, setLoginMethod] = useState<"server" | "github">("server");
  const [passwordInput, setPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchServerAdminStatus().then((st) => {
      if (!active) return;
      setServerStatus(st);
      if (!st.backendAvailable) {
        setLoginMethod("github");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // --- Console State ---
  const [activeTab, setActiveTab] = useState<AdminTab>("discourses");
  const [syncBusy, setSyncBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionsUrl, setActionsUrl] = useState<string | null>(null);

  // --- Discourses Tab State (Browse/Edit Existing + Create New) ---
  const [discourseSearch, setDiscourseSearch] = useState("");
  const [discourseMode, setDiscourseMode] = useState<"list" | "create" | "edit">(
    "list"
  );
  const [editingDiscourse, setEditingDiscourse] =
    useState<DiscourseRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  // Sync initial lineage/sayadaw defaults once archive loads
  useEffect(() => {
    if (
      discourseMode === "create" &&
      lineageMode === "__new__" &&
      !newLineageName &&
      archive.lineages.length > 0
    ) {
      setLineageMode(archive.lineages[0].name);
    }
    if (
      discourseMode === "create" &&
      sayadawMode === UNKNOWN_SAYADAW_KEY &&
      archive.sayadaws.length > 0
    ) {
      setSayadawMode(archive.sayadaws[0].name);
    }
  }, [
    archive.lineages,
    archive.sayadaws,
    discourseMode,
    lineageMode,
    newLineageName,
    sayadawMode,
  ]);

  // --- Lineage & Sayadaw Tab State ---
  const [editingLineageId, setEditingLineageId] = useState<string | null>(null);
  const [linName, setLinName] = useState("");
  const [linDescVi, setLinDescVi] = useState("");
  const [linDescEn, setLinDescEn] = useState("");
  const [linDescMy, setLinDescMy] = useState("");

  const [editingSayadawId, setEditingSayadawId] = useState<string | null>(null);
  const [sayLineageId, setSayLineageId] = useState(
    archive.lineages[0]?.id || ""
  );
  const [sayName, setSayName] = useState("");
  const [sayHonorific, setSayHonorific] = useState("Sayadaw");
  const [sayMonastery, setSayMonastery] = useState("");
  const [sayBioVi, setSayBioVi] = useState("");
  const [sayBioEn, setSayBioEn] = useState("");
  const [sayBioMy, setSayBioMy] = useState("");

  const [bookSayadawId, setBookSayadawId] = useState(
    archive.sayadaws[0]?.id || ""
  );
  const [bookTitle, setBookTitle] = useState("");
  const [bookUrl, setBookUrl] = useState("");

  useEffect(() => {
    if (!sayLineageId && archive.lineages[0]?.id) {
      setSayLineageId(archive.lineages[0].id);
    }
    if (!bookSayadawId && archive.sayadaws[0]?.id) {
      setBookSayadawId(archive.sayadaws[0].id);
    }
  }, [archive.lineages, archive.sayadaws, bookSayadawId, sayLineageId]);

  // --- Practice Tips Tab State ---
  const [editingTipId, setEditingTipId] = useState<string | null>(null);
  const [tipCategory, setTipCategory] = useState<TipCategory>("Sitting");
  const [tipTitleVi, setTipTitleVi] = useState("");
  const [tipTitleEn, setTipTitleEn] = useState("");
  const [tipTitleMy, setTipTitleMy] = useState("");
  const [tipBodyVi, setTipBodyVi] = useState("");
  const [tipBodyEn, setTipBodyEn] = useState("");
  const [tipBodyMy, setTipBodyMy] = useState("");

  // --- Events Tab State ---
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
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

  // --- Forms Tab State ---
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [newFormLabel, setNewFormLabel] = useState("");
  const [newFormDesc, setNewFormDesc] = useState("");
  const [newFormUrl, setNewFormUrl] = useState("");
  const [newFormHeight, setNewFormHeight] = useState(720);

  // --- Helper: Persist Archive (immediately on server, or draft + GitHub publish) ---
  const commitArchiveChange = async (
    nextArchive: ArchiveStoreData,
    localNote: string
  ) => {
    const stamped: ArchiveStoreData = {
      ...nextArchive,
      updatedAt: new Date().toISOString(),
    };
    if (session.authMode === "server") {
      onUpdateArchive(stamped, false);
      setSyncBusy(true);
      setErrorMessage(null);
      try {
        await saveArchiveToServer(session.token, stamped);
        onMarkPublished();
        setStatusMessage("Saved changes to site archive.");
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to save archive."
        );
      } finally {
        setSyncBusy(false);
      }
    } else {
      onUpdateArchive(stamped, true);
      setStatusMessage(localNote);
    }
  };

  // --- Auth Handlers ---
  const handleServerAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (serverStatus?.needsSetup) {
      if (passwordInput.trim().length < 8) {
        setAuthError("Please choose a password with at least 8 characters.");
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError("Passwords do not match.");
        return;
      }
    }

    setAuthBusy(true);
    try {
      const token = serverStatus?.needsSetup
        ? await setupServerAdminPassword(passwordInput)
        : await loginServerAdmin(passwordInput);
      setPasswordInput("");
      setConfirmPasswordInput("");
      setServerStatus((prev) =>
        prev ? { ...prev, needsSetup: false } : prev
      );
      onLoginSuccess({
        isAuthenticated: true,
        authMode: "server",
        token,
        user: { login: "admin", name: "Administrator", avatar_url: "" },
        repoTarget: session.repoTarget,
        writableRepos: [],
      });
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Admin authentication failed."
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGitHubSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { user, writableRepos } = await verifyGitHubToken(
        tokenInput,
        session.repoTarget
      );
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
        authMode: "github",
        token,
        githubToken: token,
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

  const handlePublishArchiveToGitHub = async () => {
    const ghToken =
      session.authMode === "github" ? session.token : session.githubToken;
    if (!ghToken) return;
    setSyncBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await publishArchiveStoreToGitHub({
        token: ghToken,
        target: session.repoTarget,
        archive,
        commitMessage: "Update Vipassana Bhavana archive content",
      });
      setActionsUrl(result.actionsUrl);
      setStatusMessage("Published changes to repository.");
      onMarkPublished();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to publish changes."
      );
    } finally {
      setSyncBusy(false);
    }
  };

  // --- Discourse Create / Edit / Delete ---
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
        const existingPath = editingDiscourse?.textFiles[lang]?.path;
        paths.push(
          existingPath ||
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
    editingDiscourse,
    resolvedLineageName,
    resolvedSayadawName,
    textContent,
  ]);

  const resetDiscourseForm = () => {
    setEditingDiscourse(null);
    setLineageMode(archive.lineages[0]?.name || "__new__");
    setNewLineageName("");
    setSayadawMode(archive.sayadaws[0]?.name || UNKNOWN_SAYADAW_KEY);
    setNewSayadawName("");
    setNewSayadawMonastery("");
    setDiscourseNumber("");
    setDiscourseTitle("");
    setDiscourseDate("");
    setDiscourseKeywords("");
    setTextContent({ viet: "", eng: "", burm: "" });
    setAudioFiles({});
  };

  const handleStartEditDiscourse = async (d: DiscourseRecord) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setEditingDiscourse(d);
    setDiscourseMode("edit");

    const hasLin = archive.lineages.some(
      (l) => l.name.toLowerCase() === d.lineage.toLowerCase()
    );
    if (hasLin) {
      setLineageMode(d.lineage);
      setNewLineageName("");
    } else {
      setLineageMode("__new__");
      setNewLineageName(d.lineage);
    }

    const hasSay =
      d.sayadaw === UNKNOWN_SAYADAW_KEY ||
      archive.sayadaws.some(
        (s) => s.name.toLowerCase() === d.sayadaw.toLowerCase()
      );
    if (hasSay) {
      setSayadawMode(d.sayadaw);
      setNewSayadawName("");
    } else {
      setSayadawMode("__new__");
      setNewSayadawName(d.sayadaw);
    }

    setDiscourseNumber(d.number || "");
    setDiscourseTitle(d.slugTitle || d.baseFilename);
    setDiscourseDate(d.dateRaw || "");
    setDiscourseKeywords(d.keywords.join(", "));
    setAudioFiles({});

    const cached = transcriptCache[d.id];
    const loaded = cached ?? (await fetchDiscourseTranscripts(d, session.repoTarget));
    setTextContent({
      viet: loaded.raw.viet || "",
      eng: loaded.raw.eng || "",
      burm: loaded.raw.burm || "",
    });
  };

  const handleSaveDiscourse = async (e: React.FormEvent) => {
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

    const isEditing = discourseMode === "edit" && Boolean(editingDiscourse);
    if (!isEditing && previewUploadPaths.length === 0) {
      setErrorMessage(
        "Please provide at least one transcript (.txt) or audio file."
      );
      return;
    }

    setSyncBusy(true);
    try {
      const langs: LanguageKey[] = ["viet", "eng", "burm"];
      const serverBatch: Array<{
        path: string;
        text?: string;
        base64?: string;
      }> = [];

      for (const lang of langs) {
        const rawTxt = textContent[lang].trim();
        const existingPath = editingDiscourse?.textFiles[lang]?.path;
        if (rawTxt) {
          const targetPath =
            existingPath ||
            buildLineageAssetPath({
              lineageName: resolvedLineageName,
              sayadawName: resolvedSayadawName,
              baseFilename: baseFileStem,
              lang,
              extension: "txt",
            });
          if (session.authMode === "server") {
            serverBatch.push({ path: targetPath, text: rawTxt + "\n" });
          } else {
            await commitFileToGitHub({
              token: session.token,
              target: session.repoTarget,
              filePath: targetPath,
              base64Content: utf8ToBase64(rawTxt + "\n"),
              commitMessage: `${isEditing ? "Update" : "Add"} ${lang} transcript: ${resolvedSayadawName} - ${discourseTitle.trim()}`,
            });
          }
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
          if (session.authMode === "server") {
            serverBatch.push({ path: targetPath, base64: b64 });
          } else {
            await commitFileToGitHub({
              token: session.token,
              target: session.repoTarget,
              filePath: targetPath,
              base64Content: b64,
              commitMessage: `Add ${lang} audio: ${resolvedSayadawName} - ${discourseTitle.trim()}`,
            });
          }
        }
      }

      if (session.authMode === "server" && serverBatch.length > 0) {
        await saveDiscourseFilesToServer(session.token, serverBatch);
      }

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

      const groupKey = editingDiscourse
        ? editingDiscourse.id
        : discourseNumber.trim()
          ? `${resolvedLineageName}::${resolvedSayadawName}::${discourseNumber.trim().padStart(3, "0")}`
          : `${resolvedLineageName}::${resolvedSayadawName}::${baseFileStem}`;

      const nextArchive: ArchiveStoreData = {
        ...archive,
        updatedAt: new Date().toISOString(),
        lineages: nextLineages,
        sayadaws: nextSayadaws,
        discourseMeta: {
          ...archive.discourseMeta,
          [groupKey]: {
            keywords: parsedKeywords,
            lineage: resolvedLineageName,
            sayadaw: resolvedSayadawName,
          },
        },
      };

      if (session.authMode === "server") {
        onUpdateArchive(nextArchive, false);
        await saveArchiveToServer(session.token, nextArchive);
        onMarkPublished();
      } else {
        onUpdateArchive(nextArchive, false);
        const pubRes = await publishArchiveStoreToGitHub({
          token: session.token,
          target: session.repoTarget,
          archive: nextArchive,
          commitMessage: `${isEditing ? "Update" : "Publish"} discourse: ${discourseTitle.trim()}`,
        });
        setActionsUrl(pubRes.actionsUrl);
        onMarkPublished();
      }

      await onRefreshCatalog();
      resetDiscourseForm();
      setDiscourseMode("list");
      setStatusMessage(
        isEditing
          ? "Discourse updated successfully."
          : "Discourse published successfully."
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save discourse."
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleDeleteDiscourse = async (d: DiscourseRecord) => {
    setSyncBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const pathsToDelete = [
        ...Object.values(d.textFiles).map((r) => r?.path),
        ...Object.values(d.audioFiles).map((r) => r?.path),
      ].filter((p): p is string => Boolean(p));

      if (session.authMode === "server") {
        if (pathsToDelete.length > 0) {
          await deleteDiscourseFilesOnServer(session.token, pathsToDelete);
        }
      } else {
        for (const p of pathsToDelete) {
          await deleteFileFromGitHub({
            token: session.token,
            target: session.repoTarget,
            filePath: p,
            commitMessage: `Remove discourse asset: ${p}`,
          });
        }
      }

      const nextMeta = { ...archive.discourseMeta };
      delete nextMeta[d.id];
      const nextArchive: ArchiveStoreData = {
        ...archive,
        updatedAt: new Date().toISOString(),
        discourseMeta: nextMeta,
      };

      if (session.authMode === "server") {
        onUpdateArchive(nextArchive, false);
        await saveArchiveToServer(session.token, nextArchive);
        onMarkPublished();
      } else {
        onUpdateArchive(nextArchive, false);
        const pubRes = await publishArchiveStoreToGitHub({
          token: session.token,
          target: session.repoTarget,
          archive: nextArchive,
          commitMessage: `Remove discourse metadata: ${d.slugTitle}`,
        });
        setActionsUrl(pubRes.actionsUrl);
        onMarkPublished();
      }

      setConfirmDeleteId(null);
      await onRefreshCatalog();
      setStatusMessage(`Deleted discourse "${d.slugTitle}".`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete discourse."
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

  // --- Lineage & Sayadaw Handlers ---
  const handleSaveLineage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linName.trim()) return;

    const payload: LineageProfile = {
      id: editingLineageId || slugifyId(linName),
      name: linName.trim(),
      description: {
        ...(linDescVi.trim() ? { vi: linDescVi.trim() } : {}),
        ...(linDescEn.trim() ? { en: linDescEn.trim() } : {}),
        ...(linDescMy.trim() ? { my: linDescMy.trim() } : {}),
      },
      coverImage: editingLineageId
        ? archive.lineages.find((l) => l.id === editingLineageId)?.coverImage
        : undefined,
    };

    const nextLineages = editingLineageId
      ? archive.lineages.map((l) => (l.id === editingLineageId ? payload : l))
      : [...archive.lineages, payload];

    setEditingLineageId(null);
    setLinName("");
    setLinDescVi("");
    setLinDescEn("");
    setLinDescMy("");
    void commitArchiveChange(
      { ...archive, lineages: nextLineages },
      "Lineage saved locally — click Publish to GitHub to deploy."
    );
  };

  const handleEditLineage = (l: LineageProfile) => {
    setEditingLineageId(l.id);
    setLinName(l.name);
    setLinDescVi(l.description.vi || "");
    setLinDescEn(l.description.en || "");
    setLinDescMy(l.description.my || "");
  };

  const handleSaveSayadaw = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sayName.trim()) return;

    const existing = editingSayadawId
      ? archive.sayadaws.find((s) => s.id === editingSayadawId)
      : undefined;

    const payload: SayadawProfile = {
      id:
        editingSayadawId ||
        slugifyId(`${sayLineageId}-${sayName}`),
      lineageId: sayLineageId || archive.lineages[0]?.id || "",
      name: sayName.trim(),
      honorific: sayHonorific.trim(),
      monastery: sayMonastery.trim(),
      bio: {
        ...(sayBioVi.trim() ? { vi: sayBioVi.trim() } : {}),
        ...(sayBioEn.trim() ? { en: sayBioEn.trim() } : {}),
        ...(sayBioMy.trim() ? { my: sayBioMy.trim() } : {}),
      },
      portraitImage: existing?.portraitImage,
      books: existing?.books ?? [],
    };

    const nextSayadaws = editingSayadawId
      ? archive.sayadaws.map((s) => (s.id === editingSayadawId ? payload : s))
      : [...archive.sayadaws, payload];

    setEditingSayadawId(null);
    setSayName("");
    setSayHonorific("Sayadaw");
    setSayMonastery("");
    setSayBioVi("");
    setSayBioEn("");
    setSayBioMy("");
    void commitArchiveChange(
      { ...archive, sayadaws: nextSayadaws },
      "Sayadaw profile saved locally — click Publish to GitHub to deploy."
    );
  };

  const handleEditSayadaw = (s: SayadawProfile) => {
    setEditingSayadawId(s.id);
    setSayLineageId(s.lineageId);
    setSayName(s.name);
    setSayHonorific(s.honorific || "");
    setSayMonastery(s.monastery || "");
    setSayBioVi(s.bio.vi || "");
    setSayBioEn(s.bio.en || "");
    setSayBioMy(s.bio.my || "");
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
                id: `${slugifyId(bookTitle)}-${Date.now().toString().slice(-4)}`,
                title: bookTitle.trim(),
                url: bookUrl.trim(),
              },
            ],
          }
        : s
    );
    setBookTitle("");
    setBookUrl("");
    void commitArchiveChange(
      { ...archive, sayadaws: nextSayadaws },
      "Book added locally — click Publish to GitHub to deploy."
    );
  };

  const handleDeleteBook = (sayadawId: string, bookId: string) => {
    const nextSayadaws = archive.sayadaws.map((s) =>
      s.id === sayadawId
        ? { ...s, books: s.books.filter((b) => b.id !== bookId) }
        : s
    );
    void commitArchiveChange(
      { ...archive, sayadaws: nextSayadaws },
      "Book removed locally — click Publish to GitHub to deploy."
    );
  };

  // --- Practice Tips Handlers ---
  const handleSaveTip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipTitleVi.trim() && !tipTitleEn.trim() && !tipTitleMy.trim()) return;
    const nextTip: PracticeTip = {
      id: editingTipId || `tip-${Date.now()}`,
      category: tipCategory,
      title: {
        ...(tipTitleVi.trim() ? { vi: tipTitleVi.trim() } : {}),
        ...(tipTitleEn.trim() ? { en: tipTitleEn.trim() } : {}),
        ...(tipTitleMy.trim() ? { my: tipTitleMy.trim() } : {}),
      },
      body: {
        ...(tipBodyVi.trim() ? { vi: tipBodyVi.trim() } : {}),
        ...(tipBodyEn.trim() ? { en: tipBodyEn.trim() } : {}),
        ...(tipBodyMy.trim() ? { my: tipBodyMy.trim() } : {}),
      },
    };
    const nextTips = editingTipId
      ? archive.tips.map((t) => (t.id === editingTipId ? nextTip : t))
      : [...archive.tips, nextTip];

    setEditingTipId(null);
    setTipTitleVi("");
    setTipTitleEn("");
    setTipTitleMy("");
    setTipBodyVi("");
    setTipBodyEn("");
    setTipBodyMy("");
    void commitArchiveChange(
      { ...archive, tips: nextTips },
      "Practice tip saved locally — click Publish to GitHub to deploy."
    );
  };

  const handleEditTip = (tip: PracticeTip) => {
    setEditingTipId(tip.id);
    setTipCategory(tip.category);
    setTipTitleVi(tip.title.vi || "");
    setTipTitleEn(tip.title.en || "");
    setTipTitleMy(tip.title.my || "");
    setTipBodyVi(tip.body.vi || "");
    setTipBodyEn(tip.body.en || "");
    setTipBodyMy(tip.body.my || "");
  };

  // --- Events Handlers ---
  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evStartDate) return;
    const nextEvent: ActivityEvent = {
      id:
        editingEventId ||
        `evt-${slugifyId(evTitle)}-${Date.now().toString().slice(-4)}`,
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
    const nextEvents = editingEventId
      ? archive.events.map((ev) => (ev.id === editingEventId ? nextEvent : ev))
      : [...archive.events, nextEvent];

    setEditingEventId(null);
    setEvTitle("");
    setEvStartDate("");
    setEvEndDate("");
    setEvTimeRange("");
    setEvTeacher("");
    setEvLocation("");
    setEvDesc("");
    setEvFormId("");
    void commitArchiveChange(
      { ...archive, events: nextEvents },
      "Activity saved locally — click Publish to GitHub to deploy."
    );
  };

  const handleEditEvent = (ev: ActivityEvent) => {
    setEditingEventId(ev.id);
    setEvTitle(ev.title);
    setEvType(ev.eventType);
    setEvStatus(ev.status);
    setEvStartDate(ev.startDate);
    setEvEndDate(ev.endDate || "");
    setEvTimeRange(ev.timeRange || "");
    setEvTeacher(ev.teacher || "");
    setEvLocation(ev.locationOrLink || "");
    setEvDesc(ev.description || "");
    setEvFormId(ev.linkedFormTabId || "");
  };

  // --- Forms Handlers ---
  const handleSaveFormTab = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!newFormLabel.trim()) return;
    const normalized = normalizeGoogleFormUrl(newFormUrl);
    if (!normalized.valid) {
      setErrorMessage(normalized.error || "Invalid Google Form URL.");
      return;
    }
    const nextTab: GoogleFormTab = {
      id:
        editingFormId ||
        `form-${slugifyId(newFormLabel)}-${Date.now().toString().slice(-4)}`,
      label: newFormLabel.trim(),
      description: newFormDesc.trim(),
      rawUrl: normalized.cleanRawUrl,
      embedUrl: normalized.embedUrl,
      heightPx: newFormHeight,
    };
    const nextTabs = editingFormId
      ? archive.formTabs.map((t) => (t.id === editingFormId ? nextTab : t))
      : [...archive.formTabs, nextTab];

    setEditingFormId(null);
    setNewFormLabel("");
    setNewFormDesc("");
    setNewFormUrl("");
    setNewFormHeight(720);
    void commitArchiveChange(
      { ...archive, formTabs: nextTabs },
      "Form tab saved locally — click Publish to GitHub to deploy."
    );
  };

  const handleEditFormTab = (tab: GoogleFormTab) => {
    setEditingFormId(tab.id);
    setNewFormLabel(tab.label);
    setNewFormDesc(tab.description || "");
    setNewFormUrl(tab.rawUrl || "");
    setNewFormHeight(tab.heightPx || 720);
  };

  const filteredDiscourses = useMemo(() => {
    const q = discourseSearch.trim().toLowerCase();
    if (!q) return allDiscourses;
    return allDiscourses.filter(
      (d) =>
        d.slugTitle.toLowerCase().includes(q) ||
        d.sayadaw.toLowerCase().includes(q) ||
        d.lineage.toLowerCase().includes(q) ||
        d.number.toLowerCase().includes(q) ||
        d.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [allDiscourses, discourseSearch]);

  // =====================================================================
  // UNAUTHENTICATED LOGIN / FIRST-RUN SETUP SCREEN
  // =====================================================================
  if (!session.isAuthenticated) {
    const backendReady = Boolean(serverStatus?.backendAvailable);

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
            Vipassana Bhavana
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917]">
            {dict.footerAdminLink}
          </h1>

          {backendReady && (
            <div className="mt-5 inline-flex rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod("server");
                  setAuthError(null);
                }}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  loginMethod === "server"
                    ? "bg-[#1E4D3B] text-white"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                Admin Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMethod("github");
                  setAuthError(null);
                }}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  loginMethod === "github"
                    ? "bg-[#1E4D3B] text-white"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                GitHub Access Token
              </button>
            </div>
          )}

          {backendReady && loginMethod === "server" ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
                {serverStatus?.needsSetup
                  ? "First-time setup: create your Administrator password to manage discourses, lineages, practice tips, events, and forms."
                  : "Sign in with your Administrator password to edit discourses, transcripts, lineages, practice tips, events, and forms."}
              </p>

              <form onSubmit={handleServerAuth} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="admin-password-input"
                    className="block text-xs font-medium text-[#1C1917]"
                  >
                    {serverStatus?.needsSetup
                      ? "Create Admin Password (min. 8 characters)"
                      : "Admin Password"}
                  </label>
                  <input
                    id="admin-password-input"
                    type="password"
                    autoComplete={
                      serverStatus?.needsSetup
                        ? "new-password"
                        : "current-password"
                    }
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password..."
                    className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>

                {serverStatus?.needsSetup && (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-xs font-medium text-[#1C1917]"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-password-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="Re-enter password..."
                      className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
                    />
                  </div>
                )}

                {authError && (
                  <p className="rounded-lg border border-[#9A3412]/30 bg-[#9A3412]/5 px-3.5 py-2.5 text-xs text-[#9A3412]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy || !passwordInput}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E4D3B] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#173D2E] disabled:opacity-50"
                >
                  {authBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>
                    {serverStatus?.needsSetup
                      ? "Set Admin Password & Sign In"
                      : "Sign In to Admin Console"}
                  </span>
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
                Sign in with your repository access token (with{" "}
                <strong className="font-medium text-[#1C1917]">
                  Contents: Read and write
                </strong>{" "}
                permission) to edit discourses, transcripts, lineages, practice
                tips, activities, and embedded forms. Your token stays strictly in
                active browser memory.
              </p>

              <form onSubmit={handleGitHubSignIn} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="github-pat-input"
                    className="block text-xs font-medium text-[#1C1917]"
                  >
                    Access Token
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
                  <span>Sign In &amp; Open Admin Console</span>
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    );
  }

  // =====================================================================
  // AUTHENTICATED ADMIN CONSOLE (FULL CRUD)
  // =====================================================================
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
              <strong className="font-mono">
                @{session.user?.login || "admin"}
              </strong>
              {session.authMode === "server"
                ? " · Server persistence active"
                : " · Direct repository publishing"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {session.authMode === "github" && session.writableRepos.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs">
              <FolderGit2 className="h-3.5 w-3.5 text-[#1E4D3B]" />
              <select
                aria-label="Target repository"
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

          {session.authMode === "github" ? (
            <button
              type="button"
              disabled={syncBusy}
              onClick={() => void handlePublishArchiveToGitHub()}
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
                Publish Changes
                {hasPendingChanges ? " *" : ""}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={syncBusy}
              onClick={() =>
                void commitArchiveChange(archive, "Saved changes to archive.")
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#173D2E] disabled:opacity-50"
            >
              {syncBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>Save All Changes</span>
            </button>
          )}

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
              <span>View Deployment Progress</span>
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

      {/* 5 Focused Admin Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-[#E5DFD3] pb-4">
        {(
          [
            {
              id: "discourses",
              label: `${dict.navDiscourses} (${allDiscourses.length})`,
            },
            {
              id: "lineage",
              label: `${dict.navLineage} & ${dict.sayadawLabel}`,
            },
            {
              id: "tips",
              label: `${dict.navTips} (${archive.tips.length})`,
            },
            {
              id: "events",
              label: `${dict.navEvents} (${archive.events.length})`,
            },
            {
              id: "forms",
              label: `${dict.navForms} (${archive.formTabs.length})`,
            },
          ] as { id: AdminTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setErrorMessage(null);
            }}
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

      {/* =============================================================== */}
      {/* TAB 1: DISCOURSES (LIST + EDIT TRANSCRIPTS + PUBLISH NEW + DEL) */}
      {/* =============================================================== */}
      {activeTab === "discourses" && (
        <div className="mt-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-[#E5DFD3] bg-white p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  resetDiscourseForm();
                  setDiscourseMode("list");
                }}
                className={`rounded-md px-3 py-1.5 font-medium ${
                  discourseMode === "list"
                    ? "bg-[#1E4D3B] text-white"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                Existing Discourses ({allDiscourses.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDiscourseForm();
                  setDiscourseMode("create");
                }}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium ${
                  discourseMode === "create"
                    ? "bg-[#1E4D3B] text-white"
                    : "text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add New Discourse</span>
              </button>
            </div>

            {discourseMode === "list" && (
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
                <input
                  type="search"
                  value={discourseSearch}
                  onChange={(e) => setDiscourseSearch(e.target.value)}
                  placeholder="Filter discourses..."
                  className="w-full rounded-lg border border-[#E5DFD3] bg-white py-2 pl-9 pr-3 text-xs focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>
            )}
          </div>

          {discourseMode === "list" ? (
            <div className="divide-y divide-[#EFEAE0] overflow-hidden rounded-xl border border-[#E5DFD3] bg-white">
              {filteredDiscourses.length === 0 ? (
                <div className="px-6 py-12 text-center text-xs text-[#78716C]">
                  No discourses found.
                </div>
              ) : (
                filteredDiscourses.map((d) => {
                  const langs = (["viet", "eng", "burm"] as LanguageKey[])
                    .filter((l) => Boolean(d.textFiles[l]))
                    .map((l) => l.toUpperCase());
                  const audios = (["viet", "eng", "burm"] as LanguageKey[])
                    .filter((l) => Boolean(d.audioFiles[l]))
                    .map((l) => l.toUpperCase());
                  const isConfirming = confirmDeleteId === d.id;

                  return (
                    <div
                      key={d.id}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="font-serif text-lg font-semibold text-[#1C1917]">
                          {d.number ? `${d.number}. ` : ""}
                          {d.slugTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-[#78716C]">
                          <span>{d.lineage}</span> · <span>{d.sayadaw}</span>
                          {d.dateRaw && <> · {d.dateRaw}</>}
                          {langs.length > 0 && (
                            <> · Text: {langs.join(", ")}</>
                          )}
                          {audios.length > 0 && (
                            <> · Audio: {audios.join(", ")}</>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleStartEditDiscourse(d)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F4EFE6]"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-[#1E4D3B]" />
                          <span>Edit</span>
                        </button>

                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={syncBusy}
                              onClick={() => void handleDeleteDiscourse(d)}
                              className="rounded-lg bg-[#9A3412] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#7C2D12]"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[#E5DFD3] px-2.5 py-1.5 text-xs text-[#57534E]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(d.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-white px-3 py-1.5 text-xs text-[#9A3412] hover:bg-[#9A3412]/5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSaveDiscourse}
              className="space-y-6 rounded-xl border border-[#E5DFD3] bg-white p-6 sm:p-8"
            >
              <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-4">
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  {discourseMode === "edit"
                    ? `Edit Discourse: ${editingDiscourse?.slugTitle}`
                    : "Publish New Discourse"}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    resetDiscourseForm();
                    setDiscourseMode("list");
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#1C1917]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Back to list</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
                    disabled={discourseMode === "edit"}
                    className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-xs disabled:bg-[#F4EFE6]"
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
                    disabled={discourseMode === "edit"}
                    className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 text-xs disabled:bg-[#F4EFE6]"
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
                    disabled={discourseMode === "edit"}
                    className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-xs disabled:bg-[#F4EFE6]"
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
                      <p className="text-xs font-semibold text-[#1C1917]">
                        {label}
                      </p>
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
                      rows={8}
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

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    resetDiscourseForm();
                    setDiscourseMode("list");
                  }}
                  className="rounded-lg border border-[#E5DFD3] bg-white px-4 py-2.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                >
                  Cancel
                </button>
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
                  <span>
                    {discourseMode === "edit"
                      ? "Save Discourse Changes"
                      : "Publish Discourse"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* =============================================================== */}
      {/* TAB 2: LINEAGES, SAYADAWS & BOOKS (FULL CRUD)                   */}
      {/* =============================================================== */}
      {activeTab === "lineage" && (
        <div className="mt-7 space-y-8">
          {/* Lineages CRUD */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleSaveLineage}
              className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  {editingLineageId ? "Edit Lineage" : "Add Lineage"}
                </h2>
                {editingLineageId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLineageId(null);
                      setLinName("");
                      setLinDescVi("");
                      setLinDescEn("");
                      setLinDescMy("");
                    }}
                    className="text-xs text-[#57534E] hover:underline"
                  >
                    Cancel edit
                  </button>
                )}
              </div>
              <input
                type="text"
                value={linName}
                onChange={(e) => setLinName(e.target.value)}
                placeholder="Lineage name (e.g. Mogok Tradition)"
                required
                className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={linDescVi}
                onChange={(e) => setLinDescVi(e.target.value)}
                placeholder="Mô tả (Tiếng Việt)"
                className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
              />
              <textarea
                rows={2}
                value={linDescEn}
                onChange={(e) => setLinDescEn(e.target.value)}
                placeholder="Description (English)"
                className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
              />
              <textarea
                rows={2}
                value={linDescMy}
                onChange={(e) => setLinDescMy(e.target.value)}
                placeholder="မြန်မာ ဖော်ပြချက် (Burmese)"
                className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {editingLineageId ? "Update Lineage" : "Add Lineage"}
                </span>
              </button>
            </form>

            <div className="rounded-xl border border-[#E5DFD3] bg-white p-6">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                Lineages ({archive.lineages.length})
              </h3>
              <div className="mt-4 divide-y divide-[#EFEAE0]">
                {archive.lineages.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <strong className="text-[#1C1917]">{l.name}</strong>
                      <p className="truncate text-[11px] text-[#78716C]">
                        {l.description.vi || l.description.en || "No description"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditLineage(l)}
                        className="text-[#1E4D3B] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void commitArchiveChange(
                            {
                              ...archive,
                              lineages: archive.lineages.filter(
                                (x) => x.id !== l.id
                              ),
                            },
                            "Lineage removed locally — click Publish Changes."
                          )
                        }
                        className="text-[#9A3412] hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sayadaws CRUD */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleSaveSayadaw}
              className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  {editingSayadawId
                    ? "Edit Sayadaw Profile"
                    : "Add Sayadaw Profile"}
                </h2>
                {editingSayadawId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSayadawId(null);
                      setSayName("");
                      setSayHonorific("Sayadaw");
                      setSayMonastery("");
                      setSayBioVi("");
                      setSayBioEn("");
                      setSayBioMy("");
                    }}
                    className="text-xs text-[#57534E] hover:underline"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <select
                value={sayLineageId}
                onChange={(e) => setSayLineageId(e.target.value)}
                className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-xs"
              >
                {archive.lineages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={sayHonorific}
                  onChange={(e) => setSayHonorific(e.target.value)}
                  placeholder="Honorific (Sayadaw)"
                  className="rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={sayName}
                  onChange={(e) => setSayName(e.target.value)}
                  placeholder="Sayadaw Name"
                  required
                  className="sm:col-span-2 rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
                />
              </div>

              <input
                type="text"
                value={sayMonastery}
                onChange={(e) => setSayMonastery(e.target.value)}
                placeholder="Monastery / Center"
                className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={sayBioVi}
                onChange={(e) => setSayBioVi(e.target.value)}
                placeholder="Tiểu sử (Tiếng Việt)"
                className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
              />
              <textarea
                rows={2}
                value={sayBioEn}
                onChange={(e) => setSayBioEn(e.target.value)}
                placeholder="Biography (English)"
                className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
              />
              <textarea
                rows={2}
                value={sayBioMy}
                onChange={(e) => setSayBioMy(e.target.value)}
                placeholder="အတ္ထုပ္ပတ္တိ (Burmese)"
                className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {editingSayadawId ? "Update Sayadaw" : "Add Sayadaw"}
                </span>
              </button>
            </form>

            <div className="space-y-6">
              <div className="rounded-xl border border-[#E5DFD3] bg-white p-6">
                <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                  Sayadaw Profiles ({archive.sayadaws.length})
                </h3>
                <div className="mt-4 divide-y divide-[#EFEAE0]">
                  {archive.sayadaws.map((s) => (
                    <div key={s.id} className="py-3 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <strong className="text-[#1C1917]">
                            {s.honorific ? `${s.honorific} ` : ""}
                            {s.name}
                          </strong>
                          {s.monastery && (
                            <p className="text-[11px] text-[#78716C]">
                              {s.monastery}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditSayadaw(s)}
                            className="text-[#1E4D3B] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void commitArchiveChange(
                                {
                                  ...archive,
                                  sayadaws: archive.sayadaws.filter(
                                    (x) => x.id !== s.id
                                  ),
                                },
                                "Sayadaw removed locally — click Publish Changes."
                              )
                            }
                            className="text-[#9A3412] hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      {s.books.length > 0 && (
                        <ul className="pl-3 space-y-1">
                          {s.books.map((b) => (
                            <li
                              key={b.id}
                              className="flex items-center justify-between gap-2 text-[11px] text-[#57534E]"
                            >
                              <span className="inline-flex items-center gap-1 truncate">
                                <BookMarked className="h-3 w-3 text-[#1E4D3B]" />
                                {b.title}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteBook(s.id, b.id)}
                                className="text-[#9A3412] hover:underline shrink-0"
                              >
                                Remove book
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Book to Sayadaw */}
              <form
                onSubmit={handleAddBook}
                className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-3"
              >
                <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                  Add Dhamma Book to Sayadaw
                </h3>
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
            </div>
          </div>
        </div>
      )}

      {/* =============================================================== */}
      {/* TAB 3: PRACTICE TIPS (FULL CRUD WITH EDIT)                      */}
      {/* =============================================================== */}
      {activeTab === "tips" && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveTip}
            className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                {editingTipId ? `Edit ${dict.navTips}` : `Add ${dict.navTips}`}
              </h2>
              {editingTipId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTipId(null);
                    setTipTitleVi("");
                    setTipTitleEn("");
                    setTipTitleMy("");
                    setTipBodyVi("");
                    setTipBodyEn("");
                    setTipBodyMy("");
                  }}
                  className="text-xs text-[#57534E] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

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

            <input
              type="text"
              value={tipTitleVi}
              onChange={(e) => setTipTitleVi(e.target.value)}
              placeholder="Tiêu đề (Tiếng Việt)"
              className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={tipBodyVi}
              onChange={(e) => setTipBodyVi(e.target.value)}
              placeholder="Nội dung thực hành (Tiếng Việt)"
              className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
            />

            <input
              type="text"
              value={tipTitleEn}
              onChange={(e) => setTipTitleEn(e.target.value)}
              placeholder="Title (English)"
              className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={tipBodyEn}
              onChange={(e) => setTipBodyEn(e.target.value)}
              placeholder="Practice guidance (English)"
              className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
            />

            <input
              type="text"
              value={tipTitleMy}
              onChange={(e) => setTipTitleMy(e.target.value)}
              placeholder="ခေါင်းစဉ် (မြန်မာ - optional)"
              className="w-full rounded-lg border border-[#D6CEBE] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={tipBodyMy}
              onChange={(e) => setTipBodyMy(e.target.value)}
              placeholder="ရှုမှတ်နည်း (မြန်မာ - optional)"
              className="w-full rounded-lg border border-[#D6CEBE] p-2.5 text-xs"
            />

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{editingTipId ? "Update Tip" : "Add Practice Tip"}</span>
            </button>
          </form>

          <div className="rounded-xl border border-[#E5DFD3] bg-white p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
              Current {dict.navTips} ({archive.tips.length})
            </h3>
            <div className="mt-4 divide-y divide-[#EFEAE0]">
              {archive.tips.map((tip) => (
                <div
                  key={tip.id}
                  className="flex items-start justify-between gap-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-mono text-[11px] text-[#78716C]">
                      [{tip.category}]
                    </span>{" "}
                    <strong className="text-[#1C1917]">
                      {tip.title.vi || tip.title.en || tip.title.my}
                    </strong>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#57534E]">
                      {tip.body.vi || tip.body.en || tip.body.my}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditTip(tip)}
                      className="text-[#1E4D3B] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void commitArchiveChange(
                          {
                            ...archive,
                            tips: archive.tips.filter((t) => t.id !== tip.id),
                          },
                          "Practice tip deleted locally — click Publish Changes."
                        )
                      }
                      className="text-[#9A3412] hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =============================================================== */}
      {/* TAB 4: ACTIVITIES SCHEDULE (FULL CRUD WITH EDIT)                */}
      {/* =============================================================== */}
      {activeTab === "events" && (
        <div className="mt-7 space-y-6">
          <form
            onSubmit={handleSaveEvent}
            className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                {editingEventId
                  ? "Edit Activity / Reminder"
                  : `Add Activity / Reminder (${dict.navEvents})`}
              </h2>
              {editingEventId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEventId(null);
                    setEvTitle("");
                    setEvStartDate("");
                    setEvEndDate("");
                    setEvTimeRange("");
                    setEvTeacher("");
                    setEvLocation("");
                    setEvDesc("");
                    setEvFormId("");
                  }}
                  className="text-xs text-[#57534E] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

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
              <span>{editingEventId ? "Update Activity" : "Add Activity"}</span>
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
                    <span className="ml-2 text-[11px] text-[#57534E]">
                      ({ev.eventType} · {ev.status})
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditEvent(ev)}
                      className="inline-flex items-center gap-1 text-[#1E4D3B] hover:underline"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void commitArchiveChange(
                          {
                            ...archive,
                            events: archive.events.filter(
                              (x) => x.id !== ev.id
                            ),
                          },
                          "Activity removed locally — click Publish Changes."
                        )
                      }
                      className="inline-flex items-center gap-1 text-[#9A3412] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =============================================================== */}
      {/* TAB 5: GOOGLE FORMS MANAGER (FULL CRUD)                         */}
      {/* =============================================================== */}
      {activeTab === "forms" && (
        <div className="mt-7 space-y-6">
          <form
            onSubmit={handleSaveFormTab}
            className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                {editingFormId
                  ? "Edit Google Form Tab"
                  : "Add New Google Form Tab"}
              </h2>
              {editingFormId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingFormId(null);
                    setNewFormLabel("");
                    setNewFormDesc("");
                    setNewFormUrl("");
                    setNewFormHeight(720);
                  }}
                  className="text-xs text-[#57534E] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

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
              <span>{editingFormId ? "Update Form Tab" : "Add Form Tab"}</span>
            </button>
          </form>

          <div className="rounded-xl border border-[#E5DFD3] bg-white p-6 space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
              Existing Google Form Tabs ({archive.formTabs.length})
            </h3>
            <div className="space-y-3">
              {archive.formTabs.map((tab) => (
                <div
                  key={tab.id}
                  className="rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-[#1C1917]">
                        {tab.label}
                      </strong>
                      {tab.description && (
                        <p className="text-xs text-[#57534E]">
                          {tab.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditFormTab(tab)}
                        className="inline-flex items-center gap-1 text-xs text-[#1E4D3B] hover:underline"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void commitArchiveChange(
                            {
                              ...archive,
                              formTabs: archive.formTabs.filter(
                                (t) => t.id !== tab.id
                              ),
                            },
                            "Form tab removed locally — click Publish Changes."
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#9A3412] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-[#78716C] break-all">
                    {tab.rawUrl || "Not configured yet"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
