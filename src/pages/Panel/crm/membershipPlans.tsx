/**
 * Membership plan master for fee, duration and benefits.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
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

const emptyForm = {
  name: '',
  plan_code: 'custom',
  fee: '0',
  duration_days: '365',
  discount_percent: '0',
  bonus_points: '0',
  allow_duplicate: false,
  notes: '',
  status: 'active',
};

export default function MembershipPlansPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/membership-plans');
      setRows(data.items || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load membership plans');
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
    return rows.filter((row) => [row.plan_no, row.name, row.plan_code, row.status].join(' ').toLowerCase().includes(term));
  }, [rows, q]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      name: row.name || '',
      plan_code: row.plan_code || 'custom',
      fee: String(row.fee ?? 0),
      duration_days: String(row.duration_days ?? 365),
      discount_percent: String(row.discount_percent ?? 0),
      bonus_points: String(row.bonus_points ?? 0),
      allow_duplicate: !!row.allow_duplicate,
      notes: row.notes || '',
      status: row.status === 'inactive' ? 'inactive' : 'active',
    });
    setFormOpen(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        ...form,
        fee: Number(form.fee || 0),
        duration_days: Number(form.duration_days || 365),
        discount_percent: Number(form.discount_percent || 0),
        bonus_points: Number(form.bonus_points || 0),
        allow_duplicate: form.allow_duplicate ? 1 : 0,
      };
      if (editing) await apiClient.put(`/panel/membership-plans/${editing.id}`, payload);
      else await apiClient.post('/panel/membership-plans', payload);
      toast.success(editing ? 'Membership plan updated' : 'Membership plan saved');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save membership plan');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ops-page membership-page">
      <section className="ops-panel">
        <PageHeader
          title="Membership Plans"
          icon={<BadgeCheck size={16} strokeWidth={1.75} />}
          subtitle="Configure plan price, duration, discount and bonus loyalty points."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Plan name"
          extraActions={
            <Link to="/panel/crm/membership" className="panel-page-header-btn">
              Memberships
            </Link>
          }
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Plan"
          onPrimaryAction={openCreate}
        />
        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table membership-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Plan</th>
                  <th>Fee</th>
                  <th>Duration</th>
                  <th>Discount</th>
                  <th>Bonus Points</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={8} className="ops-empty">No membership plans yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.plan_no}</td>
                    <td>{row.name}</td>
                    <td>{money(row.fee)}</td>
                    <td>{row.duration_days} days</td>
                    <td>{row.discount_percent}%</td>
                    <td>{row.bonus_points}</td>
                    <td>{row.status === 'inactive' ? 'Inactive' : 'Active'}</td>
                    <td className="ops-actions">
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
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{editing ? editing.plan_no : 'Add Membership Plan'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body membership-form">
              <label>Plan Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Gold Membership" /></label>
              <label>Plan
                <select value={form.plan_code} onChange={(e) => setForm({ ...form, plan_code: e.target.value })}>
                  <option value="silver">Silver</option>
                  <option value="gold">Gold</option>
                  <option value="platinum">Platinum</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label>Membership Fee (₹)<input type="number" min="0" step="0.01" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} /></label>
              <label>Duration (days)<input type="number" min="1" value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: e.target.value })} /></label>
              <label>Discount (%)<input type="number" min="0" max="100" step="0.01" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} /></label>
              <label>Bonus Loyalty Points<input type="number" min="0" value={form.bonus_points} onChange={(e) => setForm({ ...form, bonus_points: e.target.value })} /></label>
              <label className="membership-check">
                <input type="checkbox" checked={form.allow_duplicate} onChange={(e) => setForm({ ...form, allow_duplicate: e.target.checked })} />
                Allow duplicate active memberships
              </label>
              <label>Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
              <label>Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Plan</button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
