/**
 * Gift card issue, redeem, transfer and card preview.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Gift, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import '../ops/ops.scss';
import './giftCards.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function cardDate(value: unknown) {
  if (!value) return '—';
  const raw = String(value);
  const date = new Date(raw.length <= 10 ? `${raw}T00:00:00+05:30` : raw);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

const emptyForm = {
  title: 'Birthday Gift Card',
  user_id: '',
  customer_name: '',
  recipient_name: '',
  recipient_email: '',
  recipient_whatsapp: '',
  initial_amount: '2000',
  status: 'active',
  issue_date: '',
  expiry_date: '',
  notes: '',
};

export default function GiftCardsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const canRedeem = hasRight(rights, user, 'customer', 'edit') || hasRight(rights, user, 'billing', 'edit');
  const [params] = useSearchParams();
  const customerFilter = params.get('user_id') || '';
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [view, setView] = useState<any>(null);
  const [redeemRow, setRedeemRow] = useState<any>(null);
  const [redeemAmount, setRedeemAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);
  const [transferOpen, setTransferOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/gift-cards', { params: customerFilter ? { user_id: customerFilter } : undefined });
      setRows(data.items || []);
      setSummary(data.summary || {});
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load gift cards');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [customerFilter]);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => [row.gift_card_no, row.card_code, row.title, row.purchaser_name, row.recipient_name, row.status].join(' ').toLowerCase().includes(term));
  }, [rows, q]);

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

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setCustomerQuery('');
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      title: row.title || '',
      user_id: String(row.purchaser_id || ''),
      customer_name: row.purchaser_name || '',
      recipient_name: row.recipient_name || '',
      recipient_email: row.recipient_email || '',
      recipient_whatsapp: row.recipient_whatsapp || '',
      initial_amount: String(row.initial_amount ?? 0),
      status: String(row.status_key || 'active'),
      issue_date: row.issue_date || '',
      expiry_date: row.expiry_date || '',
      notes: row.notes || '',
    });
    setFormOpen(true);
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/gift-cards/${row.id}`);
      setView(data);
      setTransferOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open gift card');
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        ...form,
        user_id: Number(form.user_id),
        initial_amount: Number(form.initial_amount || 0),
      };
      if (editing) await apiClient.put(`/panel/gift-cards/${editing.id}`, payload);
      else await apiClient.post('/panel/gift-cards', payload);
      toast.success(editing ? 'Gift card updated' : 'Gift card issued');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save gift card');
    } finally {
      setBusy(false);
    }
  };

  const redeem = async () => {
    if (!redeemRow) return;
    setBusy(true);
    try {
      await apiClient.post(`/panel/gift-cards/${redeemRow.id}/redeem`, {
        card_code: redeemRow.card_code,
        amount: Number(redeemAmount || 0),
      });
      toast.success('Gift card redeemed');
      setRedeemRow(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not redeem gift card');
    } finally {
      setBusy(false);
    }
  };

  const transfer = async () => {
    if (!view?.item) return;
    setBusy(true);
    try {
      await apiClient.post(`/panel/gift-cards/${view.item.id}/transfer`, {
        recipient_name: form.recipient_name,
        recipient_email: form.recipient_email,
        recipient_whatsapp: form.recipient_whatsapp,
      });
      toast.success('Gift card transferred');
      setTransferOpen(false);
      await openView(view.item);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not transfer gift card');
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    ['Cards', String(summary.cards || 0)],
    ['Issued', money(summary.issued)],
    ['Balance', money(summary.balance)],
    ['Active', String(summary.active || 0)],
  ];

  return (
    <div className="ops-page gift-card-page">
      <section className="ops-panel">
        <PageHeader
          title="Gift Cards"
          icon={<Gift size={16} strokeWidth={1.75} />}
          subtitle="Issue, receive, redeem and transfer gift cards. Codes are generated automatically."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Code, customer or recipient"
          extraActions={
            <Link to="/panel/crm/gift-card-transactions" className="panel-page-header-btn">
              Transactions
            </Link>
          }
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Gift Card"
          onPrimaryAction={openCreate}
        />
        <div className="ops-summary gift-card-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>
        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table gift-card-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Card Code</th>
                  <th>Title</th>
                  <th>Customer</th>
                  <th>Recipient</th>
                  <th>Initial Amount</th>
                  <th>Balance</th>
                  <th>Expiry Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={10} className="ops-empty">No gift cards yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.gift_card_no}</td>
                    <td>{row.card_code}</td>
                    <td>{row.title}</td>
                    <td>{row.purchaser_name || '—'}</td>
                    <td>{row.recipient_name}</td>
                    <td>{money(row.initial_amount)}</td>
                    <td>{money(row.balance)}</td>
                    <td>{cardDate(row.expiry_date)}</td>
                    <td>{row.status}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canEdit && <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>}
                      {canRedeem && row.status === 'Active' && (
                        <button type="button" className="ops-link" onClick={() => { setRedeemRow(row); setRedeemAmount(String(row.balance)); }}>Redeem</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setFormOpen(false)}>
          <aside className="ops-drawer is-gift" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{editing ? editing.gift_card_no : 'Add Gift Card'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body gift-card-form">
              <h3>Gift card details</h3>
              <label>Gift Card Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Birthday Gift Card / Festival Gift Card" /></label>
              {!editing && (
                <>
                  <label>Customer
                    <input value={customerQuery} onChange={(e) => searchCustomers(e.target.value)} placeholder="Select purchaser or recipient" />
                  </label>
                  {form.customer_name && <p className="gift-card-note">Selected {form.customer_name}</p>}
                  {customerHits.length > 0 && (
                    <div className="gift-card-hits">
                      {customerHits.map((row) => (
                        <button type="button" key={row.id || row.userID} onClick={() => {
                          setForm((current) => ({
                            ...current,
                            user_id: String(row.id || row.userID),
                            customer_name: row.name || '',
                            recipient_name: current.recipient_name || row.name || '',
                            recipient_email: current.recipient_email || row.email || '',
                            recipient_whatsapp: current.recipient_whatsapp || row.whatsapp || row.phone || '',
                          }));
                          setCustomerQuery(row.name || '');
                          setCustomerHits([]);
                        }}>
                          {row.name} · {row.phone || row.email || '—'}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              <label>Recipient Name<input value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} /></label>
              <label>Recipient Email<input value={form.recipient_email} onChange={(e) => setForm({ ...form, recipient_email: e.target.value })} /></label>
              <label>Recipient WhatsApp Number<input value={form.recipient_whatsapp} onChange={(e) => setForm({ ...form, recipient_whatsapp: e.target.value })} /></label>
              <h3>Card configuration</h3>
              <label>Gift Card Code<input value={editing ? editing.card_code : 'Auto-generated on save'} readOnly /></label>
              <label>Initial Amount (₹)<input type="number" min="0" step="0.01" value={form.initial_amount} readOnly={!!editing} onChange={(e) => setForm({ ...form, initial_amount: e.target.value })} /></label>
              <label>Current Balance (₹)<input value={editing ? money(editing.balance) : money(form.initial_amount)} readOnly /></label>
              <label>Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="redeemed">Redeemed</option>
                </select>
              </label>
              <h3>Validity</h3>
              <label>Issue Date<input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} /></label>
              <label>Expiry Date<input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} /></label>
              <label>Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Gift Card</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {redeemRow && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setRedeemRow(null)}>
          <aside className="ops-drawer is-gift" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Redeem {redeemRow.card_code}</h2>
              <button type="button" onClick={() => setRedeemRow(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body gift-card-form">
              <p className="gift-card-note">Balance {money(redeemRow.balance)}. Partial redemption is allowed.</p>
              <label>Redeem Amount (₹)<input type="number" min="0" step="0.01" value={redeemAmount} onChange={(e) => setRedeemAmount(e.target.value)} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setRedeemRow(null)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={redeem}>Redeem</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-gift" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.item?.gift_card_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="gift-card-face">
                <span>RAJATHRA</span>
                <strong>GIFT CARD</strong>
                <em>{money(view.item?.balance)}</em>
                <p>GIFT CARD CODE</p>
                <b>{view.item?.card_code}</b>
                <small>Status: {view.item?.status}</small>
                <small>Valid until: {cardDate(view.item?.expiry_date)}</small>
              </div>
              <div className="gift-card-totals">
                <div><span>Title</span><strong>{view.item?.title}</strong></div>
                <div><span>Purchaser</span><strong>{view.item?.purchaser_name || '—'}</strong></div>
                <div><span>Recipient</span><strong>{view.item?.recipient_name}</strong></div>
                <div><span>Initial amount</span><strong>{money(view.item?.initial_amount)}</strong></div>
                <div><span>Balance</span><strong>{money(view.item?.balance)}</strong></div>
                <div><span>Issue date</span><strong>{cardDate(view.item?.issue_date)}</strong></div>
              </div>
              {canEdit && (
                <button type="button" className="ops-btn" onClick={() => {
                  setForm({ ...emptyForm, recipient_name: '', recipient_email: '', recipient_whatsapp: '' });
                  setTransferOpen(true);
                }}>Transfer</button>
              )}
              {transferOpen && (
                <div className="gift-card-form">
                  <label>Recipient Name<input value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} /></label>
                  <label>Recipient Email<input value={form.recipient_email} onChange={(e) => setForm({ ...form, recipient_email: e.target.value })} /></label>
                  <label>Recipient WhatsApp Number<input value={form.recipient_whatsapp} onChange={(e) => setForm({ ...form, recipient_whatsapp: e.target.value })} /></label>
                  <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={transfer}>Save transfer</button>
                </div>
              )}
              <h3>Redemption history</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Document</th><th>Action</th><th>Amount</th><th>Balance</th><th>Invoice</th></tr></thead>
                  <tbody>
                    {(view.history || []).map((row: any) => (
                      <tr key={row.txn_no}>
                        <td>{row.txn_no}</td>
                        <td>{row.action}</td>
                        <td>{money(row.amount)}</td>
                        <td>{money(row.balance_after)}</td>
                        <td>{row.invoice_no || '—'}</td>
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
