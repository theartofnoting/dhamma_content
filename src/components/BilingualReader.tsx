import { useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Loader2,
  Play,
  Volume2,
} from "lucide-react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  alignTrilingualSegments,
  countWords,
  formatFileSize,
  type LanguageTrack,
  type LoadedLecture,
} from "../data/lectures";
import { downloadBlob, downloadTextFile } from "../services/ttsClient";
import type { ActiveAudioTrack } from "./AudioDock";

interface BilingualReaderProps {
  dict: UiDictionary;
  locale: SiteLocale;
  lectures: LoadedLecture[];
  lecture: LoadedLecture;
  visibleLanguages: LanguageTrack[];
  onToggleLanguage: (lang: LanguageTrack) => void;
  onSelectLecture: (id: string) => void;
  onUpdateLectureText: (id: string, lang: LanguageTrack, text: string) => void;
  onPlayTrack: (lecture: LoadedLecture, lang: LanguageTrack) => void;
  onSpeakParagraph: (
    lecture: LoadedLecture,
    lang: LanguageTrack,
    paragraphIndex: number,
    paragraphText: string
  ) => void;
  onSeekAudio: (seconds: number) => void;
  activeAudioKey: string | null;
  hasActiveAudioForLecture: boolean;
  generatingKey: string | null;
  audioCache: Record<string, ActiveAudioTrack>;
}

const LANG_ORDER: LanguageTrack[] = ["burm", "eng", "viet"];

export function BilingualReader({
  dict,
  locale,
  lectures,
  lecture,
  visibleLanguages,
  onToggleLanguage,
  onSelectLecture,
  onUpdateLectureText,
  onPlayTrack,
  onSpeakParagraph,
  onSeekAudio,
  activeAudioKey,
  hasActiveAudioForLecture,
  generatingKey,
  audioCache,
}: BilingualReaderProps) {
  const [isEditing, setIsEditing] = useState(false);

  const currentIdx = lectures.findIndex((l) => l.id === lecture.id);
  const prevLecture = currentIdx > 0 ? lectures[currentIdx - 1] : null;
  const nextLecture =
    currentIdx >= 0 && currentIdx < lectures.length - 1
      ? lectures[currentIdx + 1]
      : null;

  const alignedRows = useMemo(
    () =>
      alignTrilingualSegments(
        lecture.burmText,
        lecture.engText,
        lecture.vietText
      ),
    [lecture.burmText, lecture.engText, lecture.vietText]
  );

  const orderedVisible = LANG_ORDER.filter((l) => visibleLanguages.includes(l));
  const colCount = orderedVisible.length;

  const langLabel = (lang: LanguageTrack) =>
    lang === "burm"
      ? dict.langBurm
      : lang === "eng"
        ? dict.langEng
        : dict.langViet;

  const langCode = (lang: LanguageTrack) =>
    lang === "burm" ? "MY" : lang === "eng" ? "EN" : "VI";

  const textForLang = (lang: LanguageTrack) =>
    lang === "burm"
      ? lecture.burmText
      : lang === "eng"
        ? lecture.engText
        : lecture.vietText;

  return (
    <div
      className={`mx-auto px-5 pb-32 pt-8 sm:px-8 ${
        colCount === 3 ? "max-w-[1440px]" : "max-w-[1360px]"
      }`}
    >
      {/* Lecture Number Rail */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E0D8] pb-5">
        <div className="flex items-center gap-2 overflow-x-auto">
          {lectures.map((item) => {
            const isActive = item.id === lecture.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectLecture(item.id)}
                className={`rounded-md px-3 py-1.5 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-[#1C1917] text-white"
                    : "text-[#57534E] hover:bg-[#EFECE6] hover:text-[#1C1917]"
                }`}
              >
                {item.number}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!prevLecture}
            onClick={() => prevLecture && onSelectLecture(prevLecture.id)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D8] bg-white px-2.5 py-1.5 text-xs text-[#57534E] transition-colors hover:text-[#1C1917] disabled:opacity-40 whitespace-nowrap"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            disabled={!nextLecture}
            onClick={() => nextLecture && onSelectLecture(nextLecture.id)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D8] bg-white px-2.5 py-1.5 text-xs text-[#57534E] transition-colors hover:text-[#1C1917] disabled:opacity-40 whitespace-nowrap"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Editorial Manuscript Header */}
      <header className="mt-8 border-b border-[#E4E0D8] pb-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs text-[#78716C]">
              Discourse {lecture.number} ·{" "}
              {locale === "vi" ? lecture.dateDisplayViet : lecture.dateDisplay}{" "}
              ·{" "}
              <span className="tabular-nums">
                {alignedRows.length} segments
              </span>{" "}
              ·{" "}
              <span className="tabular-nums">
                {countWords(lecture.engText)} EN / {countWords(lecture.vietText)}{" "}
                VI words
              </span>
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
              {locale === "vi"
                ? lecture.titleViet
                : locale === "my"
                  ? lecture.titleBurm
                  : lecture.titleEng}
            </h1>
            <p className="mt-1 font-serif text-xl italic text-[#57534E]">
              {locale === "vi" ? lecture.titleEng : lecture.titleViet}
            </p>
          </div>

          {/* Trilingual Toggle Bar + Edit Button */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Visible parallel languages"
              className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE6] p-1"
            >
              {LANG_ORDER.map((lang) => {
                const isSelected = visibleLanguages.includes(lang);
                const isOnlyOne = isSelected && visibleLanguages.length === 1;
                return (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isOnlyOne}
                    onClick={() => onToggleLanguage(lang)}
                    title={
                      isOnlyOne
                        ? "Keep at least one language visible"
                        : `Toggle ${langLabel(lang)}`
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isSelected
                        ? "bg-white text-[#1C1917] shadow-xs"
                        : "text-[#57534E] hover:text-[#1C1917]"
                    }`}
                  >
                    <span className="font-mono text-[10px] text-[#78716C]">
                      {langCode(lang)}
                    </span>
                    <span>{langLabel(lang)}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsEditing((e) => !e)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                isEditing
                  ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                  : "border-[#E4E0D8] bg-white text-[#1C1917] hover:bg-[#EFECE6]"
              }`}
            >
              {isEditing ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isEditing ? dict.doneEditing : dict.editScripts}</span>
            </button>
          </div>
        </div>

        {/* Full-Track Audio Actions (Hosted WAV directly from GitHub or Gemini TTS) */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          {(["eng", "viet", "burm"] as const).map((lang) => {
            const hosted = lecture.hostedAudio[lang];
            const trackKey = `${lecture.id}:${lang}`;
            const cached = audioCache[trackKey];
            const isGen = generatingKey === trackKey;
            const isPrimary = lang === "eng";

            return (
              <div key={lang} className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPlayTrack(lecture, lang)}
                  disabled={isGen}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap ${
                    isPrimary
                      ? "bg-[#1E4D3B] text-white hover:bg-[#173D2E]"
                      : "border border-[#1E4D3B]/35 bg-white text-[#1E4D3B] hover:bg-[#1E4D3B]/5"
                  }`}
                >
                  {isGen ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {langLabel(lang)} ·{" "}
                    {hosted
                      ? `WAV (${formatFileSize(hosted.size)})`
                      : "Gemini TTS"}
                  </span>
                </button>

                {hosted ? (
                  <a
                    href={hosted.url}
                    download={hosted.filename}
                    target="_blank"
                    rel="noreferrer"
                    title={`Download ${hosted.filename}`}
                    aria-label={`Download ${hosted.filename}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E0D8] bg-white text-[#1E4D3B] hover:bg-[#EFECE6]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                ) : cached?.blob ? (
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(cached.blob!, cached.downloadFilename)
                    }
                    title={`Download ${cached.downloadFilename}`}
                    aria-label={`Download ${cached.downloadFilename}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E0D8] bg-white text-[#1E4D3B] hover:bg-[#EFECE6]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </header>

      {/* Inline Editor Mode */}
      {isEditing ? (
        <div
          className={`mt-8 grid grid-cols-1 gap-6 ${
            colCount === 3
              ? "lg:grid-cols-3"
              : colCount === 2
                ? "lg:grid-cols-2"
                : "max-w-3xl mx-auto"
          }`}
        >
          {orderedVisible.map((lang) => {
            const filename = `${lecture.baseFilename}_${lang}.txt`;
            return (
              <div
                key={lang}
                className="rounded-xl border border-[#E4E0D8] bg-white p-5"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <label
                    htmlFor={`edit-${lang}`}
                    className="truncate font-mono text-xs font-medium text-[#1C1917]"
                  >
                    {filename}
                  </label>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(textForLang(lang), filename)}
                    className="text-xs font-medium text-[#1E4D3B] hover:underline whitespace-nowrap"
                  >
                    Save .txt
                  </button>
                </div>
                <textarea
                  id={`edit-${lang}`}
                  value={textForLang(lang)}
                  onChange={(e) =>
                    onUpdateLectureText(lecture.id, lang, e.target.value)
                  }
                  rows={18}
                  className="w-full rounded-lg border border-[#E4E0D8] bg-[#FAF9F6] p-4 text-sm leading-relaxed text-[#1C1917] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>
            );
          })}
        </div>
      ) : colCount === 1 ? (
        /* Single-Column Monograph Mode */
        <article className="mx-auto mt-10 max-w-2xl rounded-xl border border-[#E4E0D8] bg-white px-7 py-10 sm:px-12 sm:py-12">
          <p className="font-mono text-xs text-[#78716C]">
            STT/{lecture.baseFilename}_{orderedVisible[0]}.txt
          </p>
          <div className="mt-6 space-y-6">
            {alignedRows.map((row, idx) => {
              const lang = orderedVisible[0];
              const seg = row[lang];
              if (!seg) return null;
              const paraKey = `${lecture.id}:${lang}:p${idx}`;
              const isActive = activeAudioKey === paraKey;
              return (
                <div
                  key={row.key}
                  className={`group rounded-lg px-3 py-2.5 -mx-3 transition-colors ${
                    isActive ? "bg-[#F5F2EB]" : "hover:bg-[#FAF8F4]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      {row.timestamp && (
                        <button
                          type="button"
                          onClick={() => {
                            if (row.seconds !== null) {
                              if (hasActiveAudioForLecture) {
                                onSeekAudio(row.seconds);
                              } else {
                                onPlayTrack(lecture, lang);
                              }
                            }
                          }}
                          className="mb-1.5 inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#78716C] hover:text-[#1E4D3B]"
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>{row.timestamp}</span>
                        </button>
                      )}
                      <p
                        lang={
                          lang === "burm" ? "my" : lang === "viet" ? "vi" : "en"
                        }
                        className="text-base leading-[1.85] text-[#1C1917]"
                      >
                        {seg.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSpeakParagraph(lecture, lang, idx, seg.text)
                      }
                      disabled={generatingKey === paraKey}
                      aria-label={`Audition segment ${idx + 1} with Gemini TTS`}
                      title="Audition segment with Gemini TTS"
                      className={`mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isActive
                          ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                          : "border-[#E4E0D8] bg-white text-[#57534E] opacity-75 group-hover:opacity-100 hover:border-[#1E4D3B] hover:text-[#1E4D3B]"
                      }`}
                    >
                      {generatingKey === paraKey ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3 translate-x-[0.5px]" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      ) : (
        /* 2-Column or 3-Column Timestamp-Aligned Parallel Reader */
        <div className="mt-8 overflow-hidden rounded-xl border border-[#E4E0D8] bg-white">
          <div
            className={`hidden border-b border-[#E4E0D8] bg-[#FAF9F6] px-6 py-3 lg:grid ${
              colCount === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"
            }`}
          >
            {orderedVisible.map((lang, i) => (
              <p
                key={lang}
                className={`font-mono text-xs text-[#78716C] ${
                  i > 0 ? "lg:pl-7" : ""
                }`}
              >
                {langLabel(lang)} · {lecture.baseFilename}_{lang}.txt
              </p>
            ))}
          </div>

          <div className="divide-y divide-[#EFECE6]">
            {alignedRows.map((row, idx) => {
              const isRowActive = orderedVisible.some(
                (l) => activeAudioKey === `${lecture.id}:${l}:p${idx}`
              );

              return (
                <div
                  key={row.key}
                  className={`px-6 py-5 transition-colors ${
                    isRowActive ? "bg-[#F5F2EB]" : ""
                  }`}
                >
                  {/* Timestamp Row Bar */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-[11px] text-[#78716C]">
                      <span className="font-mono tabular-nums text-[#A8A29E]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {row.timestamp && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (row.seconds !== null) {
                                onSeekAudio(row.seconds);
                              }
                            }}
                            title={
                              hasActiveAudioForLecture
                                ? `Seek audio to ${row.timestamp}`
                                : `Timestamp ${row.timestamp}`
                            }
                            className="inline-flex items-center gap-1 font-mono tabular-nums text-[#57534E] hover:text-[#1E4D3B]"
                          >
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>{row.timestamp}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Aligned Columns */}
                  <div
                    className={`grid grid-cols-1 gap-6 lg:gap-0 ${
                      colCount === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"
                    }`}
                  >
                    {orderedVisible.map((lang, colIdx) => {
                      const seg = row[lang];
                      const paraKey = `${lecture.id}:${lang}:p${idx}`;
                      const isCellActive = activeAudioKey === paraKey;
                      return (
                        <div
                          key={lang}
                          className={`flex items-start justify-between gap-3 ${
                            colIdx > 0
                              ? "border-t border-[#EFECE6] pt-4 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0"
                              : ""
                          } ${colIdx < colCount - 1 ? "lg:pr-7" : ""}`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="mb-1 font-mono text-[10px] text-[#A8A29E] lg:hidden">
                              {langLabel(lang)}
                            </p>
                            <p
                              lang={
                                lang === "burm"
                                  ? "my"
                                  : lang === "viet"
                                    ? "vi"
                                    : "en"
                              }
                              className={`leading-[1.82] text-[#1C1917] ${
                                colCount === 3 ? "text-[14.5px]" : "text-[15px]"
                              }`}
                            >
                              {seg?.text ?? (
                                <span className="italic text-[#A8A29E]">—</span>
                              )}
                            </p>
                          </div>

                          {seg?.text && (
                            <button
                              type="button"
                              onClick={() =>
                                onSpeakParagraph(lecture, lang, idx, seg.text)
                              }
                              disabled={generatingKey === paraKey}
                              aria-label={`Audition ${langLabel(lang)} segment ${idx + 1}`}
                              title={`Audition ${langLabel(lang)} segment with Gemini TTS`}
                              className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                isCellActive
                                  ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                                  : "border-[#E4E0D8] bg-white text-[#57534E] hover:border-[#1E4D3B] hover:text-[#1E4D3B]"
                              }`}
                            >
                              {generatingKey === paraKey ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Play className="h-3 w-3 translate-x-[0.5px]" />
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
