import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  FolderTree,
  Pencil,
  Trash2,
  X,
  Hash,
  FileText,
  Link2,
  BadgeCheck,
  Save,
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

const schema = Yup.object({
  product_type_id: Yup.string().required('Product type is required'),
  name: Yup.string().required('Category name is required'),
  slug: Yup.string().test('generated-slug', 'Enter a name to generate the slug', function (value) {
    return Boolean(slugify(String(value || this.parent?.name || '')));
  }),
  description: Yup.string(),
  image: Yup.string(),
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

function catColor(name: string) {
  const code = Array.from(name || 'C').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return COLORS[code % COLORS.length];
}

export default function CategoriesPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'category', 'create');
  const canEdit = hasRight(rights, user, 'category', 'edit');
  const canDelete = hasRight(rights, user, 'category', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [productTypes, setProductTypes] = useState<any[]>([]);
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
      const [{ data }, typesRes] = await Promise.all([
        catalogServices.http.get('/panel/categories'),
        catalogServices.http.get('/panel/product-types'),
      ]);
      setItems(data.categories || []);
      setProductTypes(typesRes.data.items || typesRes.data.productTypes || []);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load categories');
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
      String(item.product_type_name || '').toLowerCase().includes(term)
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
    if (!confirm(`Delete category "${item.name}"?`)) return;
    try {
      await catalogServices.http.delete(`/panel/categories/${item.id}`);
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
          title="Category"
          icon={<FolderTree size={16} strokeWidth={1.75} />}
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
          primaryActionLabel="Add Category"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="ptype-loading">
            <Loader size="lg" label="Loading categories…" />
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="ptype-table-wrap">
            <table className="ptype-table">
              <thead>
                <tr>
                  <th><span className="th-cell"><Hash size={14} className="th-hash" /> S.No</span></th>
                  <th><span className="th-cell"><FolderTree size={14} className="th-type" /> Category</span></th>
                  <th><span className="th-cell"><FileText size={14} className="th-desc" /> Description</span></th>
                  <th><span className="th-cell"><BadgeCheck size={14} className="th-status" /> Products Count</span></th>
                  <th><span className="th-cell"><Pencil size={14} className="th-edit" /> Edit</span></th>
                  <th><span className="th-cell"><Trash2 size={14} className="th-delete" /> Delete</span></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="ptype-empty">No categories found.</td>
                  </tr>
                ) : (
                  pageRows.map((item, index) => (
                    <tr key={item.id} className="ptype-row" style={{ animationDelay: `${index * 40}ms` }}>
                      <td>{(page - 1) * pageSize + index + 1}</td>
                      <td>
                        <div className="ptype-name-cell">
                          <span className="ptype-avatar" style={{ background: catColor(item.name) }}>
                            {item.image ? <img src={item.image} alt="" /> : (item.name || 'C').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <strong>{item.name}</strong>
                            <p className="ptype-slug"><Link2 size={12} /> {item.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="ptype-desc">{item.description || '—'}</td>
                      <td>
                        <span className="ptype-badge is-on">{Number(item.product_count) || 0}</span>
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
                    <FolderTree size={18} />
                  </span>
                  <div>
                    <h2>{editing ? 'Edit Category' : 'Add Category'}</h2>
                    <p>{editing ? 'Update category details' : 'Create a new category'}</p>
                  </div>
                </div>
                <button type="button" className="ptype-oc-close" onClick={closeForm} aria-label="Close">
                  <X size={18} />
                </button>
              </div>

              <Formik
                enableReinitialize
                initialValues={{
                  product_type_id: String(editing?.product_type_id || editing?.productTypeID || ''),
                  name: editing?.name || '',
                  slug: editing?.slug || '',
                  description: editing?.description || '',
                  image: editing?.image || '',
                  is_active: editing ? (Number(editing.is_active) === 0 ? 'inactive' : 'active') : 'active',
                }}
                validationSchema={schema}
                onSubmit={async (values, { setSubmitting }) => {
                  try {
                    const payload = {
                      ...values,
                      slug: slugify(values.slug || values.name),
                      product_type_id: Number(values.product_type_id),
                      image: values.image || null,
                      is_active: values.is_active === 'inactive' ? 0 : 1,
                    };
                    if (editing) await catalogServices.http.put(`/panel/categories/${editing.id}`, payload);
                    else await catalogServices.http.post('/panel/categories', payload);
                    toast.success(editing ? 'Category updated' : 'Category created');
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
                      <label>Product Type *</label>
                      <Field as="select" name="product_type_id" className="ptype-input">
                        <option value="">Select Product Type</option>
                        {productTypes
                          .filter((type) => Number(type.is_active) !== 0 || String(type.id || type.productTypeID) === String(values.product_type_id))
                          .map((type) => (
                            <option key={type.id || type.productTypeID} value={type.id || type.productTypeID}>
                              {type.name}
                            </option>
                          ))}
                      </Field>
                      {touched.product_type_id && errors.product_type_id && (
                        <p className="ptype-error">{String(errors.product_type_id)}</p>
                      )}
                    </div>

                    <div>
                      <label>Category Name *</label>
                      <Field
                        name="name"
                        className="ptype-input"
                        placeholder="e.g. Men"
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
                      <label>Description</label>
                      <Field as="textarea" name="description" rows={4} className="ptype-input" placeholder="Men's clothing collection" />
                    </div>

                    <div>
                      <label>Category Image</label>
                      <div className="ptype-image-row">
                        <span className="ptype-image-preview">
                          {values.image ? <img src={values.image} alt="" /> : 'Image'}
                        </span>
                        <div className="ptype-image-actions">
                          <label className="ptype-btn ghost ptype-file-btn">
                            {uploading ? 'Uploading...' : values.image ? 'Replace image' : 'Choose image'}
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              disabled={uploading}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                if (!file.type.startsWith('image/')) {
                                  toast.error('Please choose an image file');
                                  return;
                                }
                                if (file.size > 5 * 1024 * 1024) {
                                  toast.error('Image must be under 5MB');
                                  return;
                                }
                                setUploading(true);
                                try {
                                  const formData = new FormData();
                                  formData.append('image', file);
                                  const { data } = await catalogServices.http.post('/panel/upload/product-image', formData, {
                                    headers: { 'Content-Type': 'multipart/form-data' },
                                  });
                                  const url = data?.data?.url || data?.url;
                                  if (!url) throw new Error('Upload failed');
                                  setFieldValue('image', url);
                                  toast.success('Image uploaded');
                                } catch (err: any) {
                                  toast.error(err.response?.data?.message || 'Image upload failed');
                                } finally {
                                  setUploading(false);
                                }
                              }}
                            />
                          </label>
                          {values.image ? (
                            <button type="button" className="ptype-btn ghost" onClick={() => setFieldValue('image', '')}>
                              Remove
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <p className="ptype-hint">Optional display image</p>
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
                      <button type="submit" className="ptype-btn primary" disabled={isSubmitting}>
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
