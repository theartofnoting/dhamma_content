import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Minus,
  Plus,
  Radio,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  subscribeLiveCaptions,
  subscribeLiveSession,
  type LiveCaptionRecord,
  type LiveSessionRecord,
} from "../services/liveTranslationStore";
import {
  buildYouTubeEmbedUrl,
  DEFAULT_LIVE_TARGET_LANGUAGE,
  DEFAULT_WEEKLY_YOUTUBE_URL,
  extractYouTubeVideoId,
  formatLiveTranscriptExport,
  getLiveLanguageOption,
} from "../shared/liveTranslation";

interface LiveViewerPageProps {
  onBackToSite: () => void;
  embedMode?: boolean;
}

export function LiveViewerPage({
  onBackToSite,
  embedMode = false,
}: LiveViewerPageProps) {
  const [session, setSession] = useState<LiveSessionRecord | null>(null);
  const [captions, setCaptions] = useState<LiveCaptionRecord[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fontScale, setFontScale] = useState<number>(1);
  const [showSourceText, setShowSourceText] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [speakAloud, setSpeakAloud] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const captionContainerRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenSeqRef = useRef<number>(0);

  useEffect(() => {
    const unsubSession = subscribeLiveSession(
      (nextSession) => {
        setSession(nextSession);
        setLoadError(null);
      },
      (errMsg) => setLoadError(errMsg)
    );
    const unsubCaptions = subscribeLiveCaptions(
      (nextCaptions) => {
        setCaptions(nextCaptions);
      },
      (errMsg) => setLoadError(errMsg)
    );
    return () => {
      unsubSession();
      unsubCaptions();
    };
  }, []);

  useEffect(() => {
    if (!autoScroll || !captionContainerRef.current) return;
    captionContainerRef.current.scrollTop =
      captionContainerRef.current.scrollHeight;
  }, [captions, autoScroll]);

  const targetLang = session?.targetLanguage ?? DEFAULT_LIVE_TARGET_LANGUAGE;
  const langOption = useMemo(
    () => getLiveLanguageOption(targetLang),
    [targetLang]
  );

  // Optional browser speech synthesis for audience members who want Thai read aloud
  useEffect(() => {
    if (!speakAloud || captions.length === 0) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const latest = captions[captions.length - 1];
    if (!latest || latest.seq <= lastSpokenSeqRef.current) return;
    lastSpokenSeqRef.current = latest.seq;

    try {
      const utterance = new SpeechSynthesisUtterance(latest.translatedText);
      utterance.lang = langOption.bcp47Speech;
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis errors
    }
  }, [captions, speakAloud, langOption.bcp47Speech]);

  useEffect(() => {
    if (!speakAloud && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [speakAloud]);

  const fallbackVideoId = useMemo(
    () => extractYouTubeVideoId(DEFAULT_WEEKLY_YOUTUBE_URL) ?? "",
    []
  );
  const activeVideoId = session?.youtubeVideoId || fallbackVideoId;
  const embedUrl = useMemo(
    () => (activeVideoId ? buildYouTubeEmbedUrl(activeVideoId) : ""),
    [activeVideoId]
  );
  const watchUrl =
    session?.youtubeUrl ||
    (activeVideoId ? `https://www.youtube.com/watch?v=${activeVideoId}` : "");

  const isLive = session?.status === "live";
  const displayTitle =
    session?.title || "Weekly Dhamma Talk — การแปลธรรมะสด (ภาษาไทย)";

  const handleCopyShareUrl = async () => {
    const shareUrl = `${window.location.origin}/live`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownloadTranscript = () => {
    if (captions.length === 0) return;
    const content = formatLiveTranscriptExport(
      displayTitle,
      targetLang,
      captions
    );
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `live-translation-${targetLang}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const captionFontSizePx = Math.round(18 * fontScale);

  return (
    <div
      className={
        embedMode
          ? "min-h-screen bg-[var(--bg-canvas)] p-3 sm:p-4"
          : "mx-auto max-w-[1280px] px-4 py-6 sm:px-8 sm:py-8"
      }
    >
      {!embedMode && (
        <header className="mb-6 flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <button
              type="button"
              onClick={onBackToSite}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vipassana Bhavana Archive</span>
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  isLive
                    ? "bg-[#FEF2F2] text-[#B91C1C]"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                <Radio
                  className={`h-3.5 w-3.5 ${isLive ? "animate-pulse" : ""}`}
                  aria-hidden="true"
                />
                <span>{isLive ? "LIVE" : "Standby"}</span>
              </span>
              <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent)]">
                {langOption.nativeLabel} ({langOption.englishLabel})
              </span>
            </div>
            <h1 className="mt-2 font-serif text-2xl font-medium tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {displayTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyShareUrl()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)]"
            >
              {copiedShareLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Copied Link</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>Share /live</span>
                </>
              )}
            </button>
          </div>
        </header>
      )}

      {loadError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]"
        >
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        {/* Left Column: Embedded YouTube Live Stream */}
        <section className="space-y-3">
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0F172A] shadow-xs">
            {embedUrl ? (
              <div className="relative aspect-video w-full">
                <iframe
                  src={embedUrl}
                  title={displayTitle}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center p-6 text-center text-sm text-white/75">
                YouTube Live stream will appear here when scheduled.
              </div>
            )}
          </div>

          {watchUrl && (
            <div className="flex items-center justify-between px-1 text-xs text-[var(--text-secondary)]">
              <span>YouTube Live Video</span>
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          )}
        </section>

        {/* Right Column: Real-Time Thai Translation Subtitles */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-xs">
          {/* Caption Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <h2
                lang={targetLang}
                className="text-sm font-semibold text-[var(--text-primary)]"
              >
                {targetLang === "th"
                  ? "คำแปลสด (ภาษาไทย)"
                  : `Live Translation (${langOption.nativeLabel})`}
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {captions.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                <button
                  type="button"
                  aria-label="Decrease subtitle font size"
                  onClick={() =>
                    setFontScale((prev) => Math.max(0.85, Number((prev - 0.1).toFixed(2))))
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Increase subtitle font size"
                  onClick={() =>
                    setFontScale((prev) => Math.min(1.5, Number((prev + 0.1).toFixed(2))))
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                aria-pressed={showSourceText}
                onClick={() => setShowSourceText((v) => !v)}
                className={`inline-flex min-h-[30px] items-center rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                  showSourceText
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                }`}
              >
                Original
              </button>

              <button
                type="button"
                aria-pressed={speakAloud}
                onClick={() => setSpeakAloud((v) => !v)}
                title="Read new translated lines aloud using browser speech"
                className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                  speakAloud
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                }`}
              >
                {speakAloud ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>Voice</span>
              </button>

              <button
                type="button"
                disabled={captions.length === 0}
                onClick={handleDownloadTranscript}
                title="Download transcript"
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.txt</span>
              </button>
            </div>
          </div>

          {/* Caption Stream Body */}
          <div
            ref={captionContainerRef}
            onScroll={() => {
              const el = captionContainerRef.current;
              if (!el) return;
              const atBottom =
                el.scrollHeight - el.scrollTop - el.clientHeight < 64;
              if (atBottom !== autoScroll) {
                setAutoScroll(atBottom);
              }
            }}
            className="h-[280px] overflow-y-auto px-5 py-4 sm:h-[440px] lg:h-[520px] space-y-4"
          >
            {captions.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center px-3 py-4">
                <Radio
                  className="h-7 w-7 text-[var(--accent)]/60"
                  aria-hidden="true"
                />
                <p
                  lang="th"
                  className="mt-3 text-base font-medium leading-[1.8] text-[var(--text-primary)]"
                >
                  คำแปลภาษาไทยแบบเรียลไทม์จะปรากฏที่นี่โดยอัตโนมัติเมื่อเริ่มการถ่ายทอดสด
                </p>
                <p className="mt-2 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
                  Phụ đề phiên dịch trực tiếp sẽ tự động hiển thị tại đây khi
                  buổi pháp thoại bắt đầu. Không cần tải lại trang.
                </p>
              </div>
            ) : (
              captions.map((cap, idx) => {
                const isLatest = idx === captions.length - 1;
                return (
                  <article
                    key={cap.id}
                    className={`rounded-xl border px-4 py-3.5 transition-colors ${
                      isLatest
                        ? "border-[var(--accent-border)] bg-[var(--accent-soft)]/55"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    }`}
                  >
                    <p
                      lang={cap.targetLanguage}
                      style={{ fontSize: `${captionFontSizePx}px` }}
                      className="leading-[1.9] text-[var(--text-primary)]"
                    >
                      {cap.translatedText}
                    </p>
                    {showSourceText && cap.sourceText && (
                      <p
                        lang="my"
                        className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-xs leading-[1.8] text-[var(--text-muted)]"
                      >
                        {cap.sourceText}
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {!autoScroll && captions.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-4 py-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setAutoScroll(true);
                  if (captionContainerRef.current) {
                    captionContainerRef.current.scrollTop =
                      captionContainerRef.current.scrollHeight;
                  }
                }}
                className="text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                Jump to latest translation ↓
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
