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
      className="border-t border-[#E5DFD3] bg-[#FBF9F5] py-14"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider uppercase text-[#78716C]">
              {dict.navTips}
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-semibold text-[#1C1917] sm:text-4xl">
              {dict.navTips}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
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
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedCategory === cat
                      ? "border-[#1E4D3B] bg-[#1E4D3B] text-white"
                      : "border-[#E5DFD3] bg-white text-[#57534E] hover:text-[#1C1917]"
                  }`}
                >
                  {cat === "All" ? dict.allFilter : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {filteredTips.map((tip) => (
            <article
              key={tip.id}
              className="flex flex-col justify-between rounded-xl border border-[#E5DFD3] bg-white p-6"
            >
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
                  {tip.category}
                </p>
                <h3 className="mt-2 font-serif text-xl font-semibold text-[#1C1917]">
                  {pickLocalizedText(tip.title, locale)}
                </h3>
                <p className="mt-3 text-sm leading-[1.75] text-[#57534E]">
                  {pickLocalizedText(tip.body, locale)}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
