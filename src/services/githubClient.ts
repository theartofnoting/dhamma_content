import {
  EDITORIAL_METADATA,
  parseDateRaw,
  parseTranscriptSegments,
  type DiscoveredSeriesItem,
  type LoadedLecture,
} from "../data/lectures";

export interface GitHubSeriesResponse {
  repo: string;
  seriesPath: string;
  sttPath: string;
  source: "github-live" | "fallback-manifest";
  items: DiscoveredSeriesItem[];
}

async function fetchSttFileText(
  filename: string | undefined,
  forceRefresh: boolean
): Promise<string> {
  if (!filename) return "";
  const qs = new URLSearchParams({ file: filename });
  if (forceRefresh) qs.set("refresh", "1");
  const res = await fetch(`/api/github/text?${qs.toString()}`);
  if (!res.ok) return "";
  return (await res.text()).trim();
}

export async function loadGitHubDiscourses(forceRefresh = false): Promise<{
  source: "github-live" | "fallback-manifest";
  repo: string;
  seriesPath: string;
  lectures: LoadedLecture[];
}> {
  const qs = forceRefresh ? "?refresh=1" : "";
  const seriesRes = await fetch(`/api/github/series${qs}`);
  if (!seriesRes.ok) {
    throw new Error(
      `Unable to load discourse catalog from GitHub (HTTP ${seriesRes.status}).`
    );
  }
  const payload = (await seriesRes.json()) as GitHubSeriesResponse;

  const lectures: LoadedLecture[] = await Promise.all(
    payload.items.map(async (item) => {
      const [burmText, engText, vietText] = await Promise.all([
        fetchSttFileText(item.sttFiles.burm, forceRefresh),
        fetchSttFileText(item.sttFiles.eng, forceRefresh),
        fetchSttFileText(item.sttFiles.viet, forceRefresh),
      ]);

      const known = EDITORIAL_METADATA[item.number];
      const parsedDate = parseDateRaw(item.dateRaw);
      const parsedBurm = parseTranscriptSegments(burmText);
      const parsedEng = parseTranscriptSegments(engText);
      const parsedViet = parseTranscriptSegments(vietText);

      const firstEngBody = parsedEng.segments[0]?.text ?? "";
      const firstVietBody = parsedViet.segments[0]?.text ?? "";

      return {
        id: item.id,
        number: item.number,
        baseFilename: item.baseFilename,
        dateDisplay: known?.dateDisplay ?? parsedDate.eng,
        dateDisplayViet: known?.dateDisplayViet ?? parsedDate.viet,
        titleBurm:
          known?.titleBurm ??
          parsedBurm.headerTitle ??
          `(${item.number}) ${item.baseFilename}`,
        titleEng:
          known?.titleEng ??
          parsedEng.headerTitle ??
          `Discourse ${item.number}`,
        titleViet:
          known?.titleViet ??
          parsedViet.headerTitle ??
          `Pháp thoại số ${item.number}`,
        summaryEng:
          known?.summaryEng ??
          (firstEngBody
            ? `${firstEngBody.slice(0, 175).trim()}...`
            : "English transcript loaded from GitHub STT folder."),
        summaryViet:
          known?.summaryViet ??
          (firstVietBody
            ? `${firstVietBody.slice(0, 175).trim()}...`
            : "Bản dịch tiếng Việt từ thư mục STT trên GitHub."),
        keyTerms: known?.keyTerms ?? ["Ovāda Kathā"],
        burmText,
        engText,
        vietText,
        hostedAudio: item.hostedAudio,
        docxUrl: item.docxUrl,
      };
    })
  );

  return {
    source: payload.source,
    repo: payload.repo,
    seriesPath: payload.seriesPath,
    lectures,
  };
}
