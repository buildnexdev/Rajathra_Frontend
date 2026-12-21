import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import './publicFeedback.scss';

const API_URL = (import.meta as any).env.VITE_API_URL || '/api';

export default function PublicFeedbackPage() {
  const { token } = useParams();
  const [invite, setInvite] = useState<any>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    section: 'review',
    title: 'Product Quality Review',
    order_item_id: '',
    product_id: '',
    product_name: '',
    feedback_type: 'product',
    rating: '5',
    message: '',
  });

  const load = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/public/feedback/${token}`);
      setInvite(data);
      setError('');
      const first = (data.items || [])[0];
      if (first) {
        setForm((current) => ({
          ...current,
          order_item_id: String(first.id || ''),
          product_id: String(first.productID || first.product_id || ''),
          product_name: first.product_name || '',
        }));
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Feedback link not found');
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const rating = Number(form.rating);
    if (rating < 1 || rating > 5) {
      setError('Rating must be between 1 and 5');
      return;
    }
    setBusy(true);
    try {
      const { data } = await axios.post(`${API_URL}/public/feedback/${token}`, {
        ...form,
        rating,
      });
      setDone(data.message || 'Thank you for your feedback');
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not save feedback');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="public-feedback">
      <section>
        <p className="public-feedback-brand">Rajathra</p>
        <h1>Share your feedback</h1>
        {error && <p className="public-feedback-error">{error}</p>}
        {done && <p className="public-feedback-done">{done}</p>}
        {invite && !done && (
          <form onSubmit={submit}>
            <p>{invite.customer_name || 'Customer'} · Order {invite.order_number}</p>
            <label>Feedback section
              <select
                value={form.section}
                onChange={(e) => setForm({
                  ...form,
                  section: e.target.value,
                  title: e.target.value === 'review' ? 'Product Quality Review' : 'Shopping Experience',
                  feedback_type: e.target.value === 'review' ? 'product' : 'service',
                })}
              >
                <option value="review">Product Review</option>
                <option value="complaint">Complaint or suggestion</option>
              </select>
            </label>
            <label>Feedback Title
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            {form.section === 'review' && (
              <label>Product
                <select
                  value={form.order_item_id}
                  onChange={(e) => {
                    const item = (invite.items || []).find((row: any) => String(row.id) === e.target.value);
                    setForm({
                      ...form,
                      order_item_id: e.target.value,
                      product_id: String(item?.productID || item?.product_id || ''),
                      product_name: item?.product_name || '',
                    });
                  }}
                >
                  {(invite.items || []).map((item: any) => (
                    <option key={item.id} value={item.id}>{item.product_name} · {item.size} / {item.color}</option>
                  ))}
                </select>
              </label>
            )}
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
              <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
            </label>
            <button type="submit" disabled={busy}>Submit feedback</button>
          </form>
        )}
      </section>
    </div>
  );
}
