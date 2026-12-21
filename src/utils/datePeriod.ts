/** Date period presets for panel headers (Today → Custom). */
export type DatePeriod =
  | ''
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'this_month'
  | 'custom';

export const DATE_PERIOD_OPTIONS: Array<{ value: DatePeriod; label: string }> = [
  { value: '', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'custom', label: 'Custom Date' },
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function formatDateOnly(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function resolveDatePeriod(
  period: DatePeriod,
  customFrom = '',
  customTo = ''
): { from: string; to: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (period === 'today') {
    const s = formatDateOnly(today);
    return { from: s, to: s };
  }

  if (period === 'yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    const s = formatDateOnly(y);
    return { from: s, to: s };
  }

  if (period === 'this_week') {
    const start = new Date(today);
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1; // Monday start
    start.setDate(start.getDate() - diff);
    return { from: formatDateOnly(start), to: formatDateOnly(today) };
  }

  if (period === 'this_month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: formatDateOnly(start), to: formatDateOnly(today) };
  }

  if (period === 'custom') {
    return { from: customFrom || '', to: customTo || '' };
  }

  return { from: '', to: '' };
}
