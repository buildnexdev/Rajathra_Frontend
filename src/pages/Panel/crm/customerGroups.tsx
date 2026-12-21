/**
 * Customer Groups master: discount, credit limit and payment terms.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Users, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import '../ops/ops.scss';
import './customerGroups.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const emptyForm = {
  name: '',
  credit_limit: '0',
  discount_percent: '0',
  payment_terms: '30',
  notes: '',
  status: 'active',
};

export default function CustomerGroupsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const canDelete = hasRight(rights, user, 'customer', 'delete');
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(emptyForm);
  const [view, setView] = useState<any>(null);
  const [statement, setStatement] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [nextNo, setNextNo] = useState('GRP-0001');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/customer-groups');
      setRows(data.items || []);
      setSummary(data.summary || {});
      setNextNo(data.next_no || 'GRP-0001');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load customer groups');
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
    return rows.filter((row) => [row.group_no, row.name, row.notes, row.status].join(' ').toLowerCase().includes(term));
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
      credit_limit: String(row.credit_limit ?? 0),
      discount_percent: String(row.discount_percent ?? 0),
      payment_terms: String(row.payment_terms || '30'),
      notes: row.notes || '',
      status: row.status || 'active',
    });
    setFormOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) return toast.error('Enter a group name');
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        credit_limit: Number(form.credit_limit) || 0,
        discount_percent: Number(form.discount_percent) || 0,
        payment_terms: form.payment_terms,
        notes: form.notes,
        status: form.status,
      };
      if (editing) await apiClient.put(`/panel/customer-groups/${editing.id}`, payload);
      else await apiClient.post('/panel/customer-groups', payload);
      toast.success(editing ? 'Customer group updated' : 'Customer group saved');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save customer group');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: any) => {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    setBusy(true);
    try {
      await apiClient.delete(`/panel/customer-groups/${row.id}`);
      toast.success('Customer group deleted');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not delete customer group');
    } finally {
      setBusy(false);
    }
  };

  const openView = async (row: any) => {
    try {
      const [{ data }, statementRes] = await Promise.all([
        apiClient.get(`/panel/customer-groups/${row.id}`),
        apiClient.get(`/panel/customer-groups/${row.id}/statement`),
      ]);
      setView(data);
      setStatement(statementRes.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open customer group');
    }
  };

  const cards = [
    ['Groups', String(summary.groups || 0)],
    ['Customers', String(summary.customers || 0)],
    ['Group Sales', money(summary.sales)],
    ['Outstanding', money(summary.outstanding)],
  ];

  return (
    <div className="ops-page group-page">
      <section className="ops-panel">
        <PageHeader
          title="Customer Groups Management"
          icon={<Users size={16} strokeWidth={1.75} />}
          subtitle="Group discounts, credit limits and payment terms used by POS, orders and credit sales."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Group name or document"
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Customer Group"
          onPrimaryAction={openCreate}
        />

        <div className="ops-summary group-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table group-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Group Name</th>
                  <th>Customers</th>
                  <th>Credit Limit</th>
                  <th>Discount</th>
                  <th>Outstanding</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={8} className="ops-empty">No customer groups yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.group_no}</td>
                    <td>{row.name}</td>
                    <td>{row.customers}</td>
                    <td>{money(row.credit_limit)}</td>
                    <td>{row.discount_percent}%</td>
                    <td>{money(row.outstanding)}</td>
                    <td>{row.status === 'inactive' ? 'Inactive' : 'Active'}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canEdit && <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>}
                      {canDelete && <button type="button" className="ops-link" disabled={busy} onClick={() => remove(row)}>Delete</button>}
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
              <h2>{editing ? editing.group_no : `Add Customer Group · ${nextNo}`}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body group-form">
              <label>Group Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VIP Customers" /></label>
              <label>Credit Limit (₹)<input type="number" min="0" step="0.01" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: e.target.value })} /></label>
              <label>Group Discount (%)<input type="number" min="0" max="100" step="0.01" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} /></label>
              <label>Payment Terms
                <select value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}>
                  <option value="immediate">Immediate</option>
                  <option value="7">7 Days</option>
                  <option value="15">15 Days</option>
                  <option value="30">30 Days</option>
                </select>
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
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Group</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => { setView(null); setStatement(null); }}>
          <aside className="ops-drawer is-group" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.item?.name}</h2>
              <button type="button" onClick={() => { setView(null); setStatement(null); }} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="group-totals">
                <div><span>Document</span><strong>{view.item?.group_no}</strong></div>
                <div><span>Discount</span><strong>{view.item?.discount_percent}%</strong></div>
                <div><span>Credit Limit</span><strong>{money(view.item?.credit_limit)}</strong></div>
                <div><span>Payment Terms</span><strong>{view.item?.payment_terms === 'immediate' ? 'Immediate' : `${view.item?.payment_terms} Days`}</strong></div>
                <div><span>Sales</span><strong>{money(view.item?.sales)}</strong></div>
                <div><span>Outstanding</span><strong>{money(view.item?.outstanding)}</strong></div>
              </div>
              <p className="group-note">{view.item?.notes || 'No notes'}</p>
              <h3>Customers</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Customer</th><th>Phone</th><th>WhatsApp</th></tr></thead>
                  <tbody>
                    {(view.customers || []).length === 0 && <tr><td colSpan={3} className="ops-empty">No customers assigned</td></tr>}
                    {(view.customers || []).map((row: any) => (
                      <tr key={row.id}><td>{row.name}</td><td>{row.phone || '—'}</td><td>{row.whatsapp || '—'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3>Group statement</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Paid</th><th>Outstanding</th><th>Payment</th></tr></thead>
                  <tbody>
                    {(statement?.orders || []).length === 0 && <tr><td colSpan={6} className="ops-empty">No group sales yet</td></tr>}
                    {(statement?.orders || []).map((row: any) => (
                      <tr key={row.order_number}>
                        <td>{row.order_number}</td>
                        <td>{row.customer_name}</td>
                        <td>{money(row.total)}</td>
                        <td>{money(row.paid_amount)}</td>
                        <td>{money(row.outstanding)}</td>
                        <td>{row.payment_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3>Payment history</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Date</th><th>Customer</th><th>Document</th><th>Method</th><th>Amount</th><th>Cashier</th></tr></thead>
                  <tbody>
                    {(statement?.payments || []).length === 0 && <tr><td colSpan={6} className="ops-empty">No group collections yet</td></tr>}
                    {(statement?.payments || []).map((row: any, index: number) => (
                      <tr key={`${row.credit_no}-${index}`}>
                        <td>{String(row.payment_date || '').slice(0, 10)}</td>
                        <td>{row.customer_name}</td>
                        <td>{row.credit_no}</td>
                        <td>{row.payment_method}</td>
                        <td>{money(row.amount)}</td>
                        <td>{row.cashier_name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => { setView(null); setStatement(null); }}>Close</button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
