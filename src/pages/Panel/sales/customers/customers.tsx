/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Panel Customers — list / add / edit / delete
 * Edit Date: 2026-11-14
 */

import { Formik, Form, Field } from 'formik';
import * as Yup from 'yup';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  Users,
  Pencil,
  Trash2,
  X,
  Hash,
  Phone,
  Mail,
  MapPin,
  BadgeCheck,
  Save,
  UserRound,
  IndianRupee,
  ShoppingBag,
} from 'lucide-react';
import { customerServices } from '../../../../redux/customer/customer.services';
import { RootState } from '../../../../redux/store';
import { hasRight } from '../../../../utils/access';
import { phoneField, pincodeField, gstinField, panField } from '../../../../utils/fieldValidators';
import { Loader } from '../../../../components/ui/Loader';
import PincodeInput from '../../../../components/ui/PincodeInput';
import StatusFilter, { matchesStatus } from '../../../../components/panel/StatusFilter';
import PageHeader from '../../../../components/panel/PageHeader';
import './customers.scss';

const schema = Yup.object({
  name: Yup.string().required('Customer name is required'),
  phone: phoneField(true),
  whatsapp: phoneField(false),
  email: Yup.string().email('Invalid email'),
  gender: Yup.string(),
  address: Yup.string().required('Address is required'),
  landmark: Yup.string(),
  city: Yup.string(),
  state: Yup.string(),
  pincode: pincodeField(false),
  gstin: gstinField(false),
  pan: panField(false),
  date_of_birth: Yup.string(),
  notes: Yup.string().max(500, 'Notes must be under 500 characters'),
  is_active: Yup.boolean(),
  whatsapp_notify: Yup.boolean(),
  email_notify: Yup.boolean(),
  whatsapp_consent: Yup.boolean(),
  preferred_language: Yup.string().oneOf(['en', 'ta']),
});

const emptyCustomer = {
  name: '',
  phone: '',
  whatsapp: '',
  email: '',
  gender: '',
  address: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  gstin: '',
  pan: '',
  date_of_birth: '',
  notes: '',
  customerGroupID: '',
  is_active: true,
  whatsapp_notify: true,
  email_notify: true,
  whatsapp_consent: false,
  preferred_language: 'en',
};

const COLORS = ['#0369a1', '#091f44', '#7c3aed', '#db2777', '#ea580c', '#0284c7', '#b45309'];

function customerColor(name: string) {
  const code = Array.from(name || 'C').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return COLORS[code % COLORS.length];
}

function money(n: unknown) {
  const v = Number(n) || 0;
  return v.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function toDateInput(value: unknown) {
  if (!value) return '';
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function CustomersPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const canDelete = hasRight(rights, user, 'customer', 'delete');

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);

  useEffect(() => {
    const userId = editing?.id || editing?.userID;
    if (!formOpen || !userId) {
      setAddresses([]);
      return;
    }
    customerServices.http
      .get(`/panel/customer-addresses/customer/${userId}`)
      .then(({ data }) => setAddresses(data.addresses || []))
      .catch(() => setAddresses([]));
  }, [formOpen, editing]);

  const load = async () => {
    setLoading(true);
    try {
      const list = await customerServices.list();
      setItems(list);
      try {
        const { data } = await customerServices.http.get('/panel/customer-groups');
        setGroups(data.items || []);
      } catch {
        setGroups([]);
      }
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load customers');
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
      String(item.phone || '').toLowerCase().includes(term) ||
      String(item.whatsapp || '').toLowerCase().includes(term) ||
      String(item.email || '').toLowerCase().includes(term) ||
      String(item.city || '').toLowerCase().includes(term) ||
      String(item.address || '').toLowerCase().includes(term) ||
      String(item.gstin || '').toLowerCase().includes(term) ||
      String(item.pan || '').toLowerCase().includes(term) ||
      String(item.group_name || '').toLowerCase().includes(term)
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
    if (!confirm(`Delete customer "${item.name}"?`)) return;
    try {
      const data = await customerServices.remove(item.id || item.userID);
      toast.success(data.message || 'Deleted');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className="cst-page">
      <div className="cst-panel">
        <PageHeader
          title="Customer"
          icon={<Users size={16} strokeWidth={1.75} />}
          totalCount={items.length}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Search name, phone, email, city"
          filterSlot={<StatusFilter value={status} onChange={setStatus} />}
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Customer"
          onPrimaryAction={openCreate}
        />

        {loading ? (
          <div className="cst-loading">
            <Loader />
            <p>Loading customers...</p>
          </div>
        ) : (
          <div className="cst-table-wrap">
            <table className="cst-table">
              <thead>
                <tr>
                  <th>
                    <span className="th-cell">
                      <Hash size={14} /> S.No
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <UserRound size={14} /> Customer
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <Phone size={14} /> Contact
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <MapPin size={14} /> Location
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <Users size={14} /> Group
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <ShoppingBag size={14} /> Orders
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <IndianRupee size={14} /> Spent
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      Loyalty
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      Membership
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      Gift Cards
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <BadgeCheck size={14} /> Status
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <Pencil size={14} /> Edit
                    </span>
                  </th>
                  <th>
                    <span className="th-cell">
                      <Trash2 size={14} /> Delete
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="cst-empty">
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item, index) => (
                    <tr key={item.id || item.userID}>
                      <td>{index + 1}</td>
                      <td>
                        <div className="cst-name-cell">
                          <span
                            className="cst-avatar"
                            style={{ background: customerColor(item.name) }}
                          >
                            {(item.name || 'C').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <strong>{item.name}</strong>
                            <p className="cst-slug">{item.email || 'No email'}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="cst-contact">
                          <span>
                            <Phone size={12} /> {item.phone || '—'}
                          </span>
                          <span>
                            <Mail size={12} /> {item.email || '—'}
                          </span>
                        </div>
                      </td>
                      <td>
                        {[item.city, item.state].filter(Boolean).join(', ') || item.address || '—'}
                      </td>
                      <td>{item.group_name || 'Ungrouped'}</td>
                      <td>{Number(item.order_count) || 0}</td>
                      <td className="cst-money">₹{money(item.spent)}</td>
                      <td>{Number(item.loyalty_balance) || 0}</td>
                      <td>{item.membership_plan ? `${item.membership_plan} · ${item.membership_status || 'Active'}` : '—'}</td>
                      <td>{Number(item.gift_card_count) || 0} · ₹{money(item.gift_card_balance)}</td>
                      <td>
                        <span
                          className={`cst-badge ${
                            item.is_active === 0 || item.is_active === false ? 'is-off' : 'is-on'
                          }`}
                        >
                          {item.is_active === 0 || item.is_active === false ? 'Inactive' : 'Active'}
                        </span>
                      </td>
                      <td>
                        {canEdit ? (
                          <button
                            type="button"
                            className="icon-action edit"
                            title="Edit"
                            onClick={() => openEdit(item)}
                          >
                            <Pencil size={15} />
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {canDelete ? (
                          <button
                            type="button"
                            className="icon-action delete"
                            title="Delete"
                            onClick={() => onDelete(item)}
                          >
                            <Trash2 size={15} />
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen &&
        createPortal(
          <div className={`cst-overlay ${formVisible ? 'is-open' : ''}`}>
            <div className="cst-backdrop" onClick={closeForm} />
            <aside className={`cst-offcanvas ${formVisible ? 'is-open' : ''}`} role="dialog" aria-modal="true">
              <div className="cst-oc-head">
                <div className="cst-oc-title">
                  <span className="cst-oc-icon">
                    <Users size={18} />
                  </span>
                  <div>
                    <h2>{editing ? 'Edit Customer' : 'Add Customer'}</h2>
                    <p>{editing ? 'Update customer details' : 'Create a walk-in / retail customer'}</p>
                  </div>
                </div>
                <button type="button" className="cst-oc-close" onClick={closeForm} aria-label="Close">
                  <X size={18} />
                </button>
              </div>

              <Formik
                enableReinitialize
                initialValues={
                  editing
                    ? {
                        ...emptyCustomer,
                        ...editing,
                        gender: editing.gender || '',
                        whatsapp: editing.whatsapp || '',
                        landmark: editing.landmark || '',
                        gstin: editing.gstin || '',
                        pan: editing.pan || '',
                        date_of_birth: toDateInput(editing.date_of_birth),
                        notes: editing.notes || '',
                        customerGroupID: editing.customerGroupID ? String(editing.customerGroupID) : '',
                        is_active: editing.is_active !== 0 && editing.is_active !== false,
                        whatsapp_notify: editing.whatsapp_notify !== 0 && editing.whatsapp_notify !== false,
                        email_notify: editing.email_notify !== 0 && editing.email_notify !== false,
                        whatsapp_consent: editing.whatsapp_consent === 1 || editing.whatsapp_consent === true,
                        preferred_language: editing.preferred_language === 'ta' ? 'ta' : 'en',
                      }
                    : emptyCustomer
                }
                validationSchema={schema}
                onSubmit={async (values, { setSubmitting }) => {
                  try {
                    const payload = {
                      id: editing?.id || editing?.userID,
                      name: values.name,
                      phone: values.phone,
                      whatsapp: values.whatsapp || null,
                      email: values.email || null,
                      gender: values.gender || null,
                      address: values.address,
                      landmark: values.landmark || null,
                      city: values.city || null,
                      state: values.state || null,
                      pincode: values.pincode || null,
                      gstin: values.gstin || null,
                      pan: values.pan || null,
                      date_of_birth: values.date_of_birth || null,
                      notes: values.notes || null,
                      customerGroupID: values.customerGroupID ? Number(values.customerGroupID) : null,
                      is_active: !!values.is_active,
                      whatsapp_notify: !!values.whatsapp_notify,
                      email_notify: !!values.email_notify,
                      whatsapp_consent: !!values.whatsapp_consent,
                      preferred_language: values.preferred_language === 'ta' ? 'ta' : 'en',
                    };
                    await customerServices.save(payload);
                    toast.success(editing ? 'Customer updated' : 'Customer created');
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
                  <Form className="cst-oc-body">
                    <div className="cst-form-grid">
                      <label>
                        Customer name
                        <Field name="name" className="cst-input" placeholder="Full name" />
                        {touched.name && errors.name && (
                          <p className="cst-error">{String(errors.name)}</p>
                        )}
                      </label>
                      <label>
                        Gender
                        <Field as="select" name="gender" className="cst-input">
                          <option value="">Select</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                        </Field>
                      </label>
                      <label>
                        Phone
                        <Field name="phone" className="cst-input" placeholder="10-digit mobile" />
                        {touched.phone && errors.phone && (
                          <p className="cst-error">{String(errors.phone)}</p>
                        )}
                      </label>
                      <label>
                        WhatsApp
                        <Field name="whatsapp" className="cst-input" placeholder="Optional WhatsApp no." />
                        {touched.whatsapp && errors.whatsapp && (
                          <p className="cst-error">{String(errors.whatsapp)}</p>
                        )}
                      </label>
                      <label className="span-2">
                        Email (optional)
                        <Field name="email" className="cst-input" placeholder="email@example.com" />
                        {touched.email && errors.email && (
                          <p className="cst-error">{String(errors.email)}</p>
                        )}
                      </label>
                      <label className="cst-check">
                        <Field type="checkbox" name="whatsapp_notify" />
                        WhatsApp notifications
                      </label>
                      <label className="cst-check">
                        <Field type="checkbox" name="email_notify" />
                        Email notifications
                      </label>
                      <label className="cst-check span-2">
                        <Field type="checkbox" name="whatsapp_consent" />
                        WhatsApp consent
                      </label>
                      <label>
                        Preferred language
                        <Field as="select" name="preferred_language" className="cst-input">
                          <option value="en">English</option>
                          <option value="ta">Tamil</option>
                        </Field>
                      </label>
                      <label className="span-2">
                        Address
                        <Field name="address" className="cst-input" placeholder="Street / area" />
                        {touched.address && errors.address && (
                          <p className="cst-error">{String(errors.address)}</p>
                        )}
                      </label>
                      <label className="span-2">
                        Landmark
                        <Field name="landmark" className="cst-input" placeholder="Near temple / shop / junction" />
                      </label>
                      <label>
                        Pincode
                        <PincodeInput
                          className="cst-input"
                          value={values.pincode}
                          setFieldValue={setFieldValue}
                        />
                        {touched.pincode && errors.pincode && (
                          <p className="cst-error">{String(errors.pincode)}</p>
                        )}
                      </label>
                      <label>
                        Date of birth
                        <Field type="date" name="date_of_birth" className="cst-input" />
                      </label>
                      <label>
                        City
                        <Field
                          name="city"
                          className="cst-input is-readonly"
                          readOnly
                          tabIndex={-1}
                          placeholder="Auto from pincode"
                        />
                      </label>
                      <label>
                        State
                        <Field
                          name="state"
                          className="cst-input is-readonly"
                          readOnly
                          tabIndex={-1}
                          placeholder="Auto from pincode"
                        />
                      </label>
                      <label>
                        GSTIN
                        <Field name="gstin" className="cst-input" maxLength={15} placeholder="22AAAAA0000A1Z5" />
                        {touched.gstin && errors.gstin && (
                          <p className="cst-error">{String(errors.gstin)}</p>
                        )}
                      </label>
                      <label>
                        PAN
                        <Field name="pan" className="cst-input" maxLength={10} placeholder="ABCDE1234F" />
                        {touched.pan && errors.pan && (
                          <p className="cst-error">{String(errors.pan)}</p>
                        )}
                      </label>
                      <label>
                        Customer group
                        <Field as="select" name="customerGroupID" className="cst-input">
                          <option value="">No group</option>
                          {groups.filter((group) => group.status === 'active' || String(group.id) === String(values.customerGroupID)).map((group) => (
                            <option key={group.id} value={group.id}>
                              {group.name} · {group.discount_percent}% · ₹{Number(group.credit_limit || 0).toLocaleString('en-IN')}
                            </option>
                          ))}
                        </Field>
                      </label>
                      {editing && (
                        <div className="span-2">
                          <p>Loyalty balance: {Number(editing.loyalty_balance) || 0} points</p>
                          <p>Membership: {editing.membership_plan ? `${editing.membership_plan} · ${editing.membership_status || 'Active'}` : 'None'}</p>
                          <p>Gift cards: {Number(editing.gift_card_count) || 0} · balance ₹{money(editing.gift_card_balance)}</p>
                          <p>Feedback: {Number(editing.feedback_count) || 0} · average {Number(editing.feedback_rating || 0).toFixed(2)}</p>
                          <p>Outstanding: {Number(editing.outstanding_count) || 0} · due ₹{money(editing.outstanding_balance)}</p>
                          <Link to={`/panel/crm/membership?user_id=${editing.id || editing.userID}`}>Manage membership</Link>
                          <Link to={`/panel/crm/gift-cards?user_id=${editing.id || editing.userID}`}>Manage gift cards</Link>
                          <Link to={`/panel/crm/feedback?user_id=${editing.id || editing.userID}`}>View feedback</Link>
                          <Link to={`/panel/crm/outstanding?user_id=${editing.id || editing.userID}`}>View outstanding</Link>
                          <p>Saved addresses</p>
                          {addresses.length === 0 && <p>No saved addresses yet</p>}
                          {addresses.map((row) => (
                            <p key={row.id}>{row.address_no} · {row.title} · {row.full_address}</p>
                          ))}
                          <Link to={`/panel/crm/addresses?user_id=${editing.id || editing.userID}`}>Manage addresses</Link>
                        </div>
                      )}
                      <label className="span-2">
                        Notes
                        <Field
                          as="textarea"
                          name="notes"
                          rows={3}
                          className="cst-input"
                          placeholder="Preferences, delivery notes, etc."
                        />
                        {touched.notes && errors.notes && (
                          <p className="cst-error">{String(errors.notes)}</p>
                        )}
                      </label>
                      <label className="cst-check">
                        <Field type="checkbox" name="is_active" />
                        Active customer
                      </label>
                    </div>

                    <div className="cst-oc-foot">
                      <button type="button" className="cst-btn-ghost" onClick={closeForm}>
                        Cancel
                      </button>
                      <button type="submit" className="cst-btn-primary" disabled={isSubmitting}>
                        <Save size={15} />
                        {isSubmitting ? 'Saving…' : editing ? 'Update' : 'Save'}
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
