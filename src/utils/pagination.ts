export interface PaginationResult<T> {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  startIndex: number; // 1-based inclusive display start (0 when empty)
  endIndex: number; // 1-based inclusive display end (0 when empty)
}

export function paginateItems<T>(
  allItems: readonly T[],
  requestedPage: number,
  pageSize = 10
): PaginationResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(
    Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)),
    totalPages
  );

  if (totalItems === 0) {
    return {
      items: [],
      currentPage: 1,
      totalPages: 1,
      totalItems: 0,
      pageSize: safeSize,
      startIndex: 0,
      endIndex: 0,
    };
  }

  const sliceStart = (safePage - 1) * safeSize;
  const sliceEnd = Math.min(sliceStart + safeSize, totalItems);

  return {
    items: allItems.slice(sliceStart, sliceEnd),
    currentPage: safePage,
    totalPages,
    totalItems,
    pageSize: safeSize,
    startIndex: sliceStart + 1,
    endIndex: sliceEnd,
  };
}

export type PageToken = number | "ellipsis";

/**
 * Generates compact page number tokens with ellipses when totalPages > 7.
 * Example (currentPage=5, totalPages=10): [1, "ellipsis", 4, 5, 6, "ellipsis", 10]
 */
export function getPageTokens(
  currentPage: number,
  totalPages: number
): PageToken[] {
  if (totalPages <= 1) return [1];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const tokens: PageToken[] = [1];

  const windowStart = Math.max(2, safeCurrent - 1);
  const windowEnd = Math.min(totalPages - 1, safeCurrent + 1);

  if (windowStart > 2) {
    tokens.push("ellipsis");
  }
  for (let p = windowStart; p <= windowEnd; p += 1) {
    tokens.push(p);
  }
  if (windowEnd < totalPages - 1) {
    tokens.push("ellipsis");
  }

  tokens.push(totalPages);
  return tokens;
}
