/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: POS cash in and cash out linked to the active session
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Wallet, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import StatusFilter from '../../../components/panel/StatusFilter';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './cashManagement.scss';

const STATUSES = [
  { value: '', label: 'All status' },
  { value: 'draft', label: 'Draft' },
  { value: 'approved', label: 'Approved' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const TYPES = [
  { value: '', label: 'All types' },
  { value: 'cash_in', label: 'Cash In' },
  { value: 'cash_out', label: 'Cash Out' },
];

const REASONS = [
  'Opening cash',
  'Additional cash received',
  'Owner cash deposit',
  'Miscellaneous income',
  'Petty cash expenses',
  'Shop expenses',
  'Cash withdrawal',
  'Supplier-related cash expenses',
];

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function when(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function statusLabel(value: unknown) {
  return STATUSES.find((item) => item.value === value)?.label || String(value || '—');
}

function typeLabel(value: unknown) {
  return value === 'cash_out' ? 'Cash Out' : 'Cash In';
}

function emptyForm(cashier: string, sessionNo: string) {
  return {
    id: 0,
    title: '',
    txn_type: 'cash_in',
    cashier_name: cashier,
    session_no: sessionNo,
    status: 'draft',
    amount: '',
    reason: '',
    payment_method: 'cash',
    reference_no: '',
    txn_date: today(),
    notes: '',
  };
}

export default function CashManagementPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const canEdit = hasRight(rights, user, 'billing', 'edit');

  const [rows, setRows] = useState<any[]>([]);
  const [legacy, setLegacy] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [session, setSession] = useState<any>(null);
  const [cashierName, setCashierName] = useState(user?.name || '');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm(user?.name || '', ''));
  const [view, setView] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/pos/cash');
      setRows(data.items || []);
      setLegacy(data.legacy || []);
      setSummary(data.summary || {});
      setSession(data.session || null);
      setCashierName(data.cashier_name || user?.name || '');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load cash transactions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return [...rows, ...legacy].filter((row) => {
      if (status && row.status !== status) return false;
      if (type && row.txn_type !== type) return false;
      if (!term) return true;
      return [row.txn_no, row.title, row.cashier_name, row.session_no, row.reason, row.reference_no]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [rows, legacy, q, status, type]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const openCreate = () => {
    if (!session) {
      toast.error('Open a POS session before cash in or cash out');
      return;
    }
    setForm(emptyForm(cashierName || user?.name || '', session.session_no || ''));
    setFormOpen(true);
  };

  const openEdit = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/cash/${row.id}`);
      const item = data.item;
      setForm({
        id: item.id,
        title: item.title || '',
        txn_type: item.txn_type || 'cash_in',
        cashier_name: item.cashier_name || cashierName,
        session_no: item.session_no || '',
        status: item.status,
        amount: String(item.amount || ''),
        reason: item.reason || '',
        payment_method: 'cash',
        reference_no: item.reference_no || '',
        txn_date: String(item.txn_date || today()).slice(0, 10),
        notes: item.notes || '',
      });
      setFormOpen(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load cash transaction');
    }
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!form.reason.trim()) {
      toast.error('Reason is required');
      return;
    }
    if (!(Number(form.amount) > 0)) {
      toast.error('Amount must be greater than zero');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: form.title,
        txn_type: form.txn_type,
        amount: Number(form.amount),
        reason: form.reason,
        reference_no: form.reference_no,
        txn_date: form.txn_date,
        notes: form.notes,
      };
      if (form.id) await apiClient.put(`/panel/pos/cash/${form.id}`, payload);
      else await apiClient.post('/panel/pos/cash', payload);
      toast.success('Cash transaction saved as draft');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save cash transaction');
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (row: any, next: string) => {
    setBusy(true);
    try {
      await apiClient.post(`/panel/pos/cash/${row.id}/status`, { status: next });
      toast.success(`Cash transaction marked ${statusLabel(next)}`);
      setView(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update cash transaction');
    } finally {
      setBusy(false);
    }
  };

  const openView = async (row: any) => {
    if (row.legacy) {
      setView(row);
      return;
    }
    try {
      const { data } = await apiClient.get(`/panel/pos/cash/${row.id}`);
      setView(data.item || row);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load cash transaction');
    }
  };

  return (
    <div className="ops-page cash-page">
      <section className="ops-panel">
        <PageHeader
          title="Cash In / Out"
          icon={<Wallet size={16} strokeWidth={1.75} />}
          subtitle={
            session ? (
              <>
                Session <strong>{session.session_no}</strong> · {cashierName || session.cashier_name}
              </>
            ) : (
              <>
                No open session. <Link to="/panel/pos/sessions">Open session</Link>
              </>
            )
          }
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Title, cashier, reason or reference"
          filterSlot={
            <>
              <StatusFilter value={type} onChange={setType} options={TYPES} count={type ? 1 : 0} />
              <StatusFilter value={status} onChange={setStatus} options={STATUSES} count={status ? 1 : 0} />
            </>
          }
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Cash In / Out"
          onPrimaryAction={openCreate}
        />

        <div className="ops-summary">
          <div className="ops-chip"><span>Total Cash In</span><strong>{money(summary.cash_in)}</strong></div>
          <div className="ops-chip"><span>Total Cash Out</span><strong>{money(summary.cash_out)}</strong></div>
          <div className="ops-chip"><span>Net Cash Balance</span><strong>{money(summary.net_balance)}</strong></div>
          <div className="ops-chip"><span>Today's Transactions</span><strong>{Number(summary.today_transactions || 0)}</strong></div>
        </div>
        <div className="cash-recon">
          <div><span>Today Cash Sales</span><strong>{money(summary.cash_sales)}</strong></div>
          <div><span>Today Cash Refunds</span><strong>{money(summary.cash_refunds)}</strong></div>
          <div><span>Expected Cash Movement</span><strong>{money(summary.expected_cash)}</strong></div>
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table cash-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Transaction Type</th>
                  <th>Cashier</th>
                  <th>POS Session</th>
                  <th>Amount</th>
                  <th>Reason</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr><td colSpan={10} className="ops-empty">No cash transactions yet</td></tr>
                )}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{when(row.txn_date)}</td>
                    <td>{row.title}</td>
                    <td>{typeLabel(row.txn_type)}</td>
                    <td>{row.cashier_name}</td>
                    <td>{row.session_no || '—'}</td>
                    <td>{money(row.amount)}</td>
                    <td>{row.reason || '—'}</td>
                    <td>{row.reference_no || '—'}</td>
                    <td><span className="ops-status is-low">{statusLabel(row.status)}</span></td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {!row.legacy && canCreate && row.status === 'draft' && (
                        <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>
                      )}
                      {!row.legacy && canEdit && row.status === 'draft' && (
                        <button type="button" className="ops-link" onClick={() => changeStatus(row, 'approved')}>Approve</button>
                      )}
                      {!row.legacy && canEdit && row.status === 'approved' && (
                        <button type="button" className="ops-link" onClick={() => changeStatus(row, 'completed')}>Complete</button>
                      )}
                      {!row.legacy && row.status === 'draft' && canCreate && (
                        <button type="button" className="ops-link" onClick={() => changeStatus(row, 'cancelled')}>Cancel</button>
                      )}
                      {!row.legacy && row.status === 'approved' && canEdit && (
                        <button type="button" className="ops-link" onClick={() => changeStatus(row, 'cancelled')}>Cancel</button>
                      )}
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
      </section>

      {formOpen && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setFormOpen(false)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{form.id ? 'Edit Cash Transaction' : 'Add Cash In / Out'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body cash-form">
              <label>Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Transaction title" /></label>
              <div className="cash-type">
                <button type="button" className={form.txn_type === 'cash_in' ? 'is-on' : ''} onClick={() => setForm({ ...form, txn_type: 'cash_in' })}>
                  <strong>Cash In</strong>
                  <span>Money received</span>
                </button>
                <button type="button" className={form.txn_type === 'cash_out' ? 'is-on' : ''} onClick={() => setForm({ ...form, txn_type: 'cash_out' })}>
                  <strong>Cash Out</strong>
                  <span>Money withdrawn</span>
                </button>
              </div>
              <div className="cash-grid">
                <label>Cashier<input value={form.cashier_name} readOnly /></label>
                <label>POS Session<input value={form.session_no || '—'} readOnly /></label>
                <label>Status<input value={statusLabel(form.status)} readOnly /></label>
                <label>Payment Method<input value="Cash" readOnly /></label>
                <label>Amount<input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
                <label>Transaction Date<input type="date" value={form.txn_date} onChange={(e) => setForm({ ...form, txn_date: e.target.value })} /></label>
              </div>
              <label>
                Reason
                <input list="cash-reasons" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Required reason" />
                <datalist id="cash-reasons">
                  {REASONS.map((reason) => <option key={reason} value={reason} />)}
                </datalist>
              </label>
              <label>Reference Number<input value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} placeholder="Optional transaction reference" /></label>
              <label>Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Additional information" /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Cancel</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Draft</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.txn_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <span className="ops-status is-low">{statusLabel(view.status)}</span>
              <div className="cash-view">
                <div><span>Title</span><strong>{view.title}</strong></div>
                <div><span>Transaction Type</span><strong>{typeLabel(view.txn_type)}</strong></div>
                <div><span>Cashier</span><strong>{view.cashier_name}</strong></div>
                <div><span>POS Session</span><strong>{view.session_no || '—'}</strong></div>
                <div><span>Amount</span><strong>{money(view.amount)}</strong></div>
                <div><span>Payment Method</span><strong>Cash</strong></div>
                <div><span>Date</span><strong>{when(view.txn_date)}</strong></div>
                <div><span>Reference</span><strong>{view.reference_no || '—'}</strong></div>
              </div>
              <p className="cash-note">Reason: {view.reason || '—'}</p>
              <p className="cash-note">Notes: {view.notes || '—'}</p>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
              {!view.legacy && canEdit && view.status === 'approved' && (
                <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={() => changeStatus(view, 'completed')}>Complete</button>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
