/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Ecommerce section details for online store orders
 * Edit Date: 2026-12-16
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, ShoppingBag, ShoppingCart } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { Loader } from '../../../components/ui/Loader';
import StatusFilter from '../../../components/panel/StatusFilter';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../channelDetails.scss';

const STOREFRONT_URL = String(import.meta.env.VITE_WEBSITE_URL || 'http://localhost:5174');

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function when(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function EcommerceDetailsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    apiClient
      .get('/panel/ecommerce/details')
      .then((res) => setData(res.data))
      .catch((err: any) => setError(err?.response?.data?.message || 'Failed to load ecommerce details'));
  }, []);

  if (error) return <div className="channel-error">{error}</div>;
  if (!data) {
    return (
      <div className="channel-status">
        <Loader />
        <p>Loading ecommerce details...</p>
      </div>
    );
  }

  const stats = data.stats || {};
  const recent = data.recent || [];
  const term = q.trim().toLowerCase();
  const visible = recent.filter((row: any) => {
    if (status && String(row.status || '').toLowerCase() !== status) return false;
    if (dateFrom || dateTo) {
      const d = row.created_at ? String(row.created_at).slice(0, 10) : '';
      if (dateFrom && (!d || d < dateFrom)) return false;
      if (dateTo && (!d || d > dateTo)) return false;
    }
    if (!term) return true;
    return [row.order_number, row.customer_name, row.payment_method, row.payment_status, row.status]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(term);
  });

  return (
    <div className="channel-page">
      <PageHeader
        title="Ecommerce Details"
        icon={<ShoppingBag size={16} strokeWidth={1.75} />}
        totalCount={Number(stats.orders || recent.length)}
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search orders"
        filterSlot={
          <StatusFilter
            value={status}
            onChange={setStatus}
            options={[
              { value: '', label: 'All status' },
              ...Array.from(new Set(recent.map((row: any) => String(row.status || '').toLowerCase()).filter(Boolean))).map((value) => ({
                value: String(value),
                label: String(value).replace(/_/g, ' '),
              })),
            ]}
          />
        }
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
        showPrimaryAction
        primaryActionLabel="Add Order"
        primaryActionHref="/panel/orders/new"
        extraActions={
          <>
            <Link to="/panel/ecommerce/orders" className="panel-page-header-btn">
              <ShoppingCart size={15} strokeWidth={1.75} /> Online orders
            </Link>
            <a className="panel-page-header-btn" href={STOREFRONT_URL} target="_blank" rel="noreferrer">
              <ExternalLink size={15} strokeWidth={1.75} /> Open storefront
            </a>
          </>
        }
      />

      <section className="channel-kpis">
        <article className="channel-kpi">
          <span>Online orders</span>
          <strong>{Number(stats.orders || 0)}</strong>
          <em>{Number(stats.today_orders || 0)} today</em>
        </article>
        <article className="channel-kpi">
          <span>Online revenue</span>
          <strong>{money(stats.revenue)}</strong>
          <em>{money(stats.today_revenue)} today</em>
        </article>
        <article className="channel-kpi">
          <span>Open orders</span>
          <strong>{Number(stats.open_orders || 0)}</strong>
          <em>{Number(stats.pending_payment || 0)} payment pending</em>
        </article>
        <article className="channel-kpi">
          <span>Customers</span>
          <strong>{Number(stats.customers || 0)}</strong>
          <em>{Number(stats.delivered || 0)} delivered</em>
        </article>
      </section>

      <section className="channel-grid">
        <article className="channel-card">
          <h2>Recent online orders</h2>
          {recent.length === 0 ? (
            <p className="channel-empty">No online orders yet. Orders placed on the storefront appear here.</p>
          ) : (
            <div className="channel-table-wrap">
              <table className="channel-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row: any) => (
                    <tr key={row.id || row.order_number}>
                      <td>{row.order_number || '—'}</td>
                      <td>{row.customer_name || '—'}</td>
                      <td>{row.payment_method || '—'} · {row.payment_status || '—'}</td>
                      <td>{money(row.total)}</td>
                      <td>{row.status || '—'}</td>
                      <td>{when(row.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="channel-card">
          <h2>Order status</h2>
          <div className="channel-breakdown">
            {(data.statuses || []).length === 0 && <p className="channel-empty">No online order status yet</p>}
            {(data.statuses || []).map((row: any) => (
              <div key={row.name}>
                <strong>{row.name}</strong>
                <span>{row.value}</span>
              </div>
            ))}
          </div>
          <h2 style={{ marginTop: '1rem' }}>Payment methods</h2>
          <div className="channel-breakdown">
            {(data.payments || []).length === 0 && <p className="channel-empty">No online payments yet</p>}
            {(data.payments || []).map((row: any) => (
              <div key={row.name}>
                <strong>{row.name}</strong>
                <span>{row.value} · {money(row.amount)}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
