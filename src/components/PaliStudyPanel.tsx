import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SiteLocale } from "../data/i18n";
import {
  PALI_CATEGORY_LABELS,
  PALI_GLOSSARY,
  pickPaliText,
  type PaliCategory,
  type PaliTerm,
} from "../data/paliGlossary";
import { stopPaliPronunciation } from "../utils/paliSpeech";
import { PaliPronunciationBar } from "./PaliPronunciationBar";

export type PaliStudyTab = "glossary" | "flashcard" | "quiz";
type PaliStudyScope = "context" | "all" | "review";

interface PaliStudyPanelProps {
  locale: SiteLocale;
  mode: "modal" | "embedded";
  scopedTerms?: PaliTerm[];
  contextTitle?: string;
  initialTab?: PaliStudyTab;
  masteredIds: Set<string>;
  onToggleMastered: (termId: string) => void;
  onClose?: () => void;
}

interface QuizQuestion {
  term: PaliTerm;
  direction: "pali-to-meaning" | "meaning-to-pali";
  options: PaliTerm[];
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizQuestions(
  pool: PaliTerm[],
  allTerms: PaliTerm[]
): QuizQuestion[] {
  const ordered = shuffleArray(pool).slice(0, Math.min(pool.length, 10));
  return ordered.map((term, idx) => {
    const sameCategory = allTerms.filter(
      (t) => t.id !== term.id && t.category === term.category
    );
    const otherCategory = allTerms.filter(
      (t) => t.id !== term.id && t.category !== term.category
    );
    const distractors = [
      ...shuffleArray(sameCategory),
      ...shuffleArray(otherCategory),
    ].slice(0, 3);

    return {
      term,
      direction: idx % 2 === 0 ? "pali-to-meaning" : "meaning-to-pali",
      options: shuffleArray([term, ...distractors]),
    };
  });
}

const CATEGORIES: Array<PaliCategory | "all"> = [
  "all",
  "foundation",
  "insight",
  "virtue",
  "mind",
  "path",
];

export function PaliStudyPanel({
  locale,
  mode,
  scopedTerms,
  contextTitle,
  initialTab = "flashcard",
  masteredIds,
  onToggleMastered,
  onClose,
}: PaliStudyPanelProps) {
  const hasContext = Boolean(scopedTerms && scopedTerms.length > 0);
  const [activeTab, setActiveTab] = useState<PaliStudyTab>(initialTab);
  const [scope, setScope] = useState<PaliStudyScope>(
    hasContext ? "context" : "all"
  );
  const [selectedCategory, setSelectedCategory] = useState<
    PaliCategory | "all"
  >("all");
  const [deckOrder, setDeckOrder] = useState<string[] | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Quiz state
  const [quizSeed, setQuizSeed] = useState(0);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const labels = useMemo(
    () =>
      locale === "vi"
        ? {
            heading: "Từ vựng Pāli · Ôn tập",
            subtitle:
              "Ghi nhớ thuật ngữ Pāli trong Pháp thoại và Sổ tay thực hành qua từ điển, flashcard lật thẻ và trắc nghiệm nhanh.",
            scopeContext: "Trong bài này",
            scopeAll: "Toàn bộ thư viện",
            scopeReview: "Cần ôn tập",
            tabGlossary: "Từ điển",
            tabFlashcard: "Flashcard",
            tabQuiz: "Trắc nghiệm",
            masteredCount: "Đã thuộc",
            allCategories: "Mọi nhóm",
            tapToFlip: "Chạm thẻ hoặc nhấn Space để xem nghĩa",
            tapToFront: "Chạm để lật lại mặt trước",
            pronunciation: "Cách đọc",
            practiceHint: "Ứng dụng hành thiền",
            reviewAgain: "Cần ôn thêm",
            markMastered: "Đã thuộc",
            shuffle: "Xáo trộn",
            prev: "Trước",
            next: "Tiếp",
            emptyReview:
              "Bạn đã đánh dấu thuộc tất cả các từ Pāli trong mục này. Chuyển sang 'Toàn bộ thư viện' để ôn lại bất kỳ lúc nào.",
            quizPromptPali: "Thuật ngữ Pāli sau đây mang ý nghĩa nào?",
            quizPromptMeaning: "Khái niệm sau tương ứng với thuật ngữ Pāli nào?",
            quizCorrect: "Chính xác",
            quizIncorrect: "Chưa đúng — Đáp án đúng là",
            quizNext: "Câu tiếp theo",
            quizFinish: "Xem kết quả",
            quizSummaryTitle: "Hoàn thành bài ôn tập",
            quizScoreLabel: "Kết quả đúng",
            quizRetry: "Làm bài mới",
            close: "Đóng",
          }
        : locale === "my"
          ? {
              heading: "ပါဠိဝေါဟာရ လေ့လာရန်",
              subtitle:
                "တရားတော်များနှင့် ရှုမှတ်နည်းလမ်းညွှန်များတွင် ပါဝင်သော ပါဠိဝေါဟာရများကို Flashcard နှင့် မေးခွန်းများဖြင့် လေ့ကျင့်မှတ်သားပါ။",
              scopeContext: "ဤတရားတော်မှ",
              scopeAll: "အားလုံး",
              scopeReview: "ပြန်နွှေးရန်",
              tabGlossary: "အဘိဓာန်",
              tabFlashcard: "Flashcard",
              tabQuiz: "အမြန်မေးခွန်း",
              masteredCount: "မှတ်မိပြီး",
              allCategories: "အမျိုးအစားအားလုံး",
              tapToFlip: "အဓိပ္ပာယ်ကြည့်ရန် ကတ်ကိုနှိပ်ပါ (သို့) Space နှိပ်ပါ",
              tapToFront: "ရှေ့မျက်နှာသို့ ပြန်လှန်ရန်",
              pronunciation: "အသံထွက်",
              practiceHint: "လက်တွေ့ရှုမှတ်ရာတွင်",
              reviewAgain: "ထပ်နွှေးမည်",
              markMastered: "မှတ်မိပြီး",
              shuffle: "ရောမွှေရန်",
              prev: "ယခင်",
              next: "နောက်",
              emptyReview:
                "ဤကဏ္ဍရှိ ပါဠိဝေါဟာရအားလုံးကို မှတ်မိပြီးဟု မှတ်သားထားပါသည်။",
              quizPromptPali: "အောက်ပါ ပါဠိဝေါဟာရ၏ အဓိပ္ပာယ်မှာ အဘယ်နည်း?",
              quizPromptMeaning:
                "အောက်ပါ အဓိပ္ပာယ်နှင့် ကိုက်ညီသော ပါဠိဝေါဟာရကို ရွေးပါ။",
              quizCorrect: "မှန်ကန်ပါသည်",
              quizIncorrect: "မမှန်သေးပါ — အဖြေမှန်မှာ",
              quizNext: "နောက်မေးခွန်း",
              quizFinish: "ရလဒ်ကြည့်ရန်",
              quizSummaryTitle: "လေ့ကျင့်မှု ပြီးဆုံးပါပြီ",
              quizScoreLabel: "မှန်ကန်မှု",
              quizRetry: "အသစ်ပြန်ဖြေရန်",
              close: "ပိတ်ရန်",
            }
          : {
              heading: "Pāli Study · Flashcards & Quiz",
              subtitle:
                "Memorize core Theravāda Pāli terms from discourses and practice guides through glossary lookup, flip flashcards, and active-recall quizzes.",
              scopeContext: "This talk",
              scopeAll: "All terms",
              scopeReview: "Need review",
              tabGlossary: "Glossary",
              tabFlashcard: "Flashcards",
              tabQuiz: "Quick Quiz",
              masteredCount: "Learned",
              allCategories: "All topics",
              tapToFlip: "Click card or press Space to reveal meaning",
              tapToFront: "Click to return to front",
              pronunciation: "Pronunciation",
              practiceHint: "Practice note",
              reviewAgain: "Review again",
              markMastered: "Learned",
              shuffle: "Shuffle",
              prev: "Previous",
              next: "Next",
              emptyReview:
                "You have marked every Pāli term in this scope as learned. Switch to 'All terms' to review anytime.",
              quizPromptPali: "What does this Pāli term mean?",
              quizPromptMeaning: "Which Pāli term matches this meaning?",
              quizCorrect: "Correct",
              quizIncorrect: "Not quite — Correct answer",
              quizNext: "Next question",
              quizFinish: "See results",
              quizSummaryTitle: "Review complete",
              quizScoreLabel: "Score",
              quizRetry: "New quiz",
              close: "Close",
            },
    [locale]
  );

  const reviewCount = useMemo(() => {
    const base = hasContext && scopedTerms ? scopedTerms : PALI_GLOSSARY;
    return base.filter((t) => !masteredIds.has(t.id)).length;
  }, [hasContext, masteredIds, scopedTerms]);

  const activePool = useMemo(() => {
    let base: PaliTerm[];
    if (scope === "context" && hasContext && scopedTerms) {
      base = scopedTerms;
    } else if (scope === "review") {
      const source = hasContext && scopedTerms ? scopedTerms : PALI_GLOSSARY;
      base = source.filter((t) => !masteredIds.has(t.id));
    } else {
      base = PALI_GLOSSARY;
    }

    if (selectedCategory !== "all") {
      base = base.filter((t) => t.category === selectedCategory);
    }
    return base;
  }, [hasContext, masteredIds, scope, scopedTerms, selectedCategory]);

  const orderedDeck = useMemo(() => {
    if (!deckOrder) return activePool;
    const map = new Map(activePool.map((t) => [t.id, t]));
    const ordered: PaliTerm[] = [];
    for (const id of deckOrder) {
      const found = map.get(id);
      if (found) {
        ordered.push(found);
        map.delete(id);
      }
    }
    for (const remaining of map.values()) {
      ordered.push(remaining);
    }
    return ordered;
  }, [activePool, deckOrder]);

  const safeCardIndex =
    orderedDeck.length > 0 ? Math.min(cardIndex, orderedDeck.length - 1) : 0;
  const currentCard = orderedDeck[safeCardIndex] ?? null;

  const quizQuestions = useMemo(
    () => buildQuizQuestions(activePool, PALI_GLOSSARY),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePool, quizSeed]
  );

  const resetQuiz = useCallback(() => {
    setQuizSeed((s) => s + 1);
    setQuizIndex(0);
    setSelectedOptionId(null);
    setCorrectCount(0);
    setQuizFinished(false);
  }, []);

  const handleScopeChange = (nextScope: PaliStudyScope) => {
    stopPaliPronunciation();
    setScope(nextScope);
    setDeckOrder(null);
    setCardIndex(0);
    setIsFlipped(false);
    setQuizIndex(0);
    setSelectedOptionId(null);
    setCorrectCount(0);
    setQuizFinished(false);
  };

  const handleCategoryChange = (nextCat: PaliCategory | "all") => {
    stopPaliPronunciation();
    setSelectedCategory(nextCat);
    setDeckOrder(null);
    setCardIndex(0);
    setIsFlipped(false);
    setQuizIndex(0);
    setSelectedOptionId(null);
    setCorrectCount(0);
    setQuizFinished(false);
  };

  const handlePrevCard = useCallback(() => {
    if (orderedDeck.length <= 1) return;
    stopPaliPronunciation();
    setIsFlipped(false);
    setCardIndex((idx) => (idx - 1 + orderedDeck.length) % orderedDeck.length);
  }, [orderedDeck.length]);

  const handleNextCard = useCallback(() => {
    if (orderedDeck.length <= 1) return;
    stopPaliPronunciation();
    setIsFlipped(false);
    setCardIndex((idx) => (idx + 1) % orderedDeck.length);
  }, [orderedDeck.length]);

  const handleShuffleDeck = () => {
    stopPaliPronunciation();
    setDeckOrder(shuffleArray(activePool.map((t) => t.id)));
    setCardIndex(0);
    setIsFlipped(false);
  };

  useEffect(() => {
    return () => {
      stopPaliPronunciation();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (mode === "modal" && event.key === "Escape" && onClose) {
        onClose();
        return;
      }
      if (activeTab !== "flashcard" || !currentCard) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.tagName === "BUTTON")
      ) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        setIsFlipped((f) => !f);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleNextCard();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handlePrevCard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, currentCard, handleNextCard, handlePrevCard, mode, onClose]);

  const currentQuestion = quizQuestions[quizIndex] ?? null;
  const totalMasteredInAll = useMemo(
    () => PALI_GLOSSARY.filter((t) => masteredIds.has(t.id)).length,
    [masteredIds]
  );

  const panelBody = (
    <div
      className={
        mode === "modal"
          ? "flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-2xl"
          : "mx-auto max-w-[1240px] px-4 py-10 sm:px-8 sm:py-12"
      }
    >
      {/* Header */}
      <div
        className={
          mode === "modal"
            ? "flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-6 py-4"
            : "flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between"
        }
      >
        <div className="min-w-0">
          <h2
            id="pali-study-heading"
            className={
              mode === "modal"
                ? "font-serif text-xl font-medium text-[var(--text-primary)] sm:text-2xl"
                : "font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]"
            }
          >
            {labels.heading}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {contextTitle && scope === "context" ? contextTitle : labels.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <p className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
            {labels.masteredCount}:{" "}
            <span className="font-semibold text-[var(--accent)]">
              {totalMasteredInAll}/{PALI_GLOSSARY.length}
            </span>
          </p>
          {mode === "modal" && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={labels.close}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Controls Bar: Mode Tabs + Scope + Category */}
      <div
        className={
          mode === "modal"
            ? "flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-3"
            : "mt-6 flex flex-wrap items-center justify-between gap-3"
        }
      >
        {/* 3 Study Mode Tabs */}
        <div
          role="tablist"
          aria-label={labels.heading}
          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          {(
            [
              { id: "flashcard", label: labels.tabFlashcard, icon: BookOpen },
              { id: "quiz", label: labels.tabQuiz, icon: Sparkles },
              { id: "glossary", label: labels.tabGlossary, icon: Volume2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  stopPaliPronunciation();
                  setActiveTab(id);
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[var(--accent-fill)] text-[var(--on-accent)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scope & Topic Filter */}
        <div className="flex flex-wrap items-center gap-2">
          {hasContext && scopedTerms && (
            <button
              type="button"
              onClick={() => handleScopeChange("context")}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                scope === "context"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {labels.scopeContext}{" "}
              <span className="font-mono tabular-nums">
                ({scopedTerms.length})
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleScopeChange("all")}
            className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              scope === "all"
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {labels.scopeAll}{" "}
            <span className="font-mono tabular-nums">
              ({PALI_GLOSSARY.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleScopeChange("review")}
            className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              scope === "review"
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {labels.scopeReview}{" "}
            <span className="font-mono tabular-nums">({reviewCount})</span>
          </button>

          {scope !== "context" && (
            <select
              aria-label={labels.allCategories}
              value={selectedCategory}
              onChange={(e) =>
                handleCategoryChange(e.target.value as PaliCategory | "all")
              }
              className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "all"
                    ? labels.allCategories
                    : pickPaliText(PALI_CATEGORY_LABELS[cat], locale)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Content Area */}
      <div
        className={
          mode === "modal"
            ? "flex-1 overflow-y-auto px-6 py-6"
            : "mt-7"
        }
      >
        {activePool.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-6 py-14 text-center">
            <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              {labels.emptyReview}
            </p>
            <button
              type="button"
              onClick={() => handleScopeChange("all")}
              className="mt-4 inline-flex min-h-[38px] items-center rounded-lg border border-[var(--accent-border)] bg-[var(--bg-canvas)] px-4 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            >
              {labels.scopeAll}
            </button>
          </div>
        ) : activeTab === "flashcard" && currentCard ? (
          /* FLASHCARD ACTIVE RECALL VIEW */
          <div className="mx-auto max-w-2xl">
            <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-mono tabular-nums">
                {safeCardIndex + 1} / {orderedDeck.length}
              </span>
              <button
                type="button"
                onClick={handleShuffleDeck}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{labels.shuffle}</span>
              </button>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsFlipped((f) => !f);
                }
              }}
              className="group flex min-h-[300px] w-full cursor-pointer flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 p-7 text-left transition-colors hover:border-[var(--accent-border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:min-h-[320px] sm:p-9"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--accent)]">
                  {pickPaliText(
                    PALI_CATEGORY_LABELS[currentCard.category],
                    locale
                  )}
                </span>
                {masteredIds.has(currentCard.id) && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{labels.markMastered}</span>
                  </span>
                )}
              </div>

              {!isFlipped ? (
                <div className="my-5 text-center">
                  <p className="font-serif text-3xl font-medium tracking-tight text-[var(--text-primary)] sm:text-4xl">
                    {currentCard.pali}
                  </p>
                  <p
                    lang="my"
                    className="mt-2.5 text-xl text-[var(--text-secondary)]"
                  >
                    {currentCard.burmese}
                  </p>
                  <p className="mt-3 font-mono text-xs text-[var(--text-muted)]">
                    {locale === "vi"
                      ? `${currentCard.phoneticVi} · MY: ${currentCard.phoneticMy}`
                      : `${currentCard.phoneticEn} · MY: ${currentCard.phoneticMy}`}
                  </p>
                  <div className="mt-4">
                    <PaliPronunciationBar
                      term={currentCard}
                      locale={locale}
                      languages={["pali", "burm"]}
                      variant="compact"
                      align="center"
                      stopPropagation
                    />
                  </div>
                </div>
              ) : (
                <div className="my-4 space-y-4">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-[var(--border-subtle)] pb-3">
                    <span className="font-serif text-xl font-medium text-[var(--text-primary)]">
                      {currentCard.pali}
                    </span>
                    <span lang="my" className="text-sm text-[var(--text-muted)]">
                      {currentCard.burmese}
                    </span>
                  </div>
                  <p className="text-[16px] leading-relaxed text-[var(--text-primary)]">
                    {pickPaliText(currentCard.meaning, locale)}
                  </p>
                  <div>
                    <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      {labels.pronunciation} (Pāli · Miến · EN · VI)
                    </p>
                    <PaliPronunciationBar
                      term={currentCard}
                      locale={locale}
                      languages={["pali", "burm", "eng", "viet"]}
                      variant="cards"
                      stopPropagation
                    />
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      {labels.practiceHint}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {pickPaliText(currentCard.practiceNote, locale)}
                    </p>
                  </div>
                </div>
              )}

              <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
                {isFlipped ? labels.tapToFront : labels.tapToFlip}
              </p>
            </div>

            {/* Bottom Navigation & Mastery Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevCard}
                  disabled={orderedDeck.length <= 1}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{labels.prev}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextCard}
                  disabled={orderedDeck.length <= 1}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] disabled:opacity-35"
                >
                  <span>{labels.next}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (masteredIds.has(currentCard.id)) {
                      onToggleMastered(currentCard.id);
                    }
                    handleNextCard();
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{labels.reviewAgain}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!masteredIds.has(currentCard.id)) {
                      onToggleMastered(currentCard.id);
                    }
                    if (orderedDeck.length > 1) {
                      handleNextCard();
                    }
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-3.5 py-1.5 text-xs font-medium text-[var(--on-accent)] transition-opacity hover:opacity-95"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{labels.markMastered}</span>
                </button>
              </div>
            </div>
          </div>
        ) : activeTab === "quiz" ? (
          /* QUICK 4-CHOICE QUIZ VIEW */
          <div className="mx-auto max-w-2xl">
            {quizFinished || !currentQuestion ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 p-8 text-center">
                <p className="text-xs font-medium text-[var(--accent)]">
                  {labels.quizSummaryTitle}
                </p>
                <p className="mt-2 font-serif text-4xl font-medium tabular-nums text-[var(--text-primary)]">
                  {correctCount} / {quizQuestions.length}
                </p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {labels.quizScoreLabel}
                </p>
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="mt-6 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-5 py-2 text-xs font-medium text-[var(--on-accent)] transition-opacity hover:opacity-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{labels.quizRetry}</span>
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-mono tabular-nums">
                    {quizIndex + 1} / {quizQuestions.length}
                  </span>
                  <span className="font-mono tabular-nums">
                    {labels.quizScoreLabel}: {correctCount}
                  </span>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 p-6 sm:p-7">
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    {currentQuestion.direction === "pali-to-meaning"
                      ? labels.quizPromptPali
                      : labels.quizPromptMeaning}
                  </p>

                  {currentQuestion.direction === "pali-to-meaning" ? (
                    <div className="mt-3">
                      <p className="font-serif text-3xl font-medium text-[var(--text-primary)]">
                        {currentQuestion.term.pali}
                      </p>
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        <span lang="my">{currentQuestion.term.burmese}</span>
                        {" · "}
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          {locale === "vi"
                            ? currentQuestion.term.phoneticVi
                            : currentQuestion.term.phoneticEn}
                        </span>
                      </p>
                      <div className="mt-3">
                        <PaliPronunciationBar
                          term={currentQuestion.term}
                          locale={locale}
                          languages={["pali", "burm"]}
                          variant="compact"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-[16px] leading-relaxed text-[var(--text-primary)]">
                      {pickPaliText(currentQuestion.term.meaning, locale)}
                    </p>
                  )}

                  <div className="mt-6 grid grid-cols-1 gap-2.5">
                    {currentQuestion.options.map((opt) => {
                      const isAnswered = selectedOptionId !== null;
                      const isSelected = selectedOptionId === opt.id;
                      const isCorrectOption =
                        opt.id === currentQuestion.term.id;

                      let stateClass =
                        "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-border)]";
                      if (isAnswered) {
                        if (isCorrectOption) {
                          stateClass =
                            "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]";
                        } else if (isSelected) {
                          stateClass =
                            "border-red-300 bg-red-50/70 text-[var(--text-secondary)]";
                        } else {
                          stateClass =
                            "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 text-[var(--text-muted)]";
                        }
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isAnswered}
                          onClick={() => {
                            setSelectedOptionId(opt.id);
                            if (opt.id === currentQuestion.term.id) {
                              setCorrectCount((c) => c + 1);
                            }
                          }}
                          className={`flex w-full items-start justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm leading-relaxed transition-colors ${stateClass}`}
                        >
                          <span>
                            {currentQuestion.direction === "pali-to-meaning" ? (
                              pickPaliText(opt.meaning, locale)
                            ) : (
                              <>
                                <span className="font-serif text-base font-medium">
                                  {opt.pali}
                                </span>{" "}
                                <span
                                  lang="my"
                                  className="text-xs text-[var(--text-muted)]"
                                >
                                  ({opt.burmese})
                                </span>
                              </>
                            )}
                          </span>
                          {isAnswered && isCorrectOption && (
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                              aria-hidden="true"
                            />
                          )}
                          {isAnswered && isSelected && !isCorrectOption && (
                            <X
                              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedOptionId !== null && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                      <div className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {selectedOptionId === currentQuestion.term.id
                            ? labels.quizCorrect
                            : `${labels.quizIncorrect}: ${currentQuestion.term.pali}`}
                        </p>
                        <p className="mt-0.5">
                          {pickPaliText(
                            currentQuestion.term.practiceNote,
                            locale
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          stopPaliPronunciation();
                          if (quizIndex + 1 >= quizQuestions.length) {
                            setQuizFinished(true);
                          } else {
                            setQuizIndex((i) => i + 1);
                            setSelectedOptionId(null);
                          }
                        }}
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent-fill)] px-4 py-1.5 text-xs font-medium text-[var(--on-accent)] transition-opacity hover:opacity-95 whitespace-nowrap"
                      >
                        <span>
                          {quizIndex + 1 >= quizQuestions.length
                            ? labels.quizFinish
                            : labels.quizNext}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* GLOSSARY REFERENCE LIST VIEW */
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {activePool.map((term) => {
              const isMastered = masteredIds.has(term.id);
              return (
                <article
                  key={term.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[var(--accent)]">
                          {pickPaliText(
                            PALI_CATEGORY_LABELS[term.category],
                            locale
                          )}
                        </p>
                        <h3 className="mt-0.5 font-serif text-xl font-medium text-[var(--text-primary)]">
                          {term.pali}
                        </h3>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          <span lang="my" className="text-sm text-[var(--text-secondary)]">
                            {term.burmese}
                          </span>
                          {" · "}
                          <span className="font-mono">
                            {locale === "vi" ? term.phoneticVi : term.phoneticEn}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleMastered(term.id)}
                        aria-pressed={isMastered}
                        className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          isMastered
                            ? "border-[var(--accent-fill)] bg-[var(--accent-fill)] text-[var(--on-accent)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-border)]"
                        }`}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>{labels.markMastered}</span>
                      </button>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)]">
                      {pickPaliText(term.meaning, locale)}
                    </p>

                    <div className="mt-3">
                      <PaliPronunciationBar
                        term={term}
                        locale={locale}
                        languages={["pali", "burm", "eng", "viet"]}
                        variant="compact"
                      />
                    </div>
                  </div>

                  <p className="mt-3 border-t border-[var(--border-subtle)] pt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {pickPaliText(term.practiceNote, locale)}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  if (mode === "embedded") {
    return panelBody;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pali-study-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {panelBody}
    </div>
  );
}
