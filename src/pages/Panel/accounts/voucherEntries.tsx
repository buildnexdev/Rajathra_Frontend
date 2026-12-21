/**
 * Expense Entry / Income Entry — shared voucher UI with dashboard + workflow.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Wallet,
  Pencil,
  Eye,
  Trash2,
  X,
  Save,
  Check,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import './finance.scss';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  pending: 'Pending',
  approved: 'Approved',
  posted: 'Posted',
  rejected: 'Rejected',
};

const PAID_BY = [
  { key: 'cash', label: 'Cash' },
  { key: 'bank', label: 'Bank' },
  { key: 'business_account', label: 'Business Account' },
];

const PAY_METHODS = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'card', label: 'Card' },
  { key: 'bank_transfer', label: 'Bank Transfer' },
];

const DASH = [
  { key: 'total_income', label: 'Total Income', tone: 'tone-income' },
  { key: 'total_expenses', label: 'Total Expenses', tone: 'tone-expense' },
  { key: 'net_cash_flow', label: 'Net Cash Flow', tone: 'tone-net' },
  { key: 'pending_income', label: 'Pending Income', tone: 'tone-pending' },
  { key: 'pending_expenses', label: 'Pending Expenses', tone: 'tone-pending' },
  { key: 'monthly_income', label: 'Monthly Income', tone: 'tone-income' },
  { key: 'monthly_expenses', label: 'Monthly Expenses', tone: 'tone-expense' },
];

function money(v: unknown) {
  return `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function statusClass(s: string) {
  if (s === 'posted' || s === 'approved') return 'is-ok';
  if (s === 'pending') return 'is-info';
  if (s === 'rejected') return 'is-bad';
  return 'is-warn';
}

function emptyForm(_isIncome: boolean) {
  return {
    title: '',
    category_id: '',
    amount: '',
    entry_date: new Date().toISOString().slice(0, 10),
    paid_by: 'cash',
    payment_method: 'cash',
    party_name: '',
    reference_number: '',
    notes: '',
    status: 'draft',
    received_by: 'cash',
    received_from: '',
  };
}

type Props = { kind: 'expense' | 'income' };

export default function VoucherEntriesPage({ kind }: Props) {
  const isIncome = kind === 'income';
  const listPath = isIncome ? '/panel/accounts/income' : '/panel/accounts/expenses';
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'finance', 'create');
  const canEdit = hasRight(rights, user, 'finance', 'edit');
  const canDelete = hasRight(rights, user, 'finance', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [viewData, setViewData] = useState<{ item: any; history: any[] } | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm(isIncome));
  const [busy, setBusy] = useState(false);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);

  const load = async (overrides?: { q?: string; status?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const { data } = await apiClient.get(listPath, {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          status: (overrides?.status ?? statusFilter) || undefined,
          date_from: (overrides?.date_from ?? dateFrom) || undefined,
          date_to: (overrides?.date_to ?? dateTo) || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || `Failed to load ${kind} entries`);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const { data } = await apiClient.get('/panel/accounts/categories', {
        params: { kind, status: 'active' },
      });
      setCategories(data.items || []);
    } catch {
      setCategories([]);
    }
  };

  useEffect(() => {
    load();
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const exportCsv = () => {
    const header = ['ID', 'Title', 'Category', 'Amount', 'Date', 'Method', 'Party', 'Status'];
    const lines = items.map((r) =>
      [r.voucher_no, r.title, r.category_name, r.amount, r.entry_date, r.payment_method, r.party_name, r.status]
        .map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind}-entries.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openCreate = () => {
    setForm(emptyForm(isIncome));
    setCreateOpen(true);
  };

  const openEdit = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/accounts/vouchers/${row.id}`);
      const item = data.item;
      setEditing(item);
      setForm({
        title: item.title || '',
        category_id: item.category_id ? String(item.category_id) : '',
        amount: String(item.amount || ''),
        entry_date: item.entry_date || '',
        paid_by: item.paid_by || 'cash',
        payment_method: item.payment_method || 'cash',
        party_name: item.party_name || '',
        reference_number: item.reference_number || '',
        notes: item.notes || '',
        status: item.status || 'draft',
        received_by: item.paid_by || 'cash',
        received_from: item.party_name || '',
      });
      setEditOpen(true);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load entry');
    }
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/accounts/vouchers/${row.id}`);
      setViewData(data);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load entry');
    }
  };

  const payloadFromForm = () => ({
    title: form.title,
    category_id: form.category_id || undefined,
    amount: Number(form.amount),
    entry_date: form.entry_date,
    paid_by: isIncome ? form.received_by : form.paid_by,
    received_by: form.received_by,
    payment_method: form.payment_method,
    party_name: isIncome ? form.received_from || form.party_name : form.party_name,
    vendor: form.party_name,
    received_from: form.received_from,
    reference_number: form.reference_number,
    notes: form.notes,
    status: form.status,
  });

  const onCreate = async () => {
    setBusy(true);
    try {
      await apiClient.post(listPath, payloadFromForm());
      toast.success(isIncome ? 'Income created' : 'Expense created');
      setCreateOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Create failed');
    } finally {
      setBusy(false);
    }
  };

  const onUpdate = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await apiClient.put(`/panel/accounts/vouchers/${editing.id}`, payloadFromForm());
      toast.success('Entry updated');
      setEditOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (row: any, status: string) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await apiClient.put(`/panel/accounts/vouchers/${row.id}`, {
        status,
        note: `Marked ${STATUS_LABELS[status] || status}`,
      });
      toast.success(`Marked ${STATUS_LABELS[status] || status}`);
      load();
      if (viewData?.item?.id === row.id) openView(row);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Status update failed');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (row: any) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete ${row.voucher_no}?`)) return;
    try {
      await apiClient.delete(`/panel/accounts/vouchers/${row.id}`);
      toast.success('Deleted');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  const onUpload = async (file: File | null, id: number) => {
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('attachment', file);
      await apiClient.post(`/panel/accounts/vouchers/${id}/attachment`, body);
      toast.success('Attachment uploaded');
      load();
      if (editing?.id === id) openEdit({ id });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const formFields = (mode: 'create' | 'edit') => (
    <div className="fn-grid">
      <label className="span-2">Title
        <input className="fn-input" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
      </label>
      <label>Category
        <select className="fn-input" value={form.category_id} onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}>
          <option value="">Select category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label>Amount
        <input className="fn-input" type="number" min={0} step="0.01" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
      </label>
      <label>{isIncome ? 'Income date' : 'Expense date'}
        <input className="fn-input" type="date" value={form.entry_date} onChange={(e) => setForm((f) => ({ ...f, entry_date: e.target.value }))} />
      </label>
      <label>{isIncome ? 'Received by' : 'Paid by'}
        <select
          className="fn-input"
          value={isIncome ? form.received_by : form.paid_by}
          onChange={(e) => setForm((f) => (isIncome ? { ...f, received_by: e.target.value } : { ...f, paid_by: e.target.value }))}
        >
          {PAID_BY.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
      </label>
      <label>Payment method
        <select className="fn-input" value={form.payment_method} onChange={(e) => setForm((f) => ({ ...f, payment_method: e.target.value }))}>
          {PAY_METHODS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
      </label>
      <label>{isIncome ? 'Received from' : 'Vendor / Paid to'}
        <input
          className="fn-input"
          value={isIncome ? form.received_from : form.party_name}
          onChange={(e) => setForm((f) => (isIncome ? { ...f, received_from: e.target.value } : { ...f, party_name: e.target.value }))}
        />
      </label>
      <label>Reference number
        <input className="fn-input" value={form.reference_number} onChange={(e) => setForm((f) => ({ ...f, reference_number: e.target.value }))} />
      </label>
      <label>Status
        <select className="fn-input" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k} disabled={k === 'posted' && mode === 'create'}>{v}</option>
          ))}
        </select>
      </label>
      <label className="span-2">Notes
        <textarea className="fn-input" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
      </label>
    </div>
  );

  const breakdown = useMemo(() => summary.category_breakdown || [], [summary]);

  return (
    <div className="fn-page">
      <div className="fn-panel">
        <PageHeader
          title={isIncome ? 'Income Entry' : 'Expense Entry'}
          icon={<Wallet size={16} strokeWidth={1.75} />}
          subtitle="Approval workflow · only posted entries update cash/bank books"
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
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
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                load({ status: e.target.value });
              }}
            >
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          }
          showExport
          onExport={exportCsv}
          exportLabel="Export"
          showPrimaryAction={canCreate}
          primaryActionLabel="New"
          onPrimaryAction={openCreate}
        />

        <div className="fn-dash">
          {DASH.map((card) => (
            <div key={card.key} className={`fn-dash-card ${card.tone}`}>
              <span>{card.label}</span>
              <strong>{money(summary[card.key])}</strong>
            </div>
          ))}
        </div>

        {breakdown.length > 0 && (
          <>
            <p className="fn-section-label">Category-wise expense breakdown (posted)</p>
            <div className="fn-dash">
              {breakdown.map((row: any) => (
                <div key={row.category} className="fn-dash-card tone-cat">
                  <span>{row.category}</span>
                  <strong>{money(row.total)}</strong>
                </div>
              ))}
            </div>
          </>
        )}

        {loading ? (
          <div className="fn-loading"><Loader /></div>
        ) : items.length === 0 ? (
          <div className="fn-empty">
            <div className={`fn-empty-icon ${isIncome ? '' : ''}`}><Wallet size={28} /></div>
            <h3>No {kind} entries</h3>
            <p>Create a draft, submit for approval, then post to update balances.</p>
          </div>
        ) : (
          <>
            <div className="panel-table-shell">
            <div className="fn-table-wrap fn-desktop-only">
              <table className="fn-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Date</th>
                    <th>Method</th>
                    <th>{isIncome ? 'From' : 'Vendor'}</th>
                    <th>Status</th>
                    <th>Created by</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => (
                    <tr key={row.id}>
                      <td className="mono">{row.voucher_no}</td>
                      <td>{row.title}</td>
                      <td>{row.category_name || '—'}</td>
                      <td>{money(row.amount)}</td>
                      <td>{row.entry_date}</td>
                      <td style={{ textTransform: 'capitalize' }}>{String(row.payment_method || '').replace('_', ' ')}</td>
                      <td>{row.party_name || '—'}</td>
                      <td><span className={`fn-badge ${statusClass(row.status)}`}>{STATUS_LABELS[row.status] || row.status}</span></td>
                      <td className="fn-muted">{row.created_by || '—'}</td>
                      <td>
                        <div className="fn-actions">
                          <button type="button" className="act-view" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                          {canEdit && !row.ledger_posted && (
                            <button type="button" className="act-edit" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>
                          )}
                          {canEdit && row.status === 'draft' && (
                            <button type="button" className="act-ok" title="Submit pending" onClick={() => setStatus(row, 'pending')}><Check size={14} /></button>
                          )}
                          {canEdit && row.status === 'pending' && (
                            <button type="button" className="act-ok" title="Approve" onClick={() => setStatus(row, 'approved')}><Check size={14} /></button>
                          )}
                          {canEdit && row.status === 'approved' && (
                            <button type="button" className="act-ok" title="Post to books" onClick={() => setStatus(row, 'posted')}><Check size={14} /></button>
                          )}
                          {canDelete && !row.ledger_posted && (
                            <button type="button" className="act-del" title="Delete" onClick={() => onDelete(row)}><Trash2 size={14} /></button>
                          )}
                        </div>
                      </td>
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
                      <strong>{row.title}</strong>
                      <div className="mono fn-muted">{row.voucher_no}</div>
                    </div>
                    <span className={`fn-badge ${statusClass(row.status)}`}>{STATUS_LABELS[row.status] || row.status}</span>
                  </div>
                  <div className="fn-mobile-card-grid">
                    <div><span>Amount</span><strong>{money(row.amount)}</strong></div>
                    <div><span>Date</span><strong>{row.entry_date}</strong></div>
                    <div><span>Category</span><strong>{row.category_name || '—'}</strong></div>
                    <div><span>Method</span><strong style={{ textTransform: 'capitalize' }}>{String(row.payment_method || '').replace('_', ' ')}</strong></div>
                  </div>
                  <div className="fn-actions">
                    <button type="button" className="act-view" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                    {canEdit && !row.ledger_posted && (
                      <button type="button" className="act-edit" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>
                    )}
                    {canEdit && row.status === 'draft' && (
                      <button type="button" className="act-ok" title="Submit" onClick={() => setStatus(row, 'pending')}><Check size={14} /></button>
                    )}
                    {canEdit && row.status === 'pending' && (
                      <button type="button" className="act-ok" title="Approve" onClick={() => setStatus(row, 'approved')}><Check size={14} /></button>
                    )}
                    {canEdit && row.status === 'approved' && (
                      <button type="button" className="act-ok" title="Post" onClick={() => setStatus(row, 'posted')}><Check size={14} /></button>
                    )}
                    {canDelete && !row.ledger_posted && (
                      <button type="button" className="act-del" title="Delete" onClick={() => onDelete(row)}><Trash2 size={14} /></button>
                    )}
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
          </>
        )}
      </div>

      {createOpen && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setCreateOpen(false)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setCreateOpen(false)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>New {isIncome ? 'income' : 'expense'}</h2>
              <p>ID is auto-generated. Draft/pending do not affect balances.</p>
            </div>
            <div className="fn-form">
              {formFields('create')}
              <div className="fn-drawer-actions">
                <button type="button" className="fn-btn ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button type="button" className="fn-btn primary" disabled={busy} onClick={onCreate}><Save size={14} /> Save</button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {editOpen && editing && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setEditOpen(false)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setEditOpen(false)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>{editing.voucher_no}</h2>
              <p>Update details or move through the approval workflow.</p>
            </div>
            <div className="fn-form">
              {formFields('edit')}
              <label className="fn-upload">
                Receipt / attachment
                <input type="file" accept="image/*,.pdf" onChange={(e) => onUpload(e.target.files?.[0] || null, editing.id)} />
                {editing.attachment_url ? (
                  <a href={editing.attachment_url} target="_blank" rel="noreferrer" className="fn-muted">Preview / download</a>
                ) : null}
              </label>
              <div className="fn-drawer-actions">
                <button type="button" className="fn-btn ghost" onClick={() => setEditOpen(false)}>Cancel</button>
                <button type="button" className="fn-btn primary" disabled={busy || !canEdit} onClick={onUpdate}><Save size={14} /> Save</button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewData && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setViewData(null)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setViewData(null)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>{viewData.item.voucher_no}</h2>
              <p>
                <span className={`fn-badge ${statusClass(viewData.item.status)}`}>
                  {STATUS_LABELS[viewData.item.status] || viewData.item.status}
                </span>
                {' · '}{money(viewData.item.amount)}
              </p>
            </div>
            <div className="fn-form">
              <div className="fn-meta">
                <div><span>Title</span><strong>{viewData.item.title}</strong></div>
                <div><span>Category</span><strong>{viewData.item.category_name || '—'}</strong></div>
                <div><span>Date</span><strong>{viewData.item.entry_date}</strong></div>
                <div><span>Paid / received by</span><strong>{viewData.item.paid_by || '—'}</strong></div>
                <div><span>Payment method</span><strong>{viewData.item.payment_method || '—'}</strong></div>
                <div><span>Party</span><strong>{viewData.item.party_name || '—'}</strong></div>
                <div><span>Reference</span><strong>{viewData.item.reference_number || '—'}</strong></div>
                <div><span>Ledger</span><strong>{viewData.item.ledger_posted ? viewData.item.ledger_reference : 'Not posted'}</strong></div>
                <div><span>Created by</span><strong>{viewData.item.created_by || '—'}</strong></div>
              </div>
              {viewData.item.notes ? <div className="fn-zone-card"><strong>Notes</strong><p style={{ margin: '0.35rem 0 0' }}>{viewData.item.notes}</p></div> : null}
              {viewData.item.attachment_url ? (
                <div className="fn-proof">
                  <a href={viewData.item.attachment_url} target="_blank" rel="noreferrer">
                    <img src={viewData.item.attachment_url} alt="Receipt" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    Preview / download attachment
                  </a>
                </div>
              ) : null}
              <h3>Transaction history</h3>
              <ul className="fn-audit">
                {(viewData.history || []).length === 0 ? (
                  <li><span>No history yet</span></li>
                ) : (
                  viewData.history.map((h: any) => (
                    <li key={h.historyID}>
                      <strong>{STATUS_LABELS[h.to_status] || h.to_status}</strong>
                      <span>{h.note || '—'}</span>
                      <em>{h.created_by_name || 'System'} · {h.created_at ? new Date(h.created_at).toLocaleString('en-IN') : ''}</em>
                    </li>
                  ))
                )}
              </ul>
              <div className="fn-drawer-actions">
                {canEdit && viewData.item.status === 'pending' && (
                  <button type="button" className="fn-btn primary" disabled={busy} onClick={() => setStatus(viewData.item, 'approved')}>Approve</button>
                )}
                {canEdit && viewData.item.status === 'approved' && (
                  <button type="button" className="fn-btn amber" disabled={busy} onClick={() => setStatus(viewData.item, 'posted')}>Post to books</button>
                )}
                {canEdit && ['draft', 'pending', 'approved'].includes(viewData.item.status) && (
                  <button type="button" className="fn-btn rose" disabled={busy} onClick={() => setStatus(viewData.item, 'rejected')}>Reject</button>
                )}
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}

export function ExpenseEntryPage() {
  return <VoucherEntriesPage kind="expense" />;
}

export function IncomeEntryPage() {
  return <VoucherEntriesPage kind="income" />;
}
