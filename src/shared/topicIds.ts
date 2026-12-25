/**
 * What a talk helps with. `archive.json` → `discourseMeta[].topics` lists these ids, the main one first.
 * Labels live in `src/data/listeningTopics.ts`.
 */
export const LISTENING_TOPIC_IDS = [
  "bat-dau",
  "tho-dau",
  "tam-dinh",
  "chinh-sua",
  "phien-nao",
  "doi-song",
  "dong-luc",
  "vo-nga",
  "luan-hoi",
  "thoat-kho",
  "gioi-thi",
] as const;

export type ListeningTopicId = (typeof LISTENING_TOPIC_IDS)[number];

export function isListeningTopicId(value: unknown): value is ListeningTopicId {
  return LISTENING_TOPIC_IDS.includes(value as ListeningTopicId);
}
