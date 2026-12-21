/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Invoice-linked sales returns for POS and order management
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { RotateCcw, X } from 'lucide-react';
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
import './salesReturns.scss';

const STATUSES = [
  { value: '', label: 'All status' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
];

const METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'store_credit', label: 'Store Credit' },
  { value: 'gift_card', label: 'Gift Card' },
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
  return STATUSES.find((item) => item.value === value)?.label || String(value || '—').replace(/_/g, ' ');
}

function methodLabel(value: unknown) {
  return METHODS.find((item) => item.value === value)?.label || String(value || '—');
}

function emptyForm() {
  return {
    id: 0,
    billing_id: '',
    invoice_no: '',
    order_id: '',
    order_number: '',
    customer_name: '',
    customer_phone: '',
    return_date: today(),
    status: 'draft',
    reason: '',
    refund_method: 'cash',
    notes: '',
    lines: [] as any[],
  };
}

export default function SalesReturnsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const canEdit = hasRight(rights, user, 'billing', 'edit');

  const [rows, setRows] = useState<any[]>([]);
  const [legacy, setLegacy] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [invoiceQ, setInvoiceQ] = useState('');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [view, setView] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/pos/returns');
      setRows(data.items || []);
      setLegacy(data.legacy || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load sales returns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = [...rows, ...legacy];
    return list.filter((row) => {
      if (status && row.status !== status) return false;
      if (!term) return true;
      return [row.return_no, row.invoice_no, row.order_number, row.customer_name, row.reason, row.refund_method]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [rows, legacy, q, status]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const searchInvoices = async (term = invoiceQ) => {
    try {
      const { data } = await apiClient.get('/panel/pos/returns/invoices', { params: { q: term } });
      setInvoices(data.items || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not search invoices');
    }
  };

  const openCreate = async () => {
    setForm(emptyForm());
    setInvoiceQ('');
    setFormOpen(true);
    await searchInvoices('');
  };

  const chooseInvoice = async (invoice: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/returns/invoices/${invoice.orderID || invoice.id}`);
      const source = data.invoice || {};
      setForm((prev) => ({
        ...prev,
        billing_id: String(source.billing_id || invoice.id || ''),
        invoice_no: source.invoice_no || invoice.invoice_no || '',
        order_id: String(source.order_id || invoice.orderID || ''),
        order_number: source.order_number || invoice.order_number || '',
        customer_name: source.customer_name || invoice.customer_name || '',
        customer_phone: source.customer_phone || '',
        lines: (data.lines || []).map((line: any) => ({
          ...line,
          selected: false,
          return_qty: '',
          condition: 'saleable',
        })),
      }));
      setInvoices([]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load the original invoice');
    }
  };

  const openEdit = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/returns/${row.id}`);
      const item = data.item;
      const detail = await apiClient.get(`/panel/pos/returns/invoices/${item.order_id || item.billing_id || item.invoice_no}`);
      const saved = new Map((item.lines || []).map((line: any) => [String(line.order_item_id), line]));
      setForm({
        id: item.id,
        billing_id: String(item.billing_id || ''),
        invoice_no: item.invoice_no || '',
        order_id: String(item.order_id || ''),
        order_number: item.order_number || '',
        customer_name: item.customer_name || '',
        customer_phone: item.customer_phone || '',
        return_date: String(item.return_date || today()).slice(0, 10),
        status: item.status,
        reason: item.reason || '',
        refund_method: item.refund_method || 'cash',
        notes: item.notes || '',
        lines: (detail.data.lines || []).map((line: any) => {
          const current = saved.get(String(line.order_item_id));
          const restoredEligible = Number(line.eligible_qty || 0) + Number(current?.return_qty || 0);
          return {
            ...line,
            eligible_qty: restoredEligible,
            selected: Boolean(current),
            return_qty: current ? String(current.return_qty) : '',
            condition: current?.condition || 'saleable',
          };
        }),
      });
      setFormOpen(true);
      setInvoices([]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load sales return');
    }
  };

  const selectedLines = form.lines.filter((line) => line.selected && Number(line.return_qty) > 0);
  const refundAmount = selectedLines.reduce(
    (sum, line) => sum + Number(line.refund_unit || line.unit_price || 0) * Number(line.return_qty || 0),
    0
  );

  const setLine = (orderItemId: number, patch: Record<string, unknown>) => {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => (line.order_item_id === orderItemId ? { ...line, ...patch } : line)),
    }));
  };

  const save = async (nextStatus: 'draft' | 'pending_approval') => {
    if (!form.billing_id && !form.order_id && !form.invoice_no) {
      toast.error('Select the original invoice');
      return;
    }
    if (!form.reason.trim()) {
      toast.error('Return reason is required');
      return;
    }
    const lines = selectedLines.map((line) => ({
      order_item_id: line.order_item_id,
      return_qty: Number(line.return_qty),
      condition: line.condition || 'saleable',
    }));
    if (!lines.length) {
      toast.error('Select products and enter a return quantity');
      return;
    }
    if (selectedLines.some((line) => Number(line.return_qty) > Number(line.eligible_qty))) {
      toast.error('Return quantity cannot exceed the eligible sold quantity');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        billing_id: form.billing_id,
        invoice_no: form.invoice_no,
        order_id: form.order_id,
        return_date: form.return_date,
        status: nextStatus,
        reason: form.reason,
        refund_method: form.refund_method,
        notes: form.notes,
        lines,
      };
      if (form.id) await apiClient.put(`/panel/pos/returns/${form.id}`, payload);
      else await apiClient.post('/panel/pos/returns', payload);
      toast.success(nextStatus === 'pending_approval' ? 'Sales return submitted for approval' : 'Sales return saved as draft');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save sales return');
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (row: any, next: string) => {
    setBusy(true);
    try {
      await apiClient.post(`/panel/pos/returns/${row.id}/status`, { status: next });
      toast.success(`Sales return marked ${statusLabel(next)}`);
      setView(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update sales return');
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
      const { data } = await apiClient.get(`/panel/pos/returns/${row.id}`);
      setView(data.item || row);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load sales return');
    }
  };

  return (
    <div className="ops-page sales-returns-page">
      <section className="ops-panel">
        <PageHeader
          title="Sales Returns"
          icon={<RotateCcw size={16} strokeWidth={1.75} />}
          totalCount={rows.length + legacy.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Return, invoice or customer"
          filterSlot={<StatusFilter value={status} onChange={setStatus} options={STATUSES} count={status ? 1 : 0} />}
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
          primaryActionLabel="Add Return"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table sales-returns-table">
              <thead>
                <tr>
                  <th>Return No</th>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Return Date</th>
                  <th>Qty</th>
                  <th>Refund Amount</th>
                  <th>Refund Method</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr><td colSpan={9} className="ops-empty">No sales returns yet</td></tr>
                )}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.return_no}</td>
                    <td>{row.invoice_no || row.order_number || '—'}</td>
                    <td>{row.customer_name}</td>
                    <td>{when(row.return_date)}</td>
                    <td>{row.qty}</td>
                    <td>{money(row.refund_amount)}</td>
                    <td>{methodLabel(row.refund_method)}</td>
                    <td><span className="ops-status is-low">{statusLabel(row.status)}</span></td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {!row.legacy && canCreate && ['draft', 'pending_approval'].includes(row.status) && (
                        <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>
                      )}
                      {!row.legacy && canCreate && row.status === 'draft' && (
                        <button type="button" className="ops-link" onClick={() => changeStatus(row, 'pending_approval')}>Submit</button>
                      )}
                      {!row.legacy && canEdit && row.status === 'pending_approval' && (
                        <>
                          <button type="button" className="ops-link" onClick={() => changeStatus(row, 'approved')}>Approve</button>
                          <button type="button" className="ops-link" onClick={() => changeStatus(row, 'rejected')}>Reject</button>
                        </>
                      )}
                      {!row.legacy && canEdit && row.status === 'approved' && (
                        <button type="button" className="ops-link" onClick={() => changeStatus(row, 'completed')}>Complete</button>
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
          <aside className="ops-drawer is-return" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{form.id ? 'Edit Sales Return' : 'Add Sales Return'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body sales-return-form">
              <label>
                Original Order / Invoice
                <input
                  value={invoiceQ || form.invoice_no || form.order_number}
                  onChange={(e) => {
                    setInvoiceQ(e.target.value);
                    searchInvoices(e.target.value);
                  }}
                  placeholder="Search invoice, order or customer"
                />
              </label>
              {invoices.length > 0 && (
                <div className="sales-return-hits">
                  {invoices.map((invoice) => (
                    <button key={invoice.id} type="button" onClick={() => chooseInvoice(invoice)}>
                      <strong>{invoice.invoice_no || invoice.order_number}</strong>
                      <span>{invoice.customer_name} · {money(invoice.total)}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="sales-return-grid">
                <label>Customer<input value={form.customer_name} readOnly /></label>
                <label>Return Date<input type="date" value={form.return_date} onChange={(e) => setForm({ ...form, return_date: e.target.value })} /></label>
                <label>Status<input value={statusLabel(form.status)} readOnly /></label>
                <label>
                  Refund Method
                  <select value={form.refund_method} onChange={(e) => setForm({ ...form, refund_method: e.target.value })}>
                    {METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
                  </select>
                </label>
              </div>
              <label>
                Return Reason
                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Required reason for this return" />
              </label>
              <div className="sales-return-lines">
                <div className="sales-return-line is-head">
                  <span>Product / SKU</span>
                  <span>Size / Colour</span>
                  <span>Sold Qty</span>
                  <span>Return Qty</span>
                  <span>Unit Price</span>
                  <span>Return Amount</span>
                  <span>Condition</span>
                </div>
                {form.lines.length === 0 && <p className="sales-return-note">Select the original invoice to load purchased products.</p>}
                {form.lines.map((line) => {
                  const qty = Number(line.return_qty || 0);
                  return (
                    <label key={line.order_item_id} className={`sales-return-line ${line.selected ? 'is-on' : ''}`}>
                      <span>
                        <input
                          type="checkbox"
                          checked={Boolean(line.selected)}
                          disabled={Number(line.eligible_qty) <= 0 && !line.selected}
                          onChange={(e) => setLine(line.order_item_id, { selected: e.target.checked, return_qty: e.target.checked ? line.return_qty || '1' : '' })}
                        />
                        <strong>{line.product_name}</strong>
                        <em>{line.sku || '—'}</em>
                      </span>
                      <span>{line.size || '—'} / {line.color || '—'}</span>
                      <span>{line.sold_qty}{line.returned_qty ? ` · returned ${line.returned_qty}` : ''}</span>
                      <input
                        type="number"
                        min="0"
                        max={line.eligible_qty}
                        disabled={!line.selected}
                        value={line.return_qty}
                        onChange={(e) => setLine(line.order_item_id, { return_qty: e.target.value, selected: true })}
                      />
                      <span>{money(line.unit_price)}</span>
                      <span>{money(Number(line.refund_unit || line.unit_price || 0) * qty)}</span>
                      <select
                        disabled={!line.selected}
                        value={line.condition}
                        onChange={(e) => setLine(line.order_item_id, { condition: e.target.value })}
                      >
                        <option value="saleable">Saleable</option>
                        <option value="damaged">Damaged</option>
                      </select>
                    </label>
                  );
                })}
              </div>
              <div className="sales-return-total">
                <span>Refund Amount</span>
                <strong>{money(refundAmount)}</strong>
              </div>
              <label>
                Notes
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" />
              </label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Cancel</button>
              <button type="button" className="ops-btn" disabled={busy} onClick={() => save('draft')}>Save Draft</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={() => save('pending_approval')}>Submit for Approval</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-return" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.return_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <span className="ops-status is-low">{statusLabel(view.status)}</span>
              <div className="sales-return-view">
                <div><span>Invoice</span><strong>{view.invoice_no || '—'}</strong></div>
                <div><span>Order</span><strong>{view.order_number || '—'}</strong></div>
                <div><span>Customer</span><strong>{view.customer_name}</strong></div>
                <div><span>Return Date</span><strong>{when(view.return_date)}</strong></div>
                <div><span>Refund</span><strong>{money(view.refund_amount)}</strong></div>
                <div><span>Method</span><strong>{methodLabel(view.refund_method)}</strong></div>
              </div>
              <p className="sales-return-note">Reason: {view.reason || '—'}</p>
              <p className="sales-return-note">Notes: {view.notes || '—'}</p>
              {(view.lines || []).map((line: any) => (
                <div key={line.order_item_id || line.product_name} className="sales-return-view-line">
                  <strong>{line.product_name}</strong>
                  <span>{line.size || '—'} / {line.color || '—'} · Sold {line.sold_qty} · Return {line.return_qty} · {money(line.return_amount)} · {line.condition || 'saleable'}</span>
                </div>
              ))}
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
              {!view.legacy && canEdit && view.status === 'approved' && (
                <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={() => changeStatus(view, 'completed')}>Complete Return</button>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
