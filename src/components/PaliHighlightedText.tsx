import { BookOpen, Check, Sparkles, Volume2, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import type { SiteLocale } from "../data/i18n";
import {
  PALI_CATEGORY_LABELS,
  pickPaliText,
  tokenizeTextWithPali,
  type PaliTerm,
} from "../data/paliGlossary";
import { stopPaliPronunciation } from "../utils/paliSpeech";
import { PaliPronunciationBar } from "./PaliPronunciationBar";

interface PaliHighlightedTextProps {
  text: string;
  enabled: boolean;
  masteredIds?: Set<string>;
  onSelectTerm: (term: PaliTerm) => void;
}

/**
 * Renders paragraph prose with quiet, scholarly dotted underlines on recognized Pāli terms.
 * Unmastered terms carry the warm accent underline; mastered terms soften into muted ink.
 */
export function PaliHighlightedText({
  text,
  enabled,
  masteredIds,
  onSelectTerm,
}: PaliHighlightedTextProps) {
  const segments = useMemo(
    () => (enabled ? tokenizeTextWithPali(text) : null),
    [enabled, text]
  );

  if (!enabled || !segments) {
    return <>{text}</>;
  }

  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.type === "text") {
          return <span key={idx}>{seg.value}</span>;
        }
        const isMastered = masteredIds?.has(seg.term.id) ?? false;
        return (
          <button
            key={`${seg.term.id}-${idx}`}
            type="button"
            onClick={() => onSelectTerm(seg.term)}
            title={`${seg.term.pali} (${seg.term.burmese})`}
            className={`inline cursor-pointer rounded-[3px] px-[1px] text-left font-inherit underline decoration-dotted decoration-[1.5px] underline-offset-[4px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
              isMastered
                ? "decoration-[var(--text-muted)]/50 hover:bg-[var(--bg-surface)]"
                : "decoration-[var(--accent)]/70 hover:bg-[var(--accent-soft)]/70 hover:text-[var(--text-primary)]"
            }`}
          >
            {seg.value}
          </button>
        );
      })}
    </>
  );
}

interface PaliTermQuickModalProps {
  term: PaliTerm;
  locale: SiteLocale;
  isMastered: boolean;
  onToggleMastered: (termId: string) => void;
  onOpenStudy: (initialTab: "flashcard" | "quiz") => void;
  onClose: () => void;
}

export function PaliTermQuickModal({
  term,
  locale,
  isMastered,
  onToggleMastered,
  onOpenStudy,
  onClose,
}: PaliTermQuickModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      stopPaliPronunciation();
    };
  }, [onClose]);

  const labels =
    locale === "vi"
      ? {
          pronunciation: "Cách đọc",
          meaning: "Ý nghĩa",
          practice: "Ứng dụng khi hành thiền",
          markMastered: "Đánh dấu đã thuộc",
          mastered: "Đã thuộc từ này",
          studyFlashcard: "Ôn Flashcard",
          studyQuiz: "Trắc nghiệm nhanh",
          close: "Đóng",
        }
      : locale === "my"
        ? {
            pronunciation: "အသံထွက်",
            meaning: "အဓိပ္ပာယ်",
            practice: "ရှုမှတ်ရာတွင် လက်တွေ့အသုံးချပုံ",
            markMastered: "မှတ်မိပြီးဟု မှတ်ရန်",
            mastered: "မှတ်မိပြီး",
            studyFlashcard: "Flashcard လေ့ကျင့်ရန်",
            studyQuiz: "အမြန်မေးခွန်းဖြေရန်",
            close: "ပိတ်ရန်",
          }
        : {
            pronunciation: "Pronunciation",
            meaning: "Meaning",
            practice: "In Meditation Practice",
            markMastered: "Mark as learned",
            mastered: "Learned",
            studyFlashcard: "Practice Flashcards",
            studyQuiz: "Quick Quiz",
            close: "Close",
          };

  const categoryLabel = pickPaliText(PALI_CATEGORY_LABELS[term.category], locale);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pali-quick-term-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--accent)]">
              Pāli · {categoryLabel}
            </p>
            <h2
              id="pali-quick-term-title"
              className="mt-1 font-serif text-2xl font-medium text-[var(--text-primary)]"
            >
              {term.pali}
            </h2>
            <p
              lang="my"
              className="mt-0.5 text-base text-[var(--text-secondary)]"
            >
              {term.burmese}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-4">
          <div>
            <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{labels.pronunciation}</span>
            </p>
            <PaliPronunciationBar
              term={term}
              locale={locale}
              languages={["pali", "burm", "eng", "viet"]}
              variant="cards"
            />
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {labels.meaning}
            </p>
            <p className="mt-1 text-[15px] leading-relaxed text-[var(--text-primary)]">
              {pickPaliText(term.meaning, locale)}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {labels.practice}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
              {pickPaliText(term.practiceNote, locale)}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={() => onToggleMastered(term.id)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              isMastered
                ? "border-[var(--accent-fill)] bg-[var(--accent-fill)] text-[var(--on-accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isMastered ? labels.mastered : labels.markMastered}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenStudy("flashcard")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{labels.studyFlashcard}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenStudy("quiz")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-3 py-1.5 text-xs font-medium text-[var(--on-accent)] transition-opacity hover:opacity-95 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{labels.studyQuiz}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
