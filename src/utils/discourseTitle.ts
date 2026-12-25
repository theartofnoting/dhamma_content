import type { SiteLocale } from "../data/i18n";
import type { DiscourseRecord, LoadedTranscripts } from "../data/lectures";
import { isDatedTeacherNumber } from "../shared/catalog";

/** A talk's title in the site language, with a second-language title where one is shown. */
export function getDiscourseDisplayTitle(
  discourse: DiscourseRecord,
  transcripts: LoadedTranscripts | undefined,
  locale: SiteLocale
): { primary: string; secondary: string } {
  const titleViet = discourse.customTitle?.vi || transcripts?.titles.viet;
  const titleEng = discourse.customTitle?.en || transcripts?.titles.eng;
  const titleBurm = discourse.customTitle?.my || transcripts?.titles.burm;

  const fallback =
    discourse.number && !isDatedTeacherNumber(discourse.number)
      ? `${discourse.number}. ${discourse.slugTitle}`
      : discourse.slugTitle;

  if (locale === "vi") {
    return {
      primary: titleViet || titleEng || titleBurm || fallback,
      secondary:
        titleEng && titleEng !== titleViet ? titleEng : titleBurm || "",
    };
  }
  if (locale === "my") {
    return {
      primary: titleBurm || titleEng || titleViet || fallback,
      secondary: titleEng || titleViet || "",
    };
  }
  return {
    primary: titleEng || titleViet || titleBurm || fallback,
    secondary:
      titleViet && titleViet !== titleEng ? titleViet : titleBurm || "",
  };
}
