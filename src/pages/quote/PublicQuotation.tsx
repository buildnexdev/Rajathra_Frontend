import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import './publicQuotation.scss';

const API_URL = (import.meta as any).env.VITE_API_URL || '/api';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PublicQuotationPage() {
  const { token } = useParams();
  const [item, setItem] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/public/quotations/${token}`);
      setItem(data.item);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Quotation not found');
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const decide = async (decision: 'accepted' | 'rejected') => {
    setBusy(true);
    try {
      await axios.post(`${API_URL}/public/quotations/${token}/decision`, { decision });
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not save your decision');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="public-quote">
      <section>
        <p className="public-quote-brand">Rajathra</p>
        <h1>Quotation</h1>
        {error && <p className="public-quote-error">{error}</p>}
        {item && (
          <>
            <p>{item.quote_no} · {item.title}</p>
            <p>{item.customer_name}</p>
            <p>Valid until {item.valid_until || '—'} · Status {item.status}</p>
            <ul>
              {(item.lines || []).map((line: any, index: number) => (
                <li key={`${line.sku}-${index}`}>
                  {line.product_name} · {line.sku || '—'} · {line.size || '—'} / {line.color || '—'} · Qty {line.quantity}
                </li>
              ))}
            </ul>
            <strong>Grand total {money(item.grand_total)}</strong>
            <div className="public-quote-actions">
              <a href={`${API_URL}/public/quotations/${token}/pdf`}>Download PDF</a>
              {item.status === 'sent' && (
                <>
                  <button type="button" disabled={busy} onClick={() => decide('accepted')}>Accept</button>
                  <button type="button" disabled={busy} onClick={() => decide('rejected')}>Reject</button>
                </>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
