/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Invoice-linked exchange management for POS and inventory
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { RefreshCw, X } from 'lucide-react';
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
import './exchanges.scss';

const STATUSES = [
  { value: '', label: 'All status' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
];

const METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'store_credit', label: 'Store Credit' },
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

function differenceLabel(value: unknown) {
  const amount = Number(value || 0);
  if (amount > 0.009) return `Customer pays ${money(amount)}`;
  if (amount < -0.009) return `Refund ${money(Math.abs(amount))}`;
  return 'No additional payment';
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
    exchange_date: today(),
    status: 'draft',
    reason: '',
    settlement_method: 'cash',
    notes: '',
    lines: [] as any[],
  };
}

export default function ExchangesPage() {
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
  const [replaceQ, setReplaceQ] = useState<Record<string, string>>({});
  const [replaceHits, setReplaceHits] = useState<Record<string, any[]>>({});
  const [view, setView] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/pos/exchanges');
      setRows(data.items || []);
      setLegacy(data.legacy || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load exchanges');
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
      if (!term) return true;
      return [row.exchange_no, row.invoice_no, row.order_number, row.customer_name, row.reason, row.replacement_invoice_no]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [rows, legacy, q, status]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const searchInvoices = async (term = invoiceQ) => {
    try {
      const { data } = await apiClient.get('/panel/pos/exchanges/invoices', { params: { q: term } });
      setInvoices(data.items || []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not search invoices');
    }
  };

  const openCreate = async () => {
    setForm(emptyForm());
    setInvoiceQ('');
    setReplaceQ({});
    setReplaceHits({});
    setFormOpen(true);
    await searchInvoices('');
  };

  const chooseInvoice = async (invoice: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/exchanges/invoices/${invoice.orderID || invoice.id}`);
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
          exchange_qty: '',
          condition: 'saleable',
          replacement_variant_id: '',
          replacement_name: '',
          replacement_sku: '',
          replacement_size: '',
          replacement_color: '',
          replacement_unit_price: 0,
        })),
      }));
      setInvoices([]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load the original invoice');
    }
  };

  const openEdit = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/exchanges/${row.id}`);
      const item = data.item;
      const detail = await apiClient.get(`/panel/pos/exchanges/invoices/${item.order_id || item.billing_id || item.invoice_no}`);
      const saved = new Map((item.lines || []).map((line: any) => [String(line.order_item_id), line]));
      setForm({
        id: item.id,
        billing_id: String(item.billing_id || ''),
        invoice_no: item.invoice_no || '',
        order_id: String(item.order_id || ''),
        order_number: item.order_number || '',
        customer_name: item.customer_name || '',
        customer_phone: item.customer_phone || '',
        exchange_date: String(item.exchange_date || today()).slice(0, 10),
        status: item.status,
        reason: item.reason || '',
        settlement_method: item.settlement_method || 'cash',
        notes: item.notes || '',
        lines: (detail.data.lines || []).map((line: any) => {
          const current = saved.get(String(line.order_item_id));
          return {
            ...line,
            eligible_qty: Number(line.eligible_qty || 0) + Number(current?.exchange_qty || 0),
            selected: Boolean(current),
            exchange_qty: current ? String(current.exchange_qty) : '',
            condition: current?.condition || 'saleable',
            replacement_variant_id: current?.replacement_variant_id || '',
            replacement_name: current?.replacement_name || '',
            replacement_sku: current?.replacement_sku || '',
            replacement_size: current?.replacement_size || '',
            replacement_color: current?.replacement_color || '',
            replacement_unit_price: current?.replacement_unit_price || 0,
          };
        }),
      });
      setFormOpen(true);
      setInvoices([]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load exchange');
    }
  };

  const setLine = (orderItemId: number, patch: Record<string, unknown>) => {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => (line.order_item_id === orderItemId ? { ...line, ...patch } : line)),
    }));
  };

  const searchReplacement = async (orderItemId: number, term: string) => {
    setReplaceQ((prev) => ({ ...prev, [orderItemId]: term }));
    if (!term.trim()) {
      setReplaceHits((prev) => ({ ...prev, [orderItemId]: [] }));
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/pos/lookup', { params: { q: term } });
      setReplaceHits((prev) => ({ ...prev, [orderItemId]: data.items || [] }));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not search replacement products');
    }
  };

  const selectedLines = form.lines.filter((line) => line.selected && Number(line.exchange_qty) > 0 && line.replacement_variant_id);
  const originalAmount = selectedLines.reduce(
    (sum, line) => sum + Number(line.refund_unit || line.unit_price || 0) * Number(line.exchange_qty || 0),
    0
  );
  const replacementAmount = selectedLines.reduce(
    (sum, line) => sum + Number(line.replacement_unit_price || 0) * Number(line.exchange_qty || 0),
    0
  );
  const difference = replacementAmount - originalAmount;

  const save = async (nextStatus: 'draft' | 'pending') => {
    if (!form.billing_id && !form.order_id && !form.invoice_no) {
      toast.error('Select the original invoice');
      return;
    }
    if (!form.reason.trim()) {
      toast.error('Exchange reason is required');
      return;
    }
    const lines = selectedLines.map((line) => ({
      order_item_id: line.order_item_id,
      exchange_qty: Number(line.exchange_qty),
      condition: line.condition || 'saleable',
      replacement_variant_id: line.replacement_variant_id,
    }));
    if (!lines.length) {
      toast.error('Select the return product, quantity and replacement product');
      return;
    }
    if (selectedLines.some((line) => Number(line.exchange_qty) > Number(line.eligible_qty))) {
      toast.error('Exchange quantity cannot exceed the eligible sold quantity');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        billing_id: form.billing_id,
        invoice_no: form.invoice_no,
        order_id: form.order_id,
        exchange_date: form.exchange_date,
        status: nextStatus,
        reason: form.reason,
        settlement_method: form.settlement_method,
        notes: form.notes,
        lines,
      };
      if (form.id) await apiClient.put(`/panel/pos/exchanges/${form.id}`, payload);
      else await apiClient.post('/panel/pos/exchanges', payload);
      toast.success(nextStatus === 'pending' ? 'Exchange submitted for approval' : 'Exchange saved as draft');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save exchange');
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (row: any, next: string) => {
    setBusy(true);
    try {
      await apiClient.post(`/panel/pos/exchanges/${row.id}/status`, { status: next });
      toast.success(`Exchange marked ${statusLabel(next)}`);
      setView(null);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update exchange');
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
      const { data } = await apiClient.get(`/panel/pos/exchanges/${row.id}`);
      setView(data.item || row);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load exchange');
    }
  };

  return (
    <div className="ops-page exchanges-page">
      <section className="ops-panel">
        <PageHeader
          title="Exchange Management"
          icon={<RefreshCw size={16} strokeWidth={1.75} />}
          totalCount={rows.length + legacy.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Exchange, invoice or customer"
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
          primaryActionLabel="Add Exchange"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table exchanges-table">
              <thead>
                <tr>
                  <th>Exchange No</th>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Exchange Date</th>
                  <th>Original Amount</th>
                  <th>Replacement Amount</th>
                  <th>Price Difference</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr><td colSpan={10} className="ops-empty">No exchanges yet</td></tr>
                )}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.exchange_no}</td>
                    <td>{row.invoice_no || row.order_number || '—'}</td>
                    <td>{row.customer_name}</td>
                    <td>{when(row.exchange_date)}</td>
                    <td>{money(row.original_amount)}</td>
                    <td>{money(row.replacement_amount)}</td>
                    <td>{differenceLabel(row.price_difference)}</td>
                    <td>{methodLabel(row.settlement_method)}</td>
                    <td><span className="ops-status is-low">{statusLabel(row.status)}</span></td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {!row.legacy && canCreate && ['draft', 'pending'].includes(row.status) && (
                        <button type="button" className="ops-link" onClick={() => openEdit(row)}>Edit</button>
                      )}
                      {!row.legacy && canCreate && row.status === 'draft' && (
                        <button type="button" className="ops-link" onClick={() => changeStatus(row, 'pending')}>Submit</button>
                      )}
                      {!row.legacy && canEdit && row.status === 'pending' && (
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
          <aside className="ops-drawer is-exchange" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{form.id ? 'Edit Exchange' : 'Add Exchange'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body exchange-form">
              <label>
                Original Invoice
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
                <div className="exchange-hits">
                  {invoices.map((invoice) => (
                    <button key={invoice.id} type="button" onClick={() => chooseInvoice(invoice)}>
                      <strong>{invoice.invoice_no || invoice.order_number}</strong>
                      <span>{invoice.customer_name} · {money(invoice.total)}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="exchange-grid">
                <label>Customer<input value={form.customer_name} readOnly /></label>
                <label>Phone<input value={form.customer_phone || '—'} readOnly /></label>
                <label>Exchange Date<input type="date" value={form.exchange_date} onChange={(e) => setForm({ ...form, exchange_date: e.target.value })} /></label>
                <label>Status<input value={statusLabel(form.status)} readOnly /></label>
                <label>
                  Payment / Refund Method
                  <select value={form.settlement_method} onChange={(e) => setForm({ ...form, settlement_method: e.target.value })}>
                    {METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
                  </select>
                </label>
              </div>
              <label>
                Exchange Reason
                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Required reason for this exchange" />
              </label>
              {form.lines.length === 0 && <p className="exchange-note">Select the original invoice to load purchased products.</p>}
              {form.lines.map((line) => {
                const qty = Number(line.exchange_qty || 0);
                const lineOriginal = Number(line.refund_unit || line.unit_price || 0) * qty;
                const lineReplacement = Number(line.replacement_unit_price || 0) * qty;
                return (
                  <div key={line.order_item_id} className={`exchange-line ${line.selected ? 'is-on' : ''}`}>
                    <label className="ops-check">
                      <input
                        type="checkbox"
                        checked={Boolean(line.selected)}
                        disabled={Number(line.eligible_qty) <= 0 && !line.selected}
                        onChange={(e) => setLine(line.order_item_id, { selected: e.target.checked, exchange_qty: e.target.checked ? line.exchange_qty || '1' : '' })}
                      />
                      {line.product_name}
                    </label>
                    <div className="exchange-line-grid">
                      <div><span>Original SKU</span><strong>{line.sku || '—'}</strong></div>
                      <div><span>Size / Colour</span><strong>{line.size || '—'} / {line.color || '—'}</strong></div>
                      <div><span>Sold Qty</span><strong>{line.sold_qty}</strong></div>
                      <label>
                        Exchange Quantity
                        <input
                          type="number"
                          min="0"
                          max={line.eligible_qty}
                          disabled={!line.selected}
                          value={line.exchange_qty}
                          onChange={(e) => setLine(line.order_item_id, { exchange_qty: e.target.value, selected: true })}
                        />
                      </label>
                      <label>
                        Condition
                        <select disabled={!line.selected} value={line.condition} onChange={(e) => setLine(line.order_item_id, { condition: e.target.value })}>
                          <option value="saleable">Saleable</option>
                          <option value="damaged">Damaged</option>
                        </select>
                      </label>
                      <div><span>Original Amount</span><strong>{money(lineOriginal)}</strong></div>
                    </div>
                    <label>
                      Replacement Product
                      <input
                        disabled={!line.selected}
                        value={replaceQ[line.order_item_id] ?? (line.replacement_name ? `${line.replacement_name} · ${line.replacement_size} / ${line.replacement_color}` : '')}
                        onChange={(e) => searchReplacement(line.order_item_id, e.target.value)}
                        placeholder="Search replacement product, SKU or barcode"
                      />
                    </label>
                    {(replaceHits[line.order_item_id] || []).length > 0 && (
                      <div className="exchange-hits">
                        {(replaceHits[line.order_item_id] || []).map((hit) => (
                          <button
                            key={`${hit.productVariantID}-${hit.inventory_id}`}
                            type="button"
                            onClick={() => {
                              setLine(line.order_item_id, {
                                selected: true,
                                replacement_variant_id: hit.productVariantID,
                                replacement_name: hit.product_name,
                                replacement_sku: hit.stock_code || hit.sku || hit.barcode || '',
                                replacement_size: hit.size,
                                replacement_color: hit.color,
                                replacement_unit_price: Number(hit.sale_price || hit.variant_sale_price || hit.variant_price || 0),
                              });
                              setReplaceQ((prev) => ({ ...prev, [line.order_item_id]: `${hit.product_name} · ${hit.size} / ${hit.color}` }));
                              setReplaceHits((prev) => ({ ...prev, [line.order_item_id]: [] }));
                            }}
                          >
                            <strong>{hit.product_name}</strong>
                            <span>{hit.size} / {hit.color} · Stock {hit.available_qty} · {money(hit.sale_price)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {line.replacement_variant_id && (
                      <div className="exchange-line-grid">
                        <div><span>Replacement SKU</span><strong>{line.replacement_sku || '—'}</strong></div>
                        <div><span>Replacement Size / Colour</span><strong>{line.replacement_size || '—'} / {line.replacement_color || '—'}</strong></div>
                        <div><span>Replacement Amount</span><strong>{money(lineReplacement)}</strong></div>
                        <div><span>Price Difference</span><strong>{differenceLabel(lineReplacement - lineOriginal)}</strong></div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="exchange-total">
                <div><span>Original Amount</span><strong>{money(originalAmount)}</strong></div>
                <div><span>Replacement Amount</span><strong>{money(replacementAmount)}</strong></div>
                <div><span>Price Difference</span><strong>{differenceLabel(difference)}</strong></div>
              </div>
              <label>
                Notes
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" />
              </label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Cancel</button>
              <button type="button" className="ops-btn" disabled={busy} onClick={() => save('draft')}>Save Draft</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={() => save('pending')}>Submit for Approval</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-exchange" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.exchange_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <span className="ops-status is-low">{statusLabel(view.status)}</span>
              <div className="exchange-view">
                <div><span>Invoice</span><strong>{view.invoice_no || '—'}</strong></div>
                <div><span>Order</span><strong>{view.order_number || '—'}</strong></div>
                <div><span>Customer</span><strong>{view.customer_name}</strong></div>
                <div><span>Exchange Date</span><strong>{when(view.exchange_date)}</strong></div>
                <div><span>Original Amount</span><strong>{money(view.original_amount)}</strong></div>
                <div><span>Replacement Amount</span><strong>{money(view.replacement_amount)}</strong></div>
                <div><span>Price Difference</span><strong>{differenceLabel(view.price_difference)}</strong></div>
                <div><span>Method</span><strong>{methodLabel(view.settlement_method)}</strong></div>
                <div><span>Replacement Invoice</span><strong>{view.replacement_invoice_no || '—'}</strong></div>
              </div>
              <p className="exchange-note">Reason: {view.reason || '—'}</p>
              <p className="exchange-note">Notes: {view.notes || '—'}</p>
              {(view.lines || []).map((line: any) => (
                <div key={line.order_item_id || line.product_name} className="exchange-view-line">
                  <strong>{line.product_name} → {line.replacement_name}</strong>
                  <span>
                    {line.size || '—'} / {line.color || '—'} to {line.replacement_size || '—'} / {line.replacement_color || '—'}
                    {' · '}Qty {line.exchange_qty} · {differenceLabel(line.price_difference)} · {line.condition || 'saleable'}
                  </span>
                </div>
              ))}
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
              {!view.legacy && canEdit && view.status === 'approved' && (
                <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={() => changeStatus(view, 'completed')}>Complete Exchange</button>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
