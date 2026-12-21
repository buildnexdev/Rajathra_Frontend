import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Search, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import TablePagination from '../../../../../components/panel/TablePagination';
import type { ReportColumn } from './reportUi.types';
import {
  cellAlign,
  columnShouldTotal,
  compareValues,
  formatReportCell,
  isMoneyKey,
  isStatusKey,
  moneyInr,
  statusLabel,
  statusTone,
  sumColumn,
} from './reportUi.utils';

const PAGE_SIZES = [10, 15, 20, 25, 50, 100];

function statusChip(key: string, row: any, content: ReactNode) {
  if (!isStatusKey(key) || typeof content !== 'string') return content;
  const tone = statusTone(row[key] || content);
  return <span className={`rs-chip rs-status is-${tone}`}>{statusLabel(row[key], content)}</span>;
}

type ServerPaging = {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** Footer totals from API summary (preferred over page-slice sums) */
  footerTotals?: Record<string, string>;
};

type Props = {
  title: string;
  columns: ReportColumn[];
  rows: any[];
  /** Optional custom cell renderer */
  renderCell?: (key: string, row: any, formatted: string) => ReactNode;
  /** Optional per-row action buttons (View, etc.) */
  renderActions?: (row: any) => ReactNode;
  getRowKey?: (row: any, index: number) => string | number;
  emptyText?: string;
  serverPaging?: ServerPaging | null;
};

export default function ReportTable({
  title,
  columns,
  rows,
  renderCell,
  renderActions,
  getRowKey,
  emptyText = 'No records found.',
  serverPaging = null,
}: Props) {
  const [tableSearch, setTableSearch] = useState('');
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const server = Boolean(serverPaging);

  useEffect(() => {
    setSortKey('');
    setPage(1);
    setTableSearch('');
  }, [columns.map((c) => c.key).join('|')]);

  const visibleColumns = columns;

  const cellHaystack = (key: string, row: any) => {
    const formatted = formatReportCell(key, row[key]);
    if (!isStatusKey(key) || formatted === '—') return formatted.toLowerCase();
    return `${formatted} ${statusLabel(row[key], formatted)}`.toLowerCase();
  };

  const filteredRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return rows.filter((row) => {
      if (q) {
        const hit = visibleColumns.some((c) => cellHaystack(c.key, row).includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [rows, visibleColumns, tableSearch]);

  const sortedRows = useMemo(() => {
    if (!sortKey || server) return filteredRows;
    const copy = [...filteredRows];
    copy.sort((a, b) => {
      const cmp = compareValues(a[sortKey], b[sortKey]);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filteredRows, sortKey, sortDir, server]);

  const totalRecords = server ? Number(serverPaging?.total || 0) : sortedRows.length;
  const activePage = server ? Number(serverPaging?.page || 1) : page;
  const activePageSize = server ? Number(serverPaging?.page_size || 15) : pageSize;
  const totalPages = server
    ? Math.max(1, Number(serverPaging?.total_pages || 1))
    : Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(activePage, totalPages);

  useEffect(() => {
    if (!server) setPage(1);
  }, [tableSearch, pageSize, rows.length, server]);

  useEffect(() => {
    if (!server && page !== safePage) setPage(safePage);
  }, [safePage, page, server]);

  const pageRows = useMemo(() => {
    if (server) return sortedRows;
    const start = (safePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize, server]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const footerTotals = useMemo(() => {
    if (serverPaging?.footerTotals && Object.keys(serverPaging.footerTotals).length) {
      return serverPaging.footerTotals;
    }
    const map: Record<string, string> = {};
    visibleColumns.forEach((c) => {
      if (!columnShouldTotal(c)) return;
      const sum = sumColumn(sortedRows, c.key);
      map[c.key] = c.money || isMoneyKey(c.key) ? moneyInr(sum) : String(sum);
    });
    return map;
  }, [visibleColumns, sortedRows, serverPaging?.footerTotals]);

  const hasFooter = Object.keys(footerTotals).length > 0;

  const goPage = (n: number) => {
    if (server) serverPaging?.onPageChange(n);
    else setPage(n);
  };
  const changeSize = (n: number) => {
    if (server) serverPaging?.onPageSizeChange(n);
    else setPageSize(n);
  };

  return (
    <div className="rs-table-section">
      <div className="rs-table-toolbar">
        <div className="rs-table-toolbar-left">
          <h2>{title}</h2>
          <span className="rs-table-count">{totalRecords} records</span>
        </div>
        <div className="rs-table-toolbar-right">
          <label className="rs-search rs-search-sm">
            <Search size={14} strokeWidth={1.75} />
            <input
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Search table…"
            />
          </label>
        </div>
      </div>

      <div className="rs-table-wrap">
        {!sortedRows.length ? (
          <div className="rs-empty">{emptyText}</div>
        ) : (
          <table className="rs-table">
            <thead>
              <tr>
                <th className="rs-sno">S.No</th>
                {visibleColumns.map((c) => {
                  const active = sortKey === c.key;
                  return (
                    <th
                      key={c.key}
                      className={`is-sortable align-${cellAlign(c.key, c)}`}
                      onClick={() => toggleSort(c.key)}
                    >
                      <span className="rs-th-inner">
                        {c.label}
                        {active ? (
                          sortDir === 'asc' ? (
                            <ChevronUp size={13} />
                          ) : (
                            <ChevronDown size={13} />
                          )
                        ) : (
                          <ChevronsUpDown size={13} className="rs-sort-muted" />
                        )}
                      </span>
                    </th>
                  );
                })}
                {renderActions ? <th className="rs-actions-col">View</th> : null}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, idx) => {
                const sno = (safePage - 1) * activePageSize + idx + 1;
                const key = getRowKey ? getRowKey(row, idx) : row.id || row.order_number || row.invoice_no || sno;
                return (
                  <tr key={key}>
                    <td className="rs-sno">{sno}</td>
                    {visibleColumns.map((c) => {
                      const formatted = formatReportCell(c.key, row[c.key]);
                      return (
                        <td key={c.key} className={`align-${cellAlign(c.key, c)}`}>
                          {statusChip(
                            c.key,
                            row,
                            renderCell ? renderCell(c.key, row, formatted) : formatted,
                          )}
                        </td>
                      );
                    })}
                    {renderActions ? <td className="rs-actions-col">{renderActions(row)}</td> : null}
                  </tr>
                );
              })}
            </tbody>
            {hasFooter && (
              <tfoot>
                <tr>
                  <td className="rs-sno">Σ</td>
                  {visibleColumns.map((c) => (
                    <td key={`t-${c.key}`} className={`align-${cellAlign(c.key, c)}`}>
                      {footerTotals[c.key] ?? ''}
                    </td>
                  ))}
                  {renderActions ? <td /> : null}
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </div>

      <TablePagination
        page={safePage}
        pageSize={activePageSize}
        total={totalRecords}
        onPageChange={goPage}
        onPageSizeChange={changeSize}
        pageSizeOptions={PAGE_SIZES}
      />
    </div>
  );
}
