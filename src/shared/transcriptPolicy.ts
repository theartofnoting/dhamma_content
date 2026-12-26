export const TRANSCRIPT_LANGUAGES = ["burm", "eng", "viet"] as const;
export type TranscriptLanguage = typeof TRANSCRIPT_LANGUAGES[number];

export type ReadingCoverage = "indexed-review";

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
  const declared = independentTranscriptLanguages(declaredLanguages, partial ? 1 : 2);
  if (!languages || !declared || (partial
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

/** Indexed single-language reading must explicitly identify the incomplete coverage
 * and have a valid original multilingual recording covering that reading language. */
export function declaredIndependentTranscriptLanguages(record: TranscriptAuditMetadata): TranscriptLanguage[] | null {
  if (record.transcriptAlignment !== "independent") return null;
  if (record.readingCoverage === undefined) return independentTranscriptLanguages(record.transcriptLanguages);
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
      problems.push("Invalid independent transcript declaration: use two or three distinct supported languages, or an indexed-review single language with valid original recording");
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
