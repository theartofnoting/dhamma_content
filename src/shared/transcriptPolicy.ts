export const TRANSCRIPT_LANGUAGES = ["burm", "eng", "viet"] as const;
export type TranscriptLanguage = typeof TRANSCRIPT_LANGUAGES[number];

export interface OriginalRecording {
  url: string;
  languages: TranscriptLanguage[];
}

/** A mixed recording is not a language-specific track and cannot imply alignment. */
export function parseOriginalRecording(raw: unknown, alignment: unknown, declaredLanguages: unknown): OriginalRecording | null {
  if (!raw || typeof raw !== "object" || alignment !== "independent") return null;
  const {url, languages: rawLanguages} = raw as Record<string, unknown>;
  const languages = independentTranscriptLanguages(rawLanguages);
  const declared = independentTranscriptLanguages(declaredLanguages);
  if (!languages || !declared || languages.length !== declared.length ||
      languages.some(lang => !declared.includes(lang))) return null;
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
  externalAudioUrls?: Partial<Record<TranscriptLanguage, string>>;
}

/** Independently spoken language streams must explicitly declare two or three distinct
 * languages. This is not a relaxation of per-file hygiene or of legacy aligned groups. */
export function independentTranscriptLanguages(raw: unknown): TranscriptLanguage[] | null {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 3) return null;
  if (!raw.every((lang): lang is TranscriptLanguage =>
    TRANSCRIPT_LANGUAGES.includes(lang as TranscriptLanguage))) return null;
  if (new Set(raw).size !== raw.length) return null;
  return [...raw];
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
  if (record?.transcriptAlignment !== undefined) {
    const declared = record.transcriptAlignment === "independent"
      ? independentTranscriptLanguages(record.transcriptLanguages)
      : null;
    if (!declared) {
      problems.push("Invalid independent transcript declaration: use two or three distinct supported languages");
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
