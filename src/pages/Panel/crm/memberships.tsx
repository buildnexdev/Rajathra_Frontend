/**
 * Customer membership assignment, renewal and history.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { BadgeCheck, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import '../ops/ops.scss';
import './membership.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function membershipDate(value: unknown) {
  if (!value) return '—';
  const raw = String(value);
  const date = new Date(raw.length <= 10 ? `${raw}T00:00:00+05:30` : raw);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

const emptyForm = {
  title: '',
  user_id: '',
  customer_name: '',
  plan_id: '',
  fee: '0',
  payment_status: 'pending',
  status: 'pending',
  start_date: '',
  valid_until: '',
  auto_renew: false,
  notes: '',
};

export default function MembershipsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const [params] = useSearchParams();
  const customerFilter = params.get('user_id') || '';
  const [rows, setRows] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [view, setView] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const [{ data }, planRes] = await Promise.all([
        apiClient.get('/panel/memberships', { params: customerFilter ? { user_id: customerFilter } : undefined }),
        apiClient.get('/panel/membership-plans'),
      ]);
      setRows(data.items || []);
      setSummary(data.summary || {});
      setPlans(planRes.data.items || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load memberships');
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
    return rows.filter((row) => [row.membership_no, row.customer_name, row.plan_name, row.status, row.payment_status].join(' ').toLowerCase().includes(term));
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

  const choosePlan = (planId: string) => {
    const plan = plans.find((row) => String(row.id) === planId);
    setForm((current) => ({
      ...current,
      plan_id: planId,
      title: current.title || plan?.name || '',
      fee: String(plan?.fee ?? current.fee),
    }));
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, plan_id: plans[0] ? String(plans[0].id) : '', fee: plans[0] ? String(plans[0].fee) : '0', title: plans[0]?.name || '' });
    setCustomerQuery('');
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      title: row.title || '',
      user_id: String(row.user_id || ''),
      customer_name: row.customer_name || '',
      plan_id: String(row.plan_id || ''),
      fee: String(row.fee ?? 0),
      payment_status: row.payment_status === 'Paid' ? 'paid' : 'pending',
      status: String(row.status || 'pending').toLowerCase(),
      start_date: row.start_date || '',
      valid_until: row.valid_until || '',
      auto_renew: !!row.auto_renew,
      notes: row.notes || '',
    });
    setCustomerQuery(row.customer_name || '');
    setFormOpen(true);
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/memberships/${row.id}`);
      setView(data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open membership');
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        ...form,
        user_id: Number(form.user_id),
        plan_id: Number(form.plan_id),
        fee: Number(form.fee || 0),
        auto_renew: form.auto_renew ? 1 : 0,
      };
      if (editing) await apiClient.put(`/panel/memberships/${editing.id}`, payload);
      else await apiClient.post('/panel/memberships', payload);
      toast.success(editing ? 'Membership updated' : 'Membership saved');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save membership');
    } finally {
      setBusy(false);
    }
  };

  const renew = async (row: any) => {
    setBusy(true);
    try {
      await apiClient.post(`/panel/memberships/${row.id}/renew`, { payment_status: 'paid' });
      toast.success('Membership renewed');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not renew membership');
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    ['Memberships', String(summary.memberships || 0)],
    ['Active', String(summary.active || 0)],
    ['Pending', String(summary.pending || 0)],
    ['Expired', String(summary.expired || 0)],
  ];

  return (
    <div className="ops-page membership-page">
      <section className="ops-panel">
        <PageHeader
          title="Membership Management"
          icon={<BadgeCheck size={16} strokeWidth={1.75} />}
          subtitle="Assign, activate, renew and track customer memberships separately from loyalty points."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Customer or membership"
          extraActions={
            <Link to="/panel/crm/membership-plans" className="panel-page-header-btn">
              Membership Plans
            </Link>
          }
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Membership"
          onPrimaryAction={openCreate}
        />
        <div className="ops-summary membership-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>
        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table membership-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Customer</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Start Date</th>
                  <th>Expiry Date</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={9} className="ops-empty">No memberships yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.membership_no}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.plan_name}</td>
                    <td>{money(row.fee)}</td>
                    <td>{membershipDate(row.start_date)}</td>
                    <td>{membershipDate(row.valid_until)}</td>
                    <td>{row.payment_status}</td>
                    <td>{row.status}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canEdit && <button type="button" className="ops-link" disabled={busy} onClick={() => renew(row)}>Renew</button>}
                      {canEdit && <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>}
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
          <aside className="ops-drawer is-membership" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{editing ? editing.membership_no : 'Add Membership'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body membership-form">
              <h3>Membership details</h3>
              <label>Membership Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Gold Membership" /></label>
              {!editing && (
                <>
                  <label>Customer
                    <input value={customerQuery} onChange={(e) => searchCustomers(e.target.value)} placeholder="Search existing customer" />
                  </label>
                  {form.customer_name && <p className="membership-note">Selected {form.customer_name}</p>}
                  {customerHits.length > 0 && (
                    <div className="membership-hits">
                      {customerHits.map((row) => (
                        <button type="button" key={row.id || row.userID} onClick={() => {
                          setForm((current) => ({ ...current, user_id: String(row.id || row.userID), customer_name: row.name || '' }));
                          setCustomerQuery(row.name || '');
                          setCustomerHits([]);
                        }}>
                          {row.name} · {row.phone || row.email || '—'}
                        </button>
                      ))}
                    </div>
                  )}
                  <label>Membership Plan
                    <select value={form.plan_id} onChange={(e) => choosePlan(e.target.value)}>
                      <option value="">Select plan</option>
                      {plans.filter((plan) => plan.status === 'active').map((plan) => (
                        <option key={plan.id} value={plan.id}>{plan.name} · {money(plan.fee)} · {plan.discount_percent}%</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <label>Membership Fee (₹)<input type="number" min="0" step="0.01" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} /></label>
              <label>Payment Status
                <select value={form.payment_status} onChange={(e) => setForm({ ...form, payment_status: e.target.value })}>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                </select>
              </label>
              <label>Membership Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="expired">Expired</option>
                </select>
              </label>
              <label>Start Date<input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></label>
              <label>Valid Until<input type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} /></label>
              <label className="membership-check">
                <input type="checkbox" checked={form.auto_renew} onChange={(e) => setForm({ ...form, auto_renew: e.target.checked })} />
                Auto Renewal
              </label>
              <label>Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Membership</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-membership" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.item?.membership_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="membership-totals">
                <div><span>Customer</span><strong>{view.item?.customer_name}</strong></div>
                <div><span>Plan</span><strong>{view.item?.plan_name}</strong></div>
                <div><span>Fee</span><strong>{money(view.item?.fee)}</strong></div>
                <div><span>Discount</span><strong>{view.item?.discount_percent}%</strong></div>
                <div><span>Start</span><strong>{membershipDate(view.item?.start_date)}</strong></div>
                <div><span>Valid until</span><strong>{membershipDate(view.item?.valid_until)}</strong></div>
                <div><span>Payment</span><strong>{view.item?.payment_status}</strong></div>
                <div><span>Status</span><strong>{view.item?.status}</strong></div>
              </div>
              <p className="membership-note">{view.item?.notes || 'No notes'}</p>
              <h3>Renewal history</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Document</th><th>Action</th><th>Fee</th><th>Payment</th><th>Valid until</th></tr></thead>
                  <tbody>
                    {(view.history || []).map((row: any) => (
                      <tr key={row.txn_no}>
                        <td>{row.txn_no}</td>
                        <td>{row.action}</td>
                        <td>{money(row.fee)}</td>
                        <td>{row.payment_status}</td>
                        <td>{membershipDate(row.valid_until)}</td>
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
