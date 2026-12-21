/**
 * Gift card issue, redeem, refund and remaining balance history.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Gift } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import '../ops/ops.scss';
import './giftCards.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function txnDate(value: unknown) {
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

export default function GiftCardTransactionsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  useEffect(() => {
    apiClient.get('/panel/gift-card-transactions')
      .then(({ data }) => {
        setRows(data.items || []);
        setSummary(data.summary || {});
      })
      .catch((err) => toast.error(err?.response?.data?.message || 'Could not load gift card transactions'))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => [row.txn_no, row.card_code, row.gift_card_no, row.action, row.invoice_no, row.purchaser_name, row.recipient_name].join(' ').toLowerCase().includes(term));
  }, [rows, q]);

  const cards = [
    ['Issued amount', money(summary.issued)],
    ['Redeemed amount', money(summary.redeemed)],
    ['Remaining balance', money(summary.balance)],
    ['Refunds', money(summary.refunds)],
  ];

  return (
    <div className="ops-page gift-card-page">
      <section className="ops-panel">
        <PageHeader
          title="Gift Card Transactions"
          icon={<Gift size={16} strokeWidth={1.75} />}
          subtitle="Issued amount, redeemed amount, remaining balance and refunds."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Card, invoice or action"
          extraActions={
            <Link to="/panel/crm/gift-cards" className="panel-page-header-btn">
              Gift Cards
            </Link>
          }
        />
        <div className="ops-summary gift-card-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>
        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table gift-card-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Card Code</th>
                  <th>Customer</th>
                  <th>Recipient</th>
                  <th>Action</th>
                  <th>Amount</th>
                  <th>Balance</th>
                  <th>Invoice</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={9} className="ops-empty">No gift card transactions yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.txn_no}</td>
                    <td>{row.card_code}</td>
                    <td>{row.purchaser_name || '—'}</td>
                    <td>{row.recipient_name || '—'}</td>
                    <td>{row.action}</td>
                    <td>{money(row.amount)}</td>
                    <td>{money(row.balance_after)}</td>
                    <td>{row.invoice_no || '—'}</td>
                    <td>{txnDate(row.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
