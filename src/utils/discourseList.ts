import type {
  DiscourseRecord,
  LanguageKey,
  LoadedTranscripts,
} from "../data/lectures";
import type { ListeningTopic } from "../data/listeningTopics";
import type { ListeningTopicId } from "../shared/topicIds";
import { pickPlayableLanguage } from "./audioQueue";
import {
  createTextMatcher,
  findTextMatch,
  foldSearchText,
  hasDiacritics,
} from "./searchText";

/**
 * Order inside one topic: talks that can be heard in the visitor's language, then talks mainly about
 * the topic, then the incoming order.
 */
export function sortForTopic(
  records: DiscourseRecord[],
  topic: ListeningTopicId,
  lang: LanguageKey
): DiscourseRecord[] {
  const rank = (d: DiscourseRecord) =>
    (d.audioFiles[lang] ? 0 : 2) + (d.topics?.[0] === topic ? 0 : 1);
  return [...records].sort((a, b) => rank(a) - rank(b));
}

function titlesOf(
  record: DiscourseRecord,
  tr: LoadedTranscripts | undefined
): Array<string | undefined> {
  return [
    record.number,
    record.slugTitle,
    record.customTitle?.vi,
    record.customTitle?.en,
    record.customTitle?.my,
    tr?.titles.viet,
    tr?.titles.eng,
    tr?.titles.burm,
  ];
}

/** The searched phrase in the title first, then in the summary, then in the talk, then scattered words. */
export function rankByMatch(
  records: DiscourseRecord[],
  query: string,
  transcripts: Record<string, LoadedTranscripts>
): DiscourseRecord[] {
  if (!query.trim()) return records;
  const matches = createTextMatcher(query);
  const rank = new Map<string, number>();
  for (const record of records) {
    const titles = titlesOf(record, transcripts[record.id])
      .filter(Boolean)
      .join(" ");
    const summary = Object.values(record.summary ?? {}).join(" ");
    const inTalk = Object.values(transcripts[record.id]?.raw ?? {}).some(matches);
    rank.set(
      record.id,
      matches(titles) ? 0 : matches(summary) ? 1 : inTalk ? 2 : 3
    );
  }
  return [...records].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
}

/** Topics a visitor probably means while typing, so one press can start the right talks. */
export function matchTopics(
  topics: ListeningTopic[],
  query: string
): ListeningTopic[] {
  const normalize = hasDiacritics(query)
    ? (text: string) => text.normalize("NFC").toLowerCase()
    : foldSearchText;
  const typed = normalize(query.trim());
  if (typed.length < 2) return [];
  return topics.filter((topic) =>
    [...Object.values(topic.label), ...topic.aliases].some((name) => {
      const text = normalize(name);
      return text.startsWith(typed) || ` ${typed} `.includes(` ${text} `);
    })
  );
}

/** The language a press on "play" uses: exactly the chosen one, or the closest when none is chosen. */
export function pickRowLanguage(
  record: DiscourseRecord,
  chosenLang: LanguageKey | null,
  localeLang: LanguageKey
): LanguageKey | null {
  if (chosenLang) return record.audioFiles[chosenLang] ? chosenLang : null;
  return pickPlayableLanguage(record, localeLang);
}

/** Where "play all" starts: the visitor's language if any talk has it. */
export function pickPlayAllStart(
  records: DiscourseRecord[],
  chosenLang: LanguageKey | null,
  localeLang: LanguageKey
): { record: DiscourseRecord; lang: LanguageKey } | null {
  const wanted = chosenLang ?? localeLang;
  const inWanted = records.find((r) => r.audioFiles[wanted]);
  if (inWanted) return { record: inWanted, lang: wanted };
  for (const record of records) {
    const lang = pickRowLanguage(record, chosenLang, localeLang);
    if (lang) return { record, lang };
  }
  return null;
}

export interface TextExcerpt {
  before: string;
  match: string;
  after: string;
}

const EXCERPT_BEFORE = 50;
const EXCERPT_AFTER = 110;

/** The passage where the searched words occur, in the visitor's own language when possible. */
export function findExcerpt(
  tr: LoadedTranscripts | undefined,
  query: string,
  langs: LanguageKey[]
): TextExcerpt | null {
  if (!tr || !query.trim()) return null;
  const matches = createTextMatcher(query);
  for (const lang of langs) {
    if (!tr.raw[lang] || !matches(tr.raw[lang]!)) continue;
    for (const row of tr.rows) {
      const text = row[lang]?.text
        .replace(/^\[P\d+\]\s*/, "")
        .normalize("NFC");
      const range = text && findTextMatch(text, query);
      if (!text || !range) continue;
      let from = Math.max(0, range.start - EXCERPT_BEFORE);
      const nextWord = from > 0 ? text.indexOf(" ", from) : -1;
      if (nextWord >= 0 && nextWord < range.start) from = nextWord + 1;
      let to = Math.min(text.length, range.end + EXCERPT_AFTER);
      const lastWord = to < text.length ? text.lastIndexOf(" ", to) : -1;
      if (lastWord > range.end) to = lastWord;
      return {
        before: `${from > 0 ? "… " : ""}${text.slice(from, range.start)}`,
        match: text.slice(range.start, range.end),
        after: `${text.slice(range.end, to)}${to < text.length ? " …" : ""}`,
      };
    }
  }
  return null;
}
