import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Building2,
  Pencil,
  Trash2,
  X,
  Hash,
  Phone,
  MapPin,
  BadgeCheck,
  Save,
  Hash as CodeIcon,
} from 'lucide-react';
import { branchesServices } from '../../../../redux/branches/branches.services';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import { phoneField, pincodeField } from '../../../../utils/fieldValidators';
import { Loader } from '../../../../components/ui/Loader';
import PincodeInput from '../../../../components/ui/PincodeInput';
import StatusFilter, { matchesStatus } from '../../../../components/panel/StatusFilter';
import PageHeader from '../../../../components/panel/PageHeader';
import '../_shared/LocationPages.scss';
import './branches.scss';

const schema = Yup.object({
  name: Yup.string().required('Branch name is required'),
  code: Yup.string().required('Code is required'),
  phone: phoneField(false),
  email: Yup.string().email('Invalid email'),
  address: Yup.string(),
  city: Yup.string(),
  state: Yup.string(),
  pincode: pincodeField(false),
  country: Yup.string(),
  is_active: Yup.boolean(),
});

const COLORS = ['#ea580c', '#2563eb', '#091f44', '#7c3aed', '#db2777', '#0284c7', '#b45309'];

function itemColor(name: string) {
  const code = Array.from(name || 'B').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return COLORS[code % COLORS.length];
}

function codeify(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export default function BranchesPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'branch', 'create');
  const canEdit = hasRight(rights, user, 'branch', 'edit');
  const canDelete = hasRight(rights, user, 'branch', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await branchesServices.http.get('/panel/branches');
      setItems(data.items || []);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load branches');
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
      String(item.code || '').toLowerCase().includes(term) ||
      String(item.city || '').toLowerCase().includes(term) ||
      String(item.phone || '').toLowerCase().includes(term)
    );
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const onDelete = async (item: any) => {
    if (!confirm(`Delete branch "${item.name}"?`)) return;
    try {
      await branchesServices.http.delete(`/panel/branches/${item.id}`);
      toast.success('Deleted');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className="loc-page branch-page">
      <div className="loc-panel">
        <PageHeader
          title="Branch"
          icon={<Building2 size={16} strokeWidth={1.75} />}
          totalCount={items.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Search name, code, city"
          filterSlot={<StatusFilter value={status} onChange={setStatus} />}
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Branch"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="loc-loading"><Loader /><p>Loading branches...</p></div>
        ) : (
          <div className="loc-table-wrap">
            <table className="loc-table">
              <thead>
                <tr>
                  <th><span className="th-cell"><Hash size={14} className="th-hash" /> S.No</span></th>
                  <th><span className="th-cell"><Building2 size={14} className="th-type" /> Branch</span></th>
                  <th><span className="th-cell"><Phone size={14} className="th-desc" /> Contact</span></th>
                  <th><span className="th-cell"><MapPin size={14} className="th-desc" /> Location</span></th>
                  <th><span className="th-cell"><BadgeCheck size={14} className="th-status" /> Status</span></th>
                  <th><span className="th-cell"><Pencil size={14} className="th-edit" /> Edit</span></th>
                  <th><span className="th-cell"><Trash2 size={14} className="th-delete" /> Delete</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="loc-empty">No branches found.</td></tr>
                ) : (
                  filtered.map((item, index) => (
                    <tr key={item.id} className="loc-row">
                      <td>{index + 1}</td>
                      <td>
                        <div className="loc-name-cell">
                          <span className="loc-avatar" style={{ background: itemColor(item.name) }}>
                            {(item.name || 'B').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <strong>{item.name}</strong>
                            <p className="loc-slug"><CodeIcon size={12} /> {item.code} · {item.warehouse_count || 0} warehouses</p>
                          </div>
                        </div>
                      </td>
                      <td className="loc-desc">
                        <div>{item.phone || '—'}</div>
                        <div>{item.email || '—'}</div>
                      </td>
                      <td className="loc-desc">{[item.city, item.state].filter(Boolean).join(', ') || item.address || '—'}</td>
                      <td>
                        <span className={`loc-badge ${item.is_active ? 'is-on' : 'is-off'}`}>
                          {item.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        {canEdit ? (
                          <button type="button" className="icon-action edit" onClick={() => openEdit(item)}><Pencil size={15} /></button>
                        ) : '—'}
                      </td>
                      <td>
                        {canDelete ? (
                          <button type="button" className="icon-action delete" onClick={() => onDelete(item)}><Trash2 size={15} /></button>
                        ) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && createPortal(
        <div className={`loc-overlay branch-form ${formVisible ? 'is-open' : ''}`}>
          <div className="loc-backdrop" onClick={closeForm} />
          <aside className={`loc-offcanvas ${formVisible ? 'is-open' : ''}`}>
            <div className="loc-oc-head">
              <div className="loc-oc-title">
                <span className="loc-oc-icon"><Building2 size={18} /></span>
                <div>
                  <h2>{editing ? 'Edit Branch' : 'Add Branch'}</h2>
                  <p>Store / business location</p>
                </div>
              </div>
              <button type="button" className="loc-oc-close" onClick={closeForm}><X size={18} /></button>
            </div>
            <Formik
              enableReinitialize
              initialValues={{
                name: editing?.name || '',
                code: editing?.code || '',
                phone: editing?.phone || '',
                email: editing?.email || '',
                address: editing?.address || '',
                city: editing?.city || '',
                state: editing?.state || '',
                pincode: editing?.pincode || '',
                country: editing?.country || 'India',
                is_active: editing ? !!editing.is_active : true,
              }}
              validationSchema={schema}
              onSubmit={async (values, { setSubmitting }) => {
                try {
                  if (editing) await branchesServices.http.put(`/panel/branches/${editing.id}`, values);
                  else await branchesServices.http.post('/panel/branches', values);
                  toast.success(editing ? 'Branch updated' : 'Branch created');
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
                <Form className="loc-oc-body">
                  <div>
                    <label>Name *</label>
                    <Field
                      name="name"
                      className="loc-input"
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setFieldValue('name', e.target.value);
                        if (!editing) setFieldValue('code', codeify(e.target.value));
                      }}
                    />
                    {touched.name && errors.name && <p className="loc-error">{String(errors.name)}</p>}
                  </div>
                  <div>
                    <label>Code *</label>
                    <Field name="code" className="loc-input" />
                    {touched.code && errors.code && <p className="loc-error">{String(errors.code)}</p>}
                  </div>
                  <div className="loc-form-grid">
                    <div>
                      <label>Phone</label>
                      <Field name="phone" className="loc-input" inputMode="numeric" maxLength={10} placeholder="10-digit mobile" />
                      {touched.phone && errors.phone && <p className="loc-error">{String(errors.phone)}</p>}
                    </div>
                    <div>
                      <label>Email</label>
                      <Field name="email" className="loc-input" />
                      {touched.email && errors.email && <p className="loc-error">{String(errors.email)}</p>}
                    </div>
                  </div>
                  <div>
                    <label>Address</label>
                    <Field as="textarea" name="address" rows={2} className="loc-input" />
                  </div>
                  <div className="loc-form-grid">
                    <div>
                      <label>Pincode</label>
                      <PincodeInput
                        className="loc-input"
                        value={values.pincode}
                        setFieldValue={setFieldValue}
                      />
                      {touched.pincode && errors.pincode && <p className="loc-error">{String(errors.pincode)}</p>}
                    </div>
                    <div>
                      <label>Country</label>
                      <Field
                        name="country"
                        className="loc-input is-readonly"
                        readOnly
                        tabIndex={-1}
                        placeholder="Auto from pincode"
                      />
                    </div>
                  </div>
                  <div className="loc-form-grid">
                    <div>
                      <label>City</label>
                      <Field
                        name="city"
                        className="loc-input is-readonly"
                        readOnly
                        tabIndex={-1}
                        placeholder="Auto from pincode"
                      />
                    </div>
                    <div>
                      <label>State</label>
                      <Field
                        name="state"
                        className="loc-input is-readonly"
                        readOnly
                        tabIndex={-1}
                        placeholder="Auto from pincode"
                      />
                    </div>
                  </div>
                  <label className="loc-active">
                    <input type="checkbox" checked={!!values.is_active} onChange={(e) => setFieldValue('is_active', e.target.checked)} />
                    Active
                  </label>
                  <div className="loc-oc-actions">
                    <button type="button" className="loc-btn ghost" onClick={closeForm}>Cancel</button>
                    <button type="submit" className="loc-btn primary" disabled={isSubmitting}>
                      <Save size={15} /> {isSubmitting ? 'Saving...' : editing ? 'Update' : 'Save'}
                    </button>
                  </div>
                </Form>
              )}
            </Formik>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
