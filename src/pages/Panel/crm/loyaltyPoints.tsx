/**
 * Loyalty points ledger with earn, redeem, expire and adjust transactions.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Gift, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './loyaltyPoints.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function loyaltyDate(value: unknown) {
  if (!value) return '—';
  const raw = String(value);
  const date = new Date(raw.length <= 10 ? `${raw}T00:00:00+05:30` : raw);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

const emptyForm = {
  title: 'Purchase Reward',
  user_id: '',
  customer_name: '',
  txn_type: 'earned',
  order_reference: '',
  purchase_amount: '',
  points: '',
  expiry_date: '',
  reason: '',
  reference_no: '',
};

export default function LoyaltyPointsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [view, setView] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);
  const [balance, setBalance] = useState(0);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/loyalty');
      setRows(data.items || []);
      setSummary(data.summary || {});
      setSettings(data.settings || {});
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load loyalty points');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.txn_no, row.customer_name, row.order_reference, row.txn_type, row.status, row.title]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }, [rows, q]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const searchCustomers = async (term: string) => {
    setCustomerQuery(term);
    if (term.trim().length < 2) {
      setCustomerHits([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/customers', { params: { q: term.trim() } });
      setCustomerHits(data.customers || data.items || []);
    } catch {
      setCustomerHits([]);
    }
  };

  const chooseCustomer = async (row: any) => {
    const userId = String(row.id || row.userID || '');
    setForm((current) => ({ ...current, user_id: userId, customer_name: row.name || '' }));
    setCustomerQuery(row.name || '');
    setCustomerHits([]);
    try {
      const { data } = await apiClient.get(`/panel/loyalty/customer/${userId}`);
      setBalance(Number(data.balance || 0));
    } catch {
      setBalance(Number(row.loyalty_balance || 0));
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setCustomerQuery('');
    setBalance(0);
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      title: row.title || '',
      user_id: String(row.user_id || ''),
      customer_name: row.customer_name || '',
      txn_type: row.txn_type || 'earned',
      order_reference: row.order_reference || '',
      purchase_amount: String(row.purchase_amount ?? ''),
      points: String(row.points ?? ''),
      expiry_date: row.expiry_date || '',
      reason: row.reason || '',
      reference_no: row.reference_no || '',
    });
    setCustomerQuery(row.customer_name || '');
    setFormOpen(true);
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/loyalty/${row.id}`);
      setView(data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open loyalty transaction');
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      if (editing) {
        await apiClient.put(`/panel/loyalty/${editing.id}`, {
          title: form.title,
          reason: form.reason,
          expiry_date: form.expiry_date,
        });
        toast.success('Loyalty transaction updated');
      } else {
        await apiClient.post('/panel/loyalty', {
          ...form,
          user_id: Number(form.user_id),
          purchase_amount: Number(form.purchase_amount || 0),
          points: Number(form.points || 0),
        });
        toast.success('Loyalty transaction saved');
      }
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save loyalty transaction');
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    ['Transactions', String(summary.transactions || 0)],
    ['Earned', String(summary.earned || 0)],
    ['Redeemed', String(summary.redeemed || 0)],
    ['Expired', String(summary.expired || 0)],
  ];

  return (
    <div className="ops-page loyalty-page">
      <section className="ops-panel">
        <PageHeader
          title="Loyalty Points"
          icon={<Gift size={16} strokeWidth={1.75} />}
          subtitle={`${settings.points_per_spend || 1} point for every ₹${settings.spend_amount || 100} spent. Redemption value ₹${settings.redeem_value || 1} per point.`}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Customer, order or document"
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
          extraActions={
            <Link to="/panel/crm/loyalty-settings" className="panel-page-header-btn">
              Loyalty Settings
            </Link>
          }
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Loyalty Points"
          onPrimaryAction={openCreate}
        />

        <div className="ops-summary loyalty-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table loyalty-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Customer</th>
                  <th>Order Reference</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Points</th>
                  <th>Balance</th>
                  <th>Expiry Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={10} className="ops-empty">No loyalty transactions yet</td></tr>}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.txn_no}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.order_reference || '—'}</td>
                    <td>{String(row.txn_type || '').replace(/^\w/, (letter) => letter.toUpperCase())}</td>
                    <td>{money(row.purchase_amount)}</td>
                    <td>{row.points}</td>
                    <td>{row.balance}</td>
                    <td>{loyaltyDate(row.expiry_date)}</td>
                    <td>{row.status}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canEdit && <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>}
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
          <aside className="ops-drawer is-loyalty" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{editing ? editing.txn_no : 'Add Loyalty Points'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body loyalty-form">
              <h3>Loyalty transaction details</h3>
              <label>Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Purchase Reward / Birthday Bonus / Special Reward" disabled={!!editing} /></label>
              {!editing && (
                <>
                  <label>Customer
                    <input value={customerQuery} onChange={(e) => searchCustomers(e.target.value)} placeholder="Search existing customer" />
                  </label>
                  {form.customer_name && <p className="loyalty-note">Selected {form.customer_name} · Balance {balance} points</p>}
                  {customerHits.length > 0 && (
                    <div className="loyalty-hits">
                      {customerHits.map((row) => (
                        <button type="button" key={row.id || row.userID} onClick={() => chooseCustomer(row)}>
                          {row.name} · {row.phone || row.email || '—'}
                        </button>
                      ))}
                    </div>
                  )}
                  <label>Transaction Type
                    <select value={form.txn_type} onChange={(e) => setForm({ ...form, txn_type: e.target.value })}>
                      <option value="earned">Earned</option>
                      <option value="redeemed">Redeemed</option>
                      <option value="expired">Expired</option>
                      <option value="adjusted">Adjusted</option>
                    </select>
                  </label>
                  <label>Reference Order<input value={form.order_reference} onChange={(e) => setForm({ ...form, order_reference: e.target.value })} placeholder="POS bill or order number" /></label>
                  <label>Purchase Amount (₹)<input type="number" min="0" step="0.01" value={form.purchase_amount} onChange={(e) => setForm({ ...form, purchase_amount: e.target.value })} /></label>
                  <label>Points<input type="number" step="1" value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} /></label>
                  <label>Unique Reference<input value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} placeholder="Required unique reference" /></label>
                </>
              )}
              <label>Expiry Date<input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} /></label>
              <label>Reason / Notes<textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>{editing ? 'Update' : 'Save Points'}</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-loyalty" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.item?.txn_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="loyalty-totals">
                <div><span>Customer</span><strong>{view.item?.customer_name}</strong></div>
                <div><span>Type</span><strong>{view.item?.txn_type}</strong></div>
                <div><span>Points</span><strong>{view.item?.points}</strong></div>
                <div><span>Balance</span><strong>{view.balance}</strong></div>
                <div><span>Order</span><strong>{view.item?.order_reference || '—'}</strong></div>
                <div><span>Expiry</span><strong>{loyaltyDate(view.item?.expiry_date)}</strong></div>
              </div>
              <p className="loyalty-note">{view.item?.reason || 'No notes'}</p>
              <h3>Transaction ledger</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Document</th><th>Type</th><th>Points</th><th>Balance</th><th>Status</th></tr></thead>
                  <tbody>
                    {(view.ledger || []).map((row: any) => (
                      <tr key={row.id}>
                        <td>{row.txn_no}</td>
                        <td>{row.txn_type}</td>
                        <td>{row.points}</td>
                        <td>{row.balance}</td>
                        <td>{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
