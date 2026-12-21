import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Tags,
  Pencil,
  Trash2,
  X,
  Hash,
  FileText,
  Link2,
  BadgeCheck,
  Save,
} from 'lucide-react';
import { productTypeServices } from '../../../../redux/productType/productType.services';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import { Loader } from '../../../../components/ui/Loader';
import StatusFilter, { matchesStatus } from '../../../../components/panel/StatusFilter';
import TablePagination from '../../../../components/panel/TablePagination';
import PageHeader from '../../../../components/panel/PageHeader';
import { useClientPagination } from '../../../../hooks/useClientPagination';
import type { DatePeriod } from '../../../../utils/datePeriod';
import './productTypes.scss';

const schema = Yup.object({
  name: Yup.string().required('Name is required'),
  slug: Yup.string().test('generated-slug', 'Enter a name to generate the slug', function (value) {
    return Boolean(slugify(String(value || this.parent?.name || '')));
  }),
  description: Yup.string(),
  is_active: Yup.boolean(),
});

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const TYPE_COLORS = ['#ea580c', '#2563eb', '#091f44', '#7c3aed', '#db2777', '#0284c7', '#b45309'];

function typeColor(name: string) {
  const code = Array.from(name || 'T').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return TYPE_COLORS[code % TYPE_COLORS.length];
}

export default function ProductTypesPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'product_type', 'create');
  const canEdit = hasRight(rights, user, 'product_type', 'edit');
  const canDelete = hasRight(rights, user, 'product_type', 'delete');

  const [items, setItems] = useState<any[]>([]);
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
      const { data } = await productTypeServices.http.get('/panel/product-types');
      setItems(data.items || []);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load product types');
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
      String(item.description || '').toLowerCase().includes(term)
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
    if (!confirm(`Delete "${item.name}"?`)) return;
    try {
      await productTypeServices.http.delete(`/panel/product-types/${item.id}`);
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
          title="Product Type"
          icon={<Tags size={16} strokeWidth={1.75} />}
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
          primaryActionLabel="Add Type"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="ptype-loading">
            <Loader size="lg" label="Loading product types…" />
          </div>
        ) : (
          <div className="panel-table-shell">
          <div className="ptype-table-wrap">
            <table className="ptype-table">
              <thead>
                <tr>
                  <th><span className="th-cell"><Hash size={14} className="th-hash" /> S.No</span></th>
                  <th><span className="th-cell"><Tags size={14} className="th-type" /> Product Type</span></th>
                  <th><span className="th-cell"><FileText size={14} className="th-desc" /> Description</span></th>
                  <th><span className="th-cell"><BadgeCheck size={14} className="th-status" /> Status</span></th>
                  <th><span className="th-cell"><Pencil size={14} className="th-edit" /> Edit</span></th>
                  <th><span className="th-cell"><Trash2 size={14} className="th-delete" /> Delete</span></th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="ptype-empty">No product types found.</td>
                  </tr>
                ) : (
                  pageRows.map((item, index) => (
                    <tr key={item.id} className="ptype-row" style={{ animationDelay: `${index * 40}ms` }}>
                      <td>{(page - 1) * pageSize + index + 1}</td>
                      <td>
                        <div className="ptype-name-cell">
                          <span className="ptype-avatar" style={{ background: typeColor(item.name) }}>
                            {(item.name || 'T').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <strong>{item.name}</strong>
                            <p className="ptype-slug"><Link2 size={12} /> {item.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="ptype-desc">{item.description || '—'}</td>
                      <td>
                        <span className={`ptype-badge ${item.is_active ? 'is-on' : 'is-off'}`}>
                          {item.is_active ? 'Active' : 'Inactive'}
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
                    <Tags size={18} />
                  </span>
                  <div>
                    <h2>{editing ? 'Edit Product Type' : 'Add Product Type'}</h2>
                    <p>{editing ? 'Update type details' : 'Create a new product type'}</p>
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
                  description: editing?.description || '',
                  is_active: editing ? !!editing.is_active : true,
                }}
                validationSchema={schema}
                onSubmit={async (values, { setSubmitting }) => {
                  try {
                    const payload = { ...values, slug: slugify(values.slug || values.name) };
                    if (editing) await productTypeServices.http.put(`/panel/product-types/${editing.id}`, payload);
                    else await productTypeServices.http.post('/panel/product-types', payload);
                    toast.success(editing ? 'Product type updated' : 'Product type created');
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
                      <label>Name</label>
                      <Field
                        name="name"
                        className="ptype-input"
                        placeholder="e.g. Apparel"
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
                      <Field as="textarea" name="description" rows={4} className="ptype-input" placeholder="Short description" />
                    </div>

                    <label className="ptype-active">
                      <input
                        type="checkbox"
                        checked={!!values.is_active}
                        onChange={(e) => setFieldValue('is_active', e.target.checked)}
                      />
                      Active
                    </label>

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
