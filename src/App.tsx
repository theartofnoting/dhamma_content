import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { UI_DICTIONARY, type SiteLocale } from "./data/i18n";
import {
  prepareTextForTts,
  STYLE_PRESETS,
  type LanguageTrack,
  type LoadedLecture,
  type TtsModelId,
  type VoiceName,
} from "./data/lectures";
import { loadGitHubDiscourses } from "./services/githubClient";
import { synthesizeSpeech } from "./services/ttsClient";
import { TopBar, type AppSection } from "./components/TopBar";
import { ArchiveView } from "./components/ArchiveView";
import { BilingualReader } from "./components/BilingualReader";
import { CodeBlocksView } from "./components/CodeBlocksView";
import { AudioStudioView } from "./components/AudioStudioView";
import { AudioDock, type ActiveAudioTrack } from "./components/AudioDock";
import { AddLectureModal } from "./components/AddLectureModal";

interface CachedTrack extends ActiveAudioTrack {
  voiceSignature: string;
}

export default function App() {
  // Localized website state matching theartofnoting/dhamma_content (vi / en / my)
  const [locale, setLocale] = useState<SiteLocale>("vi");
  const dict = UI_DICTIONARY[locale];

  const [lectures, setLectures] = useState<LoadedLecture[]>([]);
  const [syncSource, setSyncSource] = useState<
    "github-live" | "fallback-manifest"
  >("github-live");
  const [isLoadingFiles, setIsLoadingFiles] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AppSection>("archive");
  const [selectedLectureId, setSelectedLectureId] = useState<string>("001");
  const [visibleLanguages, setVisibleLanguages] = useState<LanguageTrack[]>([
    "eng",
    "viet",
  ]);
  const [showImportModal, setShowImportModal] = useState(false);

  // Gemini TTS Configuration (used for missing GitHub tracks & segment auditioning)
  const [ttsModel, setTtsModel] = useState<TtsModelId>(
    "gemini-3.8-flash-lite-tts"
  );
  const [voiceName, setVoiceName] = useState<VoiceName>("Charon");
  const [stylePrompt, setStylePrompt] = useState<string>(
    STYLE_PRESETS[0].prompt
  );

  // Audio playback & synthesis state
  const [audioCache, setAudioCache] = useState<Record<string, CachedTrack>>({});
  const [activeTrack, setActiveTrack] = useState<ActiveAudioTrack | null>(null);
  const [seekRequest, setSeekRequest] = useState<{
    seconds: number;
    nonce: number;
  } | null>(null);
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [generatingLabel, setGeneratingLabel] = useState<string>("");
  const [ttsError, setTtsError] = useState<string | null>(null);

  // Batch synthesis state
  const [batchRunningLang, setBatchRunningLang] =
    useState<LanguageTrack | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);
  const cacheUrlsRef = useRef<string[]>([]);

  const fetchSeries = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoadingFiles(true);
    }
    setLoadError(null);

    try {
      const result = await loadGitHubDiscourses(forceRefresh);
      setLectures((prev) => {
        const customOnes = prev.filter((item) => item.isCustom);
        return [...result.lectures, ...customOnes];
      });
      setSyncSource(result.source);
      setSelectedLectureId((current) =>
        result.lectures.some((l) => l.id === current)
          ? current
          : result.lectures[0]?.id ?? "001"
      );
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Failed to load trilingual STT transcripts from GitHub."
      );
    } finally {
      setIsLoadingFiles(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchSeries(false);
  }, [fetchSeries]);

  useEffect(() => {
    return () => {
      for (const url of cacheUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const currentVoiceSignature = `${ttsModel}|${voiceName}|${stylePrompt.trim()}`;

  const selectedLecture =
    lectures.find((l) => l.id === selectedLectureId) ?? lectures[0] ?? null;

  const handleChangeLocale = useCallback((nextLocale: SiteLocale) => {
    setLocale(nextLocale);
    // Align default parallel columns sensibly with locale
    if (nextLocale === "my") {
      setVisibleLanguages(["burm", "eng"]);
    } else {
      setVisibleLanguages(["eng", "viet"]);
    }
  }, []);

  const handleToggleLanguage = useCallback((lang: LanguageTrack) => {
    setVisibleLanguages((prev) => {
      if (prev.includes(lang)) {
        if (prev.length === 1) return prev;
        return prev.filter((l) => l !== lang);
      }
      return [...prev, lang];
    });
  }, []);

  const synthesizeAndPlay = useCallback(
    async (params: {
      cacheKey: string;
      lectureId: string;
      text: string;
      label: string;
      downloadFilename: string;
      forceRegenerate?: boolean;
      autoPlay?: boolean;
      signal?: AbortSignal;
    }): Promise<CachedTrack | null> => {
      const existing = audioCache[params.cacheKey];
      if (
        existing &&
        !params.forceRegenerate &&
        existing.voiceSignature === currentVoiceSignature
      ) {
        if (params.autoPlay !== false) {
          setActiveTrack(existing);
        }
        return existing;
      }

      setTtsError(null);
      setGeneratingKey(params.cacheKey);
      setGeneratingLabel(params.downloadFilename);

      try {
        const cleanSpokenText = prepareTextForTts(params.text);
        const result = await synthesizeSpeech({
          text: cleanSpokenText,
          model: ttsModel,
          voiceName,
          style: stylePrompt,
          signal: params.signal,
        });

        cacheUrlsRef.current.push(result.url);

        const track: CachedTrack = {
          key: `${params.cacheKey}:${Date.now()}`,
          lectureId: params.lectureId,
          label: params.label,
          subtitle: `${params.downloadFilename} · ${voiceName}`,
          sourceKind: "gemini-tts",
          downloadFilename: params.downloadFilename,
          url: result.url,
          blob: result.blob,
          voiceSignature: currentVoiceSignature,
        };

        setAudioCache((prev) => ({
          ...prev,
          [params.cacheKey]: track,
        }));

        if (params.autoPlay !== false) {
          setActiveTrack(track);
        }
        return track;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return null;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Speech synthesis failed. Please try again.";
        setTtsError(message);
        return null;
      } finally {
        setGeneratingKey((curr) => (curr === params.cacheKey ? null : curr));
        setGeneratingLabel("");
      }
    },
    [audioCache, currentVoiceSignature, stylePrompt, ttsModel, voiceName]
  );

  // Plays hosted GitHub WAV directly when available; otherwise synthesizes via Gemini TTS
  const handlePlayTrack = useCallback(
    (
      lecture: LoadedLecture,
      lang: LanguageTrack,
      forceTtsRegenerate = false
    ) => {
      setSelectedLectureId(lecture.id);
      const hosted = lecture.hostedAudio[lang];
      const label =
        lang === "viet"
          ? `${lecture.number}. ${lecture.titleViet}`
          : lang === "burm"
            ? lecture.titleBurm
            : `${lecture.number}. ${lecture.titleEng}`;

      if (hosted && !forceTtsRegenerate) {
        setTtsError(null);
        setActiveTrack({
          key: `${lecture.id}:${lang}:hosted`,
          lectureId: lecture.id,
          label,
          subtitle: hosted.filename,
          sourceKind: "hosted-wav",
          downloadFilename: hosted.filename,
          url: hosted.url,
        });
        return;
      }

      const rawText =
        lang === "burm"
          ? lecture.burmText
          : lang === "eng"
            ? lecture.engText
            : lecture.vietText;

      if (!rawText.trim()) {
        setTtsError("This language transcript is empty.");
        return;
      }

      void synthesizeAndPlay({
        cacheKey: `${lecture.id}:${lang}`,
        lectureId: lecture.id,
        text: rawText,
        label,
        downloadFilename: `${lecture.baseFilename}_${lang}.wav`,
        forceRegenerate: forceTtsRegenerate,
        autoPlay: true,
      });
    },
    [synthesizeAndPlay]
  );

  const handleSpeakParagraph = useCallback(
    (
      lecture: LoadedLecture,
      lang: LanguageTrack,
      paragraphIndex: number,
      paragraphText: string
    ) => {
      const cacheKey = `${lecture.id}:${lang}:p${paragraphIndex}`;
      const label = `${lecture.number}. ${
        lang === "viet"
          ? lecture.titleViet
          : lang === "burm"
            ? lecture.titleBurm
            : lecture.titleEng
      } — Segment ${paragraphIndex + 1}`;
      const downloadFilename = `${lecture.baseFilename}_${lang}_s${String(
        paragraphIndex + 1
      ).padStart(2, "0")}.wav`;

      void synthesizeAndPlay({
        cacheKey,
        lectureId: lecture.id,
        text: paragraphText,
        label,
        downloadFilename,
        autoPlay: true,
      });
    },
    [synthesizeAndPlay]
  );

  const handleAuditionVoice = useCallback(
    (lang: LanguageTrack) => {
      const sampleText =
        lang === "eng"
          ? "Number 001. Ovada Katha. May all beings be happy and peaceful. Sadhu, sadhu, sadhu."
          : "Số 001. Lời huấn thị Ovada Katha. Nguyện cho tất cả chúng sinh được an lạc, bình yên. Lành thay, lành thay, lành thay.";
      void synthesizeAndPlay({
        cacheKey: `audition:${lang}`,
        lectureId: "audition",
        text: sampleText,
        label: `Voice Preview — ${voiceName} (${lang === "eng" ? "English" : "Vietnamese"})`,
        downloadFilename: `voice_preview_${voiceName.toLowerCase()}_${lang}.wav`,
        forceRegenerate: true,
        autoPlay: true,
      });
    },
    [synthesizeAndPlay, voiceName]
  );

  const handleStartBatchMissing = useCallback(
    async (lang: LanguageTrack) => {
      const targets = lectures.filter((l) => !l.hostedAudio[lang]);
      if (targets.length === 0) return;

      if (batchAbortRef.current) {
        batchAbortRef.current.abort();
      }
      const controller = new AbortController();
      batchAbortRef.current = controller;

      setBatchRunningLang(lang);
      setBatchProgress({ current: 0, total: targets.length });
      setTtsError(null);

      for (let i = 0; i < targets.length; i++) {
        if (controller.signal.aborted) break;
        const lecture = targets[i];
        setBatchProgress({ current: i + 1, total: targets.length });
        const text =
          lang === "burm"
            ? lecture.burmText
            : lang === "eng"
              ? lecture.engText
              : lecture.vietText;
        const label =
          lang === "viet"
            ? `${lecture.number}. ${lecture.titleViet}`
            : `${lecture.number}. ${lecture.titleEng}`;
        const result = await synthesizeAndPlay({
          cacheKey: `${lecture.id}:${lang}`,
          lectureId: lecture.id,
          text,
          label,
          downloadFilename: `${lecture.baseFilename}_${lang}.wav`,
          forceRegenerate: false,
          autoPlay: i === 0,
          signal: controller.signal,
        });
        if (!result && !controller.signal.aborted) {
          break;
        }
      }

      setBatchRunningLang(null);
      setBatchProgress(null);
      batchAbortRef.current = null;
    },
    [lectures, synthesizeAndPlay]
  );

  const handleCancelBatch = useCallback(() => {
    batchAbortRef.current?.abort();
    setBatchRunningLang(null);
    setBatchProgress(null);
  }, []);

  const handleUpdateLectureText = useCallback(
    (id: string, lang: LanguageTrack, nextText: string) => {
      setLectures((prev) =>
        prev.map((item) =>
          item.id === id
            ? lang === "burm"
              ? { ...item, burmText: nextText }
              : lang === "eng"
                ? { ...item, engText: nextText }
                : { ...item, vietText: nextText }
            : item
        )
      );
      const cacheKey = `${id}:${lang}`;
      setAudioCache((prev) => {
        if (!prev[cacheKey]) return prev;
        const copy = { ...prev };
        delete copy[cacheKey];
        return copy;
      });
    },
    []
  );

  const handleAddLecture = useCallback((newLecture: LoadedLecture) => {
    setLectures((prev) => [...prev, newLecture]);
    setSelectedLectureId(newLecture.id);
    setActiveSection("reader");
  }, []);

  const handleSeekAudio = useCallback(
    (seconds: number) => {
      if (
        selectedLecture &&
        (!activeTrack || activeTrack.lectureId !== selectedLecture.id)
      ) {
        // Auto-start preferred hosted track for this lecture before seeking
        const preferred: LanguageTrack =
          locale === "vi" && selectedLecture.hostedAudio.viet
            ? "viet"
            : selectedLecture.hostedAudio.eng
              ? "eng"
              : selectedLecture.hostedAudio.viet
                ? "viet"
                : "eng";
        handlePlayTrack(selectedLecture, preferred);
      }
      setSeekRequest({ seconds, nonce: Date.now() });
    },
    [activeTrack, handlePlayTrack, locale, selectedLecture]
  );

  const nextLectureNumber = String(lectures.length + 1).padStart(3, "0");

  const activeCachePrefix = activeTrack
    ? activeTrack.key.split(":").slice(0, -1).join(":")
    : null;

  return (
    <div lang={locale} className="min-h-screen bg-[#F8F7F4] text-[#1C1917]">
      <TopBar
        dict={dict}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onListenActive={() => {
          if (!selectedLecture) return;
          const preferredLang: LanguageTrack =
            locale === "vi" && selectedLecture.hostedAudio.viet
              ? "viet"
              : selectedLecture.hostedAudio.eng
                ? "eng"
                : locale === "vi"
                  ? "viet"
                  : "eng";
          handlePlayTrack(selectedLecture, preferredLang);
        }}
        isGeneratingActive={generatingKey !== null}
      />

      {/* Non-intrusive TTS or network notice */}
      {ttsError && (
        <div
          role="alert"
          className="mx-auto mt-4 max-w-[1360px] px-5 sm:px-8"
        >
          <div className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <span>{ttsError}</span>
            </div>
            <button
              type="button"
              onClick={() => setTtsError(null)}
              aria-label="Dismiss error"
              className="rounded p-0.5 text-red-700 hover:bg-red-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <main>
        {isLoadingFiles ? (
          <div className="mx-auto flex max-w-[1360px] flex-col items-center justify-center px-5 py-28 text-center">
            <Loader2
              className="h-6 w-6 animate-spin text-[#1E4D3B]"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm text-[#57534E]">{dict.loadingArchive}</p>
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-xl px-5 py-24 text-center">
            <p className="font-serif text-2xl font-semibold text-[#1C1917]">
              Unable to Sync Discourse Files
            </p>
            <p className="mt-2 text-sm text-[#57534E]">{loadError}</p>
            <button
              type="button"
              onClick={() => void fetchSeries(true)}
              className="mt-5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D2E]"
            >
              Retry Sync
            </button>
          </div>
        ) : !selectedLecture ? null : activeSection === "archive" ? (
          <ArchiveView
            dict={dict}
            locale={locale}
            onChangeLocale={handleChangeLocale}
            lectures={lectures}
            selectedLectureId={selectedLecture.id}
            syncSource={syncSource}
            isRefreshing={isRefreshing}
            onRefreshGithub={() => void fetchSeries(true)}
            onSelectLecture={setSelectedLectureId}
            onOpenReader={(id) => {
              setSelectedLectureId(id);
              setActiveSection("reader");
            }}
            onOpenCodeBlocks={(id) => {
              setSelectedLectureId(id);
              setActiveSection("code-blocks");
            }}
            onPlayTrack={(lecture, lang) => handlePlayTrack(lecture, lang)}
            onOpenImportModal={() => setShowImportModal(true)}
            audioCache={audioCache}
            generatingKey={generatingKey}
          />
        ) : activeSection === "reader" ? (
          <BilingualReader
            dict={dict}
            locale={locale}
            lectures={lectures}
            lecture={selectedLecture}
            visibleLanguages={visibleLanguages}
            onToggleLanguage={handleToggleLanguage}
            onSelectLecture={setSelectedLectureId}
            onUpdateLectureText={handleUpdateLectureText}
            onPlayTrack={(lecture, lang) => handlePlayTrack(lecture, lang)}
            onSpeakParagraph={handleSpeakParagraph}
            onSeekAudio={handleSeekAudio}
            activeAudioKey={activeCachePrefix}
            hasActiveAudioForLecture={
              activeTrack?.lectureId === selectedLecture.id
            }
            generatingKey={generatingKey}
            audioCache={audioCache}
          />
        ) : activeSection === "code-blocks" ? (
          <CodeBlocksView
            lectures={lectures}
            selectedLecture={selectedLecture}
            onSelectLecture={setSelectedLectureId}
            onPlayTrack={(lecture, lang) => handlePlayTrack(lecture, lang)}
            generatingKey={generatingKey}
          />
        ) : (
          <AudioStudioView
            lectures={lectures}
            model={ttsModel}
            onChangeModel={setTtsModel}
            voiceName={voiceName}
            onChangeVoice={setVoiceName}
            stylePrompt={stylePrompt}
            onChangeStylePrompt={setStylePrompt}
            audioCache={audioCache}
            activeAudioKey={activeCachePrefix}
            generatingKey={generatingKey}
            batchRunningLang={batchRunningLang}
            batchProgress={batchProgress}
            onPlayOrGenerate={handlePlayTrack}
            onStartBatchMissing={handleStartBatchMissing}
            onCancelBatch={handleCancelBatch}
            onAuditionVoice={handleAuditionVoice}
          />
        )}
      </main>

      <AudioDock
        track={activeTrack}
        seekRequest={seekRequest}
        isGenerating={generatingKey !== null}
        generatingLabel={generatingLabel}
        onClose={() => setActiveTrack(null)}
      />

      {showImportModal && (
        <AddLectureModal
          nextNumber={nextLectureNumber}
          onClose={() => setShowImportModal(false)}
          onAddLecture={handleAddLecture}
        />
      )}
    </div>
  );
}
