import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { SiteLocale } from "../../data/i18n";
import {
  buildBurmeseEditingPath,
  type EditingDiscourseItem,
  type EditingLineageNode,
  type EditingSayadawNode,
} from "../../shared/burmeseEditingPortal";
import type { EditingPortalCopy } from "./editingCopy";
import type { EditingAccount } from "./useEditingAccount";
import { countDrafts } from "./useSuggestions";

export function getLocalizedDiscourseLabel(item: EditingDiscourseItem, locale: SiteLocale): string {
  const ct = item.record.customTitle;
  if (locale === "my") return ct?.my?.trim() || item.burmeseTitle || item.label;
  if (locale === "en") return ct?.en?.trim() || ct?.vi?.trim() || item.label;
  return ct?.vi?.trim() || ct?.en?.trim() || item.label;
}

interface EditingBrowseProps {
  copy: EditingPortalCopy;
  locale: SiteLocale;
  hierarchy: EditingLineageNode[];
  lineage: EditingLineageNode | null;
  sayadaw: EditingSayadawNode | null;
  account: EditingAccount;
  onNavigate: (path: string) => void;
}

const row =
  "group flex min-h-[56px] w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:text-[var(--accent)]";

export function EditingBrowse({
  copy,
  locale,
  hierarchy,
  lineage,
  sayadaw,
  account,
  onNavigate,
}: EditingBrowseProps) {
  const [review, setReview] = useState<{ keys: ReadonlySet<string>; keyOf: (path: string) => string } | null>(null);
  const isListingTalks = Boolean(sayadaw);

  useEffect(() => {
    if (account.status !== "signedIn" || !isListingTalks) return;
    let active = true;
    void import("../../services/suggestionStore")
      .then(async (m) => ({ keys: await m.fetchTalksNeedingReview(), keyOf: m.transcriptKey }))
      .then((next) => active && setReview(next))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [account.status, isListingTalks]);

  if (lineage && sayadaw) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-medium text-[var(--accent)]">
          {copy.sayadawBadge(lineage.label, sayadaw.discourses.length)}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium">{sayadaw.label}</h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{copy.level3Subtitle}</p>
        <ul className="mt-5 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {sayadaw.discourses.map((item) => {
            const label = getLocalizedDiscourseLabel(item, locale);
            const path = item.record.textFiles.burm?.path ?? "";
            const unsent = countDrafts(path);
            const notes = [
              !item.hasBurmeseAudio && copy.audioMissing,
              review?.keys.has(review.keyOf(path)) && copy.needsReviewTag,
              unsent > 0 && copy.unsentTag(unsent),
            ].filter(Boolean);
            return (
              <li key={item.slug}>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      buildBurmeseEditingPath({
                        lineage: lineage.slug,
                        sayadaw: sayadaw.slug,
                        discourse: item.slug,
                      })
                    )
                  }
                  className={row}
                >
                  <span className="min-w-0">
                    <span className="font-serif text-[17px] font-medium">
                      {item.numberBadge && (
                        <span className="mr-2 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                          {item.numberBadge}
                        </span>
                      )}
                      {label}
                    </span>
                    {item.burmeseTitle && item.burmeseTitle !== label && (
                      <span lang="my" className="mt-0.5 block text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.burmeseTitle}
                      </span>
                    )}
                    {notes.length > 0 && (
                      <span className="mt-0.5 block text-xs text-amber-800">{notes.join(" · ")}</span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent)]" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // Lineages and their teachers share one page: one tap less than two nested lists.
  const shown = lineage ? [lineage] : hierarchy;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-serif text-3xl font-medium [text-wrap:balance] sm:text-[38px]">
        {lineage ? lineage.label : copy.heroTitle}
      </h1>
      <p className="mt-2.5 max-w-[60ch] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
        {lineage ? copy.level2Subtitle : copy.heroSubtitle}
      </p>
      {hierarchy.length === 0 && <p className="mt-8 text-sm text-[var(--text-secondary)]">{copy.emptyCatalog}</p>}
      {shown.map((lin) => (
        <section key={lin.slug} className="mt-9">
          {!lineage && <h2 className="font-serif text-xl font-medium">{lin.label}</h2>}
          <ul className="mt-2 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {lin.sayadaws.map((say) => (
              <li key={say.slug}>
                <button
                  type="button"
                  onClick={() => onNavigate(buildBurmeseEditingPath({ lineage: lin.slug, sayadaw: say.slug }))}
                  className={row}
                >
                  <span className="font-medium">{say.label}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                    {copy.burmeseTalkCount(say.discourses.length)}
                    <ChevronRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)]" aria-hidden="true" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
