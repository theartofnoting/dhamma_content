export const TRANSCRIPT_LANGUAGES = ["burm", "eng", "viet"] as const;
export type TranscriptLanguage = typeof TRANSCRIPT_LANGUAGES[number];

export type ReadingCoverage = "indexed-review" | "indexed-review-text-only" | "original-audio-only";

export interface OriginalRecording {
  url: string;
  languages: TranscriptLanguage[];
}

/** A mixed recording is not a language-specific track and cannot imply alignment. */
export function parseOriginalRecording(raw: unknown, alignment: unknown, declaredLanguages: unknown, readingCoverage?: unknown): OriginalRecording | null {
  if (!raw || typeof raw !== "object" || alignment !== "independent") return null;
  const {url, languages: rawLanguages} = raw as Record<string, unknown>;
  const languages = independentTranscriptLanguages(rawLanguages);
  const partial = readingCoverage === "indexed-review";
  const audioOnly = readingCoverage === "original-audio-only";
  const declared = audioOnly && Array.isArray(declaredLanguages) && declaredLanguages.length === 0
    ? [] : independentTranscriptLanguages(declaredLanguages, partial ? 1 : 2);
  if (!languages || !declared || (audioOnly
    ? declared.length !== 0
    : partial
      ? declared.length !== 1 || !languages.includes(declared[0])
      : readingCoverage !== undefined || languages.length !== declared.length || languages.some(lang => !declared.includes(lang))
  )) return null;
  if (typeof url !== "string" || url.length > 1000 || !/^https:\/\/[^\s]+$/i.test(url) || /[\\\x00-\x1f\x7f]/.test(url)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return null;
  } catch { return null; }
  return {url, languages};
}

export interface TranscriptAuditMetadata {
  transcriptLanguages?: unknown;
  transcriptAlignment?: unknown;
  originalRecording?: unknown;
  readingCoverage?: unknown;
  externalAudioUrls?: Partial<Record<TranscriptLanguage, string>>;
}

/** Independently spoken language streams must explicitly declare two or three distinct
 * languages. This is not a relaxation of per-file hygiene or of legacy aligned groups. */
export function independentTranscriptLanguages(raw: unknown, minimum: 1 | 2 = 2): TranscriptLanguage[] | null {
  if (!Array.isArray(raw) || raw.length < minimum || raw.length > 3) return null;
  if (!raw.every((lang): lang is TranscriptLanguage =>
    TRANSCRIPT_LANGUAGES.includes(lang as TranscriptLanguage))) return null;
  if (new Set(raw).size !== raw.length) return null;
  return [...raw];
}

function hasNoExternalAudio(record: TranscriptAuditMetadata): boolean {
  const external = record.externalAudioUrls;
  return external === undefined || (typeof external === "object" && external !== null &&
    !Array.isArray(external) && Object.keys(external).length === 0);
}

/** Audio-only original is an explicitly mixed recording, not a language track or transcript. */
export function isOriginalAudioOnly(record: TranscriptAuditMetadata): boolean {
  return record.readingCoverage === "original-audio-only" &&
    record.transcriptAlignment === "independent" &&
    Array.isArray(record.transcriptLanguages) && record.transcriptLanguages.length === 0 &&
    hasNoExternalAudio(record) &&
    Boolean(parseOriginalRecording(record.originalRecording, record.transcriptAlignment,
      record.transcriptLanguages, record.readingCoverage));
}

/** Explicit text-only indexed reading never authorizes a recording URL. */
export function isIndexedTextOnlyReading(record: TranscriptAuditMetadata): boolean {
  return record.readingCoverage === "indexed-review-text-only" &&
    record.transcriptAlignment === "independent" &&
    independentTranscriptLanguages(record.transcriptLanguages, 1)?.length === 1 &&
    record.originalRecording === undefined &&
    hasNoExternalAudio(record);
}

/** Indexed single-language reading must explicitly identify incomplete coverage.
 * Recorded and text-only review are distinct publication contracts. */
export function declaredIndependentTranscriptLanguages(record: TranscriptAuditMetadata): TranscriptLanguage[] | null {
  if (record.transcriptAlignment !== "independent") return null;
  if (record.readingCoverage === undefined) return independentTranscriptLanguages(record.transcriptLanguages);
  if (record.readingCoverage === "indexed-review-text-only")
    return isIndexedTextOnlyReading(record) ? independentTranscriptLanguages(record.transcriptLanguages, 1) : null;
  if (record.readingCoverage === "original-audio-only")
    return isOriginalAudioOnly(record) ? [] : null;
  if (record.readingCoverage !== "indexed-review") return null;
  const recording = parseOriginalRecording(record.originalRecording, record.transcriptAlignment, record.transcriptLanguages, record.readingCoverage);
  if (!recording || Object.values(record.externalAudioUrls ?? {}).includes(recording.url)) return null;
  return independentTranscriptLanguages(record.transcriptLanguages, 1);
}

export function resolveTranscriptAuditPolicy(
  record: TranscriptAuditMetadata | undefined,
  present: TranscriptLanguage[],
): {
  required: TranscriptLanguage[];
  alignAcrossLanguages: boolean;
  singleLanguageRecording: boolean;
  problems: string[];
} {
  const problems: string[] = [];
  if (record && (record.transcriptAlignment !== undefined || record.readingCoverage !== undefined)) {
    const declared = declaredIndependentTranscriptLanguages(record);
    if (!declared) {
      problems.push("Invalid independent transcript declaration: use two or three distinct supported languages, or an explicit indexed single language (with a valid original recording or text-only without any audio)");
    } else {
      const missing = declared.filter((lang) => !present.includes(lang));
      const extra = present.filter((lang) => !declared.includes(lang));
      if (missing.length) problems.push(`Transcript group missing declared language(s) [${missing.join(", ")}]`);
      if (extra.length) problems.push(`Transcript group has undeclared language(s) [${extra.join(", ")}]`);
      return {
        required: declared,
        alignAcrossLanguages: false,
        singleLanguageRecording: false,
        problems,
      };
    }
  }
  const declared = Array.isArray(record?.transcriptLanguages) ? record.transcriptLanguages : [];
  const only = declared.length === 1 ? declared[0] as TranscriptLanguage : undefined;
  const singleLanguageRecording = Boolean(
    only && TRANSCRIPT_LANGUAGES.includes(only) &&
    present.length === 1 && present[0] === only &&
    record?.externalAudioUrls?.[only]?.startsWith("https://") &&
    Object.keys(record?.externalAudioUrls ?? {}).length === 1
  );
  const required = singleLanguageRecording && only ? [only] : [...TRANSCRIPT_LANGUAGES];
  const missing = required.filter((lang) => !present.includes(lang));
  if (missing.length) problems.push(`Transcript group missing language(s) [${missing.join(", ")}]`);
  return { required, alignAcrossLanguages: !singleLanguageRecording, singleLanguageRecording, problems };
}
