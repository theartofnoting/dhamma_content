import { ChevronLeft, ChevronRight } from "lucide-react";
import type { UiDictionary } from "../data/i18n";
import { getPageTokens } from "../utils/pagination";

interface PaginationBarProps {
  dict: UiDictionary;
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  unitLabel: string;
  onPageChange: (page: number) => void;
}

export function PaginationBar({
  dict,
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  unitLabel,
  onPageChange,
}: PaginationBarProps) {
  if (totalPages <= 1 || totalItems === 0) return null;

  const tokens = getPageTokens(currentPage, totalPages);

  return (
    <nav
      aria-label="Pagination"
      className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 sm:flex-row"
    >
      <p className="text-xs tabular-nums text-[var(--text-muted)]">
        {dict.paginationShowing} {startIndex}–{endIndex} / {totalItems}{" "}
        {unitLabel}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label={dict.paginationPrev}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-35 whitespace-nowrap"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{dict.paginationPrev}</span>
        </button>

        {tokens.map((token, idx) =>
          token === "ellipsis" ? (
            <span
              key={`ellipsis-${idx}`}
              aria-hidden="true"
              className="px-1.5 text-xs text-[var(--text-muted)] select-none"
            >
              …
            </span>
          ) : (
            <button
              key={token}
              type="button"
              aria-current={token === currentPage ? "page" : undefined}
              onClick={() => onPageChange(token)}
              className={`inline-flex h-10 min-w-[40px] items-center justify-center rounded-lg border px-2.5 text-xs font-medium tabular-nums transition-colors ${
                token === currentPage
                  ? "border-[var(--accent-fill)] bg-[var(--accent-fill)] text-[var(--on-accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              }`}
            >
              {token}
            </button>
          )
        )}

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label={dict.paginationNext}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-35 whitespace-nowrap"
        >
          <span>{dict.paginationNext}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
