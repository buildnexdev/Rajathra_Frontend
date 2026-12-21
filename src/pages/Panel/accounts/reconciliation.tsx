/**
 * Payment Reconciliation — match statement vs book (POS / ecommerce / bank).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  GitCompareArrows,
  Eye,
  Pencil,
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
  if (v === 'matched') return 'is-ok';
  if (['partially_matched', 'under_review', 'open'].includes(v)) return 'is-info';
  if (v === 'unmatched') return 'is-bad';
  return 'is-warn';
}

const EMPTY = {
  account_name: '',
  account_type: 'bank',
  reconciliation_date: new Date().toISOString().slice(0, 10),
  statement_amount: '',
  book_amount: '',
  status: 'open',
  notes: '',
  source_refs: [] as any[],
};

export default function ReconciliationPage() {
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
  const [form, setForm] = useState<any | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [viewItem, setViewItem] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [candidates, setCandidates] = useState<{ orders: any[]; pos_payments: any[] }>({ orders: [], pos_payments: [] });

  const load = async (overrides?: { q?: string; date_from?: string; date_to?: string; status?: string }) => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/accounts/reconciliation', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          date_from: (overrides?.date_from ?? dateFrom) || undefined,
          date_to: (overrides?.date_to ?? dateTo) || undefined,
          status: (overrides?.status ?? status) || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
      setStatuses(data.statuses || []);
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load reconciliations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = async () => {
    setEditId(null);
    setForm({ ...EMPTY });
    try {
      const { data } = await apiClient.get('/panel/accounts/reconciliation/candidates', {
        params: { date_from: dateFrom || undefined, date_to: dateTo || undefined },
      });
      setCandidates({ orders: data.orders || [], pos_payments: data.pos_payments || [] });
    } catch {
      setCandidates({ orders: [], pos_payments: [] });
    }
  };

  const openEdit = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/accounts/reconciliation/${row.id}`);
      const item = data.item;
      setEditId(item.id);
      setForm({
        account_name: item.account_name,
        account_type: item.account_type,
        reconciliation_date: item.reconciliation_date,
        statement_amount: String(item.statement_amount),
        book_amount: String(item.book_amount),
        status: item.status,
        notes: item.notes || '',
        source_refs: item.source_refs || [],
      });
      const cand = await apiClient.get('/panel/accounts/reconciliation/candidates');
      setCandidates({ orders: cand.data.orders || [], pos_payments: cand.data.pos_payments || [] });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load record');
    }
  };

  const fetchBook = async () => {
    if (!form) return;
    try {
      const { data } = await apiClient.get('/panel/accounts/reconciliation/book-amount', {
        params: {
          account_type: form.account_type,
          date_from: form.reconciliation_date,
          date_to: form.reconciliation_date,
        },
      });
      setForm((f: any) => ({ ...f, book_amount: String(data.book_amount ?? 0) }));
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not compute book amount');
    }
  };

  const difference = form
    ? Number(form.statement_amount || 0) - Number(form.book_amount || 0)
    : 0;

  const save = async () => {
    if (!form?.account_name?.trim()) {
      toast.error('Account is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        statement_amount: Number(form.statement_amount || 0),
        book_amount: Number(form.book_amount || 0),
      };
      if (editId) {
        await apiClient.put(`/panel/accounts/reconciliation/${editId}`, payload);
        toast.success('Reconciliation updated');
      } else {
        await apiClient.post('/panel/accounts/reconciliation', payload);
        toast.success('Reconciliation created');
      }
      setForm(null);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const header = ['Date', 'Account', 'Type', 'Statement', 'Book', 'Difference', 'Status', 'Notes'];
    const lines = items.map((r) =>
      [r.reconciliation_date, r.account_name, r.account_type, r.statement_amount, r.book_amount, r.difference, r.status, r.notes]
        .map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'payment-reconciliation.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleRef = (ref: any) => {
    setForm((f: any) => {
      const list = Array.isArray(f.source_refs) ? [...f.source_refs] : [];
      const idx = list.findIndex((x) => x.source_ref === ref.source_ref);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(ref);
      const book = list.reduce((s, x) => s + Number(x.amount || 0), 0);
      return { ...f, source_refs: list, book_amount: list.length ? String(book) : f.book_amount };
    });
  };

  return (
    <div className="fn-page">
      <div className="fn-panel">
        <PageHeader
          title="Payment Reconciliation"
          icon={<GitCompareArrows size={16} strokeWidth={1.75} />}
          subtitle="Difference = Statement amount − Book amount · match POS & ecommerce payments"
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load()}
          searchPlaceholder="Search…"
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
            load({ date_from: range.from, date_to: range.to });
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          filterSlot={
            <select
              className="panel-page-header-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          }
          showExport
          onExport={exportCsv}
          exportLabel="Excel"
          showPrimaryAction
          primaryActionLabel="Add"
          onPrimaryAction={openCreate}
        />

        <div className="fn-dash">
          <div className="fn-dash-card tone-entries"><span>Records</span><strong>{Number(summary.count || 0)}</strong></div>
          <div className="fn-dash-card tone-income"><span>Matched</span><strong>{Number(summary.matched || 0)}</strong></div>
          <div className="fn-dash-card tone-pending"><span>Open / review</span><strong>{Number(summary.open || 0)}</strong></div>
          <div className="fn-dash-card tone-expense"><span>|Difference|</span><strong>{money(summary.total_difference)}</strong></div>
        </div>

        {loading ? (
          <div className="fn-loading"><Loader /></div>
        ) : items.length === 0 ? (
          <div className="fn-empty">
            <div className="fn-empty-icon"><GitCompareArrows size={28} /></div>
            <h3>No reconciliations yet</h3>
            <p>Add a statement amount and match it against book payments.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="fn-table-wrap">
            <table className="fn-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Statement</th>
                  <th>Book</th>
                  <th>Difference</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.reconciliation_date}</td>
                    <td>{row.account_name}</td>
                    <td>{row.account_type}</td>
                    <td>{money(row.statement_amount)}</td>
                    <td>{money(row.book_amount)}</td>
                    <td><strong>{money(row.difference)}</strong></td>
                    <td><span className={`fn-badge ${statusClass(row.status)}`}>{String(row.status).replace(/_/g, ' ')}</span></td>
                    <td>
                      <div className="fn-actions">
                        <button type="button" className="act-view" title="View" onClick={() => setViewItem(row)}><Eye size={14} /></button>
                        <button type="button" className="act-edit" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>
                      </div>
                    </td>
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
        )}
      </div>

      {form && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setForm(null)} />
          <aside className="fn-drawer" style={{ maxWidth: 560 }}>
            <button type="button" className="fn-close" onClick={() => setForm(null)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>{editId ? 'Edit reconciliation' : 'Add reconciliation'}</h2>
              <p>Difference = Statement − Book</p>
            </div>
            <div className="fn-form">
              <label>Account name
                <input className="fn-input" value={form.account_name} onChange={(e) => setForm({ ...form, account_name: e.target.value })} placeholder="HDFC / Cash / Razorpay" />
              </label>
              <label>Account type
                <select className="fn-select" value={form.account_type} onChange={(e) => setForm({ ...form, account_type: e.target.value })}>
                  <option value="bank">Bank</option>
                  <option value="cash">Cash</option>
                  <option value="gateway">Payment gateway</option>
                </select>
              </label>
              <label>Reconciliation date
                <input className="fn-input" type="date" value={form.reconciliation_date} onChange={(e) => setForm({ ...form, reconciliation_date: e.target.value })} />
              </label>
              <label>Statement amount
                <input className="fn-input" type="number" step="0.01" value={form.statement_amount} onChange={(e) => setForm({ ...form, statement_amount: e.target.value })} />
              </label>
              <label>Book amount
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="fn-input" type="number" step="0.01" value={form.book_amount} onChange={(e) => setForm({ ...form, book_amount: e.target.value })} style={{ flex: 1 }} />
                  <button type="button" className="fn-btn ghost" onClick={fetchBook}>Compute</button>
                </div>
              </label>
              <div className="fn-meta">
                <div><span>Difference</span><strong>{money(difference)}</strong></div>
              </div>
              <label>Status
                <select className="fn-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {(statuses.length ? statuses : ['open', 'matched', 'partially_matched', 'unmatched', 'under_review']).map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </label>
              <label>Notes
                <textarea className="fn-input" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </label>

              <p className="fn-section-label">Match transactions</p>
              <div style={{ maxHeight: 180, overflow: 'auto', marginBottom: 12 }}>
                {[...candidates.orders, ...candidates.pos_payments].slice(0, 40).map((c) => {
                  const checked = (form.source_refs || []).some((x: any) => x.source_ref === c.source_ref);
                  return (
                    <label key={c.source_ref} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 6 }}>
                      <input type="checkbox" checked={checked} onChange={() => toggleRef(c)} />
                      <span style={{ flex: 1 }}>{c.label}</span>
                      <span className="mono">{money(c.amount)}</span>
                    </label>
                  );
                })}
              </div>

              <button type="button" className="fn-btn primary" disabled={saving} onClick={save}>
                {saving ? 'Saving…' : 'Save reconciliation'}
              </button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewItem && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setViewItem(null)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setViewItem(null)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>{viewItem.account_name}</h2>
              <p>{viewItem.reconciliation_date}</p>
            </div>
            <div className="fn-meta">
              <div><span>Statement</span><strong>{money(viewItem.statement_amount)}</strong></div>
              <div><span>Book</span><strong>{money(viewItem.book_amount)}</strong></div>
              <div><span>Difference</span><strong>{money(viewItem.difference)}</strong></div>
              <div><span>Status</span><strong>{String(viewItem.status).replace(/_/g, ' ')}</strong></div>
              <div><span>Notes</span><strong>{viewItem.notes || '—'}</strong></div>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
