import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  ExternalLink,
  FileCheck2,
  HardDrive,
  LogOut,
  RefreshCw,
  ScrollText,
  TriangleAlert,
  X,
} from "lucide-react";
import { useCallback, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import type { DiscourseRecord, LoadedTranscripts } from "../data/lectures";
import { publishArchiveStoreToGitHub } from "../services/githubAdmin";
import type {
  AdminSession,
  ArchiveStoreData,
  GitHubRepoTarget,
} from "../types/archive";
import type { ResolvedBook } from "../utils/audioBooks";
import { DriveAudioBackupPanel } from "./DriveAudioBackupPanel";
import { AdminAuthCard } from "./admin/AdminAuthCard";
import { AdminBookWarningsTab } from "./admin/AdminBookWarningsTab";
import { AdminDiscoursesTab } from "./admin/AdminDiscoursesTab";
import { AdminEventsTab } from "./admin/AdminEventsTab";
import { AdminFormsTab } from "./admin/AdminFormsTab";
import { AdminLineageTab } from "./admin/AdminLineageTab";
import { AdminProofreadTab } from "./admin/AdminProofreadTab";
import { AdminTipsTab } from "./admin/AdminTipsTab";

interface AdminPageProps {
  dict: UiDictionary;
  locale: SiteLocale;
  session: AdminSession;
  archive: ArchiveStoreData;
  allDiscourses: DiscourseRecord[];
  allPracticeGuides: DiscourseRecord[];
  audioBooks: ResolvedBook[];
  transcriptCache: Record<string, LoadedTranscripts>;
  hasPendingChanges: boolean;
  onLoginSuccess: (session: AdminSession) => void;
  onChangeRepoTarget: (target: GitHubRepoTarget) => void;
  onLogout: () => void;
  onUpdateArchive: (nextArchive: ArchiveStoreData, markPending?: boolean) => void;
  onMarkPublished: () => void;
  onRefreshCatalog: () => Promise<void>;
  onHydrateTranscript: (discourseId: string, loaded: LoadedTranscripts) => void;
  onBackToSite: () => void;
  onOpenProofreadPage: () => void;
  onOpenDriveBackup: () => void;
}

type AdminTab =
  | "discourses"
  | "lineage"
  | "tips"
  | "events"
  | "forms"
  | "book-warnings"
  | "proofread"
  | "drive-backup";

export function AdminPage({
  locale,
  session,
  archive,
  allDiscourses,
  allPracticeGuides,
  audioBooks,
  transcriptCache,
  onLoginSuccess,
  onChangeRepoTarget,
  onLogout,
  onUpdateArchive,
  onMarkPublished,
  onRefreshCatalog,
  onHydrateTranscript,
  onBackToSite,
  onOpenProofreadPage,
  onOpenDriveBackup,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("discourses");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notification, setNotification] = useState<{
    kind: "success" | "error";
    message: string;
    actionsUrl?: string;
  } | null>(null);

  const notify = useCallback(
    (kind: "success" | "error", message: string, actionsUrl?: string) => {
      setNotification({ kind, message, actionsUrl });
    },
    []
  );

  const persistArchive = useCallback(
    async (nextArchive: ArchiveStoreData, commitMessage: string) => {
      const stamped: ArchiveStoreData = {
        ...nextArchive,
        updatedAt: new Date().toISOString(),
      };

      if (session.authMode === "github") {
        const { actionsUrl } = await publishArchiveStoreToGitHub({
          token: session.token,
          target: session.repoTarget,
          archive: stamped,
          commitMessage,
        });
        onUpdateArchive(stamped, false);
        onMarkPublished();
        setNotification({
          kind: "success",
          message: `Saved to GitHub (${session.repoTarget.owner}/${session.repoTarget.repo}).`,
          actionsUrl,
        });
        return;
      }

      throw new Error("Admin session is not authenticated.");
    },
    [onMarkPublished, onUpdateArchive, session]
  );

  if (!session.isAuthenticated) {
    return (
      <AdminAuthCard
        initialRepoTarget={session.repoTarget}
        onLoginSuccess={onLoginSuccess}
        onBackToSite={onBackToSite}
        onOpenDriveBackup={onOpenDriveBackup}
      />
    );
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    count: number;
    icon: typeof BookOpen;
  }> = [
    {
      id: "discourses",
      label: "Discourses",
      count: allDiscourses.length,
      icon: BookOpen,
    },
    {
      id: "lineage",
      label: "Lineages & Sayadaws",
      count: archive.lineages.length + archive.sayadaws.length,
      icon: ScrollText,
    },
    {
      id: "tips",
      label: "Practice Guides",
      count:
        allPracticeGuides.length +
        (archive.visualGuides?.length ?? 0) +
        archive.tips.length,
      icon: Compass,
    },
    {
      id: "events",
      label: "Activities Schedule",
      count: archive.events.length,
      icon: Calendar,
    },
    {
      id: "forms",
      label: "Google Forms",
      count: archive.formTabs.length,
      icon: ClipboardList,
    },
    {
      id: "book-warnings",
      label: "Book Warnings",
      count: archive.bookWarnings?.length ?? 0,
      icon: TriangleAlert,
    },
    {
      id: "proofread",
      label: "Burmese Proofread",
      count:
        allDiscourses.filter((d) => Boolean(d.textFiles.burm)).length +
        allPracticeGuides.filter((d) => Boolean(d.textFiles.burm)).length,
      icon: FileCheck2,
    },
    {
      id: "drive-backup",
      label: "Drive Backup",
      count: audioBooks.length,
      icon: HardDrive,
    },
  ];

  const handleSyncRefresh = async () => {
    setIsRefreshing(true);
    try {
      await onRefreshCatalog();
      notify("success", "Archive synced with latest files.");
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Failed to refresh archive."
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-8 sm:py-8">
      {/* Studio Header Bar */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to public archive</span>
          </button>
          <h1 className="mt-1.5 font-serif text-3xl font-medium text-[var(--text-primary)]">
            Archive Studio
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {`Connected to GitHub · ${session.repoTarget.owner}/${session.repoTarget.repo} (${session.repoTarget.branch})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {session.authMode === "github" && session.writableRepos.length > 1 && (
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
              className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {session.writableRepos.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName} ({r.defaultBranch})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void handleSyncRefresh()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[var(--accent)] ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Status Notification */}
      {notification && (
        <div
          role={notification.kind === "error" ? "alert" : "status"}
          className={`mt-5 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            notification.kind === "error"
              ? "border-[#DC2626]/25 bg-[#FEF2F2] text-[#991B1B]"
              : "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {notification.kind === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div>
              <p className="font-medium">{notification.message}</p>
              {notification.actionsUrl && (
                <a
                  href={notification.actionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs underline underline-offset-4"
                >
                  <span>View deployment status</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label="Dismiss notification"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile horizontal tab strip */}
      <nav
        aria-label="Admin sections"
        className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-2 lg:hidden no-scrollbar"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`font-mono text-xs ${active ? "text-white/80" : "text-[var(--text-muted)]"}`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Main Studio Shell: Sidebar + Content */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <nav
            aria-label="Admin sections"
            className="sticky top-24 space-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    active
                      ? "bg-[var(--accent)] font-semibold text-white"
                      : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? "text-white/80" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0">
          {activeTab === "discourses" && (
            <AdminDiscoursesTab
              locale={locale}
              session={session}
              archive={archive}
              allDiscourses={allDiscourses}
              transcriptCache={transcriptCache}
              onPersistArchive={persistArchive}
              onRefreshCatalog={onRefreshCatalog}
              onHydrateTranscript={onHydrateTranscript}
              onNotify={notify}
            />
          )}
          {activeTab === "lineage" && (
            <AdminLineageTab
              archive={archive}
              allDiscourses={allDiscourses}
              allPracticeGuides={allPracticeGuides}
              onPersistArchive={persistArchive}
              onNotify={notify}
            />
          )}
          {activeTab === "tips" && (
            <AdminTipsTab
              locale={locale}
              session={session}
              archive={archive}
              allDiscourses={allDiscourses}
              allPracticeGuides={allPracticeGuides}
              transcriptCache={transcriptCache}
              onPersistArchive={persistArchive}
              onRefreshCatalog={onRefreshCatalog}
              onHydrateTranscript={onHydrateTranscript}
              onNotify={notify}
            />
          )}
          {activeTab === "events" && (
            <AdminEventsTab
              archive={archive}
              onPersistArchive={persistArchive}
              onNotify={notify}
            />
          )}
          {activeTab === "forms" && (
            <AdminFormsTab
              archive={archive}
              onPersistArchive={persistArchive}
              onNotify={notify}
            />
          )}
          {activeTab === "book-warnings" && (
            <AdminBookWarningsTab
              locale={locale}
              archive={archive}
              books={audioBooks}
              onPersistArchive={persistArchive}
              onNotify={notify}
            />
          )}
          {activeTab === "proofread" && (
            <AdminProofreadTab
              session={session}
              onNotify={notify}
              onOpenProofreadPage={onOpenProofreadPage}
            />
          )}
          {activeTab === "drive-backup" && (
            <DriveAudioBackupPanel
              locale={locale}
              books={audioBooks}
              allDiscourses={allDiscourses}
              allPracticeGuides={allPracticeGuides}
              embedded
            />
          )}
        </div>
      </div>
    </div>
  );
}
