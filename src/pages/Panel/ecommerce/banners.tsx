/**
 * E-commerce Banner CMS
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Image as ImageIcon,
  Pencil,
  Eye,
  Trash2,
  X,
  Upload,
  Save,
  Monitor,
  Smartphone,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import { resolveBrandMediaUrl } from '../../../utils/brand';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import './banners.scss';

const POSITIONS = [
  { key: 'homepage_hero', label: 'Homepage Hero' },
  { key: 'homepage_middle', label: 'Homepage Middle Section' },
  { key: 'promotional', label: 'Promotional Section' },
  { key: 'category_page', label: 'Category Page' },
  { key: 'footer', label: 'Footer Banner' },
];

const LINK_TYPES = [
  { key: 'product', label: 'Product' },
  { key: 'category', label: 'Category' },
  { key: 'collection', label: 'Collection' },
  { key: 'custom', label: 'Custom URL' },
  { key: 'none', label: 'No link' },
];

const emptyForm = () => ({
  title: '',
  desktop_image_url: '',
  mobile_image_url: '',
  image_url: '',
  alt_text: '',
  position: 'homepage_hero',
  sort_order: '0',
  link_type: 'custom',
  redirect_url: '',
  cta_text: '',
  open_in_new_tab: false,
  is_enabled: true,
  starts_at: '',
  ends_at: '',
});

function positionLabel(key: string) {
  return POSITIONS.find((p) => p.key === key)?.label || key;
}

function statusClass(status: string) {
  if (status === 'active') return 'is-ok';
  if (status === 'scheduled') return 'is-info';
  if (status === 'expired') return 'is-bad';
  return 'is-warn';
}

function toLocalInput(value: unknown) {
  if (!value) return '';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatSchedule(row: any) {
  if (!row.starts_at && !row.ends_at) return 'Always';
  const start = row.starts_at ? new Date(row.starts_at).toLocaleString('en-IN') : '—';
  const end = row.ends_at ? new Date(row.ends_at).toLocaleString('en-IN') : '—';
  return `${start} → ${end}`;
}

export default function BannerManagementPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'order', 'create');
  const canEdit = hasRight(rights, user, 'order', 'edit');
  const canDelete = hasRight(rights, user, 'order', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewRow, setViewRow] = useState<any | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [desktopPreview, setDesktopPreview] = useState('');
  const [mobilePreview, setMobilePreview] = useState('');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = async (overrides?: {
    q?: string;
    position?: string;
    status?: string;
    date_from?: string;
    date_to?: string;
  }) => {
    setLoading(true);
    try {
      const df = overrides?.date_from ?? dateFrom;
      const dt = overrides?.date_to ?? dateTo;
      const { data } = await apiClient.get('/panel/ecommerce/banners', {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          position: (overrides?.position ?? positionFilter) || undefined,
          status: (overrides?.status ?? statusFilter) || undefined,
          date_from: df || undefined,
          date_to: dt || undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || 'Failed to load banners');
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
    setDesktopPreview('');
    setMobilePreview('');
    setFormOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      title: row.title || '',
      desktop_image_url: row.desktop_image_url || '',
      mobile_image_url: row.mobile_image_url || '',
      image_url: row.image_url || '',
      alt_text: row.alt_text || '',
      position: row.position || row.position_key || 'homepage_hero',
      sort_order: String(row.sort_order ?? 0),
      link_type: row.link_type || 'custom',
      redirect_url: row.redirect_url || '',
      cta_text: row.cta_text || '',
      open_in_new_tab: !!row.open_in_new_tab,
      is_enabled: row.is_enabled !== false && Number(row.is_enabled) !== 0,
      starts_at: toLocalInput(row.starts_at),
      ends_at: toLocalInput(row.ends_at),
    });
    setDesktopPreview(resolveBrandMediaUrl(row.desktop_image_url || row.image_url));
    setMobilePreview(resolveBrandMediaUrl(row.mobile_image_url || row.desktop_image_url || row.image_url));
    setFormOpen(true);
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await apiClient.post('/panel/upload/product-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.url || data.path || data.image_url || null;
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Image upload failed');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const onLocalPreview = (file: File, kind: 'desktop' | 'mobile') => {
    const url = URL.createObjectURL(file);
    if (kind === 'desktop') setDesktopPreview(url);
    else setMobilePreview(url);
  };

  const pickUpload = (kind: 'desktop' | 'mobile' | 'url') => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image must be under 5 MB');
        return;
      }
      if (kind === 'desktop' || kind === 'mobile') onLocalPreview(file, kind);
      const url = await uploadImage(file);
      if (!url) return;
      if (kind === 'desktop') {
        setForm((f) => ({ ...f, desktop_image_url: url, image_url: f.image_url || url }));
        setDesktopPreview(resolveBrandMediaUrl(url));
      } else if (kind === 'mobile') {
        setForm((f) => ({ ...f, mobile_image_url: url }));
        setMobilePreview(resolveBrandMediaUrl(url));
      } else {
        setForm((f) => ({ ...f, image_url: url, desktop_image_url: f.desktop_image_url || url }));
        setDesktopPreview(resolveBrandMediaUrl(url));
      }
      toast.success('Image uploaded');
    };
    input.click();
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error('Banner title is required');
      return;
    }
    if (!form.desktop_image_url && !form.mobile_image_url && !form.image_url) {
      toast.error('Add a desktop/mobile image or image URL');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        desktop_image_url: form.desktop_image_url.trim(),
        mobile_image_url: form.mobile_image_url.trim(),
        image_url: form.image_url.trim() || form.desktop_image_url.trim() || form.mobile_image_url.trim(),
        alt_text: form.alt_text.trim(),
        position: form.position,
        sort_order: Number(form.sort_order) || 0,
        link_type: form.link_type,
        redirect_url: form.redirect_url.trim(),
        cta_text: form.cta_text.trim(),
        open_in_new_tab: form.open_in_new_tab,
        is_enabled: form.is_enabled,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
      };
      if (editing?.id || editing?.bannerID) {
        await apiClient.put(`/panel/ecommerce/banners/${editing.id || editing.bannerID}`, payload);
        toast.success('Banner updated');
      } else {
        await apiClient.post('/panel/ecommerce/banners', payload);
        toast.success('Banner created');
      }
      setFormOpen(false);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not save banner');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: any) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete banner "${row.title}"?`)) return;
    try {
      await apiClient.delete(`/panel/ecommerce/banners/${row.id || row.bannerID}`);
      toast.success('Banner deleted');
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Could not delete banner');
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

  const previewSrc = useMemo(() => {
    if (previewMode === 'mobile') {
      return mobilePreview || desktopPreview || resolveBrandMediaUrl(form.mobile_image_url || form.desktop_image_url || form.image_url);
    }
    return desktopPreview || resolveBrandMediaUrl(form.desktop_image_url || form.image_url || form.mobile_image_url);
  }, [previewMode, desktopPreview, mobilePreview, form]);

  return (
    <div className="bn-page">
      <div className="bn-panel">
        <PageHeader
          title="Banner Management"
          icon={<ImageIcon size={16} strokeWidth={1.75} />}
          subtitle={`Total ${summary.total || 0} · Active ${summary.active || 0} · Scheduled ${summary.scheduled || 0} · Impressions ${summary.impressions || 0} · Clicks ${summary.clicks || 0}`}
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load({ q })}
          searchPlaceholder="Search banners"
          filterSlot={
            <>
              <select
                className="panel-page-header-select"
                value={positionFilter}
                onChange={(e) => {
                  setPositionFilter(e.target.value);
                  load({ position: e.target.value });
                }}
                aria-label="Banner position"
              >
                <option value="">All positions</option>
                {POSITIONS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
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
                aria-label="Banner status"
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
          primaryActionLabel="Add Banner"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="bn-loading"><Loader /><p>Loading banners…</p></div>
        ) : items.length === 0 ? (
          <div className="bn-empty">
            <ImageIcon size={36} />
            <h3>No banners yet</h3>
            <p>Create a homepage hero or promotional banner for the storefront.</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="bn-table-wrap">
            <table className="bn-table">
              <thead>
                <tr>
                  <th>Preview</th>
                  <th>Title</th>
                  <th>Position</th>
                  <th>Status</th>
                  <th>Schedule</th>
                  <th>Sort</th>
                  <th>Analytics</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const img = resolveBrandMediaUrl(row.desktop_image_url || row.image_url || row.mobile_image_url);
                  return (
                    <tr key={row.id || row.bannerID}>
                      <td>
                        <div className="bn-thumb">
                          {img ? <img src={img} alt={row.alt_text || row.title} /> : <ImageIcon size={16} />}
                        </div>
                      </td>
                      <td>
                        <strong>{row.title}</strong>
                        <div className="bn-muted">{row.cta_text || row.redirect_url || '—'}</div>
                      </td>
                      <td>{positionLabel(row.position || row.position_key)}</td>
                      <td><span className={`bn-badge ${statusClass(row.status)}`}>{row.status}</span></td>
                      <td className="bn-schedule">{formatSchedule(row)}</td>
                      <td>{row.sort_order}</td>
                      <td>
                        <div className="bn-analytics">
                          <span>{row.impressions} views</span>
                          <span>{row.clicks} clicks</span>
                          <strong>{row.ctr}% CTR</strong>
                        </div>
                      </td>
                      <td>
                        <div className="bn-actions">
                          <button type="button" title="View" onClick={() => setViewRow(row)}><Eye size={14} /></button>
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
        <div className="bn-overlay is-open">
          <div className="bn-backdrop" onClick={() => setFormOpen(false)} />
          <aside className="bn-drawer is-open" role="dialog" aria-modal="true">
            <button type="button" className="bn-close" onClick={() => setFormOpen(false)}><X size={18} /></button>
            <div className="bn-drawer-head">
              <h2>{editing ? 'Edit banner' : 'Add banner'}</h2>
              <p>Desktop & mobile creatives, schedule, link and analytics-ready tracking.</p>
            </div>

            <div className="bn-form">
              <div className="bn-grid">
                <label>Banner title<input className="bn-input" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></label>
                <label>Alt text<input className="bn-input" value={form.alt_text} onChange={(e) => setForm((f) => ({ ...f, alt_text: e.target.value }))} /></label>
                <label>Position
                  <select className="bn-input" value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))}>
                    {POSITIONS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                  </select>
                </label>
                <label>Sort order<input className="bn-input" type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} /></label>
              </div>

              <div className="bn-upload-grid">
                <div>
                  <label>Desktop image</label>
                  <div className="bn-upload-box">
                    {desktopPreview ? <img src={desktopPreview} alt="" /> : <span>No desktop image</span>}
                    <button type="button" className="bn-btn" disabled={uploading} onClick={() => pickUpload('desktop')}><Upload size={14} /> Upload</button>
                  </div>
                </div>
                <div>
                  <label>Mobile image</label>
                  <div className="bn-upload-box">
                    {mobilePreview ? <img src={mobilePreview} alt="" /> : <span>No mobile image</span>}
                    <button type="button" className="bn-btn" disabled={uploading} onClick={() => pickUpload('mobile')}><Upload size={14} /> Upload</button>
                  </div>
                </div>
              </div>

              <label>Image URL (optional fallback)
                <div className="bn-url-row">
                  <input
                    className="bn-input"
                    value={form.image_url}
                    onChange={(e) => {
                      const value = e.target.value;
                      setForm((f) => ({ ...f, image_url: value }));
                      if (value) setDesktopPreview(resolveBrandMediaUrl(value));
                    }}
                    placeholder="https://…"
                  />
                  <button type="button" className="bn-btn" disabled={uploading} onClick={() => pickUpload('url')}><Upload size={14} /></button>
                </div>
              </label>

              <div className="bn-preview-head">
                <h3>Preview</h3>
                <div className="bn-preview-toggle">
                  <button type="button" className={previewMode === 'desktop' ? 'is-on' : ''} onClick={() => setPreviewMode('desktop')}><Monitor size={13} /> Desktop</button>
                  <button type="button" className={previewMode === 'mobile' ? 'is-on' : ''} onClick={() => setPreviewMode('mobile')}><Smartphone size={13} /> Mobile</button>
                </div>
              </div>
              <div className={`bn-live-preview ${previewMode === 'mobile' ? 'is-mobile' : ''}`}>
                {previewSrc ? <img src={previewSrc} alt={form.alt_text || form.title} /> : <span>Upload an image to preview</span>}
                {(form.cta_text || form.title) && (
                  <div className="bn-live-caption">
                    <strong>{form.title || 'Banner'}</strong>
                    {form.cta_text ? <em>{form.cta_text}</em> : null}
                  </div>
                )}
              </div>

              <div className="bn-grid">
                <label>Link type
                  <select className="bn-input" value={form.link_type} onChange={(e) => setForm((f) => ({ ...f, link_type: e.target.value }))}>
                    {LINK_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                </label>
                <label>CTA button text<input className="bn-input" value={form.cta_text} onChange={(e) => setForm((f) => ({ ...f, cta_text: e.target.value }))} /></label>
                <label className="span-2">Redirect URL<input className="bn-input" value={form.redirect_url} onChange={(e) => setForm((f) => ({ ...f, redirect_url: e.target.value }))} placeholder="/shop or https://…" /></label>
                <label>Start date & time<input className="bn-input" type="datetime-local" value={form.starts_at} onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))} /></label>
                <label>End date & time<input className="bn-input" type="datetime-local" value={form.ends_at} onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value }))} /></label>
              </div>

              <div className="bn-checks">
                <label className="bn-check">
                  <input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm((f) => ({ ...f, is_enabled: e.target.checked }))} />
                  Enabled (schedule still applies)
                </label>
                <label className="bn-check">
                  <input type="checkbox" checked={form.open_in_new_tab} onChange={(e) => setForm((f) => ({ ...f, open_in_new_tab: e.target.checked }))} />
                  Open link in new tab
                </label>
              </div>

              <div className="bn-drawer-actions">
                <button type="button" className="bn-btn" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="button" className="bn-btn primary" disabled={busy || uploading || (!canCreate && !editing) || (editing && !canEdit)} onClick={save}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Save banner'}
                </button>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {viewRow && createPortal(
        <div className="bn-overlay is-open">
          <div className="bn-backdrop" onClick={() => setViewRow(null)} />
          <aside className="bn-drawer is-open">
            <button type="button" className="bn-close" onClick={() => setViewRow(null)}><X size={18} /></button>
            <div className="bn-drawer-head">
              <h2>{viewRow.title}</h2>
              <p>{positionLabel(viewRow.position || viewRow.position_key)} · <span className={`bn-badge ${statusClass(viewRow.status)}`}>{viewRow.status}</span></p>
            </div>
            <div className="bn-form">
              <div className="bn-live-preview">
                <img src={resolveBrandMediaUrl(viewRow.desktop_image_url || viewRow.image_url || viewRow.mobile_image_url)} alt={viewRow.alt_text || viewRow.title} />
              </div>
              <div className="bn-meta">
                <div><span>Schedule</span><strong>{formatSchedule(viewRow)}</strong></div>
                <div><span>Sort</span><strong>{viewRow.sort_order}</strong></div>
                <div><span>Link</span><strong>{viewRow.link_type} · {viewRow.redirect_url || '—'}</strong></div>
                <div><span>CTA</span><strong>{viewRow.cta_text || '—'}</strong></div>
                <div><span>Impressions</span><strong>{viewRow.impressions}</strong></div>
                <div><span>Clicks</span><strong>{viewRow.clicks}</strong></div>
                <div><span>CTR</span><strong>{viewRow.ctr}%</strong></div>
              </div>
              <div className="bn-drawer-actions">
                <button type="button" className="bn-btn" onClick={() => setViewRow(null)}>Close</button>
                {canEdit && (
                  <button type="button" className="bn-btn primary" onClick={() => { setViewRow(null); openEdit(viewRow); }}>Edit</button>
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
