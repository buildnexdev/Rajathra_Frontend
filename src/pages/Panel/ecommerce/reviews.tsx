/**
 * Reviews — ecommerce product review management.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Star,
  Pencil,
  Eye,
  Trash2,
  X,
  Save,
  Check,
  Ban,
  EyeOff,
  Flag,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import './reviews.scss';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  hidden: 'Hidden',
  reported: 'Reported',
};

const DASH_CARDS = [
  { key: 'total', label: 'Total Reviews' },
  { key: 'average_rating', label: 'Average Rating' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'reported', label: 'Reported' },
];

function statusClass(status: string) {
  if (status === 'approved') return 'is-ok';
  if (status === 'pending') return 'is-warn';
  if (status === 'reported' || status === 'hidden') return 'is-info';
  if (status === 'rejected') return 'is-bad';
  return 'is-warn';
}

function labelStatus(key: string) {
  return STATUS_LABELS[key] || key;
}

function stars(n: number) {
  const rating = Math.max(0, Math.min(5, Number(n) || 0));
  return `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`;
}

const emptyCreate = () => ({
  user_id: '',
  order_id: '',
  order_item_id: '',
  product_id: '',
  rating: '5',
  title: '',
  description: '',
  review_status: 'pending',
  admin_reply: '',
  internal_notes: '',
});

const emptyEdit = () => ({
  rating: '5',
  title: '',
  description: '',
  review_status: 'pending',
  admin_reply: '',
  internal_notes: '',
  note: '',
});

export default function ReviewsPage() {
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
  const [customerHits, setCustomerHits] = useState<any[]>([]);
  const [orderBundle, setOrderBundle] = useState<any | null>(null);
  const [orderQ, setOrderQ] = useState('');
  const [customerQ, setCustomerQ] = useState('');

  const load = async (overrides?: { q?: string; status?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const df = overrides?.date_from ?? dateFrom;
      const dt = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/ecommerce/reviews', {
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
      toast.error(e.response?.data?.message || 'Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const searchableItems = useMemo(
    () => (orderBundle?.items || []).filter((i: any) => !i.already_reviewed || String(i.id) === createForm.order_item_id),
    [orderBundle, createForm.order_item_id]
  );

  const searchOrders = async (term: string) => {
    setOrderQ(term);
    if (term.trim().length < 1) {
      setOrderHits([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ecommerce/reviews/orders', { params: { q: term } });
      setOrderHits(data.items || []);
    } catch {
      setOrderHits([]);
    }
  };

  const searchCustomers = async (term: string) => {
    setCustomerQ(term);
    if (term.trim().length < 1) {
      setCustomerHits([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ecommerce/reviews/customers', { params: { q: term } });
      setCustomerHits(data.items || []);
    } catch {
      setCustomerHits([]);
    }
  };

  const pickOrder = async (orderId: number) => {
    setCreateForm((f) => ({ ...f, order_id: String(orderId), order_item_id: '', product_id: '' }));
    setOrderHits([]);
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/reviews/orders/${orderId}/items`);
      setOrderBundle(data);
      setOrderQ(data.order?.order_number || '');
      if (data.order?.user_id) {
        setCreateForm((f) => ({
          ...f,
          order_id: String(orderId),
          user_id: String(data.order.user_id),
        }));
        setCustomerQ(data.order.customer_name || '');
      }
    } catch (e: any) {
      setOrderBundle(null);
      toast.error(e.response?.data?.message || 'Failed to load order');
    }
  };

  const pickCustomer = (row: any) => {
    setCreateForm((f) => ({ ...f, user_id: String(row.id) }));
    setCustomerQ(row.name || '');
    setCustomerHits([]);
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/reviews/${row.id || row.productReviewID}`);
      setViewData(data);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load review');
    }
  };

  const openEdit = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/reviews/${row.id || row.productReviewID}`);
      const item = data.item;
      setEditing(item);
      setEditForm({
        rating: String(item.rating || 5),
        title: item.title || '',
        description: item.description || '',
        review_status: item.review_status || 'pending',
        admin_reply: item.admin_reply || '',
        internal_notes: item.internal_notes || '',
        note: '',
      });
      setEditOpen(true);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load review');
    }
  };

  const onCreate = async () => {
    if (!createForm.order_id && !createForm.product_id) {
      toast.error('Select an order (and product) or a product');
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/panel/ecommerce/reviews', {
        user_id: createForm.user_id || undefined,
        order_id: createForm.order_id || undefined,
        order_item_id: createForm.order_item_id || undefined,
        product_id: createForm.product_id || undefined,
        rating: Number(createForm.rating),
        title: createForm.title,
        description: createForm.description,
        review_status: createForm.review_status,
        admin_reply: createForm.admin_reply,
        internal_notes: createForm.internal_notes,
        customer_name: customerQ || undefined,
      });
      toast.success('Review created');
      setCreateOpen(false);
      setCreateForm(emptyCreate());
      setOrderBundle(null);
      setOrderQ('');
      setCustomerQ('');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Create failed');
    } finally {
      setBusy(false);
    }
  };

  const onUpdate = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await apiClient.put(`/panel/ecommerce/reviews/${editing.id || editing.productReviewID}`, editForm);
      toast.success('Review updated');
      setEditOpen(false);
      setEditing(null);
      load();
      if (viewData?.item?.id === editing.id) openView(editing);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (row: any, status: string, note?: string) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await apiClient.put(`/panel/ecommerce/reviews/${row.id || row.productReviewID}`, {
        review_status: status,
        note: note || `Marked as ${labelStatus(status)}`,
      });
      toast.success(`Marked ${labelStatus(status)}`);
      load();
      if (viewData?.item?.id === (row.id || row.productReviewID)) openView(row);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Status update failed');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (row: any) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete review ${row.review_no}? This cannot be undone.`)) return;
    try {
      await apiClient.delete(`/panel/ecommerce/reviews/${row.id || row.productReviewID}`);
      toast.success('Review deleted');
      if (viewData?.item?.id === (row.id || row.productReviewID)) setViewData(null);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  const onUpload = async (file: File | null) => {
    if (!file || !editing) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('image', file);
      const { data } = await apiClient.post(
        `/panel/ecommerce/reviews/${editing.id || editing.productReviewID}/image`,
        body
      );
      setEditing(data.item || data);
      toast.success('Image uploaded');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const dashValue = (key: string) => {
    if (key === 'average_rating') return Number(summary.average_rating || 0).toFixed(2);
    return Number(summary[key] || 0).toLocaleString('en-IN');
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
    <div className="rv-page">
      <div className="rv-panel">
        <PageHeader
          title="Reviews"
          icon={<Star size={16} strokeWidth={1.75} />}
          subtitle="Moderate product reviews, replies and ratings for the storefront"
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Search reviews…"
          filterSlot={
            <select
              className="panel-page-header-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                load({ status: e.target.value });
              }}
              aria-label="Review status"
            >
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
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
          primaryActionLabel="New Review"
          onPrimaryAction={() => {
            setCreateForm(emptyCreate());
            setOrderBundle(null);
            setOrderQ('');
            setCustomerQ('');
            setCreateOpen(true);
          }}
        />

        <div className="rv-dash">
          {DASH_CARDS.map((card) => (
            <button
              key={card.key}
              type="button"
              className={`rv-dash-card ${statusFilter === card.key || (!statusFilter && card.key === 'total') ? 'is-on' : ''}`}
              onClick={() => {
                if (card.key === 'total' || card.key === 'average_rating') {
                  setStatusFilter('');
                  load({ status: '' });
                  return;
                }
                setStatusFilter(card.key);
                load({ status: card.key });
              }}
            >
              <span>{card.label}</span>
              <strong>{dashValue(card.key)}</strong>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rv-loading"><Loader /></div>
        ) : items.length === 0 ? (
          <div className="rv-empty">
            <Star size={36} />
            <h3>No reviews yet</h3>
            <p>Create a review linked to an existing order and product, or wait for customer submissions.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="rv-table-wrap">
            <table className="rv-table">
              <thead>
                <tr>
                  <th>Review ID</th>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Order</th>
                  <th>Rating</th>
                  <th>Title</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td className="mono">{row.review_no}</td>
                    <td>
                      <div>{row.customer_name || '—'}</div>
                      {row.verified_purchase ? <div className="rv-muted">Verified purchase</div> : null}
                    </td>
                    <td>{row.product_name || '—'}</td>
                    <td className="mono">{row.order_number || '—'}</td>
                    <td title={`${row.rating}/5`}>{stars(row.rating)}</td>
                    <td>{row.title || '—'}</td>
                    <td className="rv-muted">{row.created_at ? new Date(row.created_at).toLocaleString('en-IN') : '—'}</td>
                    <td><span className={`rv-badge ${statusClass(row.review_status)}`}>{labelStatus(row.review_status)}</span></td>
                    <td>
                      <div className="rv-actions">
                        <button type="button" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                        {canEdit && (
                          <button type="button" title="Edit / Reply" onClick={() => openEdit(row)}><Pencil size={14} /></button>
                        )}
                        {canEdit && row.review_status !== 'approved' && (
                          <button type="button" title="Approve" onClick={() => setStatus(row, 'approved')}><Check size={14} /></button>
                        )}
                        {canEdit && row.review_status !== 'rejected' && (
                          <button type="button" title="Reject" onClick={() => setStatus(row, 'rejected')}><Ban size={14} /></button>
                        )}
                        {canEdit && row.review_status !== 'hidden' && (
                          <button type="button" title="Hide" onClick={() => setStatus(row, 'hidden')}><EyeOff size={14} /></button>
                        )}
                        {canEdit && row.review_status !== 'reported' && (
                          <button type="button" title="Mark reported" onClick={() => setStatus(row, 'reported')}><Flag size={14} /></button>
                        )}
                        {canDelete && (
                          <button type="button" title="Delete" onClick={() => onDelete(row)}><Trash2 size={14} /></button>
                        )}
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
        <div className="rv-overlay">
          <button type="button" className="rv-backdrop" aria-label="Close" onClick={() => setCreateOpen(false)} />
          <aside className="rv-drawer">
            <button type="button" className="rv-close" onClick={() => setCreateOpen(false)}><X size={16} /></button>
            <div className="rv-drawer-head">
              <h2>New review</h2>
              <p>Link to an existing customer order and product. Review ID is generated automatically.</p>
            </div>
            <div className="rv-form">
              <label>Customer
                <input className="rv-input" value={customerQ} onChange={(e) => searchCustomers(e.target.value)} placeholder="Search customer…" />
              </label>
              {customerHits.length > 0 && (
                <div className="rv-hits">
                  {customerHits.map((c) => (
                    <button key={c.id} type="button" onClick={() => pickCustomer(c)}>
                      {c.name} · {c.phone || c.email || c.id}
                    </button>
                  ))}
                </div>
              )}
              <label>Order number
                <input className="rv-input" value={orderQ} onChange={(e) => searchOrders(e.target.value)} placeholder="Search order…" />
              </label>
              {orderHits.length > 0 && (
                <div className="rv-hits">
                  {orderHits.map((o) => (
                    <button key={o.id} type="button" onClick={() => pickOrder(o.id)}>
                      {o.order_number} · {o.shipping_name} · ₹{Number(o.total || 0).toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              )}
              {orderBundle && (
                <div className="rv-zone-card">
                  <strong>{orderBundle.order.order_number}</strong>
                  <div className="rv-muted">{orderBundle.order.customer_name} · {orderBundle.order.status}</div>
                  <label className="span-2" style={{ marginTop: '0.5rem' }}>Product
                    <select
                      className="rv-input"
                      value={createForm.order_item_id}
                      onChange={(e) => {
                        const line = searchableItems.find((i: any) => String(i.id) === e.target.value);
                        setCreateForm((f) => ({
                          ...f,
                          order_item_id: e.target.value,
                          product_id: line ? String(line.productID) : '',
                        }));
                      }}
                    >
                      <option value="">Select product</option>
                      {searchableItems.map((i: any) => (
                        <option key={i.id} value={i.id} disabled={i.already_reviewed}>
                          {i.product_name}{i.size || i.color ? ` (${[i.size, i.color].filter(Boolean).join('/')})` : ''}
                          {i.already_reviewed ? ' — already reviewed' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              <div className="rv-grid">
                <label>Rating
                  <select className="rv-input" value={createForm.rating} onChange={(e) => setCreateForm((f) => ({ ...f, rating: e.target.value }))}>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} · {stars(n)}</option>)}
                  </select>
                </label>
                <label>Status
                  <select className="rv-input" value={createForm.review_status} onChange={(e) => setCreateForm((f) => ({ ...f, review_status: e.target.value }))}>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className="span-2">Review title
                  <input className="rv-input" value={createForm.title} onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))} />
                </label>
                <label className="span-2">Review description
                  <textarea className="rv-input" rows={4} value={createForm.description} onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))} />
                </label>
                <label className="span-2">Admin reply
                  <textarea className="rv-input" rows={2} value={createForm.admin_reply} onChange={(e) => setCreateForm((f) => ({ ...f, admin_reply: e.target.value }))} />
                </label>
                <label className="span-2">Internal admin notes
                  <textarea className="rv-input" rows={2} value={createForm.internal_notes} onChange={(e) => setCreateForm((f) => ({ ...f, internal_notes: e.target.value }))} />
                </label>
              </div>
              <div className="rv-drawer-actions">
                <button type="button" className="rv-btn" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button type="button" className="rv-btn primary" disabled={busy} onClick={onCreate}><Save size={14} /> Save</button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {editOpen && editing && createPortal(
        <div className="rv-overlay">
          <button type="button" className="rv-backdrop" aria-label="Close" onClick={() => setEditOpen(false)} />
          <aside className="rv-drawer">
            <button type="button" className="rv-close" onClick={() => setEditOpen(false)}><X size={16} /></button>
            <div className="rv-drawer-head">
              <h2>{editing.review_no}</h2>
              <p>{editing.product_name} · {editing.customer_name}</p>
            </div>
            <div className="rv-form">
              <div className="rv-grid">
                <label>Rating
                  <select className="rv-input" value={editForm.rating} onChange={(e) => setEditForm((f) => ({ ...f, rating: e.target.value }))}>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} · {stars(n)}</option>)}
                  </select>
                </label>
                <label>Status
                  <select className="rv-input" value={editForm.review_status} onChange={(e) => setEditForm((f) => ({ ...f, review_status: e.target.value }))}>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className="span-2">Review title
                  <input className="rv-input" value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} />
                </label>
                <label className="span-2">Review description
                  <textarea className="rv-input" rows={4} value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} />
                </label>
                <label className="span-2">Admin reply
                  <textarea className="rv-input" rows={3} value={editForm.admin_reply} onChange={(e) => setEditForm((f) => ({ ...f, admin_reply: e.target.value }))} />
                </label>
                <label className="span-2">Internal notes
                  <textarea className="rv-input" rows={2} value={editForm.internal_notes} onChange={(e) => setEditForm((f) => ({ ...f, internal_notes: e.target.value }))} />
                </label>
                <label className="span-2">Moderation note
                  <input className="rv-input" value={editForm.note} onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))} placeholder="Optional timeline note" />
                </label>
              </div>
              <label className="rv-upload">
                Review image
                <input type="file" accept="image/*" onChange={(e) => onUpload(e.target.files?.[0] || null)} />
                {editing.image_url ? (
                  <a href={editing.image_url} target="_blank" rel="noreferrer" className="rv-muted">View image</a>
                ) : null}
              </label>
              <div className="rv-drawer-actions">
                <button type="button" className="rv-btn" onClick={() => setEditOpen(false)}>Cancel</button>
                <button type="button" className="rv-btn primary" disabled={busy || !canEdit} onClick={onUpdate}><Save size={14} /> Save</button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewData && createPortal(
        <div className="rv-overlay">
          <button type="button" className="rv-backdrop" aria-label="Close" onClick={() => setViewData(null)} />
          <aside className="rv-drawer">
            <button type="button" className="rv-close" onClick={() => setViewData(null)}><X size={16} /></button>
            <div className="rv-drawer-head">
              <h2>{viewData.item.review_no}</h2>
              <p>
                <span className={`rv-badge ${statusClass(viewData.item.review_status)}`}>
                  {labelStatus(viewData.item.review_status)}
                </span>
                {' · '}{stars(viewData.item.rating)}
              </p>
            </div>
            <div className="rv-form">
              <div className="rv-meta">
                <div><span>Customer</span><strong>{viewData.item.customer_name || '—'}</strong></div>
                <div><span>Phone / Email</span><strong>{viewData.item.customer_phone || '—'} · {viewData.item.customer_email || '—'}</strong></div>
                <div><span>Product</span><strong>{viewData.item.product_name || '—'}{viewData.item.product_sku ? ` (${viewData.item.product_sku})` : ''}</strong></div>
                <div><span>Order</span><strong>{viewData.item.order_number || '—'} · {viewData.item.order_status || '—'}</strong></div>
                <div><span>Verified</span><strong>{viewData.item.verified_purchase ? 'Yes' : 'No'}</strong></div>
                <div><span>Title</span><strong>{viewData.item.title || '—'}</strong></div>
              </div>
              <div className="rv-zone-card">
                <strong>Full review</strong>
                <p style={{ margin: '0.4rem 0 0', whiteSpace: 'pre-wrap' }}>{viewData.item.description || '—'}</p>
              </div>
              {viewData.item.admin_reply ? (
                <div className="rv-zone-card">
                  <strong>Admin response</strong>
                  <p style={{ margin: '0.4rem 0 0', whiteSpace: 'pre-wrap' }}>{viewData.item.admin_reply}</p>
                </div>
              ) : null}
              {viewData.item.internal_notes ? (
                <div className="rv-zone-card">
                  <strong>Admin notes</strong>
                  <p style={{ margin: '0.4rem 0 0', whiteSpace: 'pre-wrap' }}>{viewData.item.internal_notes}</p>
                </div>
              ) : null}
              {viewData.item.image_url ? (
                <div className="rv-proof"><img src={viewData.item.image_url} alt="Review" /></div>
              ) : null}
              {viewData.order_items?.length > 0 && (
                <>
                  <h3>Order lines</h3>
                  <ul className="rv-items">
                    {viewData.order_items.map((line: any) => (
                      <li key={line.id}>
                        {line.product_name} × {line.quantity}
                        {Number(line.id) === Number(viewData.item.order_item_id) ? ' · reviewed item' : ''}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <h3>Review timeline</h3>
              <ul className="rv-audit">
                {(viewData.history || []).length === 0 ? (
                  <li><span>No moderation history yet</span></li>
                ) : (
                  viewData.history.map((row: any) => (
                    <li key={row.historyID}>
                      <strong>{labelStatus(row.to_status)}</strong>
                      <span>{row.note || '—'}</span>
                      <em>{row.created_by_name || 'System'} · {row.created_at ? new Date(row.created_at).toLocaleString('en-IN') : ''}</em>
                    </li>
                  ))
                )}
              </ul>
              <div className="rv-drawer-actions">
                {canEdit && (
                  <button type="button" className="rv-btn" onClick={() => { setViewData(null); openEdit(viewData.item); }}>
                    <Pencil size={14} /> Edit / Reply
                  </button>
                )}
                {canEdit && viewData.item.review_status !== 'approved' && (
                  <button type="button" className="rv-btn primary" disabled={busy} onClick={() => setStatus(viewData.item, 'approved')}>
                    <Check size={14} /> Approve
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
