/**
 * POS Entry / Ecommerce Entry — finance views over existing sales (no Income Entry duplication).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  Store,
  Globe2,
  Eye,
  X,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import './finance.scss';

function money(v: unknown) {
  return `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function statusClass(s: string) {
  const v = String(s || '').toLowerCase();
  if (['paid', 'delivered', 'completed'].includes(v)) return 'is-ok';
  if (['pending', 'processing', 'partial', 'shipped'].includes(v)) return 'is-info';
  if (['unpaid', 'failed', 'cancelled', 'refunded'].includes(v)) return 'is-bad';
  return 'is-warn';
}

type Props = { channel: 'pos' | 'ecommerce' };

export default function SalesChannelEntriesPage({ channel }: Props) {
  const isPos = channel === 'pos';
  const listPath = isPos ? '/panel/accounts/pos-entries' : '/panel/accounts/ecommerce-entries';

  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [filterMeta, setFilterMeta] = useState<{ branches: any[]; payment_methods: string[] }>({
    branches: [],
    payment_methods: [],
  });
  const [loading, setLoading] = useState(true);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(items, 15);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [branchId, setBranchId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [orderStatus, setOrderStatus] = useState('');
  const [viewData, setViewData] = useState<any | null>(null);

  const load = async (overrides?: {
    q?: string;
    date_from?: string;
    date_to?: string;
    branch_id?: string;
    payment_method?: string;
    payment_status?: string;
    order_status?: string;
  }) => {
    setLoading(true);
    try {
      const method = overrides?.payment_method ?? paymentMethod;
      const { data } = await apiClient.get(listPath, {
        params: {
          q: (overrides?.q ?? q).trim() || undefined,
          date_from: (overrides?.date_from ?? dateFrom) || undefined,
          date_to: (overrides?.date_to ?? dateTo) || undefined,
          branch_id: (overrides?.branch_id ?? branchId) || undefined,
          payment_method: method || undefined,
          payment_status: (overrides?.payment_status ?? paymentStatus) || undefined,
          order_status: (overrides?.order_status ?? orderStatus) || undefined,
          gateway: !isPos ? method || undefined : undefined,
        },
      });
      setItems(data.items || []);
      setSummary(data.summary || {});
      setFilterMeta(data.filters || { branches: [], payment_methods: [] });
    } catch (e: any) {
      setItems([]);
      toast.error(e.response?.data?.message || `Failed to load ${channel} entries`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel]);

  const exportCsv = () => {
    const header = isPos
      ? ['S.No', 'Invoice', 'Date', 'Customer', 'Branch', 'Cashier', 'Subtotal', 'Discount', 'GST', 'Total', 'Payment Method', 'Payment Status']
      : ['S.No', 'Order ID', 'Invoice', 'Date', 'Customer', 'Subtotal', 'Discount', 'Shipping', 'GST', 'Total', 'Payment Method', 'Payment Status', 'Order Status'];
    const lines = items.map((r, i) =>
      (isPos
        ? [i + 1, r.invoice_no, r.transaction_date, r.customer, r.branch, r.cashier, r.subtotal, r.discount, r.gst, r.total_amount, r.payment_method, r.payment_status]
        : [i + 1, r.order_number, r.invoice_no, r.order_date, r.customer, r.subtotal, r.discount, r.shipping_charge, r.gst, r.total_amount, r.payment_method, r.payment_status, r.order_status]
      )
        .map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${channel}-finance-entries.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/accounts/sales/${row.id}`);
      setViewData(data);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Failed to load details');
    }
  };

  return (
    <div className="fn-page">
      <div className="fn-panel">
        <PageHeader
          title={isPos ? 'POS Entry' : 'Ecommerce Entry'}
          icon={isPos ? <Store size={16} strokeWidth={1.75} /> : <Globe2 size={16} strokeWidth={1.75} />}
          subtitle={
            isPos
              ? 'POS sales from invoices — linked to cash/bank books without Income Entry duplication'
              : 'Online orders — COD, gateway and refunds tracked once from source orders'
          }
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={() => load()}
          searchPlaceholder={isPos ? 'Invoice / customer…' : 'Order / customer / invoice…'}
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={(p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
            load({ date_from: range.from, date_to: range.to });
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          filterSlot={
            <>
              {isPos && (
                <select
                  className="panel-page-header-select"
                  value={branchId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBranchId(v);
                    load({ branch_id: v });
                  }}
                >
                  <option value="">All branches</option>
                  {(filterMeta.branches || []).map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              )}
              <select
                className="panel-page-header-select"
                value={paymentMethod}
                onChange={(e) => {
                  const v = e.target.value;
                  setPaymentMethod(v);
                  load({ payment_method: v });
                }}
              >
                <option value="">{isPos ? 'All payment methods' : 'All gateways / methods'}</option>
                {(filterMeta.payment_methods || []).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <select
                className="panel-page-header-select"
                value={paymentStatus}
                onChange={(e) => {
                  const v = e.target.value;
                  setPaymentStatus(v);
                  load({ payment_status: v });
                }}
              >
                <option value="">Payment status</option>
                {['paid', 'pending', 'partial', 'unpaid', 'refunded'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {!isPos && (
                <select
                  className="panel-page-header-select"
                  value={orderStatus}
                  onChange={(e) => {
                    const v = e.target.value;
                    setOrderStatus(v);
                    load({ order_status: v });
                  }}
                >
                  <option value="">Order status</option>
                  {['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              )}
            </>
          }
          showExport
          onExport={exportCsv}
          exportLabel="Export"
        />

        <div className="fn-dash">
          <div className="fn-dash-card tone-income"><span>Net sales</span><strong>{money(summary.net_sales)}</strong></div>
          <div className="fn-dash-card tone-pending"><span>Discounts</span><strong>{money(summary.discounts)}</strong></div>
          <div className="fn-dash-card tone-net"><span>GST</span><strong>{money(summary.gst)}</strong></div>
          <div className="fn-dash-card tone-expense"><span>Refunds</span><strong>{money(summary.refunds)}</strong></div>
          <div className="fn-dash-card tone-balance"><span>Daily</span><strong>{money(summary.daily_sales)}</strong></div>
          <div className="fn-dash-card tone-entries"><span>Weekly</span><strong>{money(summary.weekly_sales)}</strong></div>
          <div className="fn-dash-card tone-cat"><span>Monthly</span><strong>{money(summary.monthly_sales)}</strong></div>
          {!isPos && (
            <div className="fn-dash-card tone-pending"><span>COD outstanding</span><strong>{money(summary.cod_outstanding)}</strong></div>
          )}
        </div>

        {loading ? (
          <div className="fn-loading"><Loader /></div>
        ) : items.length === 0 ? (
          <div className="fn-empty">
            <div className="fn-empty-icon">{isPos ? <Store size={28} /> : <Globe2 size={28} />}</div>
            <h3>No {isPos ? 'POS' : 'ecommerce'} sales found</h3>
            <p>Sales appear here from existing POS checkout / online orders — not copied into Income Entry.</p>
          </div>
        ) : (
          <>
            <div className="panel-table-shell">
            <div className="fn-table-wrap fn-desktop-only">
              <table className="fn-table">
                <thead>
                  <tr>
                    <th>S.No</th>
                    {isPos ? <th>POS Invoice</th> : <><th>Order ID</th><th>Invoice</th></>}
                    <th>{isPos ? 'Transaction date' : 'Order date'}</th>
                    <th>Customer</th>
                    {isPos && <th>Branch</th>}
                    {isPos && <th>Cashier</th>}
                    <th>Subtotal</th>
                    <th>Discount</th>
                    {!isPos && <th>Shipping</th>}
                    <th>GST</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Pay status</th>
                    {!isPos && <th>Order status</th>}
                    {!isPos && <th>Delivery</th>}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, i) => (
                    <tr key={row.id}>
                      <td>{(page - 1) * pageSize + i + 1}</td>
                      {isPos ? (
                        <td className="mono">{row.invoice_no || '—'}</td>
                      ) : (
                        <>
                          <td className="mono">{row.order_number}</td>
                          <td className="mono">{row.invoice_no || '—'}</td>
                        </>
                      )}
                      <td>{row.transaction_date ? new Date(row.transaction_date).toLocaleString('en-IN') : '—'}</td>
                      <td>
                        <div>{row.customer}</div>
                        {row.customer_phone ? <div className="fn-muted">{row.customer_phone}</div> : null}
                      </td>
                      {isPos && <td>{row.branch}</td>}
                      {isPos && <td>{row.cashier}</td>}
                      <td>{money(row.subtotal)}</td>
                      <td>{money(row.discount)}</td>
                      {!isPos && <td>{money(row.shipping_charge)}</td>}
                      <td>{money(row.gst)}</td>
                      <td><strong>{money(row.total_amount)}</strong></td>
                      <td style={{ textTransform: 'capitalize' }}>{row.payment_method || '—'}</td>
                      <td><span className={`fn-badge ${statusClass(row.payment_status)}`}>{row.payment_status || '—'}</span></td>
                      {!isPos && (
                        <td><span className={`fn-badge ${statusClass(row.order_status)}`}>{row.order_status || '—'}</span></td>
                      )}
                      {!isPos && <td className="fn-muted">{row.delivery_status || '—'}</td>}
                      <td>
                        <div className="fn-actions">
                          <button type="button" className="act-view" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="fn-mobile-list">
              {pageRows.map((row, i) => (
                <article key={row.id} className="fn-mobile-card">
                  <div className="fn-mobile-card-head">
                    <div>
                      <strong>{isPos ? row.invoice_no || row.order_number : row.order_number}</strong>
                      <div className="fn-muted">{row.customer} · #{(page - 1) * pageSize + i + 1}</div>
                    </div>
                    <span className={`fn-badge ${statusClass(row.payment_status)}`}>{row.payment_status || '—'}</span>
                  </div>
                  <div className="fn-mobile-card-grid">
                    <div><span>Total</span><strong>{money(row.total_amount)}</strong></div>
                    <div><span>GST</span><strong>{money(row.gst)}</strong></div>
                    <div><span>Payment</span><strong style={{ textTransform: 'capitalize' }}>{row.payment_method || '—'}</strong></div>
                    {isPos ? (
                      <div><span>Branch</span><strong>{row.branch}</strong></div>
                    ) : (
                      <div><span>Order</span><strong>{row.order_status || '—'}</strong></div>
                    )}
                  </div>
                  <div className="fn-actions">
                    <button type="button" className="act-view" title="View" onClick={() => openView(row)}><Eye size={14} /></button>
                  </div>
                </article>
              ))}
            </div>
            {total > 0 && (
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            )}
            </div>
          </>
        )}
      </div>

      {viewData && createPortal(
        <div className="fn-overlay">
          <button type="button" className="fn-backdrop" aria-label="Close" onClick={() => setViewData(null)} />
          <aside className="fn-drawer">
            <button type="button" className="fn-close" onClick={() => setViewData(null)}><X size={16} /></button>
            <div className="fn-drawer-head">
              <h2>{viewData.item.invoice_no || viewData.item.order_number}</h2>
              <p>
                Source sale · not duplicated into Income Entry
                {viewData.item.return_count ? ` · ${viewData.item.return_count} return(s)` : ''}
              </p>
            </div>
            <div className="fn-form">
              <div className="fn-meta">
                <div><span>Customer</span><strong>{viewData.item.customer}</strong></div>
                <div><span>Total</span><strong>{money(viewData.item.total_amount)}</strong></div>
                <div><span>GST</span><strong>{money(viewData.item.gst)}</strong></div>
                <div><span>Discount</span><strong>{money(viewData.item.discount)}</strong></div>
                <div><span>Payment</span><strong>{viewData.item.payment_method} · {viewData.item.payment_status}</strong></div>
                {viewData.item.branch !== '—' && <div><span>Branch</span><strong>{viewData.item.branch}</strong></div>}
                {viewData.item.cashier !== '—' && <div><span>Cashier</span><strong>{viewData.item.cashier}</strong></div>}
                {viewData.item.delivery_status && <div><span>Delivery</span><strong>{viewData.item.delivery_status}</strong></div>}
                <div><span>Refund</span><strong>{money(viewData.item.refund_amount)} · {viewData.item.refund_status || '—'}</strong></div>
              </div>
              <h3>Line items</h3>
              <ul className="fn-items">
                {(viewData.lines || []).map((line: any) => (
                  <li key={line.id}>
                    {line.product_name} × {line.quantity} · {money(line.line_total || line.price * line.quantity)}
                  </li>
                ))}
              </ul>
              {(viewData.payments || []).length > 0 && (
                <>
                  <h3>Payments</h3>
                  <ul className="fn-items">
                    {viewData.payments.map((p: any) => (
                      <li key={p.id}>{p.method} · {money(p.amount)} · {p.status}</li>
                    ))}
                  </ul>
                </>
              )}
              {(viewData.finance_links || []).length > 0 && (
                <>
                  <h3>Linked ledger entries</h3>
                  <ul className="fn-audit">
                    {viewData.finance_links.map((f: any) => (
                      <li key={f.id}>
                        <strong>{f.category} · {money(f.amount)}</strong>
                        <span>{f.reference_no} · {f.description}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}

export function PosEntriesPage() {
  return <SalesChannelEntriesPage channel="pos" />;
}

export function EcommerceEntriesPage() {
  return <SalesChannelEntriesPage channel="ecommerce" />;
}
