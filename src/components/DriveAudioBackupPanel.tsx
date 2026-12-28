import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Loader2,
  LogOut,
  Pause,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord } from "../shared/catalog";
import {
  formatFirebaseAuthError,
  isFirebaseConfigured,
} from "../services/firebaseClient";
import {
  clearDriveAccessToken,
  DriveAuthExpiredError,
  findDriveRootBackupFolder,
  initDriveBackupAuth,
  signInForGoogleDrive,
  signOutDriveBackup,
  syncAudioItemToDrive,
  type DriveFolderInfo,
} from "../services/googleDriveBackup";
import type { ResolvedBook } from "../utils/audioBooks";
import {
  collectWebsiteAudioBackupItems,
  DRIVE_BACKUP_ROOT_FOLDER,
  isSafePublicDownloadUrl,
  type WebsiteAudioBackupItem,
} from "../utils/driveAudioCatalog";

interface DriveAudioBackupPanelProps {
  locale: SiteLocale;
  books: ResolvedBook[];
  allDiscourses: DiscourseRecord[];
  allPracticeGuides: DiscourseRecord[];
  embedded?: boolean;
  onBackToSite?: () => void;
}

interface FailedUploadEntry {
  item: WebsiteAudioBackupItem;
  error: string;
}

export function DriveAudioBackupPanel({
  locale,
  books,
  allDiscourses,
  allPracticeGuides,
  embedded = false,
  onBackToSite,
}: DriveAudioBackupPanelProps) {
  const isVi = locale === "vi";

  const { items: allAudioItems, groups } = useMemo(
    () =>
      collectWebsiteAudioBackupItems({
        books,
        discourses: allDiscourses,
        practiceGuides: allPracticeGuides,
      }),
    [allDiscourses, allPracticeGuides, books]
  );

  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(
    () => new Set(groups.map((g) => g.id))
  );

  useEffect(() => {
    setSelectedGroupIds((prev) => {
      if (prev.size === 0 && groups.length > 0) {
        return new Set(groups.map((g) => g.id));
      }
      const next = new Set(prev);
      for (const g of groups) {
        if (!next.has(g.id) && prev.size === 0) {
          next.add(g.id);
        }
      }
      return next;
    });
  }, [groups]);

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [isCheckingFolder, setIsCheckingFolder] = useState(false);
  const [rootFolder, setRootFolder] = useState<DriveFolderInfo | null>(null);
  const [folderLookupError, setFolderLookupError] = useState<string | null>(
    null
  );

  const [pendingConfirmItems, setPendingConfirmItems] = useState<
    WebsiteAudioBackupItem[] | null
  >(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [currentItemPath, setCurrentItemPath] = useState<string | null>(null);
  const [processedCount, setProcessedCount] = useState(0);
  const [totalRunCount, setTotalRunCount] = useState(0);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [failedEntries, setFailedEntries] = useState<FailedUploadEntry[]>([]);
  const [runStatusBanner, setRunStatusBanner] = useState<{
    kind: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const folderCacheRef = useRef<Map<string, DriveFolderInfo>>(new Map());
  const existingFilesCacheRef = useRef<Map<string, Set<string>>>(new Map());

  const refreshRootFolder = useCallback(async (token: string) => {
    setIsCheckingFolder(true);
    setFolderLookupError(null);
    try {
      const folder = await findDriveRootBackupFolder(token);
      setRootFolder(folder);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearDriveAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice(
          isVi
            ? "Phiên Google Drive đã hết hạn. Vui lòng đăng nhập lại."
            : "Your Google Drive session expired. Please sign in again."
        );
      } else {
        setFolderLookupError(
          err instanceof Error
            ? err.message
            : "Unable to inspect Google Drive folder."
        );
      }
    } finally {
      setIsCheckingFolder(false);
    }
  }, [isVi]);

  useEffect(() => {
    const unsubscribe = initDriveBackupAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void refreshRootFolder(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setRootFolder(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [refreshRootFolder]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await signInForGoogleDrive();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      folderCacheRef.current.clear();
      existingFilesCacheRef.current.clear();
      await refreshRootFolder(result.accessToken);
    } catch (err) {
      setAuthNotice(formatFirebaseAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    abortRef.current?.abort();
    await signOutDriveBackup();
    setUser(null);
    setAccessToken(null);
    setRootFolder(null);
    setNeedsAuth(true);
    folderCacheRef.current.clear();
    existingFilesCacheRef.current.clear();
  };

  const selectedItems = useMemo(
    () => allAudioItems.filter((item) => selectedGroupIds.has(item.groupId)),
    [allAudioItems, selectedGroupIds]
  );

  const toggleGroup = (groupId: string) => {
    setSelectedGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const selectAllGroups = () => {
    setSelectedGroupIds(new Set(groups.map((g) => g.id)));
  };

  const clearSelectedGroups = () => {
    setSelectedGroupIds(new Set());
  };

  const executeBackup = async (itemsToSync: WebsiteAudioBackupItem[]) => {
    if (!accessToken || itemsToSync.length === 0) return;
    setPendingConfirmItems(null);
    setIsSyncing(true);
    setRunStatusBanner(null);
    setFailedEntries([]);
    setProcessedCount(0);
    setTotalRunCount(itemsToSync.length);
    setUploadedCount(0);
    setSkippedCount(0);
    setCurrentItemPath(null);

    const controller = new AbortController();
    abortRef.current = controller;

    let uploaded = 0;
    let skipped = 0;
    const failures: FailedUploadEntry[] = [];

    try {
      for (let i = 0; i < itemsToSync.length; i++) {
        if (controller.signal.aborted) break;
        const item = itemsToSync[i];
        setCurrentItemPath(item.id);

        try {
          const outcome = await syncAudioItemToDrive({
            accessToken,
            item,
            folderCache: folderCacheRef.current,
            existingFilesCache: existingFilesCacheRef.current,
            signal: controller.signal,
          });
          setRootFolder(outcome.rootFolder);
          if (outcome.status === "uploaded") {
            uploaded += 1;
            setUploadedCount(uploaded);
          } else {
            skipped += 1;
            setSkippedCount(skipped);
          }
        } catch (err) {
          if (controller.signal.aborted) break;
          if (err instanceof DriveAuthExpiredError) {
            clearDriveAccessToken();
            setAccessToken(null);
            setNeedsAuth(true);
            setAuthNotice(
              isVi
                ? "Phiên Google Drive đã hết hạn giữa chừng. Hãy đăng nhập lại và tiếp tục — các file đã tải lên sẽ được tự động bỏ qua."
                : "Your Google Drive session expired mid-sync. Sign in again to resume — files already uploaded will be skipped automatically."
            );
            setRunStatusBanner({
              kind: "error",
              message: isVi
                ? `Đã tạm dừng ở file ${i + 1}/${itemsToSync.length} do hết phiên đăng nhập.`
                : `Paused at file ${i + 1}/${itemsToSync.length} because the session expired.`,
            });
            return;
          }
          failures.push({
            item,
            error: err instanceof Error ? err.message : String(err),
          });
          setFailedEntries([...failures]);
        }

        setProcessedCount(i + 1);
      }

      if (controller.signal.aborted) {
        setRunStatusBanner({
          kind: "info",
          message: isVi
            ? `Đã tạm dừng đồng bộ (${uploaded} mới, ${skipped} đã có sẵn). Bạn có thể chạy lại bất cứ lúc nào mà không bị trùng file.`
            : `Backup paused (${uploaded} uploaded, ${skipped} already on Drive). Run again anytime to resume without duplicates.`,
        });
      } else if (failures.length > 0) {
        setRunStatusBanner({
          kind: "error",
          message: isVi
            ? `Hoàn tất với ${uploaded} file mới, ${skipped} file đã có sẵn, và ${failures.length} file lỗi (có thể bấm Thử lại).`
            : `Finished with ${uploaded} uploaded, ${skipped} skipped, and ${failures.length} failed (you can retry failed files).`,
        });
      } else {
        setRunStatusBanner({
          kind: "success",
          message: isVi
            ? `Đã đồng bộ xong vào thư mục "${DRIVE_BACKUP_ROOT_FOLDER}" (${uploaded} file mới tải lên, ${skipped} file đã có sẵn).`
            : `Backup complete in "${DRIVE_BACKUP_ROOT_FOLDER}" (${uploaded} uploaded, ${skipped} already present).`,
        });
      }
    } finally {
      abortRef.current = null;
      setIsSyncing(false);
      setCurrentItemPath(null);
    }
  };

  const progressPct =
    totalRunCount > 0 ? Math.round((processedCount / totalRunCount) * 100) : 0;

  const containerClass = embedded
    ? "space-y-6"
    : "mx-auto max-w-[960px] px-4 py-8 sm:px-8 sm:py-12 space-y-6";

  return (
    <section className={containerClass}>
      {!embedded && onBackToSite && (
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{isVi ? "Quay lại thư viện" : "Back to public archive"}</span>
        </button>
      )}

      <div className="border-b border-[var(--border-subtle)] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-medium text-[var(--text-primary)]">
              {isVi ? "Sao lưu Âm thanh lên Google Drive" : "Google Drive Audio Backup"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {isVi
                ? `Tạo thư mục "${DRIVE_BACKUP_ROOT_FOLDER}" trong Google Drive của bạn và sao lưu toàn bộ file âm thanh sách nói, pháp thoại và sổ tay thực hành theo đúng cấu trúc thư mục. Các file đã tồn tại sẽ được tự động bỏ qua.`
                : `Create the "${DRIVE_BACKUP_ROOT_FOLDER}" folder in your Google Drive and back up all website audiobook, discourse, and practice-guide MP3s in organized subfolders. Existing files are skipped automatically.`}
            </p>
          </div>

          {!needsAuth && user && (
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {user.email || user.displayName}
              </span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={isSyncing}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? "Đăng xuất" : "Sign out"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Real Website Audio Inventory Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {isVi ? "Tổng file âm thanh trên web" : "Total website audio files"}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {allAudioItems.length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {isVi ? "Sách nói (Books)" : "Audiobooks"}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {allAudioItems.filter((i) => i.category === "book").length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {isVi ? "Pháp thoại & Sổ tay" : "Discourses & Guides"}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {allAudioItems.filter((i) => i.category !== "book").length}
          </p>
        </div>
      </div>

      {!isFirebaseConfigured ? (
        <div
          role="alert"
          className="rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3.5 text-sm text-[#991B1B]"
        >
          {isVi
            ? "Kết nối Google chưa được cấu hình cho môi trường này."
            : "Google sign-in is not configured for this environment."}
        </div>
      ) : isCheckingAuth ? (
        <div className="flex items-center justify-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 text-sm text-[var(--text-secondary)]">
          <Loader2
            className="h-5 w-5 animate-spin text-[var(--accent)]"
            aria-hidden="true"
          />
          <span>{isVi ? "Đang kiểm tra kết nối Google Drive..." : "Checking Google Drive connection..."}</span>
        </div>
      ) : needsAuth ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 shadow-xs sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <HardDrive className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
                {isVi
                  ? "Kết nối Google Drive để sao lưu âm thanh"
                  : "Connect Google Drive to back up audio"}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {isVi
                  ? `Khi bạn cho phép, ứng dụng sẽ tạo thư mục "${DRIVE_BACKUP_ROOT_FOLDER}" trên Google Drive của bạn và tải lên các bản thu MP3 đã chọn. Ứng dụng chỉ thao tác với thư mục và file do chính ứng dụng tạo ra.`
                  : `With your permission, this app creates "${DRIVE_BACKUP_ROOT_FOLDER}" in your Google Drive and uploads your selected MP3 files. It only accesses folders and files created by this app.`}
              </p>

              {authNotice && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-[#DC2626]/25 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{authNotice}</span>
                </div>
              )}

              <div className="mt-5">
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="inline-flex min-h-[44px] items-center gap-3 rounded-lg border border-[#747775] bg-white px-4 py-2 text-sm font-medium text-[#1F1F1F] shadow-xs transition-colors hover:bg-[#F8F9FA] disabled:opacity-60"
                >
                  {isSigningIn ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" aria-hidden="true" />
                  ) : (
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      className="h-5 w-5 shrink-0"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  )}
                  <span>Sign in with Google</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Live Google Drive Folder Status */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <FolderOpen
                  className="h-5 w-5 shrink-0 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {DRIVE_BACKUP_ROOT_FOLDER}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {isCheckingFolder
                      ? isVi
                        ? "Đang kiểm tra thư mục trên Google Drive..."
                        : "Checking Google Drive folder..."
                      : rootFolder
                        ? isVi
                          ? "Thư mục đã sẵn sàng trên Google Drive của bạn."
                          : "Folder is ready in your Google Drive."
                        : isVi
                          ? "Thư mục chưa tồn tại — sẽ được tự động tạo khi bắt đầu sao lưu."
                          : "Folder does not exist yet — it will be created automatically when backup starts."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {rootFolder?.webViewLink &&
                  isSafePublicDownloadUrl(rootFolder.webViewLink) && (
                  <a
                    href={rootFolder.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] transition-colors hover:opacity-90"
                  >
                    <span>{isVi ? "Mở trên Google Drive" : "Open in Google Drive"}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  disabled={isCheckingFolder || isSyncing}
                  onClick={() => accessToken && void refreshRootFolder(accessToken)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isCheckingFolder ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{isVi ? "Kiểm tra lại" : "Refresh"}</span>
                </button>
              </div>
            </div>

            {folderLookupError && (
              <p role="alert" className="mt-3 text-xs text-[#991B1B]">
                {folderLookupError}
              </p>
            )}
          </div>

          {/* Scope Selector */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">
                {isVi ? "Chọn bộ âm thanh cần sao lưu" : "Select audio collections to back up"}
              </h2>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={selectAllGroups}
                  className="font-medium text-[var(--accent)] hover:underline disabled:opacity-50"
                >
                  {isVi ? "Chọn tất cả" : "Select all"}
                </button>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={clearSelectedGroups}
                  className="font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  {isVi ? "Bỏ chọn" : "Clear"}
                </button>
              </div>
            </div>

            {groups.length === 0 ? (
              <p className="py-6 text-sm text-[var(--text-muted)]">
                {isVi
                  ? "Chưa có file âm thanh nào trong danh mục website."
                  : "No audio files are available in the website catalog yet."}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                {groups.map((group) => {
                  const checked = selectedGroupIds.has(group.id);
                  return (
                    <li key={group.id} className="py-2.5">
                      <label className="flex cursor-pointer items-center justify-between gap-3">
                        <span className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isSyncing}
                            onChange={() => toggleGroup(group.id)}
                            className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                          />
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {group.label}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                          {group.count} MP3
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
              <p className="text-xs text-[var(--text-secondary)]">
                {isVi
                  ? `Đã chọn ${selectedItems.length} file âm thanh để sao lưu.`
                  : `${selectedItems.length} audio file(s) selected for backup.`}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                {isSyncing ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-2 text-sm font-semibold text-[#991B1B] transition-colors hover:bg-[#FEE2E2]"
                  >
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    <span>{isVi ? "Tạm dừng" : "Pause"}</span>
                  </button>
                ) : (
                  <>
                    {failedEntries.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirmItems(failedEntries.map((f) => f.item))
                        }
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2 text-sm font-semibold text-[var(--accent)]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {isVi
                            ? `Thử lại ${failedEntries.length} file lỗi`
                            : `Retry ${failedEntries.length} failed`}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={selectedItems.length === 0}
                      onClick={() => setPendingConfirmItems(selectedItems)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <CloudUpload className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isVi
                          ? `Sao lưu ${selectedItems.length} file lên Drive`
                          : `Back up ${selectedItems.length} files to Drive`}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Live Sync Progress */}
          {(isSyncing || totalRunCount > 0) && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                <span>
                  {isSyncing
                    ? isVi
                      ? "Đang sao lưu lên Google Drive..."
                      : "Backing up to Google Drive..."
                    : isVi
                      ? "Tiến độ đợt sao lưu gần nhất"
                      : "Latest backup progress"}
                </span>
                <span className="font-mono tabular-nums">
                  {processedCount}/{totalRunCount} ({progressPct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span>
                  {isVi ? "Mới tải lên:" : "Uploaded:"}{" "}
                  <strong className="font-mono text-[var(--text-primary)]">
                    {uploadedCount}
                  </strong>
                </span>
                <span>
                  {isVi ? "Đã có sẵn (bỏ qua):" : "Already on Drive:"}{" "}
                  <strong className="font-mono text-[var(--text-primary)]">
                    {skippedCount}
                  </strong>
                </span>
                {failedEntries.length > 0 && (
                  <span className="text-[#991B1B]">
                    {isVi ? "Lỗi:" : "Failed:"}{" "}
                    <strong className="font-mono">{failedEntries.length}</strong>
                  </span>
                )}
              </div>
              {currentItemPath && (
                <p className="truncate font-mono text-xs text-[var(--text-muted)]">
                  {currentItemPath}
                </p>
              )}
            </div>
          )}

          {runStatusBanner && (
            <div
              role={runStatusBanner.kind === "error" ? "alert" : "status"}
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                runStatusBanner.kind === "error"
                  ? "border-[#DC2626]/25 bg-[#FEF2F2] text-[#991B1B]"
                  : runStatusBanner.kind === "success"
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {runStatusBanner.kind === "error" ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{runStatusBanner.message}</span>
            </div>
          )}

          {failedEntries.length > 0 && (
            <div className="rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2]/60 p-4">
              <p className="text-xs font-semibold text-[#991B1B]">
                {isVi ? "Chi tiết file chưa tải được:" : "Failed files:"}
              </p>
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto font-mono text-xs text-[#991B1B]">
                {failedEntries.map((entry) => (
                  <li key={entry.item.id}>
                    {entry.item.id}: {entry.error}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Explicit Confirmation Modal before mutating Google Drive */}
      {pendingConfirmItems && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-backup-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h2
                id="drive-backup-confirm-title"
                className="font-serif text-xl font-medium text-[var(--text-primary)]"
              >
                {isVi
                  ? "Xác nhận sao lưu lên Google Drive"
                  : "Confirm Google Drive backup"}
              </h2>
              <button
                type="button"
                aria-label={isVi ? "Đóng" : "Close"}
                onClick={() => setPendingConfirmItems(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {isVi
                ? `Ứng dụng sẽ tạo thư mục "${DRIVE_BACKUP_ROOT_FOLDER}" (nếu chưa có) và sao lưu tối đa ${pendingConfirmItems.length} file âm thanh vào Google Drive của bạn. Các file đã tồn tại sẽ được bỏ qua và không bị ghi đè hay xóa.`
                : `This will create the "${DRIVE_BACKUP_ROOT_FOLDER}" folder (if it does not exist yet) and upload up to ${pendingConfirmItems.length} audio file(s) to your Google Drive. Files already in Drive will be skipped without overwriting or deleting anything.`}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingConfirmItems(null)}
                className="min-h-[40px] rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
              >
                {isVi ? "Hủy" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => void executeBackup(pendingConfirmItems)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                <span>{isVi ? "Bắt đầu sao lưu" : "Start backup"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
