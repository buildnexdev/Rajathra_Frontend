/**
 * Shared header date condition: Today / Yesterday / This Week / This Month / Custom.
 */
import { CalendarDays } from 'lucide-react';
import {
  DATE_PERIOD_OPTIONS,
  type DatePeriod,
  resolveDatePeriod,
} from '../../utils/datePeriod';
import './pageHeader.scss';

export type DatePeriodControlProps = {
  period: DatePeriod;
  onPeriodChange: (period: DatePeriod, range: { from: string; to: string }) => void;
  dateFrom?: string;
  dateTo?: string;
  onCustomFromChange?: (value: string) => void;
  onCustomToChange?: (value: string) => void;
  /** Extra class on the select (module themes: fn-select, bn-select, etc.) */
  selectClassName?: string;
  inputClassName?: string;
  className?: string;
  showAllDates?: boolean;
};

export default function DatePeriodControl({
  period,
  onPeriodChange,
  dateFrom = '',
  dateTo = '',
  onCustomFromChange,
  onCustomToChange,
  selectClassName = 'panel-page-header-period',
  inputClassName = 'panel-page-header-date',
  className = '',
  showAllDates = true,
}: DatePeriodControlProps) {
  const options = showAllDates
    ? DATE_PERIOD_OPTIONS
    : DATE_PERIOD_OPTIONS.filter((o) => o.value !== '');

  const handlePeriod = (next: DatePeriod) => {
    if (next === 'custom') {
      onPeriodChange(next, { from: dateFrom, to: dateTo });
      return;
    }
    const range = resolveDatePeriod(next);
    onPeriodChange(next, range);
  };

  const handleCustomFrom = (value: string) => {
    onCustomFromChange?.(value);
    onPeriodChange('custom', { from: value, to: dateTo });
  };

  const handleCustomTo = (value: string) => {
    onCustomToChange?.(value);
    onPeriodChange('custom', { from: dateFrom, to: value });
  };

  return (
    <div className={`panel-date-period ${className}`.trim()}>
      <label className="panel-date-period-select" title="Date condition">
        <CalendarDays size={14} strokeWidth={1.75} aria-hidden />
        <select
          className={selectClassName}
          value={period}
          onChange={(e) => handlePeriod(e.target.value as DatePeriod)}
          aria-label="Date condition"
        >
          {options.map((o) => (
            <option key={o.value || 'all'} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {period === 'custom' && (
        <>
          <input
            type="date"
            className={inputClassName}
            value={dateFrom}
            onChange={(e) => handleCustomFrom(e.target.value)}
            aria-label="From date"
          />
          <input
            type="date"
            className={inputClassName}
            value={dateTo}
            onChange={(e) => handleCustomTo(e.target.value)}
            aria-label="To date"
          />
        </>
      )}
    </div>
  );
}
