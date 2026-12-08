import { useState } from "react";
import { Check, Copy, Download, Loader2, Volume2 } from "lucide-react";
import {
  formatExactBlocks,
  type LanguageTrack,
  type LoadedLecture,
} from "../data/lectures";
import { downloadTextFile } from "../services/ttsClient";

interface CodeBlocksViewProps {
  lectures: LoadedLecture[];
  selectedLecture: LoadedLecture;
  onSelectLecture: (id: string) => void;
  onPlayTrack: (lecture: LoadedLecture, lang: LanguageTrack) => void;
  generatingKey: string | null;
}

export function CodeBlocksView({
  lectures,
  selectedLecture,
  onSelectLecture,
  onPlayTrack,
  generatingKey,
}: CodeBlocksViewProps) {
  const [scope, setScope] = useState<"selected" | "all">("selected");
  const [langMode, setLangMode] = useState<"trilingual" | "bilingual">(
    "trilingual"
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleLectures = scope === "all" ? lectures : [selectedLecture];
  const activeLangs: LanguageTrack[] =
    langMode === "trilingual" ? ["burm", "eng", "viet"] : ["eng", "viet"];

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    }
  };

  const handleCopyAllVisible = () => {
    const formatted = visibleLectures
      .map((l) => formatExactBlocks(l, activeLangs))
      .join("\n\n");
    handleCopy("all-blocks", formatted);
  };

  const getText = (lecture: LoadedLecture, lang: LanguageTrack) =>
    lang === "burm"
      ? lecture.burmText
      : lang === "eng"
        ? lecture.engText
        : lecture.vietText;

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-32 pt-10 sm:px-8">
      {/* Header */}
      <div className="flex flex-col gap-6 border-b border-[#E4E0D8] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs text-[#78716C]">
            STT Split Transcript Blocks ·{" "}
            <span className="tabular-nums">
              {lectures.length * activeLangs.length}
            </span>{" "}
            Files Active
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
            Labeled Transcript Code Blocks
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
            Inspect, copy, or download exact labeled blocks from your GitHub
            `STT/` folder in either trilingual (`_burm`, `_eng`, `_viet`) or
            bilingual (`_eng`, `_viet`) format.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE6] p-1">
            <button
              type="button"
              onClick={() => setLangMode("trilingual")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                langMode === "trilingual"
                  ? "bg-white text-[#1C1917] shadow-xs"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              MY · EN · VI (3)
            </button>
            <button
              type="button"
              onClick={() => setLangMode("bilingual")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                langMode === "bilingual"
                  ? "bg-white text-[#1C1917] shadow-xs"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              EN · VI (2)
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE6] p-1">
            <button
              type="button"
              onClick={() => setScope("selected")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                scope === "selected"
                  ? "bg-white text-[#1C1917] shadow-xs"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Single
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                scope === "all"
                  ? "bg-white text-[#1C1917] shadow-xs"
                  : "text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              All ({lectures.length})
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyAllVisible}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#173D2E] whitespace-nowrap"
          >
            {copiedId === "all-blocks" ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {copiedId === "all-blocks"
                ? "Copied Blocks"
                : scope === "all"
                  ? `Copy All ${lectures.length * activeLangs.length} Blocks`
                  : `Copy ${activeLangs.length} Blocks`}
            </span>
          </button>
        </div>
      </div>

      {/* Lecture selector in single mode */}
      {scope === "selected" && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {lectures.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectLecture(item.id)}
              className={`rounded-md border px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap ${
                item.id === selectedLecture.id
                  ? "border-[#1C1917] bg-[#1C1917] text-white"
                  : "border-[#E4E0D8] bg-white text-[#57534E] hover:border-[#C9C2B6] hover:text-[#1C1917]"
              }`}
            >
              {item.baseFilename}
            </button>
          ))}
        </div>
      )}

      {/* Code Blocks Grid */}
      <div className="mt-8 space-y-12">
        {visibleLectures.map((lecture) => {
          const groupCopyKey = `group:${lecture.id}:${langMode}`;

          return (
            <section key={lecture.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                    {lecture.number}. {lecture.titleEng}
                  </h2>
                  <p className="text-xs text-[#78716C]">
                    {lecture.dateDisplay} · {lecture.titleViet}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      groupCopyKey,
                      formatExactBlocks(lecture, activeLangs)
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#EFECE6] whitespace-nowrap"
                >
                  {copiedId === groupCopyKey ? (
                    <Check
                      className="h-3.5 w-3.5 text-[#1E4D3B]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy
                      className="h-3.5 w-3.5 text-[#57534E]"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {copiedId === groupCopyKey
                      ? "Copied"
                      : `Copy ${activeLangs.length} Blocks`}
                  </span>
                </button>
              </div>

              <div
                className={`grid grid-cols-1 gap-6 ${
                  activeLangs.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"
                }`}
              >
                {activeLangs.map((lang) => {
                  const blockLabel = `${lecture.baseFilename}_${lang}`;
                  const text = getText(lecture, lang);
                  const isHosted = Boolean(lecture.hostedAudio[lang]);

                  return (
                    <div
                      key={lang}
                      className="flex flex-col overflow-hidden rounded-xl border border-[#E4E0D8] bg-white"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-[#E4E0D8] bg-[#F5F2EB] px-4 py-3">
                        <span className="truncate font-mono text-xs font-medium text-[#1C1917]">
                          {blockLabel}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlayTrack(lecture, lang)}
                            disabled={generatingKey === `${lecture.id}:${lang}`}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1E4D3B] hover:bg-[#EFECE6] disabled:opacity-50"
                          >
                            {generatingKey === `${lecture.id}:${lang}` ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Volume2 className="h-3 w-3" />
                            )}
                            <span>{isHosted ? "WAV" : "TTS"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(blockLabel, text)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E4E0D8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#57534E] hover:text-[#1C1917]"
                          >
                            {copiedId === blockLabel ? (
                              <Check className="h-3 w-3 text-[#1E4D3B]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>
                              {copiedId === blockLabel ? "Copied" : "Copy"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadTextFile(text, `${blockLabel}.txt`)
                            }
                            aria-label={`Download ${blockLabel}.txt`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#E4E0D8] bg-white text-[#57534E] hover:text-[#1C1917]"
                          >
                            <Download className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <pre
                        lang={
                          lang === "burm" ? "my" : lang === "viet" ? "vi" : "en"
                        }
                        className="max-h-[440px] overflow-auto p-5 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-[#292524]"
                      >
                        <code>{text}</code>
                      </pre>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
