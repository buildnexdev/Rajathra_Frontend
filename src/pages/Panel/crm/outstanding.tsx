/**
 * Customer outstanding balances, collections and payment reminders.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { IndianRupee, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import '../ops/ops.scss';
import './outstanding.scss';

const emptyForm = {
  user_id: '',
  customer_name: '',
  customer_group: '',
  order_reference: '',
  total_amount: '',
  paid_amount: '',
  due_amount: '',
  due_date: '',
  payment_terms: '30',
  notes: '',
};

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function money2(value: unknown) {
  return Number(Number(value || 0).toFixed(2));
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function statusLabel(value: string) {
  if (value === 'partial') return 'Partial';
  if (value === 'overdue') return 'Overdue';
  if (value === 'paid') return 'Paid';
  return 'Pending';
}

export default function CustomerOutstandingPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const canCollect = canCreate || hasRight(rights, user, 'billing', 'create');
  const [params] = useSearchParams();
  const customerFilter = params.get('user_id') || '';
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [settings, setSettings] = useState({ whatsapp_reminders: true, email_reminders: true, email_statements: true });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<any>(null);
  const [view, setView] = useState<any>(null);
  const [payRow, setPayRow] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(today());
  const [payMethod, setPayMethod] = useState('cash');
  const [payReference, setPayReference] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/outstanding', {
        params: customerFilter ? { user_id: customerFilter } : undefined,
      });
      setRows(data.items || []);
      setSummary(data.summary || {});
      if (data.settings) setSettings(data.settings);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load outstanding');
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
      [row.outstanding_no, row.customer_name, row.customer_group, row.invoice_no, row.order_number, row.credit_no, row.status]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }, [rows, q]);

  const cards = [
    ['Total Outstanding', money(summary.total_outstanding)],
    ['Customers With Due', String(summary.customers_with_due || 0)],
    ['Overdue Amount', money(summary.overdue_amount)],
    ['Collected This Month', money(summary.collected_this_month)],
  ];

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
    setForm({
      ...emptyForm,
      user_id: customerFilter,
      due_date: today(),
    });
    setCustomerQuery('');
    setCustomerHits([]);
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      user_id: String(row.user_id || ''),
      customer_name: row.customer_name || '',
      customer_group: row.customer_group || '',
      order_reference: row.invoice_no || row.order_number || row.credit_no || '',
      total_amount: String(row.total_amount ?? ''),
      paid_amount: String(row.paid_amount ?? ''),
      due_amount: String(row.due_amount ?? ''),
      due_date: row.due_date || '',
      payment_terms: String(row.payment_terms || 30),
      notes: row.notes || '',
    });
    setCustomerQuery(row.customer_name || '');
    setFormOpen(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      if (editing) {
        await apiClient.put(`/panel/outstanding/${editing.id}`, {
          due_date: form.due_date,
          payment_terms: Number(form.payment_terms),
          notes: form.notes,
        });
        toast.success('Outstanding updated');
      } else {
        if (!form.user_id) {
          toast.error('Select an existing customer');
          setBusy(false);
          return;
        }
        if (!form.order_reference.trim()) {
          toast.error('Enter the invoice or order reference from Credit Sales');
          setBusy(false);
          return;
        }
        await apiClient.post('/panel/outstanding', {
          user_id: form.user_id,
          order_reference: form.order_reference,
          due_date: form.due_date,
          payment_terms: Number(form.payment_terms),
          notes: form.notes,
        });
        toast.success('Outstanding linked from Credit Sales');
      }
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save outstanding');
    } finally {
      setBusy(false);
    }
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/outstanding/${row.id}`);
      setView(data.item);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load outstanding');
    }
  };

  const openCollect = (row: any) => {
    setPayRow(row);
    setPayAmount(String(row.due_amount || ''));
    setPayDate(today());
    setPayMethod('cash');
    setPayReference('');
    setPayRemarks('');
  };

  const collect = async () => {
    if (!payRow) return;
    const amount = money2(payAmount);
    if (amount <= 0) {
      toast.error('Collection amount must be greater than zero');
      return;
    }
    if (amount - Number(payRow.due_amount || 0) > 0.01) {
      toast.error('Collection cannot exceed the outstanding amount');
      return;
    }
    setBusy(true);
    try {
      const { data } = await apiClient.post(`/panel/outstanding/${payRow.id}/collect`, {
        amount,
        payment_method: payMethod,
        collection_date: payDate,
        transaction_reference: payReference,
        remarks: payRemarks,
      });
      toast.success(`Payment collected. Due ${money(data.item?.due_amount)}`);
      setPayRow(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not collect payment');
    } finally {
      setBusy(false);
    }
  };

  const remind = async (row: any) => {
    setBusy(true);
    try {
      await apiClient.post(`/panel/outstanding/${row.id}/reminder`);
      toast.success('Reminder sent');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not send reminder');
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async () => {
    setBusy(true);
    try {
      const { data } = await apiClient.put('/panel/outstanding/settings', settings);
      setSettings(data.settings || settings);
      toast.success('Reminder settings saved');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save settings');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ops-page outstanding-page">
      <section className="ops-panel">
        <PageHeader
          title="Customer Outstanding"
          icon={<IndianRupee size={16} strokeWidth={1.75} />}
          subtitle="Track credit balances, collections and overdue amounts. Documents sync from Credit Sales."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Customer, invoice, group or status"
          extraActions={
            <Link to="/panel/pos/credit" className="panel-page-header-btn">
              Credit Sales
            </Link>
          }
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Outstanding"
          onPrimaryAction={openCreate}
        />

        <div className="ops-summary outstanding-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {canEdit && (
          <div className="outstanding-settings">
            <label><input type="checkbox" checked={settings.whatsapp_reminders} onChange={(e) => setSettings({ ...settings, whatsapp_reminders: e.target.checked })} /> WhatsApp reminders</label>
            <label><input type="checkbox" checked={settings.email_reminders} onChange={(e) => setSettings({ ...settings, email_reminders: e.target.checked })} /> Email reminders</label>
            <label><input type="checkbox" checked={settings.email_statements} onChange={(e) => setSettings({ ...settings, email_statements: e.target.checked })} /> Email statements / receipts</label>
            <button type="button" className="ops-btn" disabled={busy} onClick={saveSettings}>Save settings</button>
          </div>
        )}

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table outstanding-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Customer</th>
                  <th>Group</th>
                  <th>Invoice</th>
                  <th>Total Amount</th>
                  <th>Paid Amount</th>
                  <th>Due</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={10} className="ops-empty">No outstanding documents yet. Create credit sales to generate them automatically.</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.outstanding_no}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.customer_group || 'Ungrouped'}</td>
                    <td>{row.invoice_no || row.order_number || row.credit_no || '—'}</td>
                    <td>{money(row.total_amount)}</td>
                    <td>{money(row.paid_amount)}</td>
                    <td>{money(row.due_amount)}</td>
                    <td>{row.due_date || '—'}</td>
                    <td>
                      <span className={`ops-status ${row.status === 'paid' ? 'is-normal' : row.status === 'overdue' ? 'is-out' : row.status === 'partial' ? 'is-low' : ''}`}>
                        {statusLabel(row.status)}
                      </span>
                    </td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canCollect && row.due_amount > 0 && (
                        <button type="button" className="ops-link" onClick={() => openCollect(row)}>Collect</button>
                      )}
                      {canEdit && <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>}
                      {canEdit && row.due_amount > 0 && (
                        <button type="button" className="ops-link" disabled={busy} onClick={() => remind(row)}>Remind</button>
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
          <aside className="ops-drawer is-outstanding" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{editing ? editing.outstanding_no : 'Add Customer Outstanding'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body outstanding-form">
              <h3>Outstanding details</h3>
              <p className="outstanding-note">Outstanding documents are generated from Credit Sales. Enter the credit invoice or order reference to link it here.</p>
              {!editing && (
                <>
                  <label>Customer
                    <input value={customerQuery || form.customer_name} onChange={(e) => searchCustomers(e.target.value)} placeholder="Select existing customer" />
                  </label>
                  {form.customer_name && <p className="outstanding-note">Selected {form.customer_name}{form.customer_group ? ` · ${form.customer_group}` : ''}</p>}
                  {customerHits.length > 0 && (
                    <div className="outstanding-hits">
                      {customerHits.map((row) => (
                        <button
                          type="button"
                          key={row.id || row.userID}
                          onClick={() => {
                            setForm((current) => ({
                              ...current,
                              user_id: String(row.id || row.userID),
                              customer_name: row.name || '',
                              customer_group: row.group_name || '',
                            }));
                            setCustomerQuery(row.name || '');
                            setCustomerHits([]);
                          }}
                        >
                          {row.name} · {row.phone || row.email || '—'}
                        </button>
                      ))}
                    </div>
                  )}
                  <label>Invoice / Order Reference
                    <input value={form.order_reference} onChange={(e) => setForm({ ...form, order_reference: e.target.value })} placeholder="Credit invoice, order number or CS document" />
                  </label>
                  <label>Customer Group<input value={form.customer_group || 'From customer'} readOnly /></label>
                </>
              )}
              {editing && (
                <>
                  <label>Customer<input value={form.customer_name} readOnly /></label>
                  <label>Invoice / Order Reference<input value={form.order_reference} readOnly /></label>
                  <label>Customer Group<input value={form.customer_group || 'Ungrouped'} readOnly /></label>
                  <label>Total Invoice Amount<input value={money(form.total_amount)} readOnly /></label>
                  <label>Paid Amount<input value={money(form.paid_amount)} readOnly /></label>
                  <label>Outstanding Amount<input value={money(form.due_amount)} readOnly /></label>
                </>
              )}
              <label>Due Date<input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></label>
              <label>Payment Terms
                <select value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}>
                  <option value="0">Immediate</option>
                  <option value="7">7 days</option>
                  <option value="15">15 days</option>
                  <option value="30">30 days</option>
                </select>
              </label>
              <label>Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>{editing ? 'Save Changes' : 'Link Outstanding'}</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {payRow && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setPayRow(null)}>
          <aside className="ops-drawer is-outstanding" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Collect Payment</h2>
              <button type="button" onClick={() => setPayRow(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body outstanding-form">
              <label>Customer Name<input value={payRow.customer_name} readOnly /></label>
              <label>Outstanding Document<input value={payRow.outstanding_no} readOnly /></label>
              <label>Previous Due<input value={money(payRow.due_amount)} readOnly /></label>
              <label>Collection Amount<input type="number" min="0" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></label>
              <label>Payment Method
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </label>
              <label>Transaction Reference<input value={payReference} onChange={(e) => setPayReference(e.target.value)} /></label>
              <label>Collection Date<input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} /></label>
              <label>Remarks<textarea value={payRemarks} onChange={(e) => setPayRemarks(e.target.value)} /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setPayRow(null)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={collect}>Collect Payment</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-outstanding" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.outstanding_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body outstanding-form">
              <div className="outstanding-totals">
                <div><span>Customer</span><strong>{view.customer_name}</strong></div>
                <div><span>Group</span><strong>{view.customer_group || 'Ungrouped'}</strong></div>
                <div><span>Invoice</span><strong>{view.invoice_no || view.order_number || '—'}</strong></div>
                <div><span>Credit Sale</span><strong>{view.credit_no || '—'}</strong></div>
                <div><span>Total</span><strong>{money(view.total_amount)}</strong></div>
                <div><span>Paid</span><strong>{money(view.paid_amount)}</strong></div>
                <div><span>Due</span><strong>{money(view.due_amount)}</strong></div>
                <div><span>Due Date</span><strong>{view.due_date || '—'}</strong></div>
                <div><span>Status</span><strong>{statusLabel(view.status)}</strong></div>
              </div>
              <h3>Collection history</h3>
              {(view.payments || []).length === 0 && <p className="outstanding-note">No collections yet</p>}
              {(view.payments || []).map((payment: any) => (
                <article key={payment.id} className="outstanding-payment">
                  <p>{money(payment.amount)} · {String(payment.payment_method || '').replace(/_/g, ' ')} · {payment.payment_date}</p>
                  <small>{payment.reference_no || 'No reference'}{payment.notes ? ` · ${payment.notes}` : ''}</small>
                </article>
              ))}
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
              {canCollect && view.due_amount > 0 && (
                <button type="button" className="ops-btn ops-btn-primary" onClick={() => { setView(null); openCollect(view); }}>Collect</button>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
