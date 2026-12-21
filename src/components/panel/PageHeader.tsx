/**
 * Global panel page header — Stock Transfer standard.
 * Sticky within .panel-content scroll; modules pass actions via props.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Filter,
  Download,
  Plus,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Printer,
} from 'lucide-react';
import DatePeriodControl from './DatePeriodControl';
import type { DatePeriod } from '../../utils/datePeriod';
import './pageHeader.scss';

export type PageHeaderExportHandlers = {
  onExcel?: () => void;
  onCsv?: () => void;
  onPdf?: () => void;
  onPrint?: () => void;
};

export type PageHeaderProps = {
  title: string;
  icon?: ReactNode;
  totalCount?: number | string | null;
  countLabel?: string;
  subtitle?: ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onSearchSubmit?: () => void;
  searchPlaceholder?: string;
  showSearch?: boolean;
  showFilter?: boolean;
  filterCount?: number;
  onFilter?: () => void;
  /** Inline filter control (e.g. StatusFilter) when not using a filter panel */
  filterSlot?: ReactNode;
  /** Date condition dropdown (Today / Yesterday / This Week / This Month / Custom) */
  showDatePeriod?: boolean;
  datePeriod?: DatePeriod;
  onDatePeriodChange?: (period: DatePeriod, range: { from: string; to: string }) => void;
  dateFrom?: string;
  dateTo?: string;
  onDateFromChange?: (value: string) => void;
  onDateToChange?: (value: string) => void;
  showExport?: boolean;
  onExport?: () => void;
  exportLabel?: string;
  exportHandlers?: PageHeaderExportHandlers;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  primaryActionHref?: string;
  showPrimaryAction?: boolean;
  extraActions?: ReactNode;
  className?: string;
};

export default function PageHeader({
  title,
  icon,
  totalCount,
  countLabel = 'Total count',
  subtitle,
  searchValue = '',
  onSearchChange,
  onSearchSubmit,
  searchPlaceholder = 'Search',
  showSearch = true,
  showFilter = false,
  filterCount = 0,
  onFilter,
  filterSlot,
  showDatePeriod = false,
  datePeriod = '',
  onDatePeriodChange,
  dateFrom = '',
  dateTo = '',
  onDateFromChange,
  onDateToChange,
  showExport = false,
  onExport,
  exportLabel = 'Export',
  exportHandlers,
  primaryActionLabel = 'Add',
  onPrimaryAction,
  primaryActionHref,
  showPrimaryAction = false,
  extraActions,
  className = '',
}: PageHeaderProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const hasExportMenu = Boolean(
    exportHandlers?.onExcel || exportHandlers?.onCsv || exportHandlers?.onPdf || exportHandlers?.onPrint
  );

  useEffect(() => {
    if (!exportOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!exportRef.current?.contains(e.target as Node)) setExportOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [exportOpen]);

  const countText =
    totalCount == null || totalCount === ''
      ? null
      : `${countLabel}: ${typeof totalCount === 'number' ? totalCount.toLocaleString('en-IN') : totalCount}`;

  return (
    <header className={`panel-page-header ${className}`.trim()}>
      <div className="panel-page-header-left">
        <span className="panel-page-header-icon" aria-hidden>
          {icon}
        </span>
        <div className="panel-page-header-copy">
          <h1>{title}</h1>
          {subtitle ? (
            <p className="panel-page-header-sub">{subtitle}</p>
          ) : countText ? (
            <p className="panel-page-header-sub">
              {countLabel}: <strong>{typeof totalCount === 'number' ? totalCount.toLocaleString('en-IN') : totalCount}</strong>
            </p>
          ) : null}
        </div>
      </div>

      <div className="panel-page-header-actions">
        {showSearch && onSearchChange && (
          <label className="panel-page-header-search">
            <Search size={15} strokeWidth={1.75} />
            <input
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onSearchSubmit?.();
                }
              }}
              placeholder={searchPlaceholder}
              aria-label="Search"
            />
          </label>
        )}

        {filterSlot}

        {showDatePeriod && onDatePeriodChange && (
          <DatePeriodControl
            period={datePeriod}
            onPeriodChange={onDatePeriodChange}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onCustomFromChange={onDateFromChange}
            onCustomToChange={onDateToChange}
          />
        )}

        {showFilter && onFilter && (
          <button
            type="button"
            className={`panel-page-header-btn ${filterCount ? 'is-active' : ''}`}
            onClick={onFilter}
          >
            <Filter size={15} strokeWidth={1.75} />
            <span>Filter{filterCount ? ` (${filterCount})` : ''}</span>
          </button>
        )}

        {showExport && hasExportMenu && (
          <div className="panel-page-header-export" ref={exportRef}>
            <button
              type="button"
              className="panel-page-header-btn"
              onClick={() => setExportOpen((v) => !v)}
            >
              <Download size={15} strokeWidth={1.75} />
              <span>{exportLabel}</span>
              <ChevronDown size={14} strokeWidth={1.75} />
            </button>
            {exportOpen && (
              <div className="panel-page-header-export-menu">
                {exportHandlers?.onExcel && (
                  <button type="button" onClick={() => { exportHandlers.onExcel?.(); setExportOpen(false); }}>
                    <FileSpreadsheet size={14} /> Excel
                  </button>
                )}
                {exportHandlers?.onCsv && (
                  <button type="button" onClick={() => { exportHandlers.onCsv?.(); setExportOpen(false); }}>
                    <Download size={14} /> CSV
                  </button>
                )}
                {exportHandlers?.onPdf && (
                  <button type="button" onClick={() => { exportHandlers.onPdf?.(); setExportOpen(false); }}>
                    <FileText size={14} /> PDF
                  </button>
                )}
                {exportHandlers?.onPrint && (
                  <button type="button" onClick={() => { exportHandlers.onPrint?.(); setExportOpen(false); }}>
                    <Printer size={14} /> Print
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showExport && !hasExportMenu && onExport && (
          <button type="button" className="panel-page-header-btn" onClick={onExport}>
            <Download size={15} strokeWidth={1.75} />
            <span>{exportLabel}</span>
          </button>
        )}

        {extraActions}

        {showPrimaryAction && primaryActionHref && (
          <Link to={primaryActionHref} className="panel-page-header-add">
            <Plus size={15} strokeWidth={1.75} />
            <span>{primaryActionLabel}</span>
          </Link>
        )}

        {showPrimaryAction && !primaryActionHref && onPrimaryAction && (
          <button type="button" className="panel-page-header-add" onClick={onPrimaryAction}>
            <Plus size={15} strokeWidth={1.75} />
            <span>{primaryActionLabel}</span>
          </button>
        )}
      </div>
    </header>
  );
}
