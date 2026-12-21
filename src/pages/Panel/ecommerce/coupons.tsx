/**
 * Coupon Management — shared eligibility with Promotions engine.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Ticket,
  Pencil,
  Eye,
  Trash2,
  X,
  Save,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import './coupons.scss';

const TYPES = [
  { key: 'percentage', label: 'Percentage discount' },
  { key: 'flat', label: 'Fixed amount discount' },
  { key: 'free_shipping', label: 'Free shipping' },
];

const APPLICABILITY = [
  { key: 'all', label: 'All products' },
  { key: 'products', label: 'Specific products' },
  { key: 'categories', label: 'Categories' },
  { key: 'brands', label: 'Brands' },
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
  applicability: 'all',
  product_ids: '',
  category_ids: '',
  brands: '',
  customer_group_ids: '',
  starts_at: '',
  ends_at: '',
  is_enabled: true,
  total_usage_limit: '',
  per_customer_limit: '',
  first_order_only: false,
  allow_stacking: false,
});

function statusClass(status: string) {
  if (status === 'active') return 'is-ok';
  if (status === 'scheduled') return 'is-info';
  if (status === 'expired') return 'is-bad';
  return 'is-warn';
}

function typeLabel(key: string) {
  return TYPES.find((t) => t.key === key)?.label || key;
}

function discountDisplay(row: any) {
  if (row.promotion_type === 'percentage') return `${Number(row.discount_percent || row.discount_value || 0)}%`;
  if (row.promotion_type === 'flat') return money(row.discount_amount || row.discount_value);
  if (row.promotion_type === 'free_shipping') return 'Free shipping';
  return '—';
}

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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

export default function CouponsPage() {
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
      const { data } = await apiClient.get('/panel/ecommerce/coupons', {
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
      toast.error(e.response?.data?.message || 'Failed to load coupons');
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
      promo_code: row.promo_code || row.coupon_code || '',
      promotion_type: row.promotion_type || row.discount_type || 'percentage',
      discount_percent: row.discount_percent != null ? String(row.discount_percent) : '',
      discount_amount: row.discount_amount != null ? String(row.discount_amount) : '',
      max_discount: row.max_discount != null ? String(row.max_discount) : '',
      min_order_value: row.min_order_value != null ? String(row.min_order_value) : String(row.min_order || ''),
      applicability: row.applicability || 'all',
      product_ids: (row.product_ids || []).join(', '),
      category_ids: (row.category_ids || []).join(', '),
      brands: (row.brands || []).join(', '),
      customer_group_ids: (row.customer_group_ids || []).join(', '),
      starts_at: toLocalInput(row.starts_at),
      ends_at: toLocalInput(row.ends_at || row.expiry_date),
      is_enabled: row.is_enabled !== false && row.status !== 'inactive',
      total_usage_limit: row.total_usage_limit != null ? String(row.total_usage_limit) : String(row.usage_limit || ''),
      per_customer_limit: row.per_customer_limit != null ? String(row.per_customer_limit) : '',
      first_order_only: !!row.first_order_only,
      allow_stacking: !!row.allow_stacking,
    });
    setFormOpen(true);
  };

  const openView = async (row: any) => {
    setViewRow(row);
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/coupons/${row.id || row.promotionID}`);
      setViewRow(data.item || row);
      setAudit(data.audit || []);
    } catch {
      setAudit([]);
    }
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error('Coupon title is required');
      return;
    }
    if (!form.promo_code.trim()) {
      toast.error('Coupon code is required');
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
        applicability: form.applicability,
        product_ids: parseIds(form.product_ids),
        category_ids: parseIds(form.category_ids),
        brands: parseList(form.brands),
        customer_group_ids: parseIds(form.customer_group_ids),
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        is_enabled: form.is_enabled,
        total_usage_limit: Number(form.total_usage_limit) || 0,
        per_customer_limit: Number(form.per_customer_limit) || 0,
        first_order_only: form.first_order_only,
        allow_stacking: form.allow_stacking,
        is_coupon: true,
      };
      if (editing) {
        await apiClient.put(`/panel/ecommerce/coupons/${editing.id || editing.promotionID}`, payload);
        toast.success('Coupon updated');
      } else {
        await apiClient.post('/panel/ecommerce/coupons', payload);
        toast.success('Coupon created');
      }
      setFormOpen(false);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not save coupon');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: any) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete coupon "${row.promo_code || row.coupon_code}"?`)) return;
    try {
      await apiClient.delete(`/panel/ecommerce/coupons/${row.id || row.promotionID}`);
      toast.success('Coupon deleted');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not delete coupon');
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
    <div className="cp-page">
      <div className="cp-panel">
        <PageHeader
          title="Coupon Management"
          icon={<Ticket size={16} strokeWidth={1.75} />}
          subtitle={`Total ${summary.total || 0} · Active ${summary.active || 0} · Expired ${summary.expired || 0} · Uses ${summary.total_usage || 0} · Discount given ${money(summary.total_discount)}`}
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Search code / title"
          filterSlot={
            <>
              <select
                className="panel-page-header-select"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  load({ type: e.target.value });
                }}
                aria-label="Coupon type"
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
                aria-label="Coupon status"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="scheduled">Scheduled</option>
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
          primaryActionLabel="Add Coupon"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="cp-loading"><Loader /><p>Loading coupons…</p></div>
        ) : items.length === 0 ? (
          <div className="cp-empty">
            <Ticket size={36} />
            <h3>No coupons yet</h3>
            <p>Create unique codes for POS and ecommerce checkout. Validation is shared with Promotions.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="cp-table-wrap">
            <table className="cp-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Value</th>
                  <th>Min order</th>
                  <th>Used / Limit</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.id || row.promotionID}>
                    <td className="mono"><strong>{row.promo_code || row.coupon_code}</strong></td>
                    <td>
                      <strong>{row.title}</strong>
                      <div className="cp-muted">{row.description || '—'}</div>
                    </td>
                    <td>{typeLabel(row.promotion_type || row.discount_type)}</td>
                    <td>{discountDisplay(row)}</td>
                    <td>{Number(row.min_order_value || row.min_order) > 0 ? money(row.min_order_value || row.min_order) : '—'}</td>
                    <td>
                      {row.used_count ?? row.usage_count ?? 0}
                      {' / '}
                      {Number(row.usage_limit || row.total_usage_limit) > 0 ? (row.usage_limit || row.total_usage_limit) : '∞'}
                    </td>
                    <td className="cp-schedule">
                      {row.ends_at || row.expiry_date
                        ? new Date(row.ends_at || row.expiry_date).toLocaleString('en-IN')
                        : 'No expiry'}
                    </td>
                    <td><span className={`cp-badge ${statusClass(row.status)}`}>{row.status}</span></td>
                    <td>
                      <div className="cp-actions">
                        <button type="button" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                        {canEdit && <button type="button" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>}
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
        <div className="cp-overlay is-open">
          <div className="cp-backdrop" onClick={() => setFormOpen(false)} />
          <aside className="cp-drawer is-open">
            <button type="button" className="cp-close" onClick={() => setFormOpen(false)}><X size={18} /></button>
            <div className="cp-drawer-head">
              <h2>{editing ? 'Edit coupon' : 'Add coupon'}</h2>
              <p>Unique code, discount rules, usage limits and schedule for POS + online.</p>
            </div>
            <div className="cp-form">
              <div className="cp-grid">
                <label>Title<input className="cp-input" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></label>
                <label>Coupon code<input className="cp-input mono" value={form.promo_code} onChange={(e) => setForm((f) => ({ ...f, promo_code: e.target.value.toUpperCase() }))} placeholder="SAVE10" /></label>
                <label className="span-2">Description<textarea className="cp-input" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></label>
                <label>Discount type
                  <select className="cp-input" value={form.promotion_type} onChange={(e) => setForm((f) => ({ ...f, promotion_type: e.target.value }))}>
                    {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </label>
                <label>Applicability
                  <select className="cp-input" value={form.applicability} onChange={(e) => setForm((f) => ({ ...f, applicability: e.target.value }))}>
                    {APPLICABILITY.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </label>
                {form.promotion_type === 'percentage' && (
                  <>
                    <label>Percentage %<input className="cp-input" type="number" min={0} value={form.discount_percent} onChange={(e) => setForm((f) => ({ ...f, discount_percent: e.target.value }))} /></label>
                    <label>Max discount ₹<input className="cp-input" type="number" min={0} value={form.max_discount} onChange={(e) => setForm((f) => ({ ...f, max_discount: e.target.value }))} /></label>
                  </>
                )}
                {form.promotion_type === 'flat' && (
                  <label>Fixed amount ₹<input className="cp-input" type="number" min={0} value={form.discount_amount} onChange={(e) => setForm((f) => ({ ...f, discount_amount: e.target.value }))} /></label>
                )}
                <label>Min order amount ₹<input className="cp-input" type="number" min={0} value={form.min_order_value} onChange={(e) => setForm((f) => ({ ...f, min_order_value: e.target.value }))} /></label>
                <label>Start<input className="cp-input" type="datetime-local" value={form.starts_at} onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))} /></label>
                <label>Expiry<input className="cp-input" type="datetime-local" value={form.ends_at} onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))} /></label>
                <label>Total usage limit<input className="cp-input" type="number" min={0} value={form.total_usage_limit} onChange={(e) => setForm((f) => ({ ...f, total_usage_limit: e.target.value }))} placeholder="0 = unlimited" /></label>
                <label>Per-customer limit<input className="cp-input" type="number" min={0} value={form.per_customer_limit} onChange={(e) => setForm((f) => ({ ...f, per_customer_limit: e.target.value }))} placeholder="0 = unlimited" /></label>
                {form.applicability === 'products' && (
                  <label className="span-2">Product IDs<input className="cp-input" value={form.product_ids} onChange={(e) => setForm((f) => ({ ...f, product_ids: e.target.value }))} placeholder="1, 2, 3" /></label>
                )}
                {form.applicability === 'categories' && (
                  <label className="span-2">Category IDs<input className="cp-input" value={form.category_ids} onChange={(e) => setForm((f) => ({ ...f, category_ids: e.target.value }))} placeholder="1, 2" /></label>
                )}
                {form.applicability === 'brands' && (
                  <label className="span-2">Brands<input className="cp-input" value={form.brands} onChange={(e) => setForm((f) => ({ ...f, brands: e.target.value }))} placeholder="Nike, Adidas" /></label>
                )}
                <label className="span-2">Customer group IDs<input className="cp-input" value={form.customer_group_ids} onChange={(e) => setForm((f) => ({ ...f, customer_group_ids: e.target.value }))} placeholder="Leave blank for all customers" /></label>
              </div>
              <div className="cp-checks">
                <label className="cp-check"><input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm((f) => ({ ...f, is_enabled: e.target.checked }))} /> Active</label>
                <label className="cp-check"><input type="checkbox" checked={form.first_order_only} onChange={(e) => setForm((f) => ({ ...f, first_order_only: e.target.checked }))} /> First order only</label>
                <label className="cp-check"><input type="checkbox" checked={form.allow_stacking} onChange={(e) => setForm((f) => ({ ...f, allow_stacking: e.target.checked }))} /> Allow stacking</label>
              </div>
              <div className="cp-drawer-actions">
                <button type="button" className="cp-btn" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="button" className="cp-btn primary" disabled={busy} onClick={save}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Save coupon'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewRow && createPortal(
        <div className="cp-overlay is-open">
          <div className="cp-backdrop" onClick={() => setViewRow(null)} />
          <aside className="cp-drawer is-open">
            <button type="button" className="cp-close" onClick={() => setViewRow(null)}><X size={18} /></button>
            <div className="cp-drawer-head">
              <h2>{viewRow.title}</h2>
              <p>
                <span className={`cp-badge ${statusClass(viewRow.status)}`}>{viewRow.status}</span>
                {' · '}<span className="mono">{viewRow.promo_code || viewRow.coupon_code}</span>
              </p>
            </div>
            <div className="cp-form">
              <div className="cp-meta">
                <div><span>Discount</span><strong>{discountDisplay(viewRow)}</strong></div>
                <div><span>Min order</span><strong>{money(viewRow.min_order_value || viewRow.min_order)}</strong></div>
                <div><span>Used</span><strong>{viewRow.used_count ?? viewRow.usage_count ?? 0}</strong></div>
                <div><span>Limit</span><strong>{Number(viewRow.usage_limit || viewRow.total_usage_limit) || 'Unlimited'}</strong></div>
                <div><span>Discount given</span><strong>{money(viewRow.total_discount)}</strong></div>
                <div><span>Revenue</span><strong>{money(viewRow.total_revenue)}</strong></div>
              </div>
              <h3>Audit log</h3>
              {!audit.length ? <p className="cp-muted">No audit entries yet.</p> : (
                <ul className="cp-audit">
                  {audit.map((row) => (
                    <li key={row.auditID || row.id}>
                      <strong>{row.action}</strong>
                      <span>{row.note || '—'}</span>
                      <em>{new Date(row.created_at).toLocaleString('en-IN')}{row.created_by_name ? ` · ${row.created_by_name}` : ''}</em>
                    </li>
                  ))}
                </ul>
              )}
              <div className="cp-drawer-actions">
                <button type="button" className="cp-btn" onClick={() => setViewRow(null)}>Close</button>
                {canEdit && <button type="button" className="cp-btn primary" onClick={() => { setViewRow(null); openEdit(viewRow); }}>Edit</button>}
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
