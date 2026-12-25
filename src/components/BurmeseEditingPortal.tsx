import { ArrowLeft, Check, ChevronRight, LogOut, Share2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord } from "../data/lectures";
import { resolvePublicUrl } from "../services/catalogClient";
import {
  buildBurmeseEditingPath,
  buildEditingHierarchy,
  resolveEditingHierarchyRoute,
  type BurmeseEditingRoute,
} from "../shared/burmeseEditingPortal";
import type { GitHubRepoTarget, LineageProfile, SayadawProfile } from "../types/archive";
import { EditingBrowse, getLocalizedDiscourseLabel } from "./editing/EditingBrowse";
import { EDITING_PORTAL_COPY } from "./editing/editingCopy";
import { EditingWorkbench } from "./editing/EditingWorkbench";
import { useEditingAccount } from "./editing/useEditingAccount";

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

const LOCALES: { id: SiteLocale; short: string; native: string }[] = [
  { id: "vi", short: "VI", native: "Tiếng Việt" },
  { id: "en", short: "EN", native: "English" },
  { id: "my", short: "MY", native: "မြန်မာ" },
];
const TOAST_MS = 6000;
const iconBtn =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--accent)]";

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
  const account = useEditingAccount();
  const hierarchy = useMemo(
    () => buildEditingHierarchy(allDiscourses, lineages, sayadaws),
    [allDiscourses, lineages, sayadaws]
  );
  const { lineage, sayadaw, discourse } = useMemo(
    () => resolveEditingHierarchyRoute(hierarchy, route),
    [hierarchy, route]
  );
  const isUnresolved = Boolean(
    hierarchy.length > 0 &&
      ((route.lineage && !lineage) || (route.sayadaw && !sayadaw) || (route.discourse && !discourse))
  );

  const [toast, setToast] = useState("");
  const [copied, setCopied] = useState(false);
  const toastTimer = useRef(0);
  const showToast = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(""), TOAST_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const talkTitle = discourse ? getLocalizedDiscourseLabel(discourse, locale) : "";
  const crumbs = [
    { label: copy.portalName, path: buildBurmeseEditingPath({}) },
    lineage && { label: lineage.label, path: buildBurmeseEditingPath({ lineage: lineage.slug }) },
    lineage &&
      sayadaw && {
        label: sayadaw.label,
        path: buildBurmeseEditingPath({ lineage: lineage.slug, sayadaw: sayadaw.slug }),
      },
  ].filter((c) => c !== null);
  // The page heading already names where you are; the trail only leads back up.
  const trail = discourse ? crumbs : crumbs.slice(0, -1);

  const share = async () => {
    const url = `${window.location.origin}${resolvePublicUrl(
      buildBurmeseEditingPath({
        lineage: lineage?.slug,
        sayadaw: sayadaw?.slug,
        discourse: discourse?.slug,
      })
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(copy.toastCopyFailed);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 h-[60px] border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-2 px-2 sm:px-6">
          <div className="flex min-w-0 items-center">
            <button type="button" onClick={onExit} aria-label={copy.backToLibrary} title={copy.backToLibrary} className={iconBtn}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <nav aria-label={copy.breadcrumbAria} className="flex min-w-0 items-center overflow-x-auto text-xs no-scrollbar">
              {trail.map((c, i) => (
                // Phones show only the direct parent; the rest is one tap further up.
                <span key={c.path} className={`shrink-0 items-center ${i === trail.length - 1 ? "flex" : "hidden sm:flex"}`}>
                  {i > 0 && <ChevronRight className="hidden h-3.5 w-3.5 text-[var(--text-muted)] sm:block" aria-hidden="true" />}
                  <button
                    type="button"
                    onClick={() => onNavigate(c.path)}
                    className="min-h-[44px] max-w-[130px] truncate px-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] sm:max-w-none"
                  >
                    {c.label}
                  </button>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            <div role="group" aria-label={copy.languageSwitchAria} className="flex items-center">
              {LOCALES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={locale === l.id}
                  aria-label={l.native}
                  onClick={() => onChangeLocale(l.id)}
                  className={`h-11 min-w-[34px] rounded-md px-1.5 text-xs font-medium sm:min-w-[40px] ${
                    locale === l.id
                      ? "text-[var(--accent)] underline decoration-2 underline-offset-[6px]"
                      : "text-[var(--text-secondary)] hover:text-[var(--accent)]"
                  }`}
                >
                  {l.short}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void share()}
              aria-label={copied ? copy.linkCopied : copy.shareLink}
              title={copy.shareLink}
              className={iconBtn}
            >
              {copied ? (
                <Check className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            {account.status === "signedIn" && (
              <>
                {account.isReviewer && (
                  <span className="hidden text-xs font-medium text-[var(--accent)] sm:inline">{copy.reviewerTag}</span>
                )}
                <button
                  type="button"
                  onClick={() => void account.signOut()}
                  aria-label={copy.signOutBtn}
                  title={`${copy.signOutBtn} (${account.displayName})`}
                  className={iconBtn}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className={`mx-auto max-w-5xl px-4 pb-28 sm:px-6 ${discourse ? "" : "pt-8 sm:pt-12"}`}>
        {account.error && (
          <p role="alert" className="mx-auto mb-4 max-w-3xl rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {account.error === "webview"
              ? copy.errWebview
              : account.error === "unverified"
                ? copy.errUnverified
                : `${copy.errSignIn} ${account.errorDetail}`}
          </p>
        )}
        {isUnresolved && (
          <p role="alert" className="mx-auto mb-6 max-w-3xl text-sm text-amber-800">
            {copy.unresolvedRouteNotice}
          </p>
        )}
        {lineage && sayadaw && discourse ? (
          <EditingWorkbench
            key={discourse.record.id}
            copy={copy}
            item={discourse}
            title={talkTitle}
            legacyKey={`${lineage.slug}/${sayadaw.slug}/${discourse.slug}`}
            repoTarget={repoTarget}
            account={account}
            onToast={showToast}
          />
        ) : (
          <EditingBrowse
            copy={copy}
            locale={locale}
            hierarchy={hierarchy}
            lineage={lineage}
            sayadaw={sayadaw}
            account={account}
            onNavigate={onNavigate}
          />
        )}
      </main>

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4">
        {toast && (
          <div className="pointer-events-auto flex max-w-md items-center gap-2 rounded-xl bg-[var(--text-primary)] py-1 pr-1 pl-4 text-sm text-[var(--bg-canvas)] shadow-[0_8px_24px_rgba(38,56,58,0.25)]">
            <span className="py-2 leading-snug">{toast}</span>
            <button
              type="button"
              onClick={() => setToast("")}
              aria-label={copy.closeNoticeAria}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg opacity-80 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
