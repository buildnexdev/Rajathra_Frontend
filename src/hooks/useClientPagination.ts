import { useEffect, useMemo, useState } from 'react';

/** Default rows per page across panel tables. */
export const DEFAULT_PAGE_SIZE = 15;

/** Client-side page slicing — shows exactly `pageSize` rows (except last page). */
export function useClientPagination<T>(items: T[] | null | undefined, initialPageSize = DEFAULT_PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);

  const total = items?.length ?? 0;
  const size = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    setPage(1);
  }, [total, size]);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const rows = useMemo(() => {
    if (!items?.length) return [] as T[];
    const start = (safePage - 1) * size;
    return items.slice(start, start + size);
  }, [items, safePage, size]);

  return {
    page: safePage,
    pageSize: size,
    total,
    totalPages,
    rows,
    setPage,
    setPageSize: (next: number) => {
      setPageSizeState(Math.max(1, next));
      setPage(1);
    },
  };
}
