/**
 * Product reviews, customer complaints, replies and feedback settings.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { MessageSquare, Star, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import '../ops/ops.scss';
import './feedback.scss';

const emptyForm = {
  section: 'review',
  title: 'Product Quality Review',
  user_id: '',
  customer_name: '',
  order_reference: '',
  order_item_id: '',
  product_id: '',
  product_name: '',
  feedback_type: 'product',
  rating: '5',
  message: '',
  status: 'new',
  anonymous: false,
  admin_response: '',
};

function stars(value: unknown) {
  const rating = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`;
}

function feedbackDate(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function typeLabel(value: string) {
  if (value === 'service') return 'Service';
  if (value === 'delivery') return 'Delivery';
  if (value === 'store') return 'Store Experience';
  return 'Product';
}

function listingStatus(row: any) {
  if (row.status_key === 'under_review') return 'Reviewed';
  if (row.status_key === 'resolved') return 'Resolved';
  return 'New';
}

export default function CustomerFeedbackPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'customer', 'create');
  const canEdit = hasRight(rights, user, 'customer', 'edit');
  const [params] = useSearchParams();
  const customerFilter = params.get('user_id') || '';
  const [section, setSection] = useState<'review' | 'complaint'>('review');
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [settings, setSettings] = useState({ allow_anonymous: false, allow_edit: false, collect_after_delivery: true });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [view, setView] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/feedback', {
        params: {
          section,
          ...(customerFilter ? { user_id: customerFilter } : {}),
        },
      });
      setRows(data.items || []);
      setSummary(data.summary || {});
      if (data.settings) setSettings(data.settings);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load feedback');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [section, customerFilter]);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.feedback_no, row.customer_name, row.order_number, row.invoice_no, row.feedback_type, row.message, row.title, row.status]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }, [rows, q]);

  const cards = [
    ['Total Feedback', String(summary.total || 0)],
    ['Average Rating', Number(summary.average_rating || 0).toFixed(2)],
    ['5-Star Reviews', String(summary.five_star || 0)],
    ['Negative Reviews', String(summary.negative || 0)],
    ['Pending Reviews', String(summary.pending || 0)],
    ['Resolved Complaints', String(summary.resolved || 0)],
  ];

  const searchCustomers = async (term: string) => {
    setCustomerQuery(term);
    if (term.trim().length < 2) {
      setCustomerHits([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/customers', { params: { q: term.trim() } });
      setCustomerHits(data.customers || data.items || []);
    } catch {
      setCustomerHits([]);
    }
  };

  const openCreate = () => {
    setForm({
      ...emptyForm,
      section,
      title: section === 'review' ? 'Product Quality Review' : 'Shopping Experience',
      feedback_type: section === 'review' ? 'product' : 'service',
      user_id: customerFilter,
    });
    setCustomerQuery('');
    setCustomerHits([]);
    setFormOpen(true);
  };

  const save = async () => {
    const rating = Number(form.rating);
    if (rating < 1 || rating > 5) {
      toast.error('Rating must be between 1 and 5');
      return;
    }
    if (!form.message.trim()) {
      toast.error('Feedback message is required');
      return;
    }
    if (!form.anonymous && !form.user_id) {
      toast.error('Select an existing customer');
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/panel/feedback', {
        ...form,
        rating,
        anonymous: form.anonymous,
      });
      toast.success('Feedback saved');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save feedback');
    } finally {
      setBusy(false);
    }
  };

  const openView = async (row: any, replyMode = false) => {
    try {
      const { data } = await apiClient.get(`/panel/feedback/${row.id}`);
      setView(data);
      setReply(replyMode ? '' : '');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load feedback');
    }
  };

  const sendReply = async () => {
    if (!view?.item?.id) return;
    if (!reply.trim()) {
      toast.error('Admin response is required');
      return;
    }
    setBusy(true);
    try {
      await apiClient.post(`/panel/feedback/${view.item.id}/reply`, { reply });
      toast.success('Reply saved');
      setReply('');
      await openView(view.item);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save reply');
    } finally {
      setBusy(false);
    }
  };

  const saveStatus = async (status: string) => {
    if (!view?.item?.id) return;
    setBusy(true);
    try {
      await apiClient.put(`/panel/feedback/${view.item.id}`, { status });
      toast.success('Status updated');
      await openView(view.item);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update status');
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async () => {
    setBusy(true);
    try {
      const { data } = await apiClient.put('/panel/feedback/settings', settings);
      setSettings(data.settings || settings);
      toast.success('Feedback settings saved');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save settings');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ops-page feedback-page">
      <section className="ops-panel">
        <PageHeader
          title="Customer Feedback"
          icon={<MessageSquare size={16} strokeWidth={1.75} />}
          subtitle="Product reviews, service feedback and customer satisfaction."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Customer, order, rating or comment"
          extraActions={
            <Link to="/panel/customers" className="panel-page-header-btn">
              Customers
            </Link>
          }
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Feedback"
          onPrimaryAction={openCreate}
        />

        <div className="feedback-tabs">
          <button type="button" className={section === 'review' ? 'is-on' : ''} onClick={() => setSection('review')}>Product Reviews</button>
          <button type="button" className={section === 'complaint' ? 'is-on' : ''} onClick={() => setSection('complaint')}>Customer Complaints & Feedback</button>
        </div>

        <div className="ops-summary feedback-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {canEdit && (
          <div className="feedback-settings">
            <label><input type="checkbox" checked={settings.allow_anonymous} onChange={(e) => setSettings({ ...settings, allow_anonymous: e.target.checked })} /> Allow anonymous feedback</label>
            <label><input type="checkbox" checked={settings.allow_edit} onChange={(e) => setSettings({ ...settings, allow_edit: e.target.checked })} /> Allow customers to edit a review</label>
            <label><input type="checkbox" checked={settings.collect_after_delivery} onChange={(e) => setSettings({ ...settings, collect_after_delivery: e.target.checked })} /> Collect feedback after delivery</label>
            <button type="button" className="ops-btn" disabled={busy} onClick={saveSettings}>Save settings</button>
          </div>
        )}

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table feedback-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Customer</th>
                  <th>Order ID</th>
                  <th>Type</th>
                  <th>Rating</th>
                  <th>Feedback</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={9} className="ops-empty">No feedback yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.feedback_no}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.invoice_no || row.order_number || '—'}</td>
                    <td>{typeLabel(row.feedback_type)}</td>
                    <td><span className="feedback-stars" title={`${row.rating} / 5`}><Star size={12} /> {stars(row.rating)}</span></td>
                    <td className="feedback-comment">{row.message}</td>
                    <td>{feedbackDate(row.created_at)}</td>
                    <td><span className={`ops-status ${row.status_key === 'resolved' ? 'is-normal' : row.status_key === 'new' ? 'is-low' : ''}`}>{listingStatus(row)}</span></td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canEdit && <button type="button" className="ops-link" onClick={() => openView(row, true)}>Reply</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setFormOpen(false)}>
          <aside className="ops-drawer is-feedback" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Add Customer Feedback</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body feedback-form">
              <h3>Feedback details</h3>
              <label>Section
                <select
                  value={form.section}
                  onChange={(e) => setForm({
                    ...form,
                    section: e.target.value,
                    title: e.target.value === 'review' ? 'Product Quality Review' : 'Shopping Experience',
                    feedback_type: e.target.value === 'review' ? 'product' : 'service',
                  })}
                >
                  <option value="review">Product Reviews</option>
                  <option value="complaint">Customer Complaints & Feedback</option>
                </select>
              </label>
              <label>Feedback Title
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Product Quality Review / Shopping Experience" />
              </label>
              {settings.allow_anonymous && (
                <label className="feedback-check">
                  <input type="checkbox" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked, user_id: e.target.checked ? '' : form.user_id })} />
                  Anonymous feedback
                </label>
              )}
              {!form.anonymous && (
                <>
                  <label>Customer
                    <input value={customerQuery || form.customer_name} onChange={(e) => searchCustomers(e.target.value)} placeholder="Search and select existing customer" />
                  </label>
                  {form.customer_name && <p className="feedback-note">Selected {form.customer_name}</p>}
                  {customerHits.length > 0 && (
                    <div className="feedback-hits">
                      {customerHits.map((row) => (
                        <button type="button" key={row.id || row.userID} onClick={() => {
                          setForm((current) => ({ ...current, user_id: String(row.id || row.userID), customer_name: row.name || '' }));
                          setCustomerQuery(row.name || '');
                          setCustomerHits([]);
                        }}>
                          {row.name} · {row.phone || row.email || '—'}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              <label>Order / Invoice Reference
                <input value={form.order_reference} onChange={(e) => setForm({ ...form, order_reference: e.target.value })} placeholder="Order number or invoice number" />
              </label>
              <label>Order Item ID
                <input value={form.order_item_id} onChange={(e) => setForm({ ...form, order_item_id: e.target.value })} placeholder="Optional, for a product review" />
              </label>
              <label>Feedback Type
                <select value={form.feedback_type} onChange={(e) => setForm({ ...form, feedback_type: e.target.value })}>
                  <option value="product">Product</option>
                  <option value="service">Service</option>
                  <option value="delivery">Delivery</option>
                  <option value="store">Store Experience</option>
                </select>
              </label>
              <label>Rating
                <select value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })}>
                  {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}
                </select>
              </label>
              <label>Feedback Message
                <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Customer comments" />
              </label>
              <label>Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="new">New</option>
                  <option value="under_review">Under Review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>
              <label>Admin Response
                <textarea value={form.admin_response} onChange={(e) => setForm({ ...form, admin_response: e.target.value })} placeholder="Optional first reply" />
              </label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Feedback</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-feedback" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.item?.feedback_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body feedback-form">
              <p className="feedback-note">{view.item?.title}</p>
              <p><strong>{view.item?.customer_name}</strong> · {stars(view.item?.rating)} · {typeLabel(view.item?.feedback_type)}</p>
              <p>Order: {view.item?.invoice_no || view.item?.order_number || '—'}</p>
              {view.item?.product_name ? <p>Product: {view.item.product_name}</p> : null}
              <p>{view.item?.verified_purchase ? 'Verified purchase' : 'Purchase not verified'}</p>
              <p>{view.item?.message}</p>
              <p>Submitted {feedbackDate(view.item?.created_at)}</p>
              {canEdit && (
                <label>Status
                  <select value={view.item?.status_key || 'new'} onChange={(e) => saveStatus(e.target.value)}>
                    <option value="new">New</option>
                    <option value="under_review">Under Review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>
              )}
              <h3>Admin responses</h3>
              {(view.replies || []).length === 0 && <p className="feedback-note">No replies yet</p>}
              {(view.replies || []).map((item: any) => (
                <article key={item.id} className="feedback-reply">
                  <p>{item.reply}</p>
                  <small>{feedbackDate(item.created_at)}</small>
                </article>
              ))}
              {canEdit && (
                <label>Admin Response
                  <textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to this customer" />
                </label>
              )}
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
              {canEdit && <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={sendReply}>Save Reply</button>}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
