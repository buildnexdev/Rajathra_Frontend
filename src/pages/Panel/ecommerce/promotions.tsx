/**
 * E-commerce Promotion Management
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Tag,
  Pencil,
  Eye,
  Trash2,
  X,
  Save,
  Pause,
  Play,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import './promotions.scss';

const TYPES = [
  { key: 'percentage', label: 'Percentage discount' },
  { key: 'flat', label: 'Flat amount discount' },
  { key: 'buy_x_get_y', label: 'Buy X Get Y' },
  { key: 'free_shipping', label: 'Free shipping' },
];

const APPLICABILITY = [
  { key: 'all', label: 'All products' },
  { key: 'products', label: 'Specific products' },
  { key: 'categories', label: 'Categories' },
  { key: 'brands', label: 'Brands' },
  { key: 'collections', label: 'Collections' },
];

const emptyForm = () => ({
  title: '',
  description: '',
  promo_code: '',
  promotion_type: 'percentage',
  discount_percent: '',
  discount_amount: '',
  max_discount: '',
  min_order_value: '',
  buy_qty: '',
  get_qty: '',
  applicability: 'all',
  product_ids: '',
  category_ids: '',
  brands: '',
  collection_ids: '',
  customer_group_ids: '',
  starts_at: '',
  ends_at: '',
  is_enabled: true,
  is_paused: false,
  total_usage_limit: '',
  per_customer_limit: '',
  first_order_only: false,
  allow_stacking: false,
});

function statusClass(status: string) {
  if (status === 'active') return 'is-ok';
  if (status === 'scheduled') return 'is-info';
  if (status === 'paused') return 'is-warn';
  if (status === 'expired') return 'is-bad';
  return 'is-warn';
}

function typeLabel(key: string) {
  return TYPES.find((t) => t.key === key)?.label || key;
}

function toLocalInput(value: unknown) {
  if (!value) return '';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseIds(value: string) {
  return value
    .split(/[,\s]+/)
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function parseList(value: string) {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PromotionsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'order', 'create');
  const canEdit = hasRight(rights, user, 'order', 'edit');
  const canDelete = hasRight(rights, user, 'order', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewRow, setViewRow] = useState<any | null>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [busy, setBusy] = useState(false);

  const load = async (overrides?: {
    q?: string;
    status?: string;
    type?: string;
    date_from?: string;
    date_to?: string;
  }) => {
    setLoading(true);
    try {
      const df = overrides?.date_from ?? dateFrom;
      const dt = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/ecommerce/promotions', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          status: (overrides?.status ?? statusFilter) || undefined,
          type: (overrides?.type ?? typeFilter) || undefined,
          date_from: df || undefined,
          date_to: dt || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load promotions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      title: row.title || '',
      description: row.description || '',
      promo_code: row.promo_code || '',
      promotion_type: row.promotion_type || 'percentage',
      discount_percent: row.discount_percent != null ? String(row.discount_percent) : '',
      discount_amount: row.discount_amount != null ? String(row.discount_amount) : '',
      max_discount: row.max_discount != null ? String(row.max_discount) : '',
      min_order_value: row.min_order_value != null ? String(row.min_order_value) : '',
      buy_qty: row.buy_qty != null ? String(row.buy_qty) : '',
      get_qty: row.get_qty != null ? String(row.get_qty) : '',
      applicability: row.applicability || 'all',
      product_ids: (row.product_ids || []).join(', '),
      category_ids: (row.category_ids || []).join(', '),
      brands: (row.brands || []).join(', '),
      collection_ids: (row.collection_ids || []).join(', '),
      customer_group_ids: (row.customer_group_ids || []).join(', '),
      starts_at: toLocalInput(row.starts_at),
      ends_at: toLocalInput(row.ends_at),
      is_enabled: row.is_enabled !== false,
      is_paused: !!row.is_paused,
      total_usage_limit: row.total_usage_limit != null ? String(row.total_usage_limit) : '',
      per_customer_limit: row.per_customer_limit != null ? String(row.per_customer_limit) : '',
      first_order_only: !!row.first_order_only,
      allow_stacking: !!row.allow_stacking,
    });
    setFormOpen(true);
  };

  const openView = async (row: any) => {
    setViewRow(row);
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/promotions/${row.id || row.promotionID}`);
      setViewRow(data.item || row);
      setAudit(data.audit || []);
    } catch {
      setAudit([]);
    }
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error('Promotion title is required');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        promo_code: form.promo_code.trim().toUpperCase(),
        promotion_type: form.promotion_type,
        discount_percent: Number(form.discount_percent) || 0,
        discount_amount: Number(form.discount_amount) || 0,
        max_discount: Number(form.max_discount) || 0,
        min_order_value: Number(form.min_order_value) || 0,
        buy_qty: Number(form.buy_qty) || 0,
        get_qty: Number(form.get_qty) || 0,
        applicability: form.applicability,
        product_ids: parseIds(form.product_ids),
        category_ids: parseIds(form.category_ids),
        brands: parseList(form.brands),
        collection_ids: parseIds(form.collection_ids),
        customer_group_ids: parseIds(form.customer_group_ids),
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        is_enabled: form.is_enabled,
        is_paused: form.is_paused,
        total_usage_limit: Number(form.total_usage_limit) || 0,
        per_customer_limit: Number(form.per_customer_limit) || 0,
        first_order_only: form.first_order_only,
        allow_stacking: form.allow_stacking,
      };
      if (editing?.id || editing?.promotionID) {
        await apiClient.put(`/panel/ecommerce/promotions/${editing.id || editing.promotionID}`, payload);
        toast.success('Promotion updated');
      } else {
        await apiClient.post('/panel/ecommerce/promotions', payload);
        toast.success('Promotion created');
      }
      setFormOpen(false);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not save promotion');
    } finally {
      setBusy(false);
    }
  };

  const togglePause = async (row: any) => {
    if (!canEdit) return;
    try {
      const id = row.id || row.promotionID;
      if (row.status === 'paused' || row.is_paused) {
        await apiClient.post(`/panel/ecommerce/promotions/${id}/resume`);
        toast.success('Promotion resumed');
      } else {
        await apiClient.post(`/panel/ecommerce/promotions/${id}/pause`);
        toast.success('Promotion paused');
      }
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not update promotion');
    }
  };

  const remove = async (row: any) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete promotion "${row.title}"?`)) return;
    try {
      await apiClient.delete(`/panel/ecommerce/promotions/${row.id || row.promotionID}`);
      toast.success('Promotion deleted');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not delete promotion');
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
    <div className="pm-page">
      <div className="pm-panel">
        <PageHeader
          title="Promotions"
          icon={<Tag size={16} strokeWidth={1.75} />}
          subtitle={`Total ${summary.total || 0} · Active ${summary.active || 0} · Paused ${summary.paused || 0} · Usage ${summary.total_usage || 0} · Discount given ${money(summary.total_discount)}`}
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Search title / code"
          filterSlot={
            <>
              <select
                className="panel-page-header-select"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  load({ type: e.target.value });
                }}
                aria-label="Promotion type"
              >
                <option value="">All types</option>
                {TYPES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                className="panel-page-header-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  load({ status: e.target.value });
                }}
                aria-label="Promotion status"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="scheduled">Scheduled</option>
                <option value="paused">Paused</option>
                <option value="expired">Expired</option>
                <option value="inactive">Inactive</option>
              </select>
            </>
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
          primaryActionLabel="Add Promotion"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="pm-loading"><Loader /><p>Loading promotions…</p></div>
        ) : items.length === 0 ? (
          <div className="pm-empty">
            <Tag size={36} />
            <h3>No promotions yet</h3>
            <p>Create percentage, flat, Buy X Get Y or free-shipping campaigns for POS and ecommerce.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="pm-table-wrap">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Promotion</th>
                  <th>Type</th>
                  <th>Code</th>
                  <th>Status</th>
                  <th>Schedule</th>
                  <th>Analytics</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.id || row.promotionID}>
                    <td>
                      <strong>{row.title}</strong>
                      <div className="pm-muted">{row.description || '—'}</div>
                    </td>
                    <td>{typeLabel(row.promotion_type)}</td>
                    <td className="mono">{row.promo_code || '—'}</td>
                    <td><span className={`pm-badge ${statusClass(row.status)}`}>{row.status}</span></td>
                    <td className="pm-schedule">
                      {row.starts_at || row.ends_at
                        ? `${row.starts_at ? new Date(row.starts_at).toLocaleString('en-IN') : '—'} → ${row.ends_at ? new Date(row.ends_at).toLocaleString('en-IN') : '—'}`
                        : 'Always'}
                    </td>
                    <td>
                      <div className="pm-analytics">
                        <span>{row.usage_count} uses · {row.orders_count} orders</span>
                        <span>Discount {money(row.total_discount)}</span>
                        <strong>Revenue {money(row.total_revenue)}</strong>
                      </div>
                    </td>
                    <td>
                      <div className="pm-actions">
                        <button type="button" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                        {canEdit && <button type="button" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>}
                        {canEdit && (
                          <button type="button" title={row.status === 'paused' ? 'Resume' : 'Pause'} onClick={() => togglePause(row)}>
                            {row.status === 'paused' ? <Play size={14} /> : <Pause size={14} />}
                          </button>
                        )}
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

      {formOpen && createPortal(
        <div className="pm-overlay is-open">
          <div className="pm-backdrop" onClick={() => setFormOpen(false)} />
          <aside className="pm-drawer is-open">
            <button type="button" className="pm-close" onClick={() => setFormOpen(false)}><X size={18} /></button>
            <div className="pm-drawer-head">
              <h2>{editing ? 'Edit promotion' : 'Add promotion'}</h2>
              <p>Discount rules, eligibility, schedule and usage limits for POS + ecommerce.</p>
            </div>
            <div className="pm-form">
              <div className="pm-grid">
                <label>Title<input className="pm-input" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></label>
                <label>Promo / coupon code<input className="pm-input" value={form.promo_code} onChange={(e) => setForm((f) => ({ ...f, promo_code: e.target.value.toUpperCase() }))} placeholder="SAVE10" /></label>
                <label className="span-2">Description<textarea className="pm-input" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></label>
                <label>Promotion type
                  <select className="pm-input" value={form.promotion_type} onChange={(e) => setForm((f) => ({ ...f, promotion_type: e.target.value }))}>
                    {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </label>
                <label>Applicability
                  <select className="pm-input" value={form.applicability} onChange={(e) => setForm((f) => ({ ...f, applicability: e.target.value }))}>
                    {APPLICABILITY.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </label>
                {form.promotion_type === 'percentage' && (
                  <>
                    <label>Percentage %<input className="pm-input" type="number" min={0} value={form.discount_percent} onChange={(e) => setForm((f) => ({ ...f, discount_percent: e.target.value }))} /></label>
                    <label>Max discount ₹<input className="pm-input" type="number" min={0} value={form.max_discount} onChange={(e) => setForm((f) => ({ ...f, max_discount: e.target.value }))} /></label>
                  </>
                )}
                {form.promotion_type === 'flat' && (
                  <label>Flat amount ₹<input className="pm-input" type="number" min={0} value={form.discount_amount} onChange={(e) => setForm((f) => ({ ...f, discount_amount: e.target.value }))} /></label>
                )}
                {form.promotion_type === 'buy_x_get_y' && (
                  <>
                    <label>Buy qty<input className="pm-input" type="number" min={1} value={form.buy_qty} onChange={(e) => setForm((f) => ({ ...f, buy_qty: e.target.value }))} /></label>
                    <label>Get qty<input className="pm-input" type="number" min={1} value={form.get_qty} onChange={(e) => setForm((f) => ({ ...f, get_qty: e.target.value }))} /></label>
                  </>
                )}
                <label>Min order value ₹<input className="pm-input" type="number" min={0} value={form.min_order_value} onChange={(e) => setForm((f) => ({ ...f, min_order_value: e.target.value }))} /></label>
                <label>Start<input className="pm-input" type="datetime-local" value={form.starts_at} onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))} /></label>
                <label>End<input className="pm-input" type="datetime-local" value={form.ends_at} onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))} /></label>
                <label>Total usage limit<input className="pm-input" type="number" min={0} value={form.total_usage_limit} onChange={(e) => setForm((f) => ({ ...f, total_usage_limit: e.target.value }))} placeholder="0 = unlimited" /></label>
                <label>Per-customer limit<input className="pm-input" type="number" min={0} value={form.per_customer_limit} onChange={(e) => setForm((f) => ({ ...f, per_customer_limit: e.target.value }))} placeholder="0 = unlimited" /></label>
                {form.applicability === 'products' && (
                  <label className="span-2">Product IDs<input className="pm-input" value={form.product_ids} onChange={(e) => setForm((f) => ({ ...f, product_ids: e.target.value }))} placeholder="1, 2, 3" /></label>
                )}
                {form.applicability === 'categories' && (
                  <label className="span-2">Category IDs<input className="pm-input" value={form.category_ids} onChange={(e) => setForm((f) => ({ ...f, category_ids: e.target.value }))} placeholder="1, 2" /></label>
                )}
                {form.applicability === 'brands' && (
                  <label className="span-2">Brands<input className="pm-input" value={form.brands} onChange={(e) => setForm((f) => ({ ...f, brands: e.target.value }))} placeholder="Nike, Adidas" /></label>
                )}
                {form.applicability === 'collections' && (
                  <label className="span-2">Collection IDs<input className="pm-input" value={form.collection_ids} onChange={(e) => setForm((f) => ({ ...f, collection_ids: e.target.value }))} placeholder="1, 2" /></label>
                )}
                <label className="span-2">Customer group IDs<input className="pm-input" value={form.customer_group_ids} onChange={(e) => setForm((f) => ({ ...f, customer_group_ids: e.target.value }))} placeholder="Leave blank for all groups" /></label>
              </div>
              <div className="pm-checks">
                <label className="pm-check"><input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm((f) => ({ ...f, is_enabled: e.target.checked }))} /> Enabled</label>
                <label className="pm-check"><input type="checkbox" checked={form.is_paused} onChange={(e) => setForm((f) => ({ ...f, is_paused: e.target.checked }))} /> Paused</label>
                <label className="pm-check"><input type="checkbox" checked={form.first_order_only} onChange={(e) => setForm((f) => ({ ...f, first_order_only: e.target.checked }))} /> First order only</label>
                <label className="pm-check"><input type="checkbox" checked={form.allow_stacking} onChange={(e) => setForm((f) => ({ ...f, allow_stacking: e.target.checked }))} /> Allow stacking</label>
              </div>
              <div className="pm-drawer-actions">
                <button type="button" className="pm-btn" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="button" className="pm-btn primary" disabled={busy} onClick={save}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Save promotion'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewRow && createPortal(
        <div className="pm-overlay is-open">
          <div className="pm-backdrop" onClick={() => setViewRow(null)} />
          <aside className="pm-drawer is-open">
            <button type="button" className="pm-close" onClick={() => setViewRow(null)}><X size={18} /></button>
            <div className="pm-drawer-head">
              <h2>{viewRow.title}</h2>
              <p>
                <span className={`pm-badge ${statusClass(viewRow.status)}`}>{viewRow.status}</span>
                {' · '}{typeLabel(viewRow.promotion_type)}
                {viewRow.promo_code ? ` · ${viewRow.promo_code}` : ''}
              </p>
            </div>
            <div className="pm-form">
              <div className="pm-meta">
                <div><span>Usage</span><strong>{viewRow.usage_count}</strong></div>
                <div><span>Orders</span><strong>{viewRow.orders_count}</strong></div>
                <div><span>Discount given</span><strong>{money(viewRow.total_discount)}</strong></div>
                <div><span>Revenue</span><strong>{money(viewRow.total_revenue)}</strong></div>
                <div><span>Min order</span><strong>{money(viewRow.min_order_value)}</strong></div>
                <div><span>Applicability</span><strong>{viewRow.applicability}</strong></div>
              </div>
              <h3>Audit log</h3>
              {!audit.length ? <p className="pm-muted">No audit entries yet.</p> : (
                <ul className="pm-audit">
                  {audit.map((row) => (
                    <li key={row.auditID || row.id}>
                      <strong>{row.action}</strong>
                      <span>{row.note || '—'}</span>
                      <em>{new Date(row.created_at).toLocaleString('en-IN')}{row.created_by_name ? ` · ${row.created_by_name}` : ''}</em>
                    </li>
                  ))}
                </ul>
              )}
              <div className="pm-drawer-actions">
                <button type="button" className="pm-btn" onClick={() => setViewRow(null)}>Close</button>
                {canEdit && <button type="button" className="pm-btn primary" onClick={() => { setViewRow(null); openEdit(viewRow); }}>Edit</button>}
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
