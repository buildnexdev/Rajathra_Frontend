/**
 * Delivery Tracking — shipment management for ecommerce orders.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Truck,
  Pencil,
  Eye,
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
import './delivery.scss';

const STATUS_LABELS: Record<string, string> = {
  order_confirmed: 'Order Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  ready_for_shipment: 'Ready for Shipment',
  shipped: 'Shipped',
  in_transit: 'In Transit',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  delivery_failed: 'Delivery Failed',
  delayed: 'Delayed',
  returned_to_origin: 'Returned to Origin',
  cancelled: 'Cancelled',
};

const DASH_CARDS = [
  { key: 'total', label: 'Total Shipments' },
  { key: 'pending', label: 'Pending' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'delayed', label: 'Delayed' },
  { key: 'returned', label: 'Returned' },
];

function statusClass(status: string) {
  if (status === 'delivered') return 'is-ok';
  if (status === 'shipped' || status === 'in_transit' || status === 'out_for_delivery') return 'is-info';
  if (status === 'delayed' || status === 'delivery_failed' || status === 'returned_to_origin') return 'is-bad';
  if (status === 'cancelled') return 'is-warn';
  return 'is-warn';
}

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function labelStatus(key: string) {
  return STATUS_LABELS[key] || key;
}

const emptyEdit = () => ({
  shipment_status: '',
  courier_partner: '',
  tracking_number: '',
  tracking_url: '',
  expected_delivery_date: '',
  internal_notes: '',
  failed_reason: '',
  generate_tracking: false,
  note: '',
});

export default function DeliveryTrackingPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canEdit = hasRight(rights, user, 'order', 'edit');

  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [viewData, setViewData] = useState<{ item: any; items: any[]; history: any[] } | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState(emptyEdit());
  const [busy, setBusy] = useState(false);
  const [proofBusy, setProofBusy] = useState(false);

  const load = async (overrides?: { q?: string; status?: string; date_from?: string; date_to?: string }) => {
    setLoading(true);
    try {
      const df = overrides?.date_from ?? dateFrom;
      const dt = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/ecommerce/delivery', {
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
      toast.error(e.response?.data?.message || 'Failed to load shipments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nextStatuses = useMemo(() => {
    const current = form.shipment_status || editing?.shipment_status;
    if (!current) return Object.keys(STATUS_LABELS);
    const order = Object.keys(STATUS_LABELS);
    // allow same + common forwards; backend validates
    return order;
  }, [form.shipment_status, editing]);

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/delivery/${row.id || row.shipmentID}`);
      setViewData({ item: data.item, items: data.items || [], history: data.history || [] });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load shipment');
    }
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      shipment_status: row.shipment_status || 'order_confirmed',
      courier_partner: row.courier_partner || '',
      tracking_number: row.tracking_number || '',
      tracking_url: row.tracking_url || '',
      expected_delivery_date: row.expected_delivery_date
        ? String(row.expected_delivery_date).slice(0, 10)
        : '',
      internal_notes: row.internal_notes || '',
      failed_reason: row.failed_reason || '',
      generate_tracking: false,
      note: '',
    });
    setEditOpen(true);
  };

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await apiClient.put(`/panel/ecommerce/delivery/${editing.id || editing.shipmentID}`, {
        ...form,
        generate_tracking: form.generate_tracking,
      });
      toast.success('Shipment updated');
      setEditOpen(false);
      await load();
      if (viewData?.item?.id === (editing.id || editing.shipmentID)) {
        await openView(editing);
      }
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not update shipment');
    } finally {
      setBusy(false);
    }
  };

  const uploadProof = async (file: File | null) => {
    if (!editing || !file) return;
    setProofBusy(true);
    try {
      const body = new FormData();
      body.append('proof', file);
      await apiClient.post(`/panel/ecommerce/delivery/${editing.id || editing.shipmentID}/proof`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Delivery proof uploaded');
      await load();
      const { data } = await apiClient.get(`/panel/ecommerce/delivery/${editing.id || editing.shipmentID}`);
      setEditing(data.item);
      if (viewData) setViewData({ item: data.item, items: data.items || [], history: data.history || [] });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Proof upload failed');
    } finally {
      setProofBusy(false);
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
    <div className="dl-page">
      <div className="dl-panel">
        <PageHeader
          title="Delivery Tracking"
          icon={<Truck size={16} strokeWidth={1.75} />}
          subtitle="Shipments linked to live orders · courier, tracking, proof and notifications"
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Order / phone / tracking"
          filterSlot={
            <select
              className="panel-page-header-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                load({ status: e.target.value });
              }}
              aria-label="Delivery status"
            >
              <option value="">All statuses</option>
              {DASH_CARDS.filter((c) => c.key !== 'total').map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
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
        />

        <div className="dl-dash">
          {DASH_CARDS.map((card) => (
            <button
              key={card.key}
              type="button"
              className={`dl-dash-card ${statusFilter === card.key || (!statusFilter && card.key === 'total') ? 'is-on' : ''}`}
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
          <div className="dl-loading"><Loader /><p>Loading shipments…</p></div>
        ) : items.length === 0 ? (
          <div className="dl-empty">
            <Package size={36} />
            <h3>No shipments found</h3>
            <p>Confirmed ecommerce / order shipments will appear here automatically.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="dl-table-wrap">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Tracking</th>
                  <th>Courier</th>
                  <th>Shipped</th>
                  <th>Expected</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.id || row.shipmentID}>
                    <td className="mono"><strong>{row.order_number || row.orderID}</strong></td>
                    <td>{row.customer_name || '—'}</td>
                    <td>{row.customer_phone || '—'}</td>
                    <td className="mono">{row.tracking_number || '—'}</td>
                    <td>{row.courier_partner || '—'}</td>
                    <td className="dl-schedule">
                      {row.shipment_date ? new Date(row.shipment_date).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="dl-schedule">
                      {row.expected_delivery_date
                        ? new Date(row.expected_delivery_date).toLocaleDateString('en-IN')
                        : '—'}
                    </td>
                    <td>
                      <span className={`dl-badge ${statusClass(row.shipment_status)}`}>
                        {labelStatus(row.shipment_status)}
                      </span>
                    </td>
                    <td>{row.payment_status || '—'}</td>
                    <td>
                      <div className="dl-actions">
                        <button type="button" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                        {canEdit && (
                          <button type="button" title="Manage" onClick={() => openEdit(row)}><Pencil size={14} /></button>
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

      {editOpen && editing && createPortal(
        <div className="dl-overlay is-open">
          <div className="dl-backdrop" onClick={() => setEditOpen(false)} />
          <aside className="dl-drawer is-open">
            <button type="button" className="dl-close" onClick={() => setEditOpen(false)}><X size={18} /></button>
            <div className="dl-drawer-head">
              <h2>Manage shipment</h2>
              <p>{editing.order_number} · {editing.customer_name}</p>
            </div>
            <div className="dl-form">
              <div className="dl-grid">
                <label>Delivery status
                  <select
                    className="dl-input"
                    value={form.shipment_status}
                    onChange={(e) => setForm((f) => ({ ...f, shipment_status: e.target.value }))}
                  >
                    {nextStatuses.map((key) => (
                      <option key={key} value={key}>{labelStatus(key)}</option>
                    ))}
                  </select>
                </label>
                <label>Courier partner
                  <input className="dl-input" value={form.courier_partner} onChange={(e) => setForm((f) => ({ ...f, courier_partner: e.target.value }))} placeholder="Delhivery / BlueDart" />
                </label>
                <label>Tracking number
                  <input className="dl-input mono" value={form.tracking_number} onChange={(e) => setForm((f) => ({ ...f, tracking_number: e.target.value.toUpperCase() }))} />
                </label>
                <label>Tracking URL
                  <input className="dl-input" value={form.tracking_url} onChange={(e) => setForm((f) => ({ ...f, tracking_url: e.target.value }))} placeholder="https://..." />
                </label>
                <label>Expected delivery
                  <input className="dl-input" type="date" value={form.expected_delivery_date} onChange={(e) => setForm((f) => ({ ...f, expected_delivery_date: e.target.value }))} />
                </label>
                <label>Failed reason
                  <input className="dl-input" value={form.failed_reason} onChange={(e) => setForm((f) => ({ ...f, failed_reason: e.target.value }))} placeholder="Customer unavailable…" />
                </label>
                <label className="span-2">Internal notes
                  <textarea className="dl-input" rows={2} value={form.internal_notes} onChange={(e) => setForm((f) => ({ ...f, internal_notes: e.target.value }))} />
                </label>
                <label className="span-2">Status note
                  <input className="dl-input" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Shown in timeline" />
                </label>
              </div>
              <div className="dl-checks">
                <label className="dl-check">
                  <input
                    type="checkbox"
                    checked={form.generate_tracking}
                    onChange={(e) => setForm((f) => ({ ...f, generate_tracking: e.target.checked }))}
                  />
                  Auto-generate tracking number if empty
                </label>
              </div>
              <label className="dl-upload">
                Delivery proof
                <input
                  type="file"
                  accept="image/*"
                  disabled={proofBusy}
                  onChange={(e) => uploadProof(e.target.files?.[0] || null)}
                />
                {editing.proof_url ? (
                  <a href={editing.proof_url} target="_blank" rel="noreferrer" className="dl-muted">View current proof</a>
                ) : (
                  <span className="dl-muted">JPG / PNG up to 5MB</span>
                )}
              </label>
              <div className="dl-drawer-actions">
                <button type="button" className="dl-btn" onClick={() => setEditOpen(false)}>Cancel</button>
                <button type="button" className="dl-btn primary" disabled={busy} onClick={save}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Save shipment'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewData && createPortal(
        <div className="dl-overlay is-open">
          <div className="dl-backdrop" onClick={() => setViewData(null)} />
          <aside className="dl-drawer is-open">
            <button type="button" className="dl-close" onClick={() => setViewData(null)}><X size={18} /></button>
            <div className="dl-drawer-head">
              <h2>{viewData.item.order_number}</h2>
              <p>
                <span className={`dl-badge ${statusClass(viewData.item.shipment_status)}`}>
                  {labelStatus(viewData.item.shipment_status)}
                </span>
                {' · '}{viewData.item.customer_name}
              </p>
            </div>
            <div className="dl-form">
              <div className="dl-meta">
                <div><span>Phone</span><strong>{viewData.item.customer_phone || '—'}</strong></div>
                <div><span>WhatsApp</span><strong>{viewData.item.customer_whatsapp || '—'}</strong></div>
                <div><span>Email</span><strong>{viewData.item.customer_email || '—'}</strong></div>
                <div><span>Payment</span><strong>{viewData.item.payment_status} / {viewData.item.payment_method}</strong></div>
                <div><span>Total</span><strong>{money(viewData.item.order_total)}</strong></div>
                <div><span>Courier</span><strong>{viewData.item.courier_partner || '—'}</strong></div>
                <div><span>Tracking</span><strong className="mono">{viewData.item.tracking_number || '—'}</strong></div>
                <div><span>Expected</span><strong>{viewData.item.expected_delivery_date ? new Date(viewData.item.expected_delivery_date).toLocaleDateString('en-IN') : '—'}</strong></div>
              </div>
              <p className="dl-muted">
                {[viewData.item.shipping_address, viewData.item.shipping_city, viewData.item.shipping_state, viewData.item.shipping_pincode]
                  .filter(Boolean)
                  .join(', ') || 'No address'}
              </p>
              {viewData.item.tracking_url ? (
                <p><a href={viewData.item.tracking_url} target="_blank" rel="noreferrer">Open tracking URL</a></p>
              ) : null}
              {viewData.item.proof_url ? (
                <div className="dl-proof">
                  <img src={viewData.item.proof_url} alt="Delivery proof" />
                </div>
              ) : null}
              {viewData.item.failed_reason ? <p className="dl-muted">Failed reason: {viewData.item.failed_reason}</p> : null}
              {viewData.item.internal_notes ? <p className="dl-muted">Notes: {viewData.item.internal_notes}</p> : null}

              <h3>Products</h3>
              <ul className="dl-items">
                {(viewData.items || []).map((line) => (
                  <li key={line.id}>
                    {line.product_name} · {line.size}/{line.color} · ×{line.quantity} · {money(line.price)}
                  </li>
                ))}
              </ul>

              <h3>Shipment timeline</h3>
              {!viewData.history?.length ? <p className="dl-muted">No history yet.</p> : (
                <ul className="dl-audit">
                  {viewData.history.map((row) => (
                    <li key={row.historyID || row.id}>
                      <strong>{labelStatus(row.to_status)}</strong>
                      <span>{row.note || '—'}</span>
                      <em>
                        {new Date(row.created_at).toLocaleString('en-IN')}
                        {row.created_by_name ? ` · ${row.created_by_name}` : ''}
                        {row.from_status ? ` · from ${labelStatus(row.from_status)}` : ''}
                      </em>
                    </li>
                  ))}
                </ul>
              )}

              <div className="dl-drawer-actions">
                <button type="button" className="dl-btn" onClick={() => setViewData(null)}>Close</button>
                {canEdit && (
                  <button
                    type="button"
                    className="dl-btn primary"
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
