import { useMemo, useState } from "react";
import type { SiteLocale, UiDictionary } from "../data/i18n";
import {
  pickLocalizedText,
  type PracticeTip,
  type TipCategory,
} from "../types/archive";

interface PracticeTipsSectionProps {
  dict: UiDictionary;
  locale: SiteLocale;
  tips: PracticeTip[];
}

const CATEGORIES: Array<TipCategory | "All"> = [
  "All",
  "Sitting",
  "Walking",
  "Daily Life",
  "Mindfulness",
  "Abhidhamma",
];

export function PracticeTipsSection({
  dict,
  locale,
  tips,
}: PracticeTipsSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<TipCategory | "All">(
    "All"
  );

  const activeCategories = useMemo(() => {
    const present = new Set(tips.map((t) => t.category));
    return CATEGORIES.filter((c) => c === "All" || present.has(c));
  }, [tips]);

  const filteredTips = useMemo(
    () =>
      selectedCategory === "All"
        ? tips
        : tips.filter((t) => t.category === selectedCategory),
    [selectedCategory, tips]
  );

  return (
    <section
      id="tips-section"
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-[36px]">
              {dict.navTips}
            </h2>
            <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {dict.tipsSectionSubtitle}
            </p>
          </div>

          {activeCategories.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                    selectedCategory === cat
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cat === "All" ? dict.allFilter : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredTips.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            {dict.noTipsYet}
          </div>
        ) : (
          <div className="mt-9 grid grid-cols-1 gap-6 md:grid-cols-3">
            {filteredTips.map((tip) => (
              <article
                key={tip.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 p-6 sm:p-7"
              >
                <div>
                  <p className="text-xs font-medium text-[var(--accent)]">
                    {tip.category}
                  </p>
                  <h3 className="mt-2 font-serif text-xl font-medium leading-snug text-[var(--text-primary)]">
                    {pickLocalizedText(tip.title, locale)}
                  </h3>
                  <p className="mt-3 text-sm leading-[1.8] text-[var(--text-secondary)]">
                    {pickLocalizedText(tip.body, locale)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
