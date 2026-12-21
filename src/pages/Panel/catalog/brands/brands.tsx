import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Tag,
  Pencil,
  Trash2,
  X,
  Hash,
  FileText,
  Link2,
  BadgeCheck,
  Save,
  Image as ImageIcon,
  Globe,
} from 'lucide-react';
import { catalogServices } from '../../../../redux/catalog/catalog.services';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import { Loader } from '../../../../components/ui/Loader';
import StatusFilter, { matchesStatus } from '../../../../components/panel/StatusFilter';
import TablePagination from '../../../../components/panel/TablePagination';
import PageHeader from '../../../../components/panel/PageHeader';
import { useClientPagination } from '../../../../hooks/useClientPagination';
import type { DatePeriod } from '../../../../utils/datePeriod';
import '../productTypes/productTypes.scss';

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const schema = Yup.object({
  name: Yup.string().trim().required('Brand name is required'),
  slug: Yup.string().test('generated-slug', 'Enter a name to generate the slug', function (value) {
    return Boolean(slugify(String(value || this.parent?.name || '')));
  }),
  logo: Yup.string(),
  description: Yup.string(),
  website_url: Yup.string().test('website-url', 'Website URL must start with http:// or https://', (value) => {
    const raw = String(value || '').trim();
    if (!raw) return true;
    try {
      const url = new URL(raw);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }),
  is_active: Yup.string().required('Status is required'),
});

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const COLORS = ['#0284c7', '#091f44', '#7c3aed', '#db2777', '#ea580c', '#2563eb', '#b45309'];

function brandColor(name: string) {
  const code = Array.from(name || 'B').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return COLORS[code % COLORS.length];
}

function isActiveBrand(item: any) {
  return Number(item?.is_active) !== 0;
}

export default function BrandsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'brand', 'create');
  const canEdit = hasRight(rights, user, 'brand', 'edit');
  const canDelete = hasRight(rights, user, 'brand', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await catalogServices.http.get('/panel/brands');
      setItems(data.brands || []);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load brands');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (formOpen) {
      requestAnimationFrame(() => setFormVisible(true));
      document.body.style.overflow = 'hidden';
    } else {
      setFormVisible(false);
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [formOpen]);

  const filtered = items.filter((item) => {
    if (!matchesStatus(item, status)) return false;
    const term = q.trim().toLowerCase();
    if (!term) return true;
    return (
      String(item.name || '').toLowerCase().includes(term) ||
      String(item.slug || '').toLowerCase().includes(term) ||
      String(item.description || '').toLowerCase().includes(term) ||
      String(item.website_url || '').toLowerCase().includes(term)
    );
  });

  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(filtered, 15);

  const openCreate = () => {
    setEditing(null);
    setSlugEdited(false);
    setFormOpen(true);
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setSlugEdited(Boolean(item?.slug && slugify(String(item.slug)) !== slugify(String(item.name || ''))));
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setSlugEdited(false);
  };

  const onDelete = async (item: any) => {
    const linked = Number(item.product_count) || 0;
    if (linked > 0) {
      toast.error(`Cannot delete this brand while ${linked} product(s) are linked to it`);
      return;
    }
    if (!confirm(`Delete brand "${item.name}"?`)) return;
    try {
      await catalogServices.http.delete(`/panel/brands/${item.id}`);
      toast.success('Deleted');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className="ptype-page">
      <div className="ptype-panel">
        <PageHeader
          title="Brand"
          icon={<Tag size={16} strokeWidth={1.75} />}
          totalCount={items.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Search name, slug, description"
          filterSlot={<StatusFilter value={status} onChange={setStatus} />}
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
          primaryActionLabel="Add Brand"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="ptype-loading">
            <Loader />
            <p>Loading brands...</p>
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="ptype-table-wrap">
            <table className="ptype-table">
              <thead>
                <tr>
                  <th><span className="th-cell"><Hash size={14} className="th-hash" /> S.No</span></th>
                  <th><span className="th-cell"><ImageIcon size={14} className="th-type" /> Logo</span></th>
                  <th><span className="th-cell"><Tag size={14} className="th-type" /> Brand Name</span></th>
                  <th><span className="th-cell"><Link2 size={14} className="th-desc" /> Slug</span></th>
                  <th><span className="th-cell"><BadgeCheck size={14} className="th-status" /> Products</span></th>
                  <th><span className="th-cell"><BadgeCheck size={14} className="th-status" /> Status</span></th>
                  <th><span className="th-cell"><Pencil size={14} className="th-edit" /> Edit</span></th>
                  <th><span className="th-cell"><Trash2 size={14} className="th-delete" /> Delete</span></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="ptype-empty">No brands found.</td>
                  </tr>
                ) : (
                  pageRows.map((item, index) => (
                    <tr key={item.id} className="ptype-row" style={{ animationDelay: `${index * 40}ms` }}>
                      <td>{(page - 1) * pageSize + index + 1}</td>
                      <td>
                        <span className="ptype-avatar" style={{ background: brandColor(item.name) }}>
                          {item.logo ? <img src={item.logo} alt="" /> : (item.name || 'B').slice(0, 1).toUpperCase()}
                        </span>
                      </td>
                      <td><strong>{item.name}</strong></td>
                      <td className="ptype-slug"><Link2 size={12} /> {item.slug}</td>
                      <td>
                        <span className="ptype-badge is-on">{Number(item.product_count) || 0}</span>
                      </td>
                      <td>
                        <span className={`ptype-badge ${isActiveBrand(item) ? 'is-on' : 'is-off'}`}>
                          {isActiveBrand(item) ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        {canEdit ? (
                          <button type="button" className="icon-action edit" title="Edit" onClick={() => openEdit(item)}>
                            <Pencil size={15} />
                          </button>
                        ) : '—'}
                      </td>
                      <td>
                        {canDelete ? (
                          <button type="button" className="icon-action delete" title="Delete" onClick={() => onDelete(item)}>
                            <Trash2 size={15} />
                          </button>
                        ) : '—'}
                      </td>
                    </tr>
                  ))
                )}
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

      {formOpen &&
        createPortal(
          <div className={`ptype-overlay ${formVisible ? 'is-open' : ''}`}>
            <div className="ptype-backdrop" onClick={closeForm} />
            <aside className={`ptype-offcanvas ${formVisible ? 'is-open' : ''}`} role="dialog" aria-modal="true">
              <div className="ptype-oc-head">
                <div className="ptype-oc-title">
                  <span className="ptype-oc-icon">
                    <Tag size={18} />
                  </span>
                  <div>
                    <h2>{editing ? 'Edit Brand' : 'Add Brand'}</h2>
                    <p>{editing ? 'Update brand details' : 'Create a new brand'}</p>
                  </div>
                </div>
                <button type="button" className="ptype-oc-close" onClick={closeForm} aria-label="Close">
                  <X size={18} />
                </button>
              </div>

              <Formik
                enableReinitialize
                initialValues={{
                  name: editing?.name || '',
                  slug: editing?.slug || '',
                  logo: editing?.logo || '',
                  description: editing?.description || '',
                  website_url: editing?.website_url || '',
                  is_active: editing ? (isActiveBrand(editing) ? 'active' : 'inactive') : 'active',
                }}
                validationSchema={schema}
                onSubmit={async (values, { setSubmitting }) => {
                  try {
                    const name = values.name.trim();
                    const duplicate = items.some(
                      (item) =>
                        String(item.name || '').trim().toLowerCase() === name.toLowerCase() &&
                        String(item.id) !== String(editing?.id || '')
                    );
                    if (duplicate) {
                      toast.error('Brand name already exists');
                      return;
                    }
                    const payload = {
                      name,
                      slug: slugify(values.slug || name),
                      logo: values.logo || null,
                      description: values.description || null,
                      website_url: values.website_url.trim() || null,
                      is_active: values.is_active === 'inactive' ? 0 : 1,
                    };
                    if (editing) await catalogServices.http.put(`/panel/brands/${editing.id}`, payload);
                    else await catalogServices.http.post('/panel/brands', payload);
                    toast.success(editing ? 'Brand updated' : 'Brand created');
                    closeForm();
                    load();
                  } catch (e: any) {
                    toast.error(e.response?.data?.message || 'Save failed');
                  } finally {
                    setSubmitting(false);
                  }
                }}
              >
                {({ values, setFieldValue, errors, touched, isSubmitting }) => (
                  <Form className="ptype-oc-body">
                    <div>
                      <label>Brand Name *</label>
                      <Field
                        name="name"
                        className="ptype-input"
                        placeholder="e.g. Rajathra"
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                          const nextName = e.target.value;
                          setFieldValue('name', nextName);
                          if (!slugEdited || !values.slug) setFieldValue('slug', slugify(nextName));
                        }}
                        onBlur={(e: React.FocusEvent<HTMLInputElement>) => {
                          if (!values.slug || !slugEdited) setFieldValue('slug', slugify(e.target.value));
                        }}
                      />
                      {touched.name && errors.name && <p className="ptype-error">{String(errors.name)}</p>}
                    </div>

                    <div>
                      <label>Slug</label>
                      <Field
                        name="slug"
                        className="ptype-input"
                        placeholder="Auto generated from name"
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                          const next = slugify(e.target.value);
                          if (!next) {
                            setSlugEdited(false);
                            setFieldValue('slug', slugify(values.name));
                            return;
                          }
                          setSlugEdited(true);
                          setFieldValue('slug', next);
                        }}
                      />
                      <p className="ptype-hint">Auto generated from the name</p>
                      {touched.slug && errors.slug && <p className="ptype-error">{String(errors.slug)}</p>}
                    </div>

                    <div>
                      <label>Brand Logo</label>
                      <div className="ptype-image-row">
                        <span className="ptype-image-preview">
                          {values.logo ? <img src={values.logo} alt="" /> : 'Logo'}
                        </span>
                        <div className="ptype-image-actions">
                          <label className="ptype-btn ghost ptype-file-btn">
                            {uploading ? 'Uploading...' : values.logo ? 'Replace logo' : 'Choose logo'}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                              hidden
                              disabled={uploading}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                const extOk = /\.(jpe?g|png|webp)$/i.test(file.name);
                                if (!LOGO_TYPES.includes(file.type) || !extOk) {
                                  toast.error('Logo must be JPG, PNG, or WebP');
                                  return;
                                }
                                if (file.size > 5 * 1024 * 1024) {
                                  toast.error('Logo must be under 5MB');
                                  return;
                                }
                                setUploading(true);
                                try {
                                  const formData = new FormData();
                                  formData.append('image', file);
                                  const { data } = await catalogServices.http.post('/panel/upload/brand-logo', formData, {
                                    headers: { 'Content-Type': 'multipart/form-data' },
                                  });
                                  const url = data?.data?.url || data?.url;
                                  if (!url) throw new Error('Upload failed');
                                  setFieldValue('logo', url);
                                  toast.success('Logo uploaded');
                                } catch (err: any) {
                                  toast.error(err.response?.data?.message || 'Logo upload failed');
                                } finally {
                                  setUploading(false);
                                }
                              }}
                            />
                          </label>
                          {values.logo ? (
                            <button type="button" className="ptype-btn ghost" onClick={() => setFieldValue('logo', '')}>
                              Remove
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <p className="ptype-hint">Optional. JPG, PNG, or WebP</p>
                    </div>

                    <div>
                      <label>Description</label>
                      <Field as="textarea" name="description" rows={4} className="ptype-input" placeholder="Brand details" />
                    </div>

                    <div>
                      <label>Website URL</label>
                      <Field
                        name="website_url"
                        className="ptype-input"
                        placeholder="https://example.com"
                      />
                      <p className="ptype-hint">
                        <Globe size={12} /> Optional brand website
                      </p>
                      {touched.website_url && errors.website_url && (
                        <p className="ptype-error">{String(errors.website_url)}</p>
                      )}
                    </div>

                    <div>
                      <label>Status *</label>
                      <Field as="select" name="is_active" className="ptype-input">
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </Field>
                      {touched.is_active && errors.is_active && <p className="ptype-error">{String(errors.is_active)}</p>}
                    </div>

                    <div className="ptype-oc-actions">
                      <button type="button" className="ptype-btn ghost" onClick={closeForm}>Cancel</button>
                      <button type="submit" className="ptype-btn primary" disabled={isSubmitting || uploading}>
                        {isSubmitting ? (
                          <>
                            <span className="ptype-spinner" /> Saving...
                          </>
                        ) : (
                          <>
                            <Save size={15} /> {editing ? 'Update' : 'Save'}
                          </>
                        )}
                      </button>
                    </div>
                  </Form>
                )}
              </Formik>
            </aside>
          </div>,
          document.body,
        )}
    </div>
  );
}
