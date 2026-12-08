import {
  BookOpen,
  Code2,
  Download,
  ExternalLink,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Volume2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  formatFileSize,
  parseTranscriptSegments,
  type LanguageTrack,
  type LoadedLecture,
} from "../data/lectures";
import type { ActiveAudioTrack } from "./AudioDock";
import { downloadBlob } from "../services/ttsClient";

interface ArchiveViewProps {
  dict: UiDictionary;
  locale: SiteLocale;
  onChangeLocale: (locale: SiteLocale) => void;
  lectures: LoadedLecture[];
  selectedLectureId: string;
  syncSource: "github-live" | "fallback-manifest";
  isRefreshing: boolean;
  onRefreshGithub: () => void;
  onSelectLecture: (id: string) => void;
  onOpenReader: (id: string) => void;
  onOpenCodeBlocks: (id: string) => void;
  onPlayTrack: (lecture: LoadedLecture, lang: LanguageTrack) => void;
  onOpenImportModal: () => void;
  audioCache: Record<string, ActiveAudioTrack>;
  generatingKey: string | null;
}

export function ArchiveView({
  dict,
  locale,
  onChangeLocale,
  lectures,
  selectedLectureId,
  syncSource,
  isRefreshing,
  onRefreshGithub,
  onSelectLecture,
  onOpenReader,
  onOpenCodeBlocks,
  onPlayTrack,
  onOpenImportModal,
  audioCache,
  generatingKey,
}: ArchiveViewProps) {
  const [query, setQuery] = useState("");

  const filteredLectures = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return lectures;
    return lectures.filter(
      (l) =>
        l.number.toLowerCase().includes(q) ||
        l.baseFilename.toLowerCase().includes(q) ||
        l.titleEng.toLowerCase().includes(q) ||
        l.titleViet.toLowerCase().includes(q) ||
        l.titleBurm.toLowerCase().includes(q) ||
        l.engText.toLowerCase().includes(q) ||
        l.vietText.toLowerCase().includes(q) ||
        l.burmText.toLowerCase().includes(q)
    );
  }, [lectures, query]);

  const featuredLecture =
    lectures.find((l) => l.id === selectedLectureId) ?? lectures[0];

  const hostedAudioCount = useMemo(
    () =>
      lectures.reduce((sum, l) => {
        let count = sum;
        if (l.hostedAudio.burm) count += 1;
        if (l.hostedAudio.eng) count += 1;
        if (l.hostedAudio.viet) count += 1;
        return count;
      }, 0),
    [lectures]
  );

  const featuredPreviewEng = featuredLecture
    ? parseTranscriptSegments(featuredLecture.engText).segments[0]?.text ??
      featuredLecture.engText
    : "";
  const featuredPreviewViet = featuredLecture
    ? parseTranscriptSegments(featuredLecture.vietText).segments[0]?.text ??
      featuredLecture.vietText
    : "";
  const featuredPreviewBurm = featuredLecture
    ? parseTranscriptSegments(featuredLecture.burmText).segments[0]?.text ??
      featuredLecture.burmText
    : "";

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-28 pt-9 sm:px-8">
      {/* Editorial Hero Header with Locale Switcher & GitHub Sync */}
      <section className="border-b border-[#E4E0D8] pb-9">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-medium tracking-wider text-[#78716C]">
              {dict.seriesKicker} ·{" "}
              <span className="tabular-nums">{lectures.length}</span>{" "}
              {locale === "vi" ? "bài giảng" : "discourses"} ·{" "}
              <span className="tabular-nums">{hostedAudioCount}</span>{" "}
              {dict.hostedAudioLabel}
            </p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-[#1C1917] sm:text-5xl">
              {dict.heroTitle}
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#57534E]">
              {dict.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Website Locale Switcher (VI / EN / MY matching dhamma_content) */}
            <div
              role="group"
              aria-label="Website language"
              className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE6] p-1"
            >
              {(
                [
                  { id: "vi", label: "VI" },
                  { id: "en", label: "EN" },
                  { id: "my", label: "MY" },
                ] as const
              ).map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => onChangeLocale(loc.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    locale === loc.id
                      ? "bg-white text-[#1C1917] shadow-xs"
                      : "text-[#57534E] hover:text-[#1C1917]"
                  }`}
                >
                  {loc.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRefreshGithub}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D0C5] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFECE6] disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#1E4D3B] ${
                  isRefreshing ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              />
              <span>{dict.refreshGithub}</span>
            </button>

            <button
              type="button"
              onClick={onOpenImportModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D0C5] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFECE6] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 text-[#1E4D3B]" aria-hidden="true" />
              <span>{dict.importPair}</span>
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#78716C]">
          <span>
            Source:{" "}
            <a
              href="https://github.com/theartofnoting/dhamma_content/tree/main/content/media/Aung_Thu_Kha/03/STT"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#1E4D3B] hover:underline"
            >
              <span>theartofnoting/dhamma_content/content/media/Aung_Thu_Kha/03/STT</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {syncSource === "github-live"
              ? "Live GitHub Sync"
              : "Manifest Fallback"}
          </span>
        </div>
      </section>

      {/* Featured Active Discourse */}
      {featuredLecture && (
        <section className="mt-9 grid grid-cols-1 gap-8 border-b border-[#E4E0D8] pb-10 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-[#E4E0D8] bg-white p-6 sm:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                <span className="font-mono tabular-nums text-[#1E4D3B] font-medium">
                  No. {featuredLecture.number}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {locale === "vi"
                    ? featuredLecture.dateDisplayViet
                    : featuredLecture.dateDisplay}
                </span>
                <span aria-hidden="true">·</span>
                <span>MY · EN · VI</span>
              </div>

              <h2 className="mt-3 font-serif text-3xl font-semibold text-[#1C1917]">
                {locale === "vi"
                  ? featuredLecture.titleViet
                  : locale === "my"
                    ? featuredLecture.titleBurm
                    : featuredLecture.titleEng}
              </h2>
              <p className="mt-1 font-serif text-xl italic text-[#57534E]">
                {locale === "vi"
                  ? featuredLecture.titleEng
                  : featuredLecture.titleViet}
              </p>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#57534E]">
                {locale === "vi"
                  ? featuredLecture.summaryViet
                  : featuredLecture.summaryEng}
              </p>

              <p className="mt-5 font-mono text-xs text-[#78716C]">
                STT/{featuredLecture.baseFilename}_{"{burm,eng,viet}"}.txt
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-2.5 border-t border-[#EFECE6] pt-6">
              <button
                type="button"
                onClick={() => onPlayTrack(featuredLecture, "eng")}
                disabled={generatingKey === `${featuredLecture.id}:eng`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#173D2E] disabled:opacity-60 whitespace-nowrap"
              >
                {generatingKey === `${featuredLecture.id}:eng` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {dict.listenEng}
                  {featuredLecture.hostedAudio.eng ? " · WAV" : " · TTS"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onPlayTrack(featuredLecture, "viet")}
                disabled={generatingKey === `${featuredLecture.id}:viet`}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1E4D3B]/35 bg-[#1E4D3B]/5 px-4 py-2 text-xs font-medium text-[#1E4D3B] transition-colors hover:bg-[#1E4D3B]/10 disabled:opacity-60 whitespace-nowrap"
              >
                {generatingKey === `${featuredLecture.id}:viet` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {dict.listenViet}
                  {featuredLecture.hostedAudio.viet ? " · WAV" : " · TTS"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenReader(featuredLecture.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D8] px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFECE6] whitespace-nowrap"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#57534E]" aria-hidden="true" />
                <span>{dict.openParallelReader}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenCodeBlocks(featuredLecture.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D8] px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFECE6] whitespace-nowrap"
              >
                <Code2 className="h-3.5 w-3.5 text-[#57534E]" aria-hidden="true" />
                <span>{dict.openCodeBlocks}</span>
              </button>
            </div>
          </div>

          {/* Right Trilingual Opening Excerpt */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#E4E0D8] bg-[#F3F0EA] p-6 sm:p-8">
            <div>
              <p className="text-xs font-medium text-[#78716C]">
                [00:00] Trilingual Opening · {featuredLecture.baseFilename}
              </p>

              <div className="mt-4 space-y-3.5">
                {featuredPreviewBurm && (
                  <div>
                    <p className="font-mono text-[11px] text-[#78716C]">
                      Burmese (_burm.txt)
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#292524]">
                      {featuredPreviewBurm}
                    </p>
                  </div>
                )}

                <div className="border-t border-[#E4E0D8] pt-3.5">
                  <p className="font-mono text-[11px] text-[#78716C]">
                    English (_eng.txt)
                  </p>
                  <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-[#292524]">
                    {featuredPreviewEng}
                  </p>
                </div>

                <div className="border-t border-[#E4E0D8] pt-3.5">
                  <p className="font-mono text-[11px] text-[#78716C]">
                    Vietnamese (_viet.txt)
                  </p>
                  <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-[#292524]">
                    {featuredPreviewViet}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-[#E4E0D8] pt-4 text-xs text-[#78716C]">
              Key terms:{" "}
              <span className="text-[#292524]">
                {featuredLecture.keyTerms.join(" · ")}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Full Discourse Index */}
      <section className="mt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              {dict.folderIndexTitle}
            </h2>
            <p className="mt-1 text-xs text-[#78716C]">
              {dict.folderIndexSubtitle}
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.searchPlaceholder}
              aria-label="Search discourses"
              className="w-full rounded-lg border border-[#E4E0D8] bg-white py-2 pl-9 pr-3 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E4D3B] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-[#E4E0D8] bg-white">
          <div className="divide-y divide-[#EFECE6]">
            {filteredLectures.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[#78716C]">
                No discourses match “{query}”.
              </div>
            ) : (
              filteredLectures.map((lecture) => {
                const isSelected = lecture.id === selectedLectureId;
                const engKey = `${lecture.id}:eng`;
                const vietKey = `${lecture.id}:viet`;
                const engCached = audioCache[engKey];
                const vietCached = audioCache[vietKey];
                const hasEngWav = Boolean(lecture.hostedAudio.eng);
                const hasVietWav = Boolean(lecture.hostedAudio.viet);

                return (
                  <div
                    key={lecture.id}
                    onClick={() => onSelectLecture(lecture.id)}
                    className={`group flex flex-col gap-4 px-5 py-5 transition-colors duration-150 sm:px-6 lg:flex-row lg:items-center lg:justify-between ${
                      isSelected
                        ? "bg-[#F5F2EB]"
                        : "cursor-pointer hover:bg-[#FAF8F4]"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-5">
                      <span className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#78716C]">
                        {lecture.number}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                            {locale === "vi"
                              ? lecture.titleViet
                              : locale === "my"
                                ? lecture.titleBurm
                                : lecture.titleEng}
                          </h3>
                          <span className="font-serif text-base italic text-[#78716C]">
                            {locale === "vi"
                              ? lecture.titleEng
                              : lecture.titleViet}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C]">
                          <span>
                            {locale === "vi"
                              ? lecture.dateDisplayViet
                              : lecture.dateDisplay}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>MY · EN · VI</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {hasEngWav
                              ? `EN WAV (${formatFileSize(lecture.hostedAudio.eng!.size)})`
                              : "EN TTS"}
                            {" / "}
                            {hasVietWav
                              ? `VI WAV (${formatFileSize(lecture.hostedAudio.viet!.size)})`
                              : "VI TTS"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-2 pl-10 lg:pl-0 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(lecture, "eng")}
                        disabled={generatingKey === engKey}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B] disabled:opacity-50 whitespace-nowrap"
                      >
                        {generatingKey === engKey ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Play className="h-3 w-3 text-[#1E4D3B]" aria-hidden="true" />
                        )}
                        <span>{hasEngWav ? "EN WAV" : "EN TTS"}</span>
                      </button>

                      {engCached?.blob && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              engCached.blob!,
                              engCached.downloadFilename
                            )
                          }
                          aria-label={`Download ${lecture.baseFilename}_eng.wav`}
                          title="Download English WAV"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E4E0D8] bg-white text-[#1E4D3B] hover:bg-[#EFECE6]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onPlayTrack(lecture, "viet")}
                        disabled={generatingKey === vietKey}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B] disabled:opacity-50 whitespace-nowrap"
                      >
                        {generatingKey === vietKey ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Play className="h-3 w-3 text-[#1E4D3B]" aria-hidden="true" />
                        )}
                        <span>{hasVietWav ? "VI WAV" : "VI TTS"}</span>
                      </button>

                      {vietCached?.blob && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              vietCached.blob!,
                              vietCached.downloadFilename
                            )
                          }
                          aria-label={`Download ${lecture.baseFilename}_viet.wav`}
                          title="Download Vietnamese WAV"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E4E0D8] bg-white text-[#1E4D3B] hover:bg-[#EFECE6]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenReader(lecture.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1917] whitespace-nowrap"
                      >
                        {dict.openParallelReader}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenCodeBlocks(lecture.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1917] whitespace-nowrap"
                      >
                        {dict.openCodeBlocks}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
