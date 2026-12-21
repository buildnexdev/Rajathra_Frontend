/**
 * Customer address master for billing and shipping.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { MapPin, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import '../ops/ops.scss';
import './customerAddresses.scss';

const emptyForm = {
  user_id: '',
  customer_name: '',
  title: 'Home',
  contact_person: '',
  phone: '',
  whatsapp: '',
  address_line1: '',
  address_line2: '',
  landmark: '',
  pincode: '',
  city: '',
  state: '',
  country: 'India',
  address_type: 'both',
  is_default_billing: false,
  is_default_shipping: false,
  status: 'active',
  notes: '',
};

function typeLabel(value: unknown) {
  const type = String(value || 'both').toLowerCase();
  if (type === 'billing') return 'Billing';
  if (type === 'shipping') return 'Shipping';
  return 'Both';
}

export default function CustomerAddressesPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const canDelete = hasRight(rights, user, 'customer', 'delete');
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
  const [busy, setBusy] = useState(false);
  const [nextNo, setNextNo] = useState('ADR-0001');
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/customer-addresses', {
        params: customerFilter ? { user_id: customerFilter } : undefined,
      });
      setRows(data.items || []);
      setSummary(data.summary || {});
      setNextNo(data.next_no || 'ADR-0001');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load customer addresses');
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
    return rows.filter((row) =>
      [row.address_no, row.title, row.customer_name, row.phone, row.full_address, row.city, row.address_type, row.status]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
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

  const chooseCustomer = (row: any) => {
    setForm((current) => ({
      ...current,
      user_id: String(row.id || row.userID || ''),
      customer_name: row.name || '',
      contact_person: current.contact_person || row.name || '',
      phone: current.phone || row.phone || '',
      whatsapp: current.whatsapp || row.whatsapp || row.phone || '',
    }));
    setCustomerQuery(row.name || '');
    setCustomerHits([]);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setCustomerQuery('');
    setCustomerHits([]);
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      user_id: String(row.user_id || ''),
      customer_name: row.customer_name || '',
      title: row.title || 'Home',
      contact_person: row.contact_person || '',
      phone: row.phone || '',
      whatsapp: row.whatsapp || '',
      address_line1: row.address_line1 || '',
      address_line2: row.address_line2 || '',
      landmark: row.landmark || '',
      pincode: row.pincode || '',
      city: row.city || '',
      state: row.state || '',
      country: row.country || 'India',
      address_type: row.address_type || 'both',
      is_default_billing: !!row.is_default_billing,
      is_default_shipping: !!row.is_default_shipping,
      status: row.status === 'inactive' ? 'inactive' : 'active',
      notes: row.notes || '',
    });
    setCustomerQuery(row.customer_name || '');
    setFormOpen(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        ...form,
        user_id: Number(form.user_id),
        is_default_billing: form.is_default_billing ? 1 : 0,
        is_default_shipping: form.is_default_shipping ? 1 : 0,
      };
      if (editing) await apiClient.put(`/panel/customer-addresses/${editing.id}`, payload);
      else await apiClient.post('/panel/customer-addresses', payload);
      toast.success(editing ? 'Customer address updated' : 'Customer address saved');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save customer address');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: any) => {
    if (!window.confirm(`Delete ${row.address_no}?`)) return;
    setBusy(true);
    try {
      await apiClient.delete(`/panel/customer-addresses/${row.id}`);
      toast.success('Customer address deleted');
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not delete customer address');
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    ['Addresses', String(summary.addresses || 0)],
    ['Customers', String(summary.customers || 0)],
    ['Active', String(summary.active || 0)],
    ['Defaults', String(summary.defaults || 0)],
  ];

  return (
    <div className="ops-page address-page">
      <section className="ops-panel">
        <PageHeader
          title="Customer Addresses"
          icon={<MapPin size={16} strokeWidth={1.75} />}
          subtitle="Billing and shipping addresses reused by customers, POS, orders, quotations and invoices."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Customer, phone or address"
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Customer Address"
          onPrimaryAction={openCreate}
        />

        <div className="ops-summary address-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table address-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Title</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Address</th>
                  <th>City</th>
                  <th>Type</th>
                  <th>Default</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={10} className="ops-empty">No customer addresses yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.address_no}</td>
                    <td>{row.title}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.phone || '—'}</td>
                    <td>{row.full_address || '—'}</td>
                    <td>{row.city || '—'}</td>
                    <td>{typeLabel(row.address_type)}</td>
                    <td>{row.is_default ? 'Yes' : 'No'}</td>
                    <td>{row.status === 'inactive' ? 'Inactive' : 'Active'}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => setView(row)}>View</button>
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
          <aside className="ops-drawer is-address" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{editing ? editing.address_no : `Add Customer Address · ${nextNo}`}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body address-form">
              <h3>Address information</h3>
              <label>Address Title
                <select value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}>
                  <option>Home</option>
                  <option>Office</option>
                  <option>Billing</option>
                  <option>Shipping</option>
                </select>
              </label>
              <label>Customer
                <input value={customerQuery} onChange={(e) => searchCustomers(e.target.value)} placeholder="Search existing customer" />
              </label>
              {form.customer_name && <p className="address-note">Selected {form.customer_name}</p>}
              {customerHits.length > 0 && (
                <div className="address-hits">
                  {customerHits.map((row) => (
                    <button type="button" key={row.id || row.userID} onClick={() => chooseCustomer(row)}>
                      {row.name} · {row.phone || row.email || '—'}
                    </button>
                  ))}
                </div>
              )}
              <label>Contact Person<input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></label>
              <label>Phone Number<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
              <label>WhatsApp Number<input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></label>
              <h3>Address details</h3>
              <label>Address Line 1<input value={form.address_line1} onChange={(e) => setForm({ ...form, address_line1: e.target.value })} /></label>
              <label>Address Line 2<input value={form.address_line2} onChange={(e) => setForm({ ...form, address_line2: e.target.value })} /></label>
              <label>Landmark<input value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} /></label>
              <label>Pincode<input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} /></label>
              <label>City<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
              <label>State<input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></label>
              <label>Country<input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></label>
              <h3>Address settings</h3>
              <label>Address Type
                <select value={form.address_type} onChange={(e) => setForm({ ...form, address_type: e.target.value })}>
                  <option value="billing">Billing</option>
                  <option value="shipping">Shipping</option>
                  <option value="both">Both</option>
                </select>
              </label>
              <label className="address-check">
                <input type="checkbox" checked={form.is_default_billing} onChange={(e) => setForm({ ...form, is_default_billing: e.target.checked })} />
                Set as Default Billing Address
              </label>
              <label className="address-check">
                <input type="checkbox" checked={form.is_default_shipping} onChange={(e) => setForm({ ...form, is_default_shipping: e.target.checked })} />
                Set as Default Shipping Address
              </label>
              <label>Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
              <label>Additional Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Address</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-address" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.address_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="address-totals">
                <div><span>Title</span><strong>{view.title}</strong></div>
                <div><span>Customer</span><strong>{view.customer_name}</strong></div>
                <div><span>Contact</span><strong>{view.contact_person || '—'}</strong></div>
                <div><span>Phone</span><strong>{view.phone || '—'}</strong></div>
                <div><span>WhatsApp</span><strong>{view.whatsapp || '—'}</strong></div>
                <div><span>Type</span><strong>{typeLabel(view.address_type)}</strong></div>
                <div><span>Default billing</span><strong>{view.is_default_billing ? 'Yes' : 'No'}</strong></div>
                <div><span>Default shipping</span><strong>{view.is_default_shipping ? 'Yes' : 'No'}</strong></div>
                <div><span>Status</span><strong>{view.status === 'inactive' ? 'Inactive' : 'Active'}</strong></div>
                <div><span>GSTIN</span><strong>{view.gstin || '—'}</strong></div>
              </div>
              <p className="address-note">{view.full_address}</p>
              <p className="address-note">{view.notes || 'No notes'}</p>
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
