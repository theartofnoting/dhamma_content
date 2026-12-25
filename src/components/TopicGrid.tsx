import { Pause, Play } from "lucide-react";
import type { DISCOURSES_COPY } from "../data/discoursesCopy";
import type { SiteLocale } from "../data/i18n";
import {
  LISTENING_TOPICS,
  TOPIC_GROUPS,
  type ListeningTopic,
} from "../data/listeningTopics";

interface TopicActions {
  locale: SiteLocale;
  copy: (typeof DISCOURSES_COPY)["vi"];
  countOf: (topic: ListeningTopic) => number;
  isTopicPlaying: (topic: ListeningTopic) => boolean;
  onPlayTopic: (topic: ListeningTopic) => void;
  onOpenTopic: (topic: ListeningTopic) => void;
}

/** What a visitor needs right now: play it at once, or open it to see its talks. */
export function TopicGrid({
  locale,
  copy,
  countOf,
  isTopicPlaying,
  onPlayTopic,
  onOpenTopic,
}: TopicActions) {
  return (
    <div className="mt-8 grid gap-x-9 gap-y-7 md:grid-cols-3">
      {TOPIC_GROUPS.map((group) => (
        <section key={group.id}>
          <h2 className="border-b border-[var(--border-strong)] pb-2 font-serif text-xl font-medium text-[var(--text-primary)]">
            {group.label[locale]}
          </h2>
          <ul className="divide-y divide-[var(--border-subtle)]">
            {LISTENING_TOPICS.filter(
              (topic) => topic.group === group.id && countOf(topic) > 0
            ).map((topic) => {
              const isPlaying = isTopicPlaying(topic);
              const Icon = isPlaying ? Pause : Play;
              return (
                <li key={topic.id} className="flex items-center gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onPlayTopic(topic)}
                    aria-label={`${isPlaying ? copy.pauseAll : copy.playTopic}: ${topic.label[locale]}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--on-accent)]"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTopic(topic)}
                    className="group min-h-[44px] min-w-0 flex-1 text-left"
                  >
                    <span className="block text-base font-medium leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                      {topic.label[locale]}
                    </span>
                    <span className="block text-[13px] text-[var(--text-muted)]">
                      {copy.talks(countOf(topic))} · {topic.about[locale]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Topics that match what is being typed, above the talks that match it. */
export function TopicSuggestions({
  locale,
  copy,
  topics,
  countOf,
  isTopicPlaying,
  onPlayTopic,
  onOpenTopic,
}: TopicActions & { topics: ListeningTopic[] }) {
  if (topics.length === 0) return null;
  return (
    <ul className="mt-3 space-y-2">
      {topics.map((t) => {
        const isPlaying = isTopicPlaying(t);
        const Icon = isPlaying ? Pause : Play;
        return (
          <li
            key={t.id}
            className="flex items-center gap-3 rounded-xl bg-[var(--accent-soft)] px-3.5 py-2.5"
          >
            <button
              type="button"
              onClick={() => onPlayTopic(t)}
              aria-label={`${isPlaying ? copy.pauseAll : copy.playTopic}: ${t.label[locale]}`}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onOpenTopic(t)}
              className="group min-h-[44px] min-w-0 flex-1 text-left"
            >
              <span className="block font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                {t.label[locale]}
              </span>
              <span className="block text-[13px] text-[var(--text-muted)]">
                {copy.topicMatch} ·{" "}
                {copy.talks(countOf(t))}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
