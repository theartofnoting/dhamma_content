import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  Mic,
  MonitorSpeaker,
  Radio,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  auth,
  formatFirebaseAuthError,
  signInWithGooglePopup,
  signOutFirebase,
} from "../services/firebaseClient";
import {
  clearLiveSessionCaptions,
  publishLiveCaption,
  upsertLiveSession,
} from "../services/liveTranslationStore";
import { isOwnerEmail, OWNER_ADMIN_EMAIL } from "../shared/burmeseProofread";
import {
  buildLiveEmbedSnippet,
  buildYouTubeEmbedUrl,
  DEFAULT_LIVE_TARGET_LANGUAGE,
  DEFAULT_WEEKLY_YOUTUBE_URL,
  extractYouTubeVideoId,
  formatLiveTranscriptExport,
  getLiveLanguageOption,
  LIVE_TARGET_LANGUAGES,
  mergeStreamingTranscriptChunk,
  type LiveTargetLanguage,
} from "../shared/liveTranslation";
import { DEFAULT_SITE_URL } from "../shared/seoBuild";
import {
  LivePcm24kPlayer,
  startLiveAudioCapture,
  type AudioCaptureSourceMode,
  type LiveAudioCaptureHandle,
} from "../utils/livePcmAudio";

interface LiveHostPageProps {
  onBackToSite: () => void;
  onOpenPublicLive: () => void;
}

interface LocalLiveCaption {
  seq: number;
  sourceText: string;
  translatedText: string;
  createdAtMs: number;
  publishedToAudience: boolean;
}

interface LiveBackendStatus {
  liveApiAvailable: boolean;
  model: string;
  defaultTargetLanguage: string;
}

export function LiveHostPage({
  onBackToSite,
  onOpenPublicLive,
}: LiveHostPageProps) {
  // Backend Live API status
  const [backendStatus, setBackendStatus] = useState<LiveBackendStatus | null>(
    null
  );
  const [backendChecked, setBackendChecked] = useState(false);

  // Firebase Owner Auth (for broadcasting captions to Firestore -> GitHub Pages /live)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Session setup state (defaults to Thai + user's weekly YouTube Live URL)
  const [sessionTitle, setSessionTitle] = useState(
    "Weekly Dhamma Talk — การแปลสดภาษาไทย"
  );
  const [youtubeUrl, setYoutubeUrl] = useState(DEFAULT_WEEKLY_YOUTUBE_URL);
  const [targetLanguage, setTargetLanguage] = useState<LiveTargetLanguage>(
    DEFAULT_LIVE_TARGET_LANGUAGE
  );
  const [sourceMode, setSourceMode] = useState<AudioCaptureSourceMode>("tab");
  const [broadcastToPublic, setBroadcastToPublic] = useState(true);
  const [playTranslatedAudio, setPlayTranslatedAudio] = useState(true);

  // Active streaming state
  const [isConnecting, setIsConnecting] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [inputLevel, setInputLevel] = useState(0);
  const [liveSourceDraft, setLiveSourceDraft] = useState("");
  const [liveTranslatedDraft, setLiveTranslatedDraft] = useState("");
  const [captions, setCaptions] = useState<LocalLiveCaption[]>([]);

  // Utility states
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [copiedEmbedCode, setCopiedEmbedCode] = useState(false);
  const [isClearingFirestore, setIsClearingFirestore] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Refs to prevent stale closures in onaudioprocess / ws.onmessage
  const wsRef = useRef<WebSocket | null>(null);
  const captureRef = useRef<LiveAudioCaptureHandle | null>(null);
  const playerRef = useRef<LivePcm24kPlayer | null>(null);
  const sourceDraftRef = useRef("");
  const translatedDraftRef = useRef("");
  const seqRef = useRef(0);
  const targetLangRef = useRef<LiveTargetLanguage>(targetLanguage);
  const broadcastEnabledRef = useRef<boolean>(broadcastToPublic);
  const ownerUidRef = useRef<string | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const captionsEndRef = useRef<HTMLDivElement | null>(null);

  const isOwnerSignedIn = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      isOwnerEmail(firebaseUser.email)
  );

  useEffect(() => {
    targetLangRef.current = targetLanguage;
  }, [targetLanguage]);

  useEffect(() => {
    broadcastEnabledRef.current = broadcastToPublic;
  }, [broadcastToPublic]);

  useEffect(() => {
    ownerUidRef.current = isOwnerSignedIn && firebaseUser ? firebaseUser.uid : null;
  }, [isOwnerSignedIn, firebaseUser]);

  useEffect(() => {
    playerRef.current?.setMuted(!playTranslatedAudio);
  }, [playTranslatedAudio]);

  useEffect(() => {
    captionsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [captions, liveTranslatedDraft]);

  // Check if full-stack Live API WebSocket backend is available
  useEffect(() => {
    let active = true;
    fetch("/api/live/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LiveBackendStatus | null) => {
        if (!active) return;
        setBackendStatus(data);
        setBackendChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setBackendStatus(null);
        setBackendChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Track Firebase owner sign-in for Firestore public broadcasting
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        return;
      }
      if (!user.emailVerified || !isOwnerEmail(user.email)) {
        try {
          await signOutFirebase();
        } catch {
          // ignore
        }
        setFirebaseUser(null);
        setAuthError(
          `Only the archive owner (${OWNER_ADMIN_EMAIL}) can broadcast live captions to the public /live page.`
        );
        return;
      }
      setAuthError(null);
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  const parsedVideoId = useMemo(
    () => extractYouTubeVideoId(youtubeUrl) ?? "",
    [youtubeUrl]
  );
  const embedPreviewUrl = useMemo(
    () => (parsedVideoId ? buildYouTubeEmbedUrl(parsedVideoId) : ""),
    [parsedVideoId]
  );
  const langOption = useMemo(
    () => getLiveLanguageOption(targetLanguage),
    [targetLanguage]
  );
  const publicAudienceOrigin = useMemo(() => {
    const host = window.location.hostname.toLowerCase();
    const isPreviewOrLocal =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".run.app") ||
      host.endsWith(".aistudio.google.com");
    return isPreviewOrLocal ? DEFAULT_SITE_URL : window.location.origin;
  }, []);
  const publicLiveUrl = useMemo(
    () => `${publicAudienceOrigin}/live`,
    [publicAudienceOrigin]
  );
  const embedSnippet = useMemo(
    () => buildLiveEmbedSnippet(publicAudienceOrigin),
    [publicAudienceOrigin]
  );

  const commitCurrentDraft = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }

    const translated = translatedDraftRef.current.trim();
    const source = sourceDraftRef.current.trim();
    if (!translated) return;

    translatedDraftRef.current = "";
    sourceDraftRef.current = "";
    setLiveTranslatedDraft("");
    setLiveSourceDraft("");

    seqRef.current += 1;
    const nextSeq = seqRef.current;
    const hostUid = ownerUidRef.current;
    const shouldPublish = Boolean(broadcastEnabledRef.current && hostUid);

    const newItem: LocalLiveCaption = {
      seq: nextSeq,
      sourceText: source,
      translatedText: translated,
      createdAtMs: Date.now(),
      publishedToAudience: shouldPublish,
    };

    setCaptions((prev) => [...prev, newItem]);

    if (shouldPublish && hostUid) {
      void publishLiveCaption({
        seq: nextSeq,
        sourceText: source,
        translatedText: translated,
        targetLanguage: targetLangRef.current,
        hostUid,
      }).catch((err) => {
        setStreamError(
          err instanceof Error
            ? `Broadcast write warning: ${err.message}`
            : "Could not publish caption to Firestore."
        );
      });
    }
  }, []);

  const stopLiveSession = useCallback(
    async (markEndedInFirestore = true) => {
      commitCurrentDraft();

      if (captureRef.current) {
        captureRef.current.stop();
        captureRef.current = null;
      }

      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "stop" }));
          }
          ws.close();
        } catch {
          // ignore
        }
      }

      if (playerRef.current) {
        playerRef.current.close();
        playerRef.current = null;
      }

      setIsStreaming(false);
      setIsConnecting(false);
      setInputLevel(0);

      if (markEndedInFirestore && broadcastEnabledRef.current && ownerUidRef.current) {
        try {
          await upsertLiveSession({
            title: sessionTitle,
            youtubeUrl,
            youtubeVideoId: parsedVideoId,
            targetLanguage: targetLangRef.current,
            status: "ended",
            hostUid: ownerUidRef.current,
            captionCount: seqRef.current,
          });
        } catch {
          // ignore
        }
      }
    },
    [commitCurrentDraft, parsedVideoId, sessionTitle, youtubeUrl]
  );

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
      captureRef.current?.stop();
      wsRef.current?.close();
      playerRef.current?.close();
    };
  }, []);

  const handleStartLiveTranslation = async () => {
    setStreamError(null);
    setStatusNotice(null);

    if (!backendStatus?.liveApiAvailable) {
      setStreamError(
        "Gemini Live API server is not active on this host. Run Host Studio on the full-stack server (AI Studio / Cloud Run) with GEMINI_API_KEY configured."
      );
      return;
    }

    setIsConnecting(true);

    try {
      // 1. Update Firestore session metadata first if broadcasting publicly
      if (broadcastToPublic && ownerUidRef.current) {
        await upsertLiveSession({
          title: sessionTitle,
          youtubeUrl,
          youtubeVideoId: parsedVideoId,
          sourceLanguage: "my",
          targetLanguage,
          status: "live",
          hostUid: ownerUidRef.current,
          captionCount: seqRef.current,
        });
      }

      // 2. Initialize 24kHz gapless playback engine
      const player = new LivePcm24kPlayer();
      player.setMuted(!playTranslatedAudio);
      playerRef.current = player;

      // 3. Connect WebSocket to server-side Gemini Live Translate bridge
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${wsProtocol}//${window.location.host}/ws/live-translate`);
      wsRef.current = ws;

      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          reject(new Error("Timed out connecting to Gemini Live Translate."));
        }, 15000);

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: "start",
              targetLanguageCode: targetLanguage,
            })
          );
        };

        ws.onerror = () => {
          window.clearTimeout(timeout);
          reject(new Error("WebSocket connection to Live Translate failed."));
        };

        ws.onmessage = (event) => {
          let msg: {
            type?: string;
            text?: string;
            data?: string;
            message?: string;
            reason?: string;
          };
          try {
            msg = JSON.parse(String(event.data)) as typeof msg;
          } catch {
            return;
          }

          if (msg.type === "ready") {
            window.clearTimeout(timeout);
            resolve();
            return;
          }

          if (msg.type === "error") {
            window.clearTimeout(timeout);
            const errText = msg.message || "Gemini Live Translate error.";
            setStreamError(errText);
            reject(new Error(errText));
            return;
          }

          if (msg.type === "inputTranscript" && msg.text) {
            sourceDraftRef.current = mergeStreamingTranscriptChunk(
              sourceDraftRef.current,
              msg.text,
              "my"
            );
            setLiveSourceDraft(sourceDraftRef.current);
            return;
          }

          if (msg.type === "outputTranscript" && msg.text) {
            translatedDraftRef.current = mergeStreamingTranscriptChunk(
              translatedDraftRef.current,
              msg.text,
              targetLangRef.current
            );
            setLiveTranslatedDraft(translatedDraftRef.current);

            // Auto-commit long continuous monologues (typical of Dhamma talks) every ~4s of quiet or >240 chars
            if (translatedDraftRef.current.length >= 240) {
              commitCurrentDraft();
            } else {
              if (flushTimerRef.current !== null) {
                window.clearTimeout(flushTimerRef.current);
              }
              flushTimerRef.current = window.setTimeout(() => {
                commitCurrentDraft();
              }, 3500);
            }
            return;
          }

          if (msg.type === "audio" && msg.data) {
            playerRef.current?.enqueuePcmBase64(msg.data);
            return;
          }

          if (msg.type === "interrupted") {
            playerRef.current?.interrupt();
            return;
          }

          if (msg.type === "turnComplete") {
            commitCurrentDraft();
            return;
          }

          if (msg.type === "closed") {
            commitCurrentDraft();
            setIsStreaming(false);
            setIsConnecting(false);
          }
        };

        ws.onclose = () => {
          window.clearTimeout(timeout);
        };
      });

      // 4. Start capturing YouTube Tab Audio or Microphone at 16kHz PCM
      const captureHandle = await startLiveAudioCapture({
        sourceMode,
        onChunk: (base64Pcm16k, rmsLevel) => {
          setInputLevel(rmsLevel);
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: "audio",
                data: base64Pcm16k,
              })
            );
          }
        },
        onEnded: () => {
          void stopLiveSession(true);
        },
      });

      captureRef.current = captureHandle;
      setIsStreaming(true);
      setIsConnecting(false);
      setStatusNotice(
        broadcastToPublic && ownerUidRef.current
          ? `Live ${langOption.nativeLabel} translation active and broadcasting to /live.`
          : `Live ${langOption.nativeLabel} translation active (local preview mode — sign in as Owner to broadcast to /live).`
      );
    } catch (err) {
      await stopLiveSession(false);
      setStreamError(
        err instanceof Error
          ? err.message
          : "Unable to start Live Translation."
      );
    }
  };

  const handleOwnerSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const user = await signInWithGooglePopup();
      if (!user.emailVerified || !isOwnerEmail(user.email)) {
        await signOutFirebase();
        setAuthError(
          `Signed out "${user.email ?? "unknown"}". Please sign in with ${OWNER_ADMIN_EMAIL}.`
        );
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err ?? "");
      if (!raw.includes("popup-closed-by-user")) {
        setAuthError(formatFirebaseAuthError(err));
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleClearPublicCaptions = async () => {
    if (!ownerUidRef.current) return;
    setIsClearingFirestore(true);
    try {
      const removed = await clearLiveSessionCaptions();
      seqRef.current = 0;
      setCaptions([]);
      await upsertLiveSession({
        title: sessionTitle,
        youtubeUrl,
        youtubeVideoId: parsedVideoId,
        targetLanguage,
        status: "standby",
        hostUid: ownerUidRef.current,
        captionCount: 0,
      });
      setConfirmClear(false);
      setStatusNotice(
        `Cleared ${removed} previous public caption${removed === 1 ? "" : "s"} and reset /live to standby.`
      );
    } catch (err) {
      setStreamError(
        err instanceof Error ? err.message : "Could not clear public captions."
      );
    } finally {
      setIsClearingFirestore(false);
    }
  };

  const handleDownloadTranscript = () => {
    if (captions.length === 0) return;
    const content = formatLiveTranscriptExport(
      sessionTitle,
      targetLanguage,
      captions
    );
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `dhamma-live-${targetLanguage}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyText = async (
    text: string,
    setter: (v: boolean) => void
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      window.setTimeout(() => setter(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToSite}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Return to archive</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                isStreaming
                  ? "bg-[#FEF2F2] text-[#B91C1C]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              <Radio
                className={`h-3.5 w-3.5 ${isStreaming ? "animate-pulse" : ""}`}
              />
              <span>{isStreaming ? "Broadcasting Live" : "Host Studio Ready"}</span>
            </span>
            <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent)]">
              Target: {langOption.nativeLabel} ({langOption.englishLabel})
            </span>
          </div>
          <h1 className="mt-2 font-serif text-2xl font-medium text-[var(--text-primary)] sm:text-3xl">
            Live Dhamma Translation Host Studio
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Capture weekly YouTube Live audio → translate in real time into{" "}
            <strong className="text-[var(--text-primary)]">
              {langOption.nativeLabel}
            </strong>{" "}
            via Gemini Live Translate → broadcast subtitles to{" "}
            <span className="font-mono">/live</span> on GitHub Pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPublicLive}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
          >
            <span>Open Public /live Page</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Backend availability banner when opened on static GitHub Pages */}
      {backendChecked && !backendStatus?.liveApiAvailable && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Live audio translation requires the full-stack server (with{" "}
            <span className="font-mono">GEMINI_API_KEY</span> kept strictly
            server-side). Open <strong>/live/host</strong> on your AI Studio or
            Cloud Run server to stream; your audience watches on GitHub Pages{" "}
            <span className="font-mono">theartofnoting.com/live</span>.
          </span>
        </div>
      )}

      {streamError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{streamError}</span>
        </div>
      )}

      {statusNotice && (
        <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/70 px-4 py-3 text-xs text-[var(--accent)]">
          {statusNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Left Column: Setup, Broadcast Auth, Controls, Share/Embed */}
        <div className="space-y-5">
          {/* Broadcast Controls Card */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 space-y-4">
            <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">
              1. Stream &amp; Translation Setup
            </h2>

            <div>
              <label
                htmlFor="live-session-title"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Session Title
              </label>
              <input
                id="live-session-title"
                type="text"
                disabled={isStreaming}
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="live-youtube-url"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  YouTube Live URL
                </label>
                {parsedVideoId ? (
                  <span className="font-mono text-[11px] text-[var(--accent)]">
                    Video ID: {parsedVideoId}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#DC2626]">
                    Invalid YouTube URL
                  </span>
                )}
              </div>
              <input
                id="live-youtube-url"
                type="url"
                disabled={isStreaming}
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/live/..."
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="live-target-lang"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Translate Into
                </label>
                <select
                  id="live-target-lang"
                  disabled={isStreaming}
                  value={targetLanguage}
                  onChange={(e) =>
                    setTargetLanguage(e.target.value as LiveTargetLanguage)
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
                >
                  {LIVE_TARGET_LANGUAGES.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel} — {opt.englishLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  Audio Input Source
                </span>
                <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => setSourceMode("tab")}
                    className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors ${
                      sourceMode === "tab"
                        ? "bg-[var(--bg-canvas)] text-[var(--accent)] shadow-2xs"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <MonitorSpeaker className="h-3.5 w-3.5" />
                    <span>Tab Audio</span>
                  </button>
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => setSourceMode("mic")}
                    className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors ${
                      sourceMode === "mic"
                        ? "bg-[var(--bg-canvas)] text-[var(--accent)] shadow-2xs"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>Mic Test</span>
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              {sourceMode === "tab"
                ? 'Open the YouTube Live video in another Chrome tab, click Start below, choose that tab, and check "Share tab audio".'
                : "Microphone mode lets you test live Thai translation immediately by speaking into your mic."}
            </p>

            {/* Local Audio Monitor & Public Firestore Broadcast Toggles */}
            <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  {playTranslatedAudio ? (
                    <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                  <span>Play live {langOption.englishLabel} audio locally (24kHz)</span>
                </span>
                <input
                  type="checkbox"
                  checked={playTranslatedAudio}
                  onChange={(e) => setPlayTranslatedAudio(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  <Radio className="h-4 w-4 text-[var(--accent)]" />
                  <span>Broadcast live captions to public /live page</span>
                </span>
                <input
                  type="checkbox"
                  checked={broadcastToPublic}
                  onChange={(e) => setBroadcastToPublic(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>

              {broadcastToPublic && (
                <div className="border-t border-[var(--border-subtle)] pt-2.5">
                  {isOwnerSignedIn ? (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--accent)] font-medium">
                        Firestore Broadcast Ready ({firebaseUser?.email})
                      </span>
                      <button
                        type="button"
                        onClick={() => void signOutFirebase()}
                        className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[#DC2626]"
                      >
                        <LogOut className="h-3 w-3" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {authError && (
                        <p className="text-[11px] text-[#991B1B]">{authError}</p>
                      )}
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void handleOwnerSignIn()}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]/50 disabled:opacity-60"
                      >
                        {isSigningIn ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        )}
                        <span>Sign in Owner Google to Publish to /live</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Start / Stop Primary Action */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {!isStreaming ? (
                <button
                  type="button"
                  disabled={isConnecting || !backendStatus?.liveApiAvailable}
                  onClick={() => void handleStartLiveTranslation()}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {isConnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Radio className="h-4 w-4" />
                  )}
                  <span>
                    {isConnecting
                      ? "Connecting to Gemini Live..."
                      : `Start Live ${langOption.englishLabel} Translation`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void stopLiveSession(true)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
                >
                  <Square className="h-4 w-4" />
                  <span>Stop Translation &amp; End Session</span>
                </button>
              )}

              {isOwnerSignedIn && !isStreaming && (
                confirmClear ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isClearingFirestore}
                      onClick={() => void handleClearPublicCaptions()}
                      className="inline-flex min-h-[40px] items-center rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border-subtle)] px-3 text-xs text-[var(--text-secondary)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    title="Clear previous captions from /live before starting a new week"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[#DC2626]/40 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Reset /live</span>
                  </button>
                )
              )}
            </div>

            {/* Audio Input Level Meter */}
            {isStreaming && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>16kHz Audio Input Level</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(inputLevel * 100)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-75"
                    style={{ width: `${Math.max(4, Math.round(inputLevel * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Share & GitHub Pages Embed Card */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 space-y-3">
            <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">
              2. Share &amp; Embed for Audience
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void handleCopyText(publicLiveUrl, setCopiedShareUrl)
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
              >
                {copiedShareUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Copied /live URL</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <span>Copy Audience Link (/live)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleCopyText(embedSnippet, setCopiedEmbedCode)
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
              >
                {copiedEmbedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Copied Embed HTML</span>
                  </>
                ) : (
                  <>
                    <Code2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <span>Copy &lt;iframe&gt; Embed</span>
                  </>
                )}
              </button>
            </div>

            <pre className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 p-3 font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {embedSnippet}
            </pre>
          </section>
        </div>

        {/* Right Column: Live Thai Output Monitor + YouTube Preview */}
        <div className="space-y-5">
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Live {langOption.nativeLabel} Output Monitor
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {captions.length} finalized segment
                  {captions.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                type="button"
                disabled={captions.length === 0}
                onClick={handleDownloadTranscript}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)] disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download .txt</span>
              </button>
            </div>

            <div className="h-[420px] overflow-y-auto p-4 space-y-3">
              {captions.length === 0 && !liveTranslatedDraft && !liveSourceDraft ? (
                <div className="flex h-full flex-col items-center justify-center text-center px-4">
                  <p
                    lang="th"
                    className="text-base font-medium leading-[1.8] text-[var(--text-primary)]"
                  >
                    พร้อมแปลเสียงเป็นภาษาไทยแบบเรียลไทม์
                  </p>
                  <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
                    Click <strong>Start Live Thai Translation</strong> on the
                    left to test with your microphone or capture audio from your
                    YouTube Live tab.
                  </p>
                </div>
              ) : (
                <>
                  {captions.map((cap) => (
                    <article
                      key={cap.seq}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                        <span>#{cap.seq}</span>
                        <span>
                          {cap.publishedToAudience
                            ? "Published to /live"
                            : "Local only"}
                        </span>
                      </div>
                      <p
                        lang={targetLanguage}
                        className="mt-1 text-base leading-[1.9] text-[var(--text-primary)]"
                      >
                        {cap.translatedText}
                      </p>
                      {cap.sourceText && (
                        <p
                          lang="my"
                          className="mt-1.5 text-xs leading-[1.7] text-[var(--text-muted)]"
                        >
                          {cap.sourceText}
                        </p>
                      )}
                    </article>
                  ))}

                  {(liveTranslatedDraft || liveSourceDraft) && (
                    <article className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/55 px-4 py-3">
                      <p className="text-[11px] font-semibold text-[var(--accent)]">
                        Translating live...
                      </p>
                      {liveTranslatedDraft && (
                        <p
                          lang={targetLanguage}
                          className="mt-1 text-base leading-[1.9] text-[var(--text-primary)]"
                        >
                          {liveTranslatedDraft}
                        </p>
                      )}
                      {liveSourceDraft && (
                        <p
                          lang="my"
                          className="mt-1.5 text-xs leading-[1.7] text-[var(--text-secondary)]"
                        >
                          {liveSourceDraft}
                        </p>
                      )}
                    </article>
                  )}
                </>
              )}
              <div ref={captionsEndRef} />
            </div>
          </section>

          {embedPreviewUrl && (
            <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
              <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)]">
                YouTube Embed Preview
              </div>
              <div className="aspect-video w-full bg-[#0F172A]">
                <iframe
                  src={embedPreviewUrl}
                  title="YouTube Live Preview"
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
