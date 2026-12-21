/**
 * E-commerce Shipping Management
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Truck,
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
import './shipping.scss';

const TYPES = [
  { key: 'standard', label: 'Standard' },
  { key: 'express', label: 'Express' },
  { key: 'same_day', label: 'Same Day' },
  { key: 'local_delivery', label: 'Local Delivery' },
  { key: 'store_pickup', label: 'Store Pickup' },
];

const emptyZone = () => ({
  zone_name: '',
  country: 'India',
  state: '',
  city: '',
  area: '',
  pincodes_text: '',
  is_enabled: true,
});

const emptyForm = () => ({
  name: '',
  description: '',
  shipping_type: 'standard',
  is_enabled: true,
  base_charge: '49',
  free_above: '999',
  weight_charge_per_kg: '',
  express_surcharge: '',
  cod_charge: '',
  min_days: '2',
  max_days: '7',
  sort_order: '0',
  zones: [emptyZone()],
});

function statusClass(status: string) {
  if (status === 'active') return 'is-ok';
  return 'is-warn';
}

function typeLabel(key: string) {
  return TYPES.find((t) => t.key === key)?.label || key;
}

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function zonePins(zone: any) {
  if (Array.isArray(zone.pincodes)) return zone.pincodes;
  return String(zone.pincodes_text || '')
    .split(/[\s,;|]+/)
    .map((p) => p.replace(/\D/g, ''))
    .filter((p) => p.length >= 4);
}

export default function ShippingManagementPage() {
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
      const { data } = await apiClient.get('/panel/ecommerce/shipping', {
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
      toast.error(e.response?.data?.message || 'Failed to load shipping methods');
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
      name: row.name || '',
      description: row.description || '',
      shipping_type: row.shipping_type || 'standard',
      is_enabled: row.is_enabled !== false && row.status !== 'inactive',
      base_charge: row.base_charge != null ? String(row.base_charge) : '',
      free_above: row.free_above != null ? String(row.free_above) : '',
      weight_charge_per_kg: row.weight_charge_per_kg != null ? String(row.weight_charge_per_kg) : '',
      express_surcharge: row.express_surcharge != null ? String(row.express_surcharge) : '',
      cod_charge: row.cod_charge != null ? String(row.cod_charge) : '',
      min_days: row.min_days != null ? String(row.min_days) : '2',
      max_days: row.max_days != null ? String(row.max_days) : '7',
      sort_order: row.sort_order != null ? String(row.sort_order) : '0',
      zones: (row.zones || []).length
        ? row.zones.map((z: any) => ({
            zone_name: z.zone_name || '',
            country: z.country || 'India',
            state: z.state || '',
            city: z.city || '',
            area: z.area || '',
            pincodes_text: (z.pincodes || []).join(', '),
            is_enabled: z.is_enabled !== false,
          }))
        : [emptyZone()],
    });
    setFormOpen(true);
  };

  const openView = async (row: any) => {
    setViewRow(row);
    try {
      const { data } = await apiClient.get(`/panel/ecommerce/shipping/${row.id || row.shippingMethodID}`);
      setViewRow(data.item || row);
      setAudit(data.audit || []);
    } catch {
      setAudit([]);
    }
  };

  const save = async () => {
    if (!form.name.trim()) {
      toast.error('Shipping method name is required');
      return;
    }
    if (!form.zones.length) {
      toast.error('Add at least one delivery zone');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        shipping_type: form.shipping_type,
        is_enabled: form.is_enabled,
        base_charge: Number(form.base_charge) || 0,
        free_above: Number(form.free_above) || 0,
        weight_charge_per_kg: Number(form.weight_charge_per_kg) || 0,
        express_surcharge: Number(form.express_surcharge) || 0,
        cod_charge: Number(form.cod_charge) || 0,
        min_days: Number(form.min_days) || 0,
        max_days: Number(form.max_days) || 0,
        sort_order: Number(form.sort_order) || 0,
        zones: form.zones.map((z) => ({
          zone_name: z.zone_name.trim() || z.area.trim() || z.city.trim() || 'Zone',
          country: z.country.trim() || 'India',
          state: z.state.trim(),
          city: z.city.trim(),
          area: z.area.trim(),
          pincodes: zonePins(z),
          is_enabled: z.is_enabled,
        })),
      };
      if (editing) {
        await apiClient.put(`/panel/ecommerce/shipping/${editing.id || editing.shippingMethodID}`, payload);
        toast.success('Shipping method updated');
      } else {
        await apiClient.post('/panel/ecommerce/shipping', payload);
        toast.success('Shipping method created');
      }
      setFormOpen(false);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not save shipping method');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: any) => {
    if (!canDelete) return;
    if (!window.confirm(`Deactivate shipping method "${row.name}"? It will be unpublished (inactive).`)) return;
    try {
      await apiClient.delete(`/panel/ecommerce/shipping/${row.id || row.shippingMethodID}`);
      toast.success('Shipping method deactivated');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not deactivate shipping method');
    }
  };

  const updateZone = (index: number, patch: Partial<ReturnType<typeof emptyZone>>) => {
    setForm((f) => ({
      ...f,
      zones: f.zones.map((z, i) => (i === index ? { ...z, ...patch } : z)),
    }));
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
    <div className="sh-page">
      <div className="sh-panel">
        <PageHeader
          title="Shipping Management"
          icon={<Truck size={16} strokeWidth={1.75} />}
          subtitle={`Total ${summary.total || 0} · Active ${summary.active || 0} · Inactive ${summary.inactive || 0} · Zones ${summary.zones || 0}`}
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Search method"
          filterSlot={
            <>
              <select
                className="panel-page-header-select"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  load({ type: e.target.value });
                }}
                aria-label="Shipping type"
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
                aria-label="Shipping status"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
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
          primaryActionLabel="Add Method"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="sh-loading"><Loader /><p>Loading shipping methods…</p></div>
        ) : items.length === 0 ? (
          <div className="sh-empty">
            <Truck size={36} />
            <h3>No shipping methods yet</h3>
            <p>Configure delivery zones, pincodes, charges and ETA for ecommerce checkout.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="sh-table-wrap">
            <table className="sh-table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Type</th>
                  <th>Zones / Pincodes</th>
                  <th>Charge</th>
                  <th>Free above</th>
                  <th>Delivery</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const pins = (row.zones || []).flatMap((z: any) => z.pincodes || []);
                  const zoneNames = (row.zones || []).map((z: any) => z.zone_name || z.area || z.city).filter(Boolean);
                  return (
                    <tr key={row.id || row.shippingMethodID}>
                      <td>
                        <strong>{row.name}</strong>
                        <div className="sh-muted">{row.description || '—'}</div>
                      </td>
                      <td>{typeLabel(row.shipping_type)}</td>
                      <td>
                        <div>{zoneNames.slice(0, 2).join(', ') || '—'}</div>
                        <div className="sh-muted mono">
                          {pins.length ? `${pins.slice(0, 4).join(', ')}${pins.length > 4 ? '…' : ''}` : 'No pincode filter'}
                        </div>
                      </td>
                      <td>{money(row.base_charge)}</td>
                      <td>{Number(row.free_above) > 0 ? money(row.free_above) : '—'}</td>
                      <td className="sh-schedule">{row.min_days}–{row.max_days} days</td>
                      <td><span className={`sh-badge ${statusClass(row.status)}`}>{row.status}</span></td>
                      <td>
                        <div className="sh-actions">
                          <button type="button" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                          {canEdit && <button type="button" title="Edit" onClick={() => openEdit(row)}><Pencil size={14} /></button>}
                          {canDelete && <button type="button" title="Delete" onClick={() => remove(row)}><Trash2 size={14} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
        <div className="sh-overlay is-open">
          <div className="sh-backdrop" onClick={() => setFormOpen(false)} />
          <aside className="sh-drawer is-open">
            <button type="button" className="sh-close" onClick={() => setFormOpen(false)}><X size={18} /></button>
            <div className="sh-drawer-head">
              <h2>{editing ? 'Edit shipping method' : 'Add shipping method'}</h2>
              <p>Zones, charges, free-shipping threshold and delivery estimates.</p>
            </div>
            <div className="sh-form">
              <div className="sh-grid">
                <label>Method name<input className="sh-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></label>
                <label>Shipping type
                  <select className="sh-input" value={form.shipping_type} onChange={(e) => setForm((f) => ({ ...f, shipping_type: e.target.value }))}>
                    {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </label>
                <label className="span-2">Description<textarea className="sh-input" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></label>
                <label>Base charge ₹<input className="sh-input" type="number" min={0} value={form.base_charge} onChange={(e) => setForm((f) => ({ ...f, base_charge: e.target.value }))} /></label>
                <label>Free shipping min ₹<input className="sh-input" type="number" min={0} value={form.free_above} onChange={(e) => setForm((f) => ({ ...f, free_above: e.target.value }))} /></label>
                <label>Weight charge / kg ₹<input className="sh-input" type="number" min={0} value={form.weight_charge_per_kg} onChange={(e) => setForm((f) => ({ ...f, weight_charge_per_kg: e.target.value }))} /></label>
                <label>Express surcharge ₹<input className="sh-input" type="number" min={0} value={form.express_surcharge} onChange={(e) => setForm((f) => ({ ...f, express_surcharge: e.target.value }))} /></label>
                <label>COD charge ₹<input className="sh-input" type="number" min={0} value={form.cod_charge} onChange={(e) => setForm((f) => ({ ...f, cod_charge: e.target.value }))} /></label>
                <label>Sort order<input className="sh-input" type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} /></label>
                <label>Min delivery days<input className="sh-input" type="number" min={0} value={form.min_days} onChange={(e) => setForm((f) => ({ ...f, min_days: e.target.value }))} /></label>
                <label>Max delivery days<input className="sh-input" type="number" min={0} value={form.max_days} onChange={(e) => setForm((f) => ({ ...f, max_days: e.target.value }))} /></label>
              </div>

              <div className="sh-checks">
                <label className="sh-check">
                  <input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm((f) => ({ ...f, is_enabled: e.target.checked }))} />
                  Active
                </label>
              </div>

              <h3>Delivery zones</h3>
              {form.zones.map((zone, index) => (
                <div key={index} className="sh-zone-card">
                  <div className="sh-grid">
                    <label>Zone name<input className="sh-input" value={zone.zone_name} onChange={(e) => updateZone(index, { zone_name: e.target.value })} /></label>
                    <label>Country<input className="sh-input" value={zone.country} onChange={(e) => updateZone(index, { country: e.target.value })} /></label>
                    <label>State<input className="sh-input" value={zone.state} onChange={(e) => updateZone(index, { state: e.target.value })} /></label>
                    <label>City<input className="sh-input" value={zone.city} onChange={(e) => updateZone(index, { city: e.target.value })} /></label>
                    <label>Area / locality<input className="sh-input" value={zone.area} onChange={(e) => updateZone(index, { area: e.target.value })} /></label>
                    <label className="span-2">Pincodes (comma separated)
                      <input
                        className="sh-input mono"
                        value={zone.pincodes_text}
                        onChange={(e) => updateZone(index, { pincodes_text: e.target.value })}
                        placeholder="600001, 600002"
                      />
                    </label>
                  </div>
                  <div className="sh-zone-actions">
                    <label className="sh-check">
                      <input type="checkbox" checked={zone.is_enabled} onChange={(e) => updateZone(index, { is_enabled: e.target.checked })} />
                      Zone active
                    </label>
                    {form.zones.length > 1 && (
                      <button
                        type="button"
                        className="sh-btn"
                        onClick={() => setForm((f) => ({ ...f, zones: f.zones.filter((_, i) => i !== index) }))}
                      >
                        Remove zone
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <button type="button" className="sh-btn" onClick={() => setForm((f) => ({ ...f, zones: [...f.zones, emptyZone()] }))}>
                <Plus size={14} /> Add zone
              </button>

              <div className="sh-drawer-actions">
                <button type="button" className="sh-btn" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="button" className="sh-btn primary" disabled={busy} onClick={save}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Save method'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewRow && createPortal(
        <div className="sh-overlay is-open">
          <div className="sh-backdrop" onClick={() => setViewRow(null)} />
          <aside className="sh-drawer is-open">
            <button type="button" className="sh-close" onClick={() => setViewRow(null)}><X size={18} /></button>
            <div className="sh-drawer-head">
              <h2>{viewRow.name}</h2>
              <p>
                <span className={`sh-badge ${statusClass(viewRow.status)}`}>{viewRow.status}</span>
                {' · '}{typeLabel(viewRow.shipping_type)}
              </p>
            </div>
            <div className="sh-form">
              <div className="sh-meta">
                <div><span>Base charge</span><strong>{money(viewRow.base_charge)}</strong></div>
                <div><span>Free above</span><strong>{Number(viewRow.free_above) > 0 ? money(viewRow.free_above) : '—'}</strong></div>
                <div><span>COD charge</span><strong>{money(viewRow.cod_charge)}</strong></div>
                <div><span>Delivery</span><strong>{viewRow.min_days}–{viewRow.max_days} days</strong></div>
              </div>
              <h3>Zones</h3>
              {(viewRow.zones || []).map((z: any) => (
                <div key={z.id || z.zone_name} className="sh-zone-card">
                  <strong>{z.zone_name || z.area || 'Zone'}</strong>
                  <div className="sh-muted">{[z.area, z.city, z.state, z.country].filter(Boolean).join(', ')}</div>
                  <div className="mono">{(z.pincodes || []).join(', ') || 'No pincode filter'}</div>
                </div>
              ))}
              <h3>Audit log</h3>
              {!audit.length ? <p className="sh-muted">No audit entries yet.</p> : (
                <ul className="sh-audit">
                  {audit.map((row) => (
                    <li key={row.auditID || row.id}>
                      <strong>{row.action}</strong>
                      <span>{row.note || '—'}</span>
                      <em>{new Date(row.created_at).toLocaleString('en-IN')}{row.created_by_name ? ` · ${row.created_by_name}` : ''}</em>
                    </li>
                  ))}
                </ul>
              )}
              <div className="sh-drawer-actions">
                <button type="button" className="sh-btn" onClick={() => setViewRow(null)}>Close</button>
                {canEdit && <button type="button" className="sh-btn primary" onClick={() => { setViewRow(null); openEdit(viewRow); }}>Edit</button>}
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
