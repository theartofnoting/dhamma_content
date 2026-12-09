import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  Square,
  Volume2,
} from "lucide-react";
import {
  countWords,
  formatFileSize,
  STYLE_PRESETS,
  VOICE_OPTIONS,
  type LanguageTrack,
  type LoadedLecture,
  type TtsModelId,
  type VoiceName,
} from "../data/lectures";
import { downloadBlob } from "../services/ttsClient";
import type { ActiveAudioTrack } from "./AudioDock";

interface AudioStudioViewProps {
  lectures: LoadedLecture[];
  model: TtsModelId;
  onChangeModel: (model: TtsModelId) => void;
  voiceName: VoiceName;
  onChangeVoice: (voice: VoiceName) => void;
  stylePrompt: string;
  onChangeStylePrompt: (prompt: string) => void;
  audioCache: Record<string, ActiveAudioTrack>;
  activeAudioKey: string | null;
  generatingKey: string | null;
  batchRunningLang: LanguageTrack | null;
  batchProgress: { current: number; total: number } | null;
  onPlayOrGenerate: (
    lecture: LoadedLecture,
    lang: LanguageTrack,
    forceTtsRegenerate?: boolean
  ) => void;
  onStartBatchMissing: (lang: LanguageTrack) => void;
  onCancelBatch: () => void;
  onAuditionVoice: (lang: LanguageTrack) => void;
}

export function AudioStudioView({
  lectures,
  model,
  onChangeModel,
  voiceName,
  onChangeVoice,
  stylePrompt,
  onChangeStylePrompt,
  audioCache,
  activeAudioKey,
  generatingKey,
  batchRunningLang,
  batchProgress,
  onPlayOrGenerate,
  onStartBatchMissing,
  onCancelBatch,
  onAuditionVoice,
}: AudioStudioViewProps) {
  const hostedCount = lectures.reduce((sum, l) => {
    let n = sum;
    if (l.hostedAudio.eng) n += 1;
    if (l.hostedAudio.viet) n += 1;
    return n;
  }, 0);

  const missingEngCount = lectures.filter((l) => !l.hostedAudio.eng).length;
  const missingVietCount = lectures.filter((l) => !l.hostedAudio.viet).length;

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-32 pt-10 sm:px-8">
      {/* Header */}
      <header className="border-b border-[#E4E0D8] pb-8">
        <p className="text-xs text-[#78716C]">
          GitHub Hosted WAV + Gemini 3.8 TTS Studio ·{" "}
          <span className="tabular-nums">
            {hostedCount} / {lectures.length * 2} Hosted EN/VI WAVs on GitHub
          </span>
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
          Audio Studio &amp; Website Integration
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
          Stream existing `.wav` recordings directly from
          `content/media/Aung_Thu_Kha/03`, or generate missing tracks with
          Gemini TTS and download them ready to commit into your GitHub
          repository.
        </p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Gemini TTS Voice & Integration Notes */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-xl border border-[#E4E0D8] bg-white p-6">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Gemini TTS Voice Settings
            </h2>

            {/* Model Choice */}
            <div className="mt-5">
              <p className="text-xs font-medium text-[#57534E]">
                Gemini TTS Model
              </p>
              <div className="mt-2 space-y-2">
                {(
                  [
                    {
                      id: "gemini-3.8-flash-lite-tts",
                      title: "Gemini 3.8 Flash Lite TTS",
                      desc: "Fast, low-latency single-speaker narration.",
                    },
                    {
                      id: "gemini-3.8-flash-tts",
                      title: "Gemini 3.8 Flash TTS",
                      desc: "Expressive narration and custom voice direction.",
                    },
                  ] as const
                ).map((item) => {
                  const selected = model === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeModel(item.id)}
                      className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                        selected
                          ? "border-[#1E4D3B] bg-[#1E4D3B]/[0.04]"
                          : "border-[#E4E0D8] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1C1917]">
                          {item.title}
                        </span>
                        <span className="font-mono text-[11px] text-[#78716C]">
                          {selected ? "Active" : ""}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#78716C]">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Prebuilt Voices */}
            <div className="mt-6">
              <p className="text-xs font-medium text-[#57534E]">
                Narrator Voice
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2">
                {VOICE_OPTIONS.map((v) => {
                  const selected = voiceName === v.name;
                  return (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => onChangeVoice(v.name)}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        selected
                          ? "border-[#1E4D3B] bg-[#1E4D3B]/[0.04]"
                          : "border-[#E4E0D8] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#1C1917]">
                          {v.label}
                        </p>
                        <p className="text-[11px] text-[#78716C]">
                          {v.character}
                        </p>
                      </div>
                      {selected && (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[#1E4D3B]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Narration Style Direction */}
            <div className="mt-6">
              <label
                htmlFor="tts-style-prompt"
                className="text-xs font-medium text-[#57534E]"
              >
                Delivery Direction
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {STYLE_PRESETS.map((preset) => {
                  const isActive = stylePrompt === preset.prompt;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeStylePrompt(preset.prompt)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? "border-[#1C1917] bg-[#1C1917] text-white"
                          : "border-[#E4E0D8] bg-white text-[#57534E] hover:text-[#1C1917]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <textarea
                id="tts-style-prompt"
                rows={3}
                value={stylePrompt}
                onChange={(e) => onChangeStylePrompt(e.target.value)}
                placeholder="Describe tone, pacing, and pauses..."
                className="mt-2.5 w-full rounded-lg border border-[#E4E0D8] bg-[#FAF9F6] p-3 text-xs leading-relaxed text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            {/* Audition Controls */}
            <div className="mt-5 flex items-center gap-2 border-t border-[#EFECE6] pt-5">
              <button
                type="button"
                onClick={() => onAuditionVoice("eng")}
                disabled={generatingKey !== null}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E0D8] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#EFECE6] disabled:opacity-50 whitespace-nowrap"
              >
                <Volume2
                  className="h-3.5 w-3.5 text-[#1E4D3B]"
                  aria-hidden="true"
                />
                <span>Test EN</span>
              </button>
              <button
                type="button"
                onClick={() => onAuditionVoice("viet")}
                disabled={generatingKey !== null}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E0D8] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#EFECE6] disabled:opacity-50 whitespace-nowrap"
              >
                <Volume2
                  className="h-3.5 w-3.5 text-[#1E4D3B]"
                  aria-hidden="true"
                />
                <span>Test VI</span>
              </button>
            </div>
          </div>

          {/* Static Site Optimization Checklist for dhamma_content */}
          <div className="rounded-xl border border-[#E4E0D8] bg-[#F3F0EA] p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
              GitHub Pages Integration Notes
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#57534E]">
              <li>
                Add <code className="font-mono text-[#1C1917]">'.txt': 'text/plain; charset=utf-8'</code>{" "}
                to <code className="font-mono text-[#1C1917]">CONTENT_MIME_TYPES</code> in{" "}
                <code className="font-mono text-[#1C1917]">dhamma_content/vite.config.ts</code> so
                Burmese and Vietnamese STT files serve cleanly as UTF-8.
              </li>
              <li>
                Commit generated <code className="font-mono text-[#1C1917]">_eng.wav</code> /{" "}
                <code className="font-mono text-[#1C1917]">_viet.wav</code> files directly into{" "}
                <code className="font-mono text-[#1C1917]">content/media/Aung_Thu_Kha/03/</code> — the
                auto-discovery manifest picks them up automatically.
              </li>
              <li>
                Optional bandwidth win: converting WAV to 64 kbps mono{" "}
                <code className="font-mono text-[#1C1917]">.m4a</code> or{" "}
                <code className="font-mono text-[#1C1917]">.mp3</code> shrinks 11 MB tracks to ~1 MB
                (10x faster mobile loading) and is automatically prioritized by the resolver.
              </li>
            </ul>
          </div>
        </aside>

        {/* Right Column: Hosted WAV + Missing Track Production Queue */}
        <section className="lg:col-span-8">
          <div className="rounded-xl border border-[#E4E0D8] bg-white">
            <div className="flex flex-col gap-4 border-b border-[#E4E0D8] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Repository Audio &amp; Missing Track Queue
                </h2>
                <p className="mt-0.5 text-xs text-[#78716C]">
                  {batchRunningLang && batchProgress
                    ? `Synthesizing missing ${
                        batchRunningLang === "eng" ? "English" : "Vietnamese"
                      } tracks (${batchProgress.current} of ${batchProgress.total})`
                    : "Play hosted GitHub WAVs immediately or render missing tracks for upload."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {batchRunningLang ? (
                  <button
                    type="button"
                    onClick={onCancelBatch}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-100 whitespace-nowrap"
                  >
                    <Square
                      className="h-3 w-3 fill-current"
                      aria-hidden="true"
                    />
                    <span>Stop Batch</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartBatchMissing("eng")}
                      disabled={
                        generatingKey !== null || missingEngCount === 0
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#173D2E] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Render Missing EN ({missingEngCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartBatchMissing("viet")}
                      disabled={
                        generatingKey !== null || missingVietCount === 0
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E4D3B]/35 bg-white px-3.5 py-2 text-xs font-medium text-[#1E4D3B] hover:bg-[#1E4D3B]/5 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Render Missing VI ({missingVietCount})</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="divide-y divide-[#EFECE6]">
              {lectures.flatMap((lecture) =>
                (["eng", "viet"] as const).map((lang) => {
                  const trackKey = `${lecture.id}:${lang}`;
                  const hosted = lecture.hostedAudio[lang];
                  const cached = audioCache[trackKey];
                  const isGeneratingThis = generatingKey === trackKey;
                  const isPlayingThis = activeAudioKey === trackKey;
                  const filename = `${lecture.baseFilename}_${lang}.wav`;
                  const words = countWords(
                    lang === "eng" ? lecture.engText : lecture.vietText
                  );

                  return (
                    <div
                      key={trackKey}
                      className={`flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between ${
                        isPlayingThis ? "bg-[#F5F2EB]" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-medium text-[#1C1917]">
                          {filename}
                        </p>
                        <p className="mt-0.5 text-xs text-[#78716C]">
                          {lang === "eng"
                            ? lecture.titleEng
                            : lecture.titleViet}{" "}
                          · <span className="tabular-nums">{words} words</span>{" "}
                          ·{" "}
                          {isGeneratingThis
                            ? "Synthesizing..."
                            : hosted
                              ? `Hosted on GitHub (${formatFileSize(hosted.size)})`
                              : cached?.blob
                                ? `Synthesized (${formatFileSize(cached.blob.size)})`
                                : "Missing on GitHub — Ready for Gemini TTS"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onPlayOrGenerate(lecture, lang, false)}
                          disabled={generatingKey !== null}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:border-[#1E4D3B] hover:text-[#1E4D3B] disabled:opacity-50 whitespace-nowrap"
                        >
                          {isGeneratingThis ? (
                            <Loader2
                              className="h-3 w-3 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Play
                              className="h-3 w-3 text-[#1E4D3B]"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {hosted
                              ? "Play WAV"
                              : cached
                                ? "Play TTS"
                                : "Generate TTS"}
                          </span>
                        </button>

                        {hosted ? (
                          <a
                            href={hosted.url}
                            download={hosted.filename}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-[#1E4D3B]/10 px-2.5 py-1.5 text-xs font-medium text-[#1E4D3B] hover:bg-[#1E4D3B]/15 whitespace-nowrap"
                          >
                            <ExternalLink
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>GitHub WAV</span>
                          </a>
                        ) : cached?.blob ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onPlayOrGenerate(lecture, lang, true)
                              }
                              disabled={generatingKey !== null}
                              title="Re-synthesize with current voice settings"
                              aria-label={`Regenerate ${filename}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E4E0D8] bg-white text-[#57534E] hover:text-[#1C1917] disabled:opacity-50"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (cached.blob) {
                                  downloadBlob(
                                    cached.blob,
                                    cached.downloadFilename ??
                                      `${lecture.baseFilename}_${lang}.wav`
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-[#1E4D3B]/10 px-2.5 py-1.5 text-xs font-medium text-[#1E4D3B] hover:bg-[#1E4D3B]/15 whitespace-nowrap"
                            >
                              <Download
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Download WAV</span>
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
