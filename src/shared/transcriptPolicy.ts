export const TRANSCRIPT_LANGUAGES = ["burm", "eng", "viet"] as const;
export type TranscriptLanguage = typeof TRANSCRIPT_LANGUAGES[number];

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
