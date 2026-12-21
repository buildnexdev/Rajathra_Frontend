/**
 * Finance reports — ledgers, tax, P&L, balance sheet, AP/AR.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  Users,
  Truck,
  Receipt,
  TrendingUp,
  Scale,
  HandCoins,
  WalletCards,
  Eye,
  X,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import './finance.scss';

function money(v: unknown) {
  return `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function statusClass(s: string) {
  const v = String(s || '').toLowerCase();
  if (['paid', 'matched'].includes(v)) return 'is-ok';
  if (['partially_paid', 'partial', 'partially_matched', 'under_review'].includes(v)) return 'is-info';
  if (['unpaid', 'overdue', 'unmatched'].includes(v)) return 'is-bad';
  return 'is-warn';
}

function exportCsv(filename: string, header: string[], rows: any[][]) {
  const lines = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','));
  const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportPdf(title: string, header: string[], rows: any[][]) {
  const w = window.open('', '_blank');
  if (!w) {
    toast.error('Popup blocked');
    return;
  }
  const body = rows
    .map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`)
    .join('');
  w.document.write(`<!doctype html><html><head><title>${title}</title>
    <style>body{font-family:sans-serif;padding:16px}table{width:100%;border-collapse:collapse;font-size:12px}
    th,td{border:1px solid #ddd;padding:6px;text-align:left}th{background:#f1f5f9}</style></head><body>
    <h1>${title}</h1><p>${new Date().toLocaleString('en-IN')}</p>
    <table><thead><tr>${header.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${body}</tbody></table></body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

type FilterBarProps = {
  q: string;
  setQ: (v: string) => void;
  datePeriod: DatePeriod;
  dateFrom: string;
  dateTo: string;
  onDatePeriodChange: (period: DatePeriod, range: { from: string; to: string }) => void;
  onCustomFromChange: (v: string) => void;
  onCustomToChange: (v: string) => void;
  onSearch: () => void;
  onExcel?: () => void;
  onPdf?: () => void;
  extra?: ReactNode;
  title: string;
  subtitle: string;
  icon: any;
  tone?: string;
};

function ReportShell({
  title,
  subtitle,
  icon: Icon,
  tone: _tone = '',
  q,
  setQ,
  datePeriod,
  dateFrom,
  dateTo,
  onDatePeriodChange,
  onCustomFromChange,
  onCustomToChange,
  onSearch,
  onExcel,
  onPdf,
  extra,
  summaryCards,
  loading,
  empty,
  children,
}: FilterBarProps & {
  summaryCards?: { label: string; value: string; tone?: string }[];
  loading: boolean;
  empty?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="fn-page">
      <div className="fn-panel">
        <PageHeader
          title={title}
          icon={<Icon size={16} strokeWidth={1.75} />}
          subtitle={subtitle}
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={onSearch}
          searchPlaceholder="Search…"
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={onDatePeriodChange}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={onCustomFromChange}
          onDateToChange={onCustomToChange}
          filterSlot={extra}
          showExport={Boolean(onExcel || onPdf)}
          exportHandlers={{
            onExcel: onExcel || undefined,
            onPdf: onPdf || undefined,
          }}
        />

        {summaryCards && summaryCards.length > 0 && (
          <div className="fn-dash">
            {summaryCards.map((c) => (
              <div key={c.label} className={`fn-dash-card ${c.tone || 'tone-entries'}`}>
                <span>{c.label}</span>
                <strong>{c.value}</strong>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div className="fn-loading"><Loader /></div>
        ) : empty ? (
          <div className="fn-empty">
            <div className="fn-empty-icon"><Icon size={28} /></div>
            <h3>No records</h3>
            <p>Data appears here from live sales, purchases and finance entries.</p>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

/* ─── Customer Ledger ─── */

export function CustomerLedgerPage() {
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [detail, setDetail] = useState<any | null>(null);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);

  const load = async (overrides?: { q?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const from = overrides?.date_from ?? dateFrom;
      const to = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/accounts/customer-ledger', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          date_from: from || undefined,
          date_to: to || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load customer ledger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openDetail = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/accounts/customer-ledger/${encodeURIComponent(row.customer_name)}`, {
        params: { date_from: dateFrom || undefined, date_to: dateTo || undefined },
      });
      setDetail(data);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load history');
    }
  };

  return (
    <ReportShell
      title="Customer Ledger"
      subtitle="Sales, payments and outstanding by customer"
      icon={Users}
      tone="is-bank"
      q={q} setQ={setQ}
      datePeriod={datePeriod}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onDatePeriodChange={(p, range) => {
        setDatePeriod(p);
        setDateFrom(range.from);
        setDateTo(range.to);
        load({ date_from: range.from, date_to: range.to });
      }}
      onCustomFromChange={setDateFrom}
      onCustomToChange={setDateTo}
      onSearch={() => load()}
      onExcel={() => exportCsv('customer-ledger.csv', ['Customer', 'Group', 'Documents', 'Sales', 'Payments', 'Outstanding'], items.map((r) => [r.customer_name, r.customer_group, r.total_documents, r.total_sales, r.total_payments, r.outstanding]))}
      onPdf={() => exportPdf('Customer Ledger', ['Customer', 'Group', 'Sales', 'Outstanding'], items.map((r) => [r.customer_name, r.customer_group, money(r.total_sales), money(r.outstanding)]))}
      loading={loading}
      empty={!items.length}
      summaryCards={[
        { label: 'Customers', value: String(summary.customers || 0), tone: 'tone-entries' },
        { label: 'Total sales', value: money(summary.total_sales), tone: 'tone-net' },
        { label: 'Payments', value: money(summary.total_payments), tone: 'tone-income' },
        { label: 'Outstanding', value: money(summary.outstanding), tone: 'tone-pending' },
      ]}
    >
      <div className="panel-table-shell">
      <div className="fn-table-wrap fn-desktop-only">
        <table className="fn-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Group</th>
              <th>Documents</th>
              <th>Total sales</th>
              <th>Payments</th>
              <th>Outstanding</th>
              <th>View</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.customer_name}>
                <td>{row.customer_name}</td>
                <td>{row.customer_group}</td>
                <td>{row.total_documents}</td>
                <td>{money(row.total_sales)}</td>
                <td>{money(row.total_payments)}</td>
                <td><strong>{money(row.outstanding)}</strong></td>
                <td><button type="button" className="act-view" onClick={() => openDetail(row)}><Eye size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="fn-mobile-list">
        {pageRows.map((row) => (
          <article key={row.customer_name} className="fn-mobile-card">
            <div className="fn-mobile-card-head">
              <div><strong>{row.customer_name}</strong><div className="fn-muted">{row.customer_group}</div></div>
              <button type="button" className="act-view" onClick={() => openDetail(row)}><Eye size={14} /></button>
            </div>
            <div className="fn-mobile-card-grid">
              <div><span>Sales</span><strong>{money(row.total_sales)}</strong></div>
              <div><span>Outstanding</span><strong>{money(row.outstanding)}</strong></div>
            </div>
          </article>
        ))}
      </div>
      {total > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      </div>
      {detail && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setDetail(null)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setDetail(null)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>{detail.customer_name}</h2>
              <p>Transaction history with source references</p>
            </div>
            <div className="fn-table-wrap">
              <table className="fn-table">
                <thead>
                  <tr><th>Date</th><th>Invoice</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {(detail.items || []).map((r: any) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td className="mono">{r.invoice_no}</td>
                      <td>{money(r.total)}</td>
                      <td>{money(r.paid)}</td>
                      <td>{money(r.balance)}</td>
                      <td><span className={`fn-badge ${statusClass(r.payment_status)}`}>{r.payment_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </ReportShell>
  );
}

/* ─── Supplier Ledger ─── */

export function SupplierLedgerPage() {
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [detail, setDetail] = useState<any | null>(null);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);

  const load = async (overrides?: { q?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const from = overrides?.date_from ?? dateFrom;
      const to = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/accounts/supplier-ledger', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          date_from: from || undefined,
          date_to: to || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load supplier ledger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openDetail = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/accounts/supplier-ledger/${encodeURIComponent(row.supplier_name)}`, {
        params: { date_from: dateFrom || undefined, date_to: dateTo || undefined },
      });
      setDetail(data);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load history');
    }
  };

  return (
    <ReportShell
      title="Supplier Ledger"
      subtitle="Purchases, payments and outstanding by supplier"
      icon={Truck}
      tone="is-expense"
      q={q} setQ={setQ}
      datePeriod={datePeriod}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onDatePeriodChange={(p, range) => {
        setDatePeriod(p);
        setDateFrom(range.from);
        setDateTo(range.to);
        load({ date_from: range.from, date_to: range.to });
      }}
      onCustomFromChange={setDateFrom}
      onCustomToChange={setDateTo}
      onSearch={() => load()}
      onExcel={() => exportCsv('supplier-ledger.csv', ['Supplier', 'Documents', 'Purchase', 'Payments', 'Outstanding'], items.map((r) => [r.supplier_name, r.total_documents, r.total_purchase, r.total_payments, r.outstanding]))}
      onPdf={() => exportPdf('Supplier Ledger', ['Supplier', 'Purchase', 'Outstanding'], items.map((r) => [r.supplier_name, money(r.total_purchase), money(r.outstanding)]))}
      loading={loading}
      empty={!items.length}
      summaryCards={[
        { label: 'Suppliers', value: String(summary.suppliers || 0) },
        { label: 'Purchases', value: money(summary.total_purchase), tone: 'tone-expense' },
        { label: 'Payments', value: money(summary.total_payments), tone: 'tone-income' },
        { label: 'Outstanding', value: money(summary.outstanding), tone: 'tone-pending' },
      ]}
    >
      <div className="panel-table-shell">
      <div className="fn-table-wrap fn-desktop-only">
        <table className="fn-table">
          <thead>
            <tr>
              <th>Supplier</th>
              <th>Documents</th>
              <th>Purchase amount</th>
              <th>Payments</th>
              <th>Outstanding</th>
              <th>View</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.supplier_name}>
                <td>{row.supplier_name}</td>
                <td>{row.total_documents}</td>
                <td>{money(row.total_purchase)}</td>
                <td>{money(row.total_payments)}</td>
                <td><strong>{money(row.outstanding)}</strong></td>
                <td><button type="button" className="act-view" onClick={() => openDetail(row)}><Eye size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      </div>
      {detail && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setDetail(null)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setDetail(null)}><X size={16} /></button>
            <div className="fn-drawer-head"><h2>{detail.supplier_name}</h2><p>Purchase & payment history</p></div>
            <div className="fn-table-wrap">
              <table className="fn-table">
                <thead><tr><th>Date</th><th>Doc</th><th>Type</th><th>Amount</th><th>Balance</th><th>Status</th></tr></thead>
                <tbody>
                  {(detail.items || []).map((r: any) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td className="mono">{r.invoice_no || r.doc_no}</td>
                      <td>{r.type}</td>
                      <td>{money(r.amount)}</td>
                      <td>{money(r.balance)}</td>
                      <td><span className={`fn-badge ${statusClass(r.status)}`}>{r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </ReportShell>
  );
}

/* ─── Tax Summary ─── */

export function TaxSummaryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [groupBy, setGroupBy] = useState<'day' | 'month' | 'year'>('day');
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);

  const load = async (overrides?: { q?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const from = overrides?.date_from ?? dateFrom;
      const to = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/accounts/tax', {
        params: { date_from: from || undefined, date_to: to || undefined, group_by: groupBy },
      });
      let rows = data.items || [];
      const query = (overrides?.q ?? q).trim();
      if (query) rows = rows.filter((r: any) => String(r.period).includes(query));
      setItems(rows);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load tax summary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [groupBy]);

  return (
    <ReportShell
      title="Tax Summary"
      subtitle="CGST / SGST / IGST from actual invoice tax (sales place-of-supply + purchase payloads)"
      icon={Receipt}
      q={q} setQ={setQ}
      datePeriod={datePeriod}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onDatePeriodChange={(p, range) => {
        setDatePeriod(p);
        setDateFrom(range.from);
        setDateTo(range.to);
        load({ date_from: range.from, date_to: range.to });
      }}
      onCustomFromChange={setDateFrom}
      onCustomToChange={setDateTo}
      onSearch={() => load()}
      extra={(
        <select className="fn-select" value={groupBy} onChange={(e) => setGroupBy(e.target.value as any)}>
          <option value="day">Daily</option>
          <option value="month">Monthly</option>
          <option value="year">Yearly</option>
        </select>
      )}
      onExcel={() => exportCsv('tax-summary.csv', ['Period', 'Invoices', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total tax', 'Sales'], items.map((r) => [r.period, r.invoice_count, r.taxable_amount, r.cgst, r.sgst, r.igst, r.total_tax, r.total_sales]))}
      onPdf={() => exportPdf('Tax Summary', ['Period', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'], items.map((r) => [r.period, money(r.taxable_amount), money(r.cgst), money(r.sgst), money(r.igst), money(r.total_tax)]))}
      loading={loading}
      empty={!items.length}
      summaryCards={[
        { label: 'Invoices', value: String(summary.invoice_count || 0) },
        { label: 'Taxable', value: money(summary.taxable_amount), tone: 'tone-net' },
        { label: 'CGST', value: money(summary.cgst), tone: 'tone-cat' },
        { label: 'SGST', value: money(summary.sgst), tone: 'tone-cat' },
        { label: 'IGST', value: money(summary.igst), tone: 'tone-cat' },
        { label: 'Total tax', value: money(summary.total_tax), tone: 'tone-balance' },
      ]}
    >
      <div className="panel-table-shell">
      <div className="fn-table-wrap">
        <table className="fn-table">
          <thead>
            <tr>
              <th>Period</th>
              <th>Invoices</th>
              <th>Taxable</th>
              <th>CGST</th>
              <th>SGST</th>
              <th>IGST</th>
              <th>Total tax</th>
              <th>Total sales</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.period}>
                <td>{row.period}</td>
                <td>{row.invoice_count}</td>
                <td>{money(row.taxable_amount)}</td>
                <td>{money(row.cgst)}</td>
                <td>{money(row.sgst)}</td>
                <td>{money(row.igst)}</td>
                <td><strong>{money(row.total_tax)}</strong></td>
                <td>{money(row.total_sales)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      </div>
    </ReportShell>
  );
}

/* ─── Profit & Loss ─── */

export function ProfitLossPage() {
  const [lines, setLines] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(lines, 15);

  const load = async (overrides?: { q?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const from = overrides?.date_from ?? dateFrom;
      const to = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/accounts/profit-loss', {
        params: { date_from: from || undefined, date_to: to || undefined },
      });
      let rows = data.lines || [];
      const query = (overrides?.q ?? q).trim();
      if (query) rows = rows.filter((r: any) => String(r.label).toLowerCase().includes(query.toLowerCase()));
      setLines(rows);
      setSummary(data.summary || {});
    } catch (e: any) {
      setLines([]);
      toast.error(e.response?.data?.message || 'Failed to load P&L');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <ReportShell
      title="Profit & Loss"
      subtitle="Net sales − COGS + other income − expenses · inventory stock is not profit"
      icon={TrendingUp}
      tone="is-income"
      q={q} setQ={setQ}
      datePeriod={datePeriod}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onDatePeriodChange={(p, range) => {
        setDatePeriod(p);
        setDateFrom(range.from);
        setDateTo(range.to);
        load({ date_from: range.from, date_to: range.to });
      }}
      onCustomFromChange={setDateFrom}
      onCustomToChange={setDateTo}
      onSearch={() => load()}
      onExcel={() => exportCsv('profit-loss.csv', ['Line', 'Amount'], lines.map((r) => [r.label, r.amount]))}
      onPdf={() => exportPdf('Profit & Loss', ['Line', 'Amount'], lines.map((r) => [r.label, money(r.amount)]))}
      loading={loading}
      empty={!lines.length}
      summaryCards={[
        { label: 'Net sales', value: money(summary.net_sales), tone: 'tone-net' },
        { label: 'COGS', value: money(summary.cogs), tone: 'tone-expense' },
        { label: 'Gross profit', value: money(summary.gross_profit), tone: 'tone-income' },
        { label: 'Net profit', value: money(summary.net_profit), tone: 'tone-balance' },
      ]}
    >
      <div className="panel-table-shell">
      <div className="fn-table-wrap">
        <table className="fn-table">
          <thead><tr><th>Particulars</th><th>Amount</th></tr></thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.key}>
                <td><strong>{row.label}</strong></td>
                <td>{money(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      </div>
      {summary.note && <p className="fn-muted" style={{ padding: '0 1.2rem 1rem' }}>{summary.note}</p>}
    </ReportShell>
  );
}

/* ─── Balance Sheet ─── */

export function BalanceSheetPage() {
  const [lines, setLines] = useState<any[]>([]);
  const [check, setCheck] = useState<any>({});
  const [asOf, setAsOf] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(lines, 15);

  const load = async (overrides?: { q?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const to = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/accounts/balance-sheet', {
        params: { date_to: to || undefined },
      });
      let rows = data.lines || [];
      const query = (overrides?.q ?? q).trim();
      if (query) rows = rows.filter((r: any) => String(r.label).toLowerCase().includes(query.toLowerCase()));
      setLines(rows);
      setCheck(data.check || {});
      setAsOf(data.as_of || '');
    } catch (e: any) {
      setLines([]);
      toast.error(e.response?.data?.message || 'Failed to load balance sheet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <ReportShell
      title="Balance Sheet"
      subtitle={`Assets = Liabilities + Equity · as of ${asOf || 'today'}`}
      icon={Scale}
      tone="is-bank"
      q={q} setQ={setQ}
      datePeriod={datePeriod}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onDatePeriodChange={(p, range) => {
        setDatePeriod(p);
        setDateFrom(range.from);
        setDateTo(range.to);
        load({ date_to: range.to });
      }}
      onCustomFromChange={setDateFrom}
      onCustomToChange={setDateTo}
      onSearch={() => load()}
      onExcel={() => exportCsv('balance-sheet.csv', ['Section', 'Label', 'Amount'], lines.map((r) => [r.section, r.label, r.amount]))}
      onPdf={() => exportPdf('Balance Sheet', ['Section', 'Label', 'Amount'], lines.map((r) => [r.section, r.label, money(r.amount)]))}
      loading={loading}
      empty={!lines.length}
      summaryCards={[
        { label: 'Total assets', value: money(check.assets), tone: 'tone-balance' },
        { label: 'Liabilities + Equity', value: money(check.liabilities_plus_equity), tone: 'tone-net' },
        { label: 'Balanced', value: check.balanced ? 'Yes' : 'No', tone: check.balanced ? 'tone-income' : 'tone-expense' },
      ]}
    >
      <div className="panel-table-shell">
      <div className="fn-table-wrap">
        <table className="fn-table">
          <thead><tr><th>Section</th><th>Particulars</th><th>Amount</th></tr></thead>
          <tbody>
            {pageRows.map((row, i) => (
              <tr key={`${row.section}-${row.label}-${i}`}>
                <td>{row.section}</td>
                <td style={row.is_total ? { fontWeight: 700 } : undefined}>{row.label}</td>
                <td style={row.is_total ? { fontWeight: 700 } : undefined}>{money(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      </div>
    </ReportShell>
  );
}

/* ─── AP / AR shared ─── */

function PayableReceivablePage({ kind }: { kind: 'payable' | 'receivable' }) {
  const isAp = kind === 'payable';
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [statuses, setStatuses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);

  const load = async (overrides?: { q?: string; date_from?: string; date_to?: string; status?: string }) => {
    setLoading(true);
    try {
      const from = overrides?.date_from ?? dateFrom;
      const to = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get(isAp ? '/panel/accounts/payable' : '/panel/accounts/receivable', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          date_from: from || undefined,
          date_to: to || undefined,
          status: (overrides?.status ?? status) || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
      setStatuses(data.statuses || []);
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || `Failed to load accounts ${kind}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <ReportShell
      title={isAp ? 'Accounts Payable' : 'Accounts Receivable'}
      subtitle={isAp ? 'Supplier invoices and outstanding payables' : 'Customer invoices and outstanding receivables'}
      icon={isAp ? HandCoins : WalletCards}
      tone={isAp ? 'is-expense' : 'is-income'}
      q={q} setQ={setQ}
      datePeriod={datePeriod}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onDatePeriodChange={(p, range) => {
        setDatePeriod(p);
        setDateFrom(range.from);
        setDateTo(range.to);
        load({ date_from: range.from, date_to: range.to });
      }}
      onCustomFromChange={setDateFrom}
      onCustomToChange={setDateTo}
      onSearch={() => load()}
      extra={(
        <select className="fn-select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
      )}
      onExcel={() =>
        exportCsv(
          `accounts-${kind}.csv`,
          isAp
            ? ['Invoice', 'Supplier', 'Invoice date', 'Due', 'Amount', 'Paid', 'Outstanding', 'Status']
            : ['Invoice', 'Customer', 'Invoice date', 'Due', 'Amount', 'Received', 'Outstanding', 'Status'],
          items.map((r) =>
            isAp
              ? [r.invoice_number, r.supplier, r.invoice_date, r.due_date, r.invoice_amount, r.amount_paid, r.outstanding, r.payment_status]
              : [r.invoice_number, r.customer, r.invoice_date, r.due_date, r.invoice_amount, r.amount_received, r.outstanding, r.payment_status]
          )
        )
      }
      onPdf={() =>
        exportPdf(
          isAp ? 'Accounts Payable' : 'Accounts Receivable',
          ['Invoice', isAp ? 'Supplier' : 'Customer', 'Outstanding', 'Status'],
          items.map((r) => [r.invoice_number, isAp ? r.supplier : r.customer, money(r.outstanding), r.payment_status])
        )
      }
      loading={loading}
      empty={!items.length}
      summaryCards={[
        { label: 'Invoices', value: String(summary.invoices || 0) },
        { label: 'Invoice amount', value: money(summary.invoice_amount), tone: 'tone-net' },
        {
          label: isAp ? 'Amount paid' : 'Amount received',
          value: money(isAp ? summary.amount_paid : summary.amount_received),
          tone: 'tone-income',
        },
        { label: 'Outstanding', value: money(summary.outstanding), tone: 'tone-pending' },
        { label: 'Overdue', value: String(summary.overdue || 0), tone: 'tone-expense' },
      ]}
    >
      <div className="panel-table-shell">
      <div className="fn-table-wrap fn-desktop-only">
        <table className="fn-table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>{isAp ? 'Supplier' : 'Customer'}</th>
              <th>Invoice date</th>
              <th>Due date</th>
              <th>Amount</th>
              <th>{isAp ? 'Paid' : 'Received'}</th>
              <th>Outstanding</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.id}>
                <td className="mono">{row.invoice_number}</td>
                <td>{isAp ? row.supplier : row.customer}</td>
                <td>{row.invoice_date}</td>
                <td>{row.due_date || '—'}</td>
                <td>{money(row.invoice_amount)}</td>
                <td>{money(isAp ? row.amount_paid : row.amount_received)}</td>
                <td><strong>{money(row.outstanding)}</strong></td>
                <td><span className={`fn-badge ${statusClass(row.payment_status)}`}>{String(row.payment_status).replace(/_/g, ' ')}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="fn-mobile-list">
        {pageRows.map((row) => (
          <article key={row.id} className="fn-mobile-card">
            <div className="fn-mobile-card-head">
              <div>
                <strong className="mono">{row.invoice_number}</strong>
                <div className="fn-muted">{isAp ? row.supplier : row.customer}</div>
              </div>
              <span className={`fn-badge ${statusClass(row.payment_status)}`}>{String(row.payment_status).replace(/_/g, ' ')}</span>
            </div>
            <div className="fn-mobile-card-grid">
              <div><span>Amount</span><strong>{money(row.invoice_amount)}</strong></div>
              <div><span>Outstanding</span><strong>{money(row.outstanding)}</strong></div>
            </div>
          </article>
        ))}
      </div>
      {total > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      </div>
    </ReportShell>
  );
}

export function AccountsPayablePage() {
  return <PayableReceivablePage kind="payable" />;
}

export function AccountsReceivablePage() {
  return <PayableReceivablePage kind="receivable" />;
}
