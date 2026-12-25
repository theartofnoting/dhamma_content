import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  resolvePublicUrl,
  resolveVisualAssetCandidates,
} from "../services/catalogClient";
import {
  pickLocalizedText,
  type GitHubRepoTarget,
  type VisualGuide,
  type VisualGuidePanel,
} from "../types/archive";

/**
 * Returns the raw (unprefixed) asset URL for a visual panel matching the locale.
 */
export function resolveVisualPanelRawUrl(
  panel: VisualGuidePanel,
  locale: SiteLocale
): string {
  const byLocale = panel.imageUrlByLocale;
  return (
    (byLocale &&
      (byLocale[locale] || byLocale.en || byLocale.vi || byLocale.my)) ||
    panel.imageUrl ||
    ""
  );
}

/**
 * Backward-compatible helper returning the primary resolved public URL.
 */
export function resolveVisualPanelImageUrl(
  panel: VisualGuidePanel,
  locale: SiteLocale
): string {
  return resolvePublicUrl(resolveVisualPanelRawUrl(panel, locale));
}

/**
 * Resolves the first reachable URL for an uploaded visual asset (image or PDF)
 * across `[localPublicUrl, rawGitHubFallbackUrl]` and initiates a clean file download.
 */
export async function downloadVisualAsset(
  rawUrl: string,
  repoTarget?: GitHubRepoTarget,
  fallbackFilename = "visual-guide.pdf"
): Promise<void> {
  const candidates = resolveVisualAssetCandidates(rawUrl, repoTarget);
  if (candidates.length === 0) return;

  const cleanFileName =
    rawUrl.split("/").pop()?.split("?")[0]?.trim() || fallbackFilename;

  let chosenUrl = candidates[candidates.length - 1];

  for (const candidate of candidates) {
    try {
      const head = await fetch(candidate, { method: "HEAD" });
      const contentType = (head.headers.get("content-type") || "").toLowerCase();
      if (head.ok && !contentType.includes("text/html")) {
        chosenUrl = candidate;
        break;
      }
    } catch {
      // Try next candidate
    }
  }

  try {
    const res = await fetch(chosenUrl);
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (res.ok && !contentType.includes("text/html")) {
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = cleanFileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
      return;
    }
  } catch {
    // Fallback to direct anchor navigation below
  }

  const anchor = document.createElement("a");
  anchor.href = chosenUrl;
  anchor.download = cleanFileName;
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

interface VisualImageProps {
  rawUrl: string;
  alt: string;
  repoTarget?: GitHubRepoTarget;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  placeholderClassName?: string;
  placeholderLabel?: string;
  onResolvedUrl?: (url: string) => void;
}

/**
 * Resilient two-tier image renderer:
 * 1. Tries primary public URL (`/assets/practice/visuals/...`)
 * 2. Automatically falls back to `raw.githubusercontent.com/.../public/assets/...`
 * 3. Renders a calm placeholder icon if all sources fail (never a broken browser icon).
 */
export function VisualImage({
  rawUrl,
  alt,
  repoTarget,
  className = "",
  style,
  onClick,
  placeholderClassName = "",
  placeholderLabel,
  onResolvedUrl,
}: VisualImageProps) {
  const candidates = useMemo(
    () => resolveVisualAssetCandidates(rawUrl, repoTarget),
    [rawUrl, repoTarget]
  );
  const [attemptIdx, setAttemptIdx] = useState(0);

  useEffect(() => {
    setAttemptIdx(0);
  }, [rawUrl, repoTarget?.owner, repoTarget?.repo, repoTarget?.branch]);

  const currentSrc = candidates[attemptIdx];

  if (!currentSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-1.5 bg-[var(--bg-surface)] text-[var(--text-muted)] ${placeholderClassName || "h-full w-full"}`}
      >
        <ImageIcon className="h-5 w-5 opacity-70" aria-hidden="true" />
        {placeholderLabel && (
          <span className="px-2 text-center text-[11px] leading-tight">
            {placeholderLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      style={style}
      onClick={onClick}
      onLoad={() => onResolvedUrl?.(currentSrc)}
      onError={() => {
        setAttemptIdx((prev) => prev + 1);
      }}
      className={className}
    />
  );
}

interface VisualGuideLightboxProps {
  guide: VisualGuide;
  dict: UiDictionary;
  locale: SiteLocale;
  repoTarget?: GitHubRepoTarget;
  lineageName?: string;
  sayadawName?: string;
  onClose: () => void;
}

export function VisualGuideLightbox({
  guide,
  dict,
  locale,
  repoTarget,
  lineageName,
  sayadawName,
  onClose,
}: VisualGuideLightboxProps) {
  const [panelIndex, setPanelIndex] = useState(0);
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [viewLocale, setViewLocale] = useState<SiteLocale>(locale);
  const [resolvedImgUrl, setResolvedImgUrl] = useState<string>("");
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const panels = guide.panels;
  const currentPanel = panels[panelIndex] ?? panels[0];
  const totalPanels = panels.length;

  useEffect(() => {
    setPanelIndex(0);
    setZoom(1);
    setViewLocale(locale);
  }, [guide.id, locale]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && totalPanels > 1) {
        setPanelIndex((i) => Math.min(totalPanels - 1, i + 1));
        setZoom(1);
      }
      if (e.key === "ArrowLeft" && totalPanels > 1) {
        setPanelIndex((i) => Math.max(0, i - 1));
        setZoom(1);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, totalPanels]);

  if (!currentPanel) return null;

  const rawImgUrl = resolveVisualPanelRawUrl(currentPanel, viewLocale);
  const fallbackImgHref =
    resolvedImgUrl || resolveVisualPanelImageUrl(currentPanel, viewLocale);
  const title = pickLocalizedText(guide.title, locale);
  const caption = pickLocalizedText(currentPanel.caption, viewLocale);
  const availableImgLocales = (["vi", "en", "my"] as SiteLocale[]).filter((l) =>
    Boolean(currentPanel.imageUrlByLocale?.[l])
  );

  const goPrev = () => {
    setPanelIndex((i) => Math.max(0, i - 1));
    setZoom(1);
  };

  const goNext = () => {
    setPanelIndex((i) => Math.min(totalPanels - 1, i + 1));
    setZoom(1);
  };

  const cycleZoomIn = () =>
    setZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 2));
  const cycleZoomOut = () =>
    setZoom((z) => (z === 2 ? 1.5 : z === 1.5 ? 1 : 1));

  const handleDownloadPdf = async () => {
    if (!guide.pdfUrl || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      await downloadVisualAsset(
        guide.pdfUrl,
        repoTarget,
        `${guide.id}.pdf`
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || dict.visualSummaryLabel}
      className="fixed inset-0 z-50 flex flex-col bg-[#1a100d]/88 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Calm Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#1a100d]/95 px-4 py-3 text-white sm:px-6">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-white/65">
            {guide.kind === "comic"
              ? dict.visualKindComic
              : dict.visualKindInfographic}
            {lineageName && ` · ${lineageName}`}
            {sayadawName && ` · ${sayadawName}`}
            {totalPanels > 1 && ` · ${panelIndex + 1} / ${totalPanels}`}
          </p>
          <h2 className="truncate font-serif text-lg font-medium text-white sm:text-xl">
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {availableImgLocales.length > 1 && (
            <div className="inline-flex items-center rounded-lg border border-white/15 bg-white/5 p-0.5 text-xs">
              {availableImgLocales.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setViewLocale(l)}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] uppercase transition-colors ${
                    viewLocale === l
                      ? "bg-[var(--accent-fill)] text-[var(--on-accent)]"
                      : "text-white/75 hover:text-white"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={cycleZoomOut}
            disabled={zoom === 1}
            aria-label={dict.visualZoomOut}
            title={dict.visualZoomOut}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/85 transition-colors hover:bg-white/15 disabled:opacity-35"
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label={dict.visualZoomReset}
            className="min-h-[36px] rounded-lg border border-white/15 bg-white/5 px-2.5 font-mono text-xs tabular-nums text-white/85 hover:bg-white/15"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={cycleZoomIn}
            disabled={zoom === 2}
            aria-label={dict.visualZoomIn}
            title={dict.visualZoomIn}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/85 transition-colors hover:bg-white/15 disabled:opacity-35"
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>

          {guide.pdfUrl && (
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isDownloadingPdf}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/20 bg-[var(--accent-fill)]/90 px-3 py-1.5 text-xs font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill)] disabled:opacity-60 whitespace-nowrap"
            >
              {isDownloadingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{dict.visualDownloadPdf}</span>
            </button>
          )}

          <a
            href={fallbackImgHref}
            download
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{dict.visualDownloadImage}</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label={dict.visualClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Scrollable/Swipeable Image Stage */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null || totalPanels <= 1) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (delta < -48 && panelIndex < totalPanels - 1) goNext();
          if (delta > 48 && panelIndex > 0) goPrev();
        }}
      >
        {totalPanels > 1 && panelIndex > 0 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label={dict.paginationPrev}
            className="fixed left-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#1a100d]/80 text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill)] sm:left-6"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        <div className="mx-auto flex flex-col items-center">
          <VisualImage
            rawUrl={rawImgUrl}
            alt={caption || title}
            repoTarget={repoTarget}
            onResolvedUrl={setResolvedImgUrl}
            onClick={() => setZoom((z) => (z === 1 ? 1.5 : 1))}
            style={
              zoom === 1
                ? undefined
                : { width: `${zoom * 100}%`, maxWidth: "none" }
            }
            placeholderClassName="h-[52vh] w-[min(420px,82vw)] rounded-xl border border-white/15 bg-white/5 text-white/75"
            placeholderLabel={dict.visualImageUnavailable}
            className={`rounded-xl bg-white shadow-2xl transition-all duration-200 ${
              zoom === 1
                ? "max-h-[76vh] w-auto max-w-full cursor-zoom-in object-contain"
                : "cursor-zoom-out"
            }`}
          />
          {caption && (
            <p className="mt-4 max-w-2xl text-center text-sm leading-relaxed text-white/85">
              {caption}
            </p>
          )}
        </div>

        {totalPanels > 1 && panelIndex < totalPanels - 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label={dict.paginationNext}
            className="fixed right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#1a100d]/80 text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill)] sm:right-6"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Multi-panel dot / slide strip for comics */}
      {totalPanels > 1 && (
        <div className="flex items-center justify-center gap-2 border-t border-white/10 bg-[#1a100d]/95 px-4 py-3">
          {panels.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPanelIndex(idx);
                setZoom(1);
              }}
              aria-label={`Panel ${idx + 1}`}
              aria-current={idx === panelIndex ? "true" : undefined}
              className={`h-2.5 rounded-full transition-all ${
                idx === panelIndex
                  ? "w-7 bg-[var(--accent)]"
                  : "w-2.5 bg-white/30 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface VisualSummaryStripProps {
  guides: VisualGuide[];
  dict: UiDictionary;
  locale: SiteLocale;
  repoTarget?: GitHubRepoTarget;
  onOpenGuide: (guide: VisualGuide) => void;
  className?: string;
}

/**
 * Compact, single-row visual trigger bar for Discourse and Practice readers.
 * Keeps the reading canvas uncluttered while giving instant 1-click access
 * to attached Infographics and multi-page Comics in the full-screen Lightbox.
 */
export function VisualSummaryStrip({
  guides,
  dict,
  locale,
  repoTarget,
  onOpenGuide,
  className = "",
}: VisualSummaryStripProps) {
  if (guides.length === 0) return null;

  const kindCounts = guides.reduce(
    (acc, g) => {
      acc[g.kind] = (acc[g.kind] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {guides.map((guide) => {
        const firstPanel = guide.panels[0];
        if (!firstPanel) return null;
        const thumbRawUrl = resolveVisualPanelRawUrl(firstPanel, locale);
        const fullTitle = pickLocalizedText(guide.title, locale);
        const hasDuplicateKind = (kindCounts[guide.kind] ?? 0) > 1;

        const compactComicLabel =
          locale === "vi"
            ? "Truyện ngắn"
            : locale === "my"
              ? "ရုပ်ပြ"
              : "Comic";

        const shortLabel = hasDuplicateKind
          ? fullTitle ||
            (guide.kind === "comic"
              ? compactComicLabel
              : dict.visualKindInfographic)
          : guide.kind === "comic"
            ? `${compactComicLabel} · ${guide.panels.length}`
            : dict.visualKindInfographic;

        return (
          <div
            key={guide.id}
            className="inline-flex max-w-full items-center gap-1"
          >
            <button
              type="button"
              onClick={() => onOpenGuide(guide)}
              title={fullTitle}
              aria-label={`${dict.visualOpenViewer}: ${fullTitle}`}
              className="group inline-flex min-h-[36px] max-w-full items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span className="h-5 w-5 shrink-0 overflow-hidden rounded border border-[var(--border-subtle)] bg-white">
                <VisualImage
                  rawUrl={thumbRawUrl}
                  alt={fullTitle}
                  repoTarget={repoTarget}
                  className="h-full w-full object-cover object-top"
                />
              </span>
              <span className="truncate max-w-[148px]">{shortLabel}</span>
              <Maximize2
                className="h-3 w-3 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent)]"
                aria-hidden="true"
              />
            </button>

            {guide.pdfUrl && (
              <button
                type="button"
                onClick={() =>
                  void downloadVisualAsset(
                    guide.pdfUrl!,
                    repoTarget,
                    `${guide.id}.pdf`
                  )
                }
                title={`${dict.visualDownloadPdf}: ${fullTitle}`}
                aria-label={`${dict.visualDownloadPdf}: ${fullTitle}`}
                className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
              >
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
