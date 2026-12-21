/**
 * Return Requests — return & refund management.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  RotateCcw,
  Pencil,
  Eye,
  Trash2,
  X,
  Save,
  Package,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import './returns.scss';

const STATUS_LABELS: Record<string, string> = {
  requested: 'Requested',
  under_review: 'Under Review',
  approved: 'Approved',
  pickup_scheduled: 'Pickup Scheduled',
  product_received: 'Product Received',
  quality_check: 'Quality Check',
  refund_processing: 'Refund Processing',
  refunded: 'Refunded',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  exchange_requested: 'Exchange Requested',
};

const REASONS = [
  { key: 'wrong_product', label: 'Wrong Product' },
  { key: 'damaged_product', label: 'Damaged Product' },
  { key: 'defective_product', label: 'Defective Product' },
  { key: 'size_issue', label: 'Size Issue' },
  { key: 'colour_mismatch', label: 'Colour Mismatch' },
  { key: 'not_as_described', label: 'Product Not as Described' },
  { key: 'changed_mind', label: 'Customer Changed Mind' },
  { key: 'other', label: 'Other' },
];

const DASH_CARDS = [
  { key: 'total', label: 'Total Returns' },
  { key: 'requested', label: 'Requested' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'approved', label: 'Approved' },
  { key: 'product_received', label: 'Product Received' },
  { key: 'refund_processing', label: 'Refund Processing' },
  { key: 'refunded', label: 'Refunded' },
  { key: 'rejected', label: 'Rejected' },
];

function statusClass(status: string) {
  if (status === 'refunded' || status === 'approved') return 'is-ok';
  if (status === 'refund_processing' || status === 'quality_check' || status === 'product_received') return 'is-info';
  if (status === 'rejected' || status === 'cancelled') return 'is-bad';
  return 'is-warn';
}

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function labelStatus(key: string) {
  return STATUS_LABELS[key] || key;
}

const emptyCreate = () => ({
  order_id: '',
  order_item_id: '',
  return_qty: '1',
  return_reason: 'wrong_product',
  customer_description: '',
  refund_method: 'original',
  refund_amount: '',
  internal_notes: '',
  condition_code: 'saleable',
});

const emptyEdit = () => ({
  return_status: '',
  refund_method: '',
  refund_amount: '',
  internal_notes: '',
  quality_notes: '',
  quality_result: 'pass',
  condition_code: 'saleable',
  pickup_details: '',
  note: '',
});

export default function ReturnsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'order', 'create');
  const canEdit = hasRight(rights, user, 'order', 'edit');
  const canDelete = hasRight(rights, user, 'order', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [viewData, setViewData] = useState<{ item: any; order_items: any[]; history: any[] } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [createForm, setCreateForm] = useState(emptyCreate());
  const [editForm, setEditForm] = useState(emptyEdit());
  const [busy, setBusy] = useState(false);
  const [orderHits, setOrderHits] = useState<any[]>([]);
  const [orderBundle, setOrderBundle] = useState<any | null>(null);
  const [orderQ, setOrderQ] = useState('');

  const load = async (overrides?: { q?: string; status?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const df = overrides?.date_from ?? dateFrom;
      const dt = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/ecommerce/returns', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          status: (overrides?.status ?? statusFilter) || undefined,
          date_from: df || undefined,
          date_to: dt || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load returns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedLine = useMemo(() => {
    if (!orderBundle?.items?.length || !createForm.order_item_id) return null;
    return orderBundle.items.find((i: any) => String(i.id) === String(createForm.order_item_id)) || null;
  }, [orderBundle, createForm.order_item_id]);

  const calcAmount = useMemo(() => {
    if (!selectedLine) return 0;
    const qty = Math.max(1, Number(createForm.return_qty) || 1);
    return Number((Number(selectedLine.unit_price) * qty).toFixed(2));
  }, [selectedLine, createForm.return_qty]);

  const searchOrders = async (term: string) => {
    setOrderQ(term);
    try {
      const { data } = await apiClient.get('/panel/ecommerce/returns/orders', { params: { q: term } });
      setOrderHits(data.items || []);
    } catch {
      setOrderHits([]);
    }
  };

  const pickOrder = async (orderId: number) => {
    setCreateForm((f) => ({ ...f, order_id: String(orderId), order_item_id: '', return_qty: '1', refund_amount: '' }));
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/returns/orders/${orderId}/items`);
      setOrderBundle(data);
      setOrderHits([]);
      setOrderQ(data.order?.order_number || '');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not load order items');
    }
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/returns/${row.id || row.returnRequestID}`);
      setViewData({ item: data.item, order_items: data.order_items || [], history: data.history || [] });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load return');
    }
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setEditForm({
      return_status: row.return_status || 'requested',
      refund_method: row.refund_method || 'original',
      refund_amount: String(row.refund_amount || row.return_amount || ''),
      internal_notes: row.internal_notes || '',
      quality_notes: row.quality_notes || '',
      quality_result: row.quality_result || 'pass',
      condition_code: row.condition_code || 'saleable',
      pickup_details: row.pickup_details || '',
      note: '',
    });
    setEditOpen(true);
  };

  const saveCreate = async () => {
    if (!createForm.order_id || !createForm.order_item_id) {
      toast.error('Select order and product');
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/panel/ecommerce/returns', {
        order_id: Number(createForm.order_id),
        order_item_id: Number(createForm.order_item_id),
        return_qty: Number(createForm.return_qty) || 1,
        return_reason: createForm.return_reason,
        customer_description: createForm.customer_description,
        refund_method: createForm.refund_method,
        refund_amount: Number(createForm.refund_amount || calcAmount),
        internal_notes: createForm.internal_notes,
        condition_code: createForm.condition_code,
      });
      toast.success('Return request created');
      setCreateOpen(false);
      setCreateForm(emptyCreate());
      setOrderBundle(null);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not create return');
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await apiClient.put(`/panel/ecommerce/returns/${editing.id || editing.returnRequestID}`, editForm);
      toast.success('Return updated');
      setEditOpen(false);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not update return');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: any) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete return ${row.return_no}?`)) return;
    try {
      await apiClient.delete(`/panel/ecommerce/returns/${row.id || row.returnRequestID}`);
      toast.success('Return deleted');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not delete return');
    }
  };

  const uploadAttachment = async (file: File | null) => {
    if (!editing || !file) return;
    try {
      const body = new FormData();
      body.append('attachment', file);
      const { data } = await apiClient.post(
        `/panel/ecommerce/returns/${editing.id || editing.returnRequestID}/attachment`,
        body,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      toast.success('Attachment uploaded');
      setEditing(data.item);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Upload failed');
    }
  };

  const {
    rows: pageRows,
    page,
    pageSize,
    total,
    setPage,
    setPageSize,
  } = useClientPagination(items, 15);

  return (
    <div className="rr-page">
      <div className="rr-panel">
        <PageHeader
          title="Return Requests"
          icon={<RotateCcw size={16} strokeWidth={1.75} />}
          subtitle="Returns, quality checks, restock and refunds linked to existing orders"
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Return / order / phone"
          filterSlot={
            <select
              className="panel-page-header-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                load({ status: e.target.value });
              }}
              aria-label="Return status"
            >
              <option value="">All statuses</option>
              {DASH_CARDS.filter((c) => c.key !== 'total').map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          }
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
            load({ date_from: range.from, date_to: range.to });
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          showPrimaryAction={canCreate}
          primaryActionLabel="New Return"
          onPrimaryAction={() => {
            setCreateForm(emptyCreate());
            setOrderBundle(null);
            setOrderHits([]);
            setOrderQ('');
            setCreateOpen(true);
          }}
        />

        <div className="rr-dash">
          {DASH_CARDS.map((card) => (
            <button
              key={card.key}
              type="button"
              className={`rr-dash-card ${statusFilter === card.key || (!statusFilter && card.key === 'total') ? 'is-on' : ''}`}
              onClick={() => {
                const next = card.key === 'total' ? '' : card.key;
                setStatusFilter(next);
                load({ status: next });
              }}
            >
              <span>{card.label}</span>
              <strong>{Number(summary[card.key] || 0)}</strong>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rr-loading"><Loader /><p>Loading returns…</p></div>
        ) : items.length === 0 ? (
          <div className="rr-empty">
            <Package size={36} />
            <h3>No return requests</h3>
            <p>Create a return against an existing order to start the refund workflow.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="rr-table-wrap">
            <table className="rr-table">
              <thead>
                <tr>
                  <th>Return ID</th>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Amount</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.id || row.returnRequestID}>
                    <td className="mono"><strong>{row.return_no}</strong></td>
                    <td className="mono">{row.order_number || row.orderID}</td>
                    <td>
                      {row.customer_name || '—'}
                      <div className="rr-muted">{row.customer_phone || ''}</div>
                    </td>
                    <td>
                      {row.product_name || '—'}
                      <div className="rr-muted">{[row.size, row.color].filter(Boolean).join(' / ')}</div>
                    </td>
                    <td>{row.return_qty}</td>
                    <td>{money(row.return_amount)}</td>
                    <td>{row.return_reason_label || row.return_reason}</td>
                    <td><span className={`rr-badge ${statusClass(row.return_status)}`}>{labelStatus(row.return_status)}</span></td>
                    <td>
                      <div className="rr-actions">
                        <button type="button" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                        {canEdit && <button type="button" title="Manage" onClick={() => openEdit(row)}><Pencil size={14} /></button>}
                        {canDelete && <button type="button" title="Delete" onClick={() => remove(row)}><Trash2 size={14} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
          </div>
        )}
      </div>

      {createOpen && createPortal(
        <div className="rr-overlay is-open">
          <div className="rr-backdrop" onClick={() => setCreateOpen(false)} />
          <aside className="rr-drawer is-open">
            <button type="button" className="rr-close" onClick={() => setCreateOpen(false)}><X size={18} /></button>
            <div className="rr-drawer-head">
              <h2>New return request</h2>
              <p>Return ID is generated automatically after save.</p>
            </div>
            <div className="rr-form">
              <div className="rr-grid">
                <label className="span-2">Order number
                  <input
                    className="rr-input"
                    value={orderQ}
                    onChange={(e) => searchOrders(e.target.value)}
                    placeholder="Search order / phone / name"
                  />
                  {orderHits.length > 0 && (
                    <div className="rr-hits">
                      {orderHits.map((o) => (
                        <button key={o.id} type="button" onClick={() => pickOrder(o.id)}>
                          {o.order_number} · {o.shipping_name} · {money(o.total)}
                        </button>
                      ))}
                    </div>
                  )}
                </label>
                {orderBundle?.order && (
                  <label className="span-2">Customer
                    <input className="rr-input" readOnly value={`${orderBundle.order.customer_name || ''} · ${orderBundle.order.customer_phone || ''}`} />
                  </label>
                )}
                <label className="span-2">Product
                  <select
                    className="rr-input"
                    value={createForm.order_item_id}
                    onChange={(e) => setCreateForm((f) => ({ ...f, order_item_id: e.target.value, return_qty: '1' }))}
                  >
                    <option value="">Select product</option>
                    {(orderBundle?.items || []).map((line: any) => (
                      <option key={line.id} value={line.id} disabled={line.remaining_qty <= 0}>
                        {line.product_name} · {line.size}/{line.color} · rem {line.remaining_qty} · {money(line.unit_price)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>Return qty
                  <input
                    className="rr-input"
                    type="number"
                    min={1}
                    max={selectedLine?.remaining_qty || 1}
                    value={createForm.return_qty}
                    onChange={(e) => setCreateForm((f) => ({ ...f, return_qty: e.target.value }))}
                  />
                </label>
                <label>Return amount
                  <input className="rr-input" readOnly value={calcAmount} />
                </label>
                <label>Return reason
                  <select className="rr-input" value={createForm.return_reason} onChange={(e) => setCreateForm((f) => ({ ...f, return_reason: e.target.value }))}>
                    {REASONS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                  </select>
                </label>
                <label>Refund method
                  <select className="rr-input" value={createForm.refund_method} onChange={(e) => setCreateForm((f) => ({ ...f, refund_method: e.target.value }))}>
                    <option value="original">Original payment</option>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank transfer</option>
                    <option value="store_credit">Store credit</option>
                    <option value="gift_card">Gift card</option>
                  </select>
                </label>
                <label className="span-2">Customer description
                  <textarea className="rr-input" rows={2} value={createForm.customer_description} onChange={(e) => setCreateForm((f) => ({ ...f, customer_description: e.target.value }))} />
                </label>
                <label className="span-2">Internal notes
                  <textarea className="rr-input" rows={2} value={createForm.internal_notes} onChange={(e) => setCreateForm((f) => ({ ...f, internal_notes: e.target.value }))} />
                </label>
              </div>
              <div className="rr-drawer-actions">
                <button type="button" className="rr-btn" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button type="button" className="rr-btn primary" disabled={busy} onClick={saveCreate}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Create return'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {editOpen && editing && createPortal(
        <div className="rr-overlay is-open">
          <div className="rr-backdrop" onClick={() => setEditOpen(false)} />
          <aside className="rr-drawer is-open">
            <button type="button" className="rr-close" onClick={() => setEditOpen(false)}><X size={18} /></button>
            <div className="rr-drawer-head">
              <h2>Manage {editing.return_no}</h2>
              <p>{editing.order_number} · {editing.product_name}</p>
            </div>
            <div className="rr-form">
              <div className="rr-grid">
                <label>Return status
                  <select className="rr-input" value={editForm.return_status} onChange={(e) => setEditForm((f) => ({ ...f, return_status: e.target.value }))}>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </label>
                <label>Refund method
                  <select className="rr-input" value={editForm.refund_method} onChange={(e) => setEditForm((f) => ({ ...f, refund_method: e.target.value }))}>
                    <option value="original">Original payment</option>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank transfer</option>
                    <option value="store_credit">Store credit</option>
                    <option value="gift_card">Gift card</option>
                  </select>
                </label>
                <label>Refund amount
                  <input className="rr-input" type="number" min={0} value={editForm.refund_amount} onChange={(e) => setEditForm((f) => ({ ...f, refund_amount: e.target.value }))} />
                </label>
                <label>Condition
                  <select className="rr-input" value={editForm.condition_code} onChange={(e) => setEditForm((f) => ({ ...f, condition_code: e.target.value }))}>
                    <option value="saleable">Saleable</option>
                    <option value="damaged">Damaged</option>
                  </select>
                </label>
                <label>Quality result
                  <select className="rr-input" value={editForm.quality_result} onChange={(e) => setEditForm((f) => ({ ...f, quality_result: e.target.value }))}>
                    <option value="pass">Pass (restock)</option>
                    <option value="damaged">Damaged stock</option>
                    <option value="fail">Fail / reject</option>
                  </select>
                </label>
                <label className="span-2">Pickup details
                  <input className="rr-input" value={editForm.pickup_details} onChange={(e) => setEditForm((f) => ({ ...f, pickup_details: e.target.value }))} />
                </label>
                <label className="span-2">Quality notes
                  <textarea className="rr-input" rows={2} value={editForm.quality_notes} onChange={(e) => setEditForm((f) => ({ ...f, quality_notes: e.target.value }))} />
                </label>
                <label className="span-2">Internal notes
                  <textarea className="rr-input" rows={2} value={editForm.internal_notes} onChange={(e) => setEditForm((f) => ({ ...f, internal_notes: e.target.value }))} />
                </label>
                <label className="span-2">Timeline note
                  <input className="rr-input" value={editForm.note} onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))} />
                </label>
              </div>
              <label className="rr-upload">
                Return product image / attachment
                <input type="file" accept="image/*" onChange={(e) => uploadAttachment(e.target.files?.[0] || null)} />
                {editing.attachment_url ? (
                  <a href={editing.attachment_url} target="_blank" rel="noreferrer" className="rr-muted">View attachment</a>
                ) : null}
              </label>
              <div className="rr-drawer-actions">
                <button type="button" className="rr-btn" onClick={() => setEditOpen(false)}>Cancel</button>
                <button type="button" className="rr-btn primary" disabled={busy} onClick={saveEdit}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewData && createPortal(
        <div className="rr-overlay is-open">
          <div className="rr-backdrop" onClick={() => setViewData(null)} />
          <aside className="rr-drawer is-open">
            <button type="button" className="rr-close" onClick={() => setViewData(null)}><X size={18} /></button>
            <div className="rr-drawer-head">
              <h2>{viewData.item.return_no}</h2>
              <p>
                <span className={`rr-badge ${statusClass(viewData.item.return_status)}`}>
                  {labelStatus(viewData.item.return_status)}
                </span>
                {' · '}{viewData.item.order_number}
              </p>
            </div>
            <div className="rr-form">
              <div className="rr-meta">
                <div><span>Customer</span><strong>{viewData.item.customer_name}</strong></div>
                <div><span>Phone</span><strong>{viewData.item.customer_phone || '—'}</strong></div>
                <div><span>Product</span><strong>{viewData.item.product_name}</strong></div>
                <div><span>Qty / Amount</span><strong>{viewData.item.return_qty} · {money(viewData.item.return_amount)}</strong></div>
                <div><span>Reason</span><strong>{viewData.item.return_reason_label}</strong></div>
                <div><span>Refund</span><strong>{money(viewData.item.refund_amount)} · {viewData.item.refund_method || '—'}</strong></div>
                <div><span>Stock</span><strong>{viewData.item.stock_applied ? 'Posted' : 'Pending'}</strong></div>
                <div><span>Refund posted</span><strong>{viewData.item.refund_posted ? 'Yes' : 'No'}</strong></div>
              </div>
              <p className="rr-muted">{viewData.item.customer_description || 'No customer description'}</p>
              {viewData.item.pickup_details ? <p className="rr-muted">Pickup: {viewData.item.pickup_details}</p> : null}
              {viewData.item.quality_notes ? <p className="rr-muted">QC: {viewData.item.quality_notes}</p> : null}
              {viewData.item.internal_notes ? <p className="rr-muted">Notes: {viewData.item.internal_notes}</p> : null}
              {viewData.item.attachment_url ? (
                <div className="rr-proof"><img src={viewData.item.attachment_url} alt="Return attachment" /></div>
              ) : null}

              <h3>Original order items</h3>
              <ul className="rr-items">
                {(viewData.order_items || []).map((line) => (
                  <li key={line.id}>
                    {line.product_name} · {line.size}/{line.color} · ×{line.quantity} · {money(line.price)}
                  </li>
                ))}
              </ul>

              <h3>Return timeline</h3>
              {!viewData.history?.length ? <p className="rr-muted">No history yet.</p> : (
                <ul className="rr-audit">
                  {viewData.history.map((row) => (
                    <li key={row.historyID || row.id}>
                      <strong>{labelStatus(row.to_status)}</strong>
                      <span>{row.note || '—'}</span>
                      <em>
                        {new Date(row.created_at).toLocaleString('en-IN')}
                        {row.created_by_name ? ` · ${row.created_by_name}` : ''}
                      </em>
                    </li>
                  ))}
                </ul>
              )}

              <div className="rr-drawer-actions">
                <button type="button" className="rr-btn" onClick={() => setViewData(null)}>Close</button>
                {canEdit && (
                  <button
                    type="button"
                    className="rr-btn primary"
                    onClick={() => {
                      setViewData(null);
                      openEdit(viewData.item);
                    }}
                  >
                    Manage
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
