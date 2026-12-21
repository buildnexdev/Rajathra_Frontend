/**
 * Finance-backed reports — uses Common Report UI/UX Standard
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import {
  Wallet,
  Building2,
  CircleDollarSign,
  ClipboardList,
  Layers,
  Package,
  ShoppingCart,
  X,
} from 'lucide-react';
import { financeServices } from '../../../../redux/finance/finance.services';
import { FINANCE_MENU_ITEMS, REPORT_MENU_ITEMS } from '../../../../utils/access';
import { Loader } from '../../../../components/ui/Loader';
import {
  ReportHeader,
  ReportKpis,
  ReportTable,
  downloadBlob,
  formatReportCell,
  moneyInr,
  rowsToCsv,
  type ReportColumn,
} from '../../report/_shared/ui';

type Filters = {
  date_from: string;
  date_to: string;
  entry_type: string;
  category: string;
  q: string;
};

const emptyFilters: Filters = {
  date_from: '',
  date_to: '',
  entry_type: '',
  category: '',
  q: '',
};

const ICONS: Record<string, React.ReactNode> = {
  accounts: <Wallet size={18} strokeWidth={1.75} />,
  bank: <Building2 size={18} strokeWidth={1.75} />,
  cash: <CircleDollarSign size={18} strokeWidth={1.75} />,
  ledger: <ClipboardList size={18} strokeWidth={1.75} />,
  journal: <Layers size={18} strokeWidth={1.75} />,
  daybook: <ClipboardList size={18} strokeWidth={1.75} />,
  expense: <Package size={18} strokeWidth={1.75} />,
  spent: <ShoppingCart size={18} strokeWidth={1.75} />,
  billing: <CircleDollarSign size={18} strokeWidth={1.75} />,
  finance: <Wallet size={18} strokeWidth={1.75} />,
};

const FALLBACK_COLUMNS: ReportColumn[] = [
  { key: 'entry_date', label: 'Date' },
  { key: 'type', label: 'Type' },
  { key: 'category', label: 'Category' },
  { key: 'reference_no', label: 'Reference' },
  { key: 'description', label: 'Description' },
  { key: 'amount', label: 'Amount', money: true, total: true },
  { key: 'running_balance', label: 'Running Balance', money: true },
];

const BILLING_COLUMNS: ReportColumn[] = [
  { key: 'invoice_no', label: 'Invoice' },
  { key: 'customer_name', label: 'Customer' },
  { key: 'amount', label: 'Amount', money: true, total: true },
  { key: 'tax', label: 'Tax', money: true, total: true },
  { key: 'total', label: 'Total', money: true, total: true },
  { key: 'status', label: 'Status' },
  { key: 'created_at', label: 'Date' },
];

const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
];

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

function datePreset(key: string): { date_from: string; date_to: string } {
  const today = new Date();
  const to = ymd(today);
  if (key === 'today') return { date_from: to, date_to: to };
  if (key === 'yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    const s = ymd(y);
    return { date_from: s, date_to: s };
  }
  if (key === 'week') {
    const s = new Date(today);
    s.setDate(s.getDate() - 6);
    return { date_from: ymd(s), date_to: to };
  }
  if (key === 'month') {
    const s = new Date(today.getFullYear(), today.getMonth(), 1);
    return { date_from: ymd(s), date_to: to };
  }
  if (key === 'last_month') {
    const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const e = new Date(today.getFullYear(), today.getMonth(), 0);
    return { date_from: ymd(s), date_to: ymd(e) };
  }
  return { date_from: '', date_to: '' };
}

function titleFor(type: string) {
  return (
    REPORT_MENU_ITEMS.find((r) => r.type === type || r.financeType === type)?.label ||
    FINANCE_MENU_ITEMS.find((r) => r.type === type)?.label ||
    'Finance'
  );
}

function financeKpis(type: string, summary: any, rowCount: number) {
  if (type === 'billing') {
    return [
      { key: 'records', label: 'Total Records', value: String(rowCount) },
      { key: 'invoices', label: 'Invoices', value: String(summary.invoices || 0) },
      { key: 'total', label: 'Total Amount', value: moneyInr(summary.total) },
      { key: 'tax', label: 'Tax', value: moneyInr(summary.tax) },
      { key: 'paid', label: 'Paid', value: String(summary.paid || 0) },
    ];
  }
  if (type === 'expense' || type === 'spent') {
    return [
      { key: 'records', label: 'Total Expenses', value: String(summary.entries || rowCount) },
      { key: 'expense', label: 'Expense Amount', value: moneyInr(summary.expense) },
      { key: 'cats', label: 'Categories', value: String(summary.expense_categories || 0) },
      { key: 'highest', label: 'Highest Category', value: String(summary.highest_expense_category || '—') },
    ];
  }
  if (type === 'cash' || type === 'bank') {
    return [
      { key: 'opening', label: 'Opening Balance', value: moneyInr(summary.opening_balance) },
      { key: 'credit', label: 'Total In', value: moneyInr(summary.total_credit ?? summary.income) },
      { key: 'debit', label: 'Total Out', value: moneyInr(summary.total_debit ?? summary.expense) },
      { key: 'closing', label: 'Closing Balance', value: moneyInr(summary.closing_balance ?? summary.balance) },
      { key: 'entries', label: 'Transactions', value: String(summary.entries || rowCount) },
    ];
  }
  if (type === 'daybook' || type === 'ledger' || type === 'journal') {
    return [
      { key: 'opening', label: 'Opening Balance', value: moneyInr(summary.opening_balance) },
      { key: 'credit', label: 'Total Credit', value: moneyInr(summary.total_credit ?? summary.income) },
      { key: 'debit', label: 'Total Debit', value: moneyInr(summary.total_debit ?? summary.expense) },
      { key: 'closing', label: 'Closing Balance', value: moneyInr(summary.closing_balance ?? summary.balance) },
      { key: 'entries', label: 'Entries', value: String(summary.entries || rowCount) },
    ];
  }
  return [
    { key: 'income', label: 'Total Income', value: moneyInr(summary.income) },
    { key: 'expense', label: 'Total Expenses', value: moneyInr(summary.expense) },
    { key: 'balance', label: 'Net Balance', value: moneyInr(summary.net_balance ?? summary.balance) },
    { key: 'pos', label: 'POS Sales Income', value: moneyInr(summary.pos_sales_income) },
    { key: 'cash', label: 'Cash Income', value: moneyInr(summary.cash_income) },
    { key: 'upi', label: 'UPI Income', value: moneyInr(summary.upi_income) },
    { key: 'bank', label: 'Bank Income', value: moneyInr(summary.bank_income) },
    { key: 'refund', label: 'Refund Expenses', value: moneyInr(summary.refund_expenses) },
  ].slice(0, 8);
}

export default function FinanceBooksPage({ forcedType }: { forcedType?: string } = {}) {
  const { type: typeParam } = useParams();
  const type = String(forcedType || typeParam || 'accounts').toLowerCase();
  const valid =
    FINANCE_MENU_ITEMS.some((m) => m.type === type) ||
    REPORT_MENU_ITEMS.some((m) => m.engine === 'finance' && (m.type === type || m.financeType === type));

  const dlRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [rows, setRows] = useState<any[]>([]);
  const [columns, setColumns] = useState<ReportColumn[]>(FALLBACK_COLUMNS);
  const [summary, setSummary] = useState<any>({});
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [dlOpen, setDlOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [activePreset, setActivePreset] = useState('');
  const heading = useMemo(() => titleFor(type), [type]);
  const icon = ICONS[type] || <Wallet size={18} strokeWidth={1.75} />;
  const fileBase = `finance-${type}-${new Date().toISOString().slice(0, 10)}`;

  useEffect(() => {
    setSearch('');
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setDlOpen(false);
    setPage(1);
    setActivePreset('');
  }, [type]);

  useEffect(() => {
    if (filtersOpen) {
      requestAnimationFrame(() => setFiltersVisible(true));
      document.body.style.overflow = 'hidden';
    } else {
      setFiltersVisible(false);
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [filtersOpen]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!dlRef.current?.contains(e.target as Node)) setDlOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    setLoading(true);

    const load = async () => {
      try {
        if (type === 'billing') {
          const { data } = await financeServices.http.get('/panel/reports', {
            params: {
              type: 'billing',
              q: applied.q || undefined,
              date_from: applied.date_from || undefined,
              date_to: applied.date_to || undefined,
              status: applied.entry_type || undefined,
              page,
              page_size: pageSize,
            },
          });
          if (cancelled) return;
          setRows(data.rows || []);
          setColumns(data.columns?.length ? data.columns : BILLING_COLUMNS);
          setSummary({
            invoices: data.summary?.invoices || 0,
            total: data.summary?.total || 0,
            tax: data.summary?.tax || 0,
            paid: data.summary?.paid || 0,
          });
          setPagination(data.pagination || null);
        } else {
          const { data } = await financeServices.http.get('/panel/finance', {
            params: {
              type,
              q: applied.q || undefined,
              date_from: applied.date_from || undefined,
              date_to: applied.date_to || undefined,
              entry_type: applied.entry_type || undefined,
              category: applied.category || undefined,
              page,
              page_size: pageSize,
            },
          });
          if (cancelled) return;
          setRows(data.items || data.rows || []);
          setColumns(data.columns?.length ? data.columns : FALLBACK_COLUMNS);
          setSummary(data.summary || {});
          setPagination(data.pagination || null);
        }
      } catch (e: any) {
        if (!cancelled) {
          setRows([]);
          toast.error(e.response?.data?.message || 'Failed to load finance data');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [type, applied, valid, page, pageSize]);

  if (!valid) return <Navigate to="/panel/reports/finance" replace />;

  const activeFilterCount = Object.entries(applied).filter(([key, value]) => key !== 'q' && Boolean(value)).length;
  const totalRecords = Number(pagination?.total ?? rows.length);
  const kpis = financeKpis(type, summary, totalRecords);

  const runSearch = () => {
    setPage(1);
    setApplied((prev) => ({ ...prev, q: search.trim() }));
  };

  const applyFilters = () => {
    setPage(1);
    setApplied({ ...draft, q: search.trim() });
    setFiltersOpen(false);
    toast.success('Filters applied');
  };

  const clearFilters = () => {
    setPage(1);
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setSearch('');
    setActivePreset('');
    setFiltersOpen(false);
    toast.success('Filters cleared');
  };

  const clearAll = () => {
    setSearch('');
    setPage(1);
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setActivePreset('');
    setFiltersOpen(false);
    toast.success('All filters cleared');
  };

  const fetchExportRows = async () => {
    if (type === 'billing') {
      const { data } = await financeServices.http.get('/panel/reports', {
        params: {
          type: 'billing',
          q: applied.q || undefined,
          date_from: applied.date_from || undefined,
          date_to: applied.date_to || undefined,
          status: applied.entry_type || undefined,
          export: 1,
          page: 1,
          page_size: 5000,
        },
      });
      return data.rows || [];
    }
    const { data } = await financeServices.http.get('/panel/finance', {
      params: {
        type,
        q: applied.q || undefined,
        date_from: applied.date_from || undefined,
        date_to: applied.date_to || undefined,
        entry_type: applied.entry_type || undefined,
        category: applied.category || undefined,
        export: 1,
        page: 1,
        page_size: 5000,
      },
    });
    return data.items || data.rows || [];
  };

  const downloadCsv = async () => {
    try {
      const exportRows = await fetchExportRows();
      if (!exportRows.length) return toast.error('No rows to export');
      downloadBlob(`${fileBase}.csv`, rowsToCsv(columns, exportRows), 'text/csv;charset=utf-8');
      setDlOpen(false);
      toast.success('CSV downloaded');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Export failed');
    }
  };

  const downloadExcel = async () => {
    try {
      const exportRows = await fetchExportRows();
      if (!exportRows.length) return toast.error('No rows to export');
      const sheetRows = exportRows.map((row: any) => {
        const out: Record<string, string> = {};
        columns.forEach((c) => {
          out[c.label] = formatReportCell(c.key, row[c.key]);
        });
        return out;
      });
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Finance');
      XLSX.writeFile(wb, `${fileBase}.xlsx`);
      setDlOpen(false);
      toast.success('Excel downloaded');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Export failed');
    }
  };

  const downloadPdf = async () => {
    try {
      const exportRows = await fetchExportRows();
      if (!exportRows.length) return toast.error('No rows to export');
      const head = columns.map((c) => `<th>${c.label}</th>`).join('');
      const body = exportRows
        .slice(0, 2000)
        .map((row: any) => `<tr>${columns.map((c) => `<td>${formatReportCell(c.key, row[c.key])}</td>`).join('')}</tr>`)
        .join('');
      const kpiHtml = kpis.map((k) => `<div class="kpi"><span>${k.label}</span><strong>${k.value}</strong></div>`).join('');
      const html = `<!doctype html><html><head><title>${heading}</title>
      <style>
        body{font-family:Segoe UI,Arial,sans-serif;padding:24px;color:#111}
        h1{margin:0 0 8px;font-size:18px}
        .meta{color:#666;font-size:12px;margin-bottom:16px}
        .kpis{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}
        .kpi{border:1px solid #999;padding:8px 12px;min-width:110px}
        .kpi span{display:block;font-size:11px;color:#666}
        table{width:100%;border-collapse:collapse;font-size:11px}
        th,td{border:1px solid #444;padding:6px 8px;text-align:left}
        th{background:#e5e5e5}
      </style></head><body>
      <h1>${heading}</h1>
      <div class="meta">Generated ${new Date().toLocaleString('en-IN')} · ${exportRows.length} rows</div>
      <div class="kpis">${kpiHtml}</div>
      <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
      <script>window.onload=()=>window.print()</script>
      </body></html>`;
      const w = window.open('', '_blank', 'width=1000,height=800');
      if (!w) return toast.error('Allow popups for PDF');
      w.document.write(html);
      w.document.close();
      setDlOpen(false);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'PDF export failed');
    }
  };

  const footerTotals = useMemo(() => {
    const map: Record<string, string> = {};
    if (summary.income != null) map.credit = moneyInr(summary.income);
    if (summary.expense != null) map.debit = moneyInr(summary.expense);
    if (summary.total_credit != null) map.credit = moneyInr(summary.total_credit);
    if (summary.total_debit != null) map.debit = moneyInr(summary.total_debit);
    if (summary.closing_balance != null) map.running_balance = moneyInr(summary.closing_balance);
    if (summary.expense != null && (type === 'expense' || type === 'spent')) map.amount = moneyInr(summary.expense);
    if (summary.income != null && type !== 'expense') map.amount = moneyInr(summary.income);
    return map;
  }, [summary, type]);

  return (
    <div className="rs-page">
      <div className="rs-panel">
        <ReportHeader
          title={heading}
          subtitle={`Total count: ${totalRecords}`}
          icon={icon}
          search={search}
          onSearchChange={setSearch}
          onSearchSubmit={runSearch}
          searchPlaceholder="Search finance…"
          filterCount={activeFilterCount}
          onOpenFilters={() => {
            setDraft({ ...applied });
            setFiltersOpen(true);
          }}
          downloadOpen={dlOpen}
          onToggleDownload={() => setDlOpen((v) => !v)}
          downloadRef={dlRef}
          onExcel={downloadExcel}
          onCsv={downloadCsv}
          onPdf={downloadPdf}
          onPrint={downloadPdf}
          onClearAll={clearAll}
          clearDisabled={!search && !activeFilterCount}
        />

        <div className="rs-body">
          {loading ? (
            <div className="rs-loading"><Loader /><p>Loading…</p></div>
          ) : (
            <>
              <ReportKpis items={kpis} />
              <ReportTable
                title={heading}
                columns={columns}
                rows={rows}
                emptyText="No records found."
                serverPaging={
                  pagination
                    ? {
                        page: pagination.page || page,
                        page_size: pagination.page_size || pageSize,
                        total: pagination.total || 0,
                        total_pages: pagination.total_pages || 1,
                        onPageChange: setPage,
                        onPageSizeChange: (n) => {
                          setPageSize(n);
                          setPage(1);
                        },
                        footerTotals,
                      }
                    : null
                }
              />
            </>
          )}
        </div>
      </div>

      {filtersOpen &&
        createPortal(
          <div className={`rs-overlay ${filtersVisible ? 'is-open' : ''}`}>
            <div className="rs-backdrop" onClick={() => setFiltersOpen(false)} />
            <aside className="rs-offcanvas">
              <button type="button" className="rs-oc-close" onClick={() => setFiltersOpen(false)}><X size={16} /></button>
              <div className="rs-oc-head">
                <h2>Filters</h2>
                <p>Set date and conditions, then apply</p>
              </div>
              <div className="rs-oc-body">
                <div className="rs-date-presets">
                  {DATE_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      className={activePreset === p.key ? 'is-active' : ''}
                      onClick={() => {
                        const range = datePreset(p.key);
                        setActivePreset(p.key);
                        setDraft((f) => ({ ...f, ...range }));
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="rs-oc-dates">
                  <label>From date
                    <input
                      className="rs-input"
                      type="date"
                      value={draft.date_from}
                      onChange={(e) => {
                        setActivePreset('');
                        setDraft((f) => ({ ...f, date_from: e.target.value }));
                      }}
                    />
                  </label>
                  <label>To date
                    <input
                      className="rs-input"
                      type="date"
                      value={draft.date_to}
                      onChange={(e) => {
                        setActivePreset('');
                        setDraft((f) => ({ ...f, date_to: e.target.value }));
                      }}
                    />
                  </label>
                </div>
                {type !== 'billing' && (
                  <>
                    <label>Entry type
                      <select className="rs-input" value={draft.entry_type} onChange={(e) => setDraft((f) => ({ ...f, entry_type: e.target.value }))}>
                        <option value="">All</option>
                        <option value="income">Income</option>
                        <option value="expense">Expense</option>
                      </select>
                    </label>
                    <label>Category
                      <input className="rs-input" value={draft.category} onChange={(e) => setDraft((f) => ({ ...f, category: e.target.value }))} placeholder="Category" />
                    </label>
                  </>
                )}
                {type === 'billing' && (
                  <label>Status
                    <select className="rs-input" value={draft.entry_type} onChange={(e) => setDraft((f) => ({ ...f, entry_type: e.target.value }))}>
                      <option value="">All</option>
                      <option value="draft">Draft</option>
                      <option value="sent">Sent</option>
                      <option value="paid">Paid</option>
                      <option value="overdue">Overdue</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </label>
                )}
              </div>
              <div className="rs-oc-footer">
                <button type="button" className="rs-btn-ghost" onClick={clearFilters}>Clear</button>
                <button type="button" className="rs-btn-primary" onClick={applyFilters}>Apply Filters</button>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}
