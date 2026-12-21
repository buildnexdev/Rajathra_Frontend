/**
 * Shared table footer pagination — document flow, content-driven (never fixed).
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './panelTable.scss';

export const TABLE_PAGE_SIZE_OPTIONS = [10, 15, 20, 25, 50, 100];
export const DEFAULT_TABLE_PAGE_SIZE = 15;

export type TablePaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  className?: string;
};

function buildPageList(safePage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: Array<number | 'ellipsis'> = [1];
  const windowStart = Math.max(2, safePage - 1);
  const windowEnd = Math.min(totalPages - 1, safePage + 1);

  if (windowStart > 2) pages.push('ellipsis');
  for (let p = windowStart; p <= windowEnd; p += 1) pages.push(p);
  if (windowEnd < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export default function TablePagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = TABLE_PAGE_SIZE_OPTIONS,
  className = '',
}: TablePaginationProps) {
  const size = Math.max(1, pageSize || DEFAULT_TABLE_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil((total || 0) / size));
  const safePage = Math.min(Math.max(1, page || 1), totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * size + 1;
  const to = Math.min(total, safePage * size);
  const pages = buildPageList(safePage, totalPages);

  return (
    <div className={`panel-table-footer ${className}`.trim()} role="navigation" aria-label="Table pagination">
      <div className="panel-table-footer-meta">
        Showing <strong>{from.toLocaleString('en-IN')}</strong>
        –
        <strong>{to.toLocaleString('en-IN')}</strong>
        {' '}of{' '}
        <strong>{(total || 0).toLocaleString('en-IN')}</strong>
      </div>
      <div className="panel-table-footer-controls">
        {onPageSizeChange && (
          <label>
            Rows
            <select
              value={size}
              onChange={(e) => {
                const next = Number(e.target.value);
                onPageSizeChange(next);
              }}
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className="panel-table-page-btn is-nav"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={14} /> Prev
        </button>
        {pages.map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`e-${idx}`} className="panel-table-page-btn is-ellipsis" aria-hidden>
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              className={`panel-table-page-btn ${p === safePage ? 'is-active' : ''}`}
              onClick={() => onPageChange(p)}
              aria-current={p === safePage ? 'page' : undefined}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          className="panel-table-page-btn is-nav"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
