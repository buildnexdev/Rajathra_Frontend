/**
 * Customer purchase history across POS, online and admin orders.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { History, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { Loader } from '../../../components/ui/Loader';
import PageHeader from '../../../components/panel/PageHeader';
import OrderDocumentPreview from '../sales/orders/OrderDocumentPreview';
import { downloadOrderPdf } from '../sales/orders/orderPdf';
import '../ops/ops.scss';
import './purchaseHistory.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function historyDate(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value || '';
  return `${pick('day')} ${pick('month')} ${pick('year')}, ${pick('hour')}:${pick('minute')} ${pick('dayPeriod').toUpperCase()}`;
}

export default function CustomerPurchaseHistoryPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [source, setSource] = useState('');
  const [detail, setDetail] = useState<any>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/customer-history');
      setRows(data.items || []);
      setSummary(data.summary || {});
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load purchase history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (source && row.order_source !== source) return false;
      if (!term) return true;
      return [row.order_number, row.customer_name, row.phone, row.order_source, row.order_status, row.payment_status, row.invoice_no]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [rows, q, source]);

  const openDetail = async (row: any, invoice = false) => {
    try {
      const { data } = await apiClient.get(`/panel/customer-history/${row.id}`);
      setDetail(data);
      setPreview(invoice);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open this order');
    }
  };

  const share = async (kind: string) => {
    if (!detail?.item?.id) return;
    setBusy(true);
    try {
      const { data } = await apiClient.post(`/panel/customer-history/${detail.item.id}/share`, { kind });
      toast.success(`WhatsApp: ${data.whatsapp || 'skipped'}. Email: ${data.email || 'skipped'}.`);
      const fresh = await apiClient.get(`/panel/customer-history/${detail.item.id}`);
      setDetail(fresh.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not share this update');
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    ['Orders', String(summary.orders || 0)],
    ['Amount', money(summary.amount)],
    ['Refunds', money(summary.refunds)],
    ['Total Orders', String(summary.total_orders || 0)],
    ['Total Purchase Amount', money(summary.total_purchase)],
    ['Total Refund Amount', money(summary.total_refund)],
    ['Net Purchase Amount', money(summary.net_purchase)],
    ['Pending Payments', money(summary.pending_payments)],
    ['Returned Orders', String(summary.returned_orders || 0)],
  ];

  return (
    <div className="ops-page history-page">
      <section className="ops-panel">
        <PageHeader
          title="Customer Purchase History"
          icon={<History size={16} strokeWidth={1.75} />}
          subtitle="Customer ID linked orders from POS, online and admin, including returns and refunds."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Order, customer or phone"
          filterSlot={
            <select
              className="panel-page-header-select"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              aria-label="Order source"
            >
              <option value="">All sources</option>
              <option value="POS">POS</option>
              <option value="Online">Online</option>
              <option value="Admin">Admin</option>
            </select>
          }
        />

        <div className="ops-summary history-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table history-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Source</th>
                  <th>Order Status</th>
                  <th>Payment Status</th>
                  <th>Payment Method</th>
                  <th>Subtotal</th>
                  <th>Discount</th>
                  <th>Tax</th>
                  <th>Shipping</th>
                  <th>Total</th>
                  <th>Refund</th>
                  <th>Net Paid</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={16} className="ops-empty">No purchase history yet</td></tr>}
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>{row.order_number}</td>
                    <td>{row.customer_name}{row.walk_in ? ' · Walk-in' : ''}</td>
                    <td>{row.phone || '—'}</td>
                    <td>{row.order_source}</td>
                    <td>{row.order_status}</td>
                    <td>{row.payment_status}</td>
                    <td>{row.payment_method}</td>
                    <td>{money(row.subtotal)}</td>
                    <td>{money(row.discount)}</td>
                    <td>{money(row.tax_amount)}</td>
                    <td>{money(row.shipping_fee)}</td>
                    <td>{money(row.total)}</td>
                    <td>{money(row.refund_amount)}</td>
                    <td>{money(row.net_paid)}</td>
                    <td>{historyDate(row.created_at)}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openDetail(row)}>View</button>
                      <button type="button" className="ops-link" onClick={() => openDetail(row, true)}>Invoice</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detail && !preview && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setDetail(null)}>
          <aside className="ops-drawer is-history" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{detail.item?.order_number}</h2>
              <button type="button" onClick={() => setDetail(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="history-totals">
                <div><span>Customer</span><strong>{detail.item?.customer_name}</strong></div>
                <div><span>Phone</span><strong>{detail.item?.phone || '—'}</strong></div>
                <div><span>Source</span><strong>{detail.item?.order_source}</strong></div>
                <div><span>Date</span><strong>{historyDate(detail.item?.created_at)}</strong></div>
                <div><span>Total</span><strong>{money(detail.item?.total)}</strong></div>
                <div><span>Refund</span><strong>{money(detail.item?.refund_amount)}</strong></div>
                <div><span>Net paid</span><strong>{money(detail.item?.net_paid)}</strong></div>
                <div><span>Invoice</span><strong>{detail.invoice?.invoice_no || '—'}</strong></div>
              </div>

              <h3>Order details</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Product</th><th>SKU</th><th>Size</th><th>Colour</th><th>Qty</th><th>Price</th><th>Discount</th></tr></thead>
                  <tbody>
                    {(detail.items || []).length === 0 && <tr><td colSpan={7} className="ops-empty">No items</td></tr>}
                    {(detail.items || []).map((row: any, index: number) => (
                      <tr key={`${row.sku}-${index}`}>
                        <td>{row.product_name}</td>
                        <td>{row.sku || '—'}</td>
                        <td>{row.size || '—'}</td>
                        <td>{row.color || '—'}</td>
                        <td>{row.quantity}</td>
                        <td>{money(row.price)}</td>
                        <td>{money(row.item_discount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>Refund history</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Document</th><th>Date</th><th>Reason</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {(detail.refunds || []).length === 0 && <tr><td colSpan={6} className="ops-empty">No refunds on this order</td></tr>}
                    {(detail.refunds || []).map((row: any, index: number) => (
                      <tr key={`${row.document_no}-${index}`}>
                        <td>{row.document_no}</td>
                        <td>{historyDate(row.refund_date)}</td>
                        <td>{row.reason || '—'}</td>
                        <td>{row.refund_method}</td>
                        <td>{money(row.refund_amount)}</td>
                        <td>{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>Loyalty transactions</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Document</th><th>Type</th><th>Order</th><th>Points</th><th>Balance</th><th>Status</th></tr></thead>
                  <tbody>
                    {(detail.loyalty || []).length === 0 && <tr><td colSpan={6} className="ops-empty">No loyalty transactions</td></tr>}
                    {(detail.loyalty || []).map((row: any) => (
                      <tr key={row.id}>
                        <td>{row.txn_no}</td>
                        <td>{row.txn_type}</td>
                        <td>{row.order_reference || '—'}</td>
                        <td>{row.points}</td>
                        <td>{row.balance}</td>
                        <td>{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>Membership transactions</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Document</th><th>Membership</th><th>Action</th><th>Fee</th><th>Payment</th><th>Valid until</th></tr></thead>
                  <tbody>
                    {(detail.memberships || []).length === 0 && <tr><td colSpan={6} className="ops-empty">No membership transactions</td></tr>}
                    {(detail.memberships || []).map((row: any) => (
                      <tr key={row.txn_no}>
                        <td>{row.txn_no}</td>
                        <td>{row.membership_no}</td>
                        <td>{row.action}</td>
                        <td>{money(row.fee)}</td>
                        <td>{row.payment_status}</td>
                        <td>{row.valid_until || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>Gift card transactions</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Document</th><th>Card</th><th>Action</th><th>Amount</th><th>Balance</th><th>Invoice</th></tr></thead>
                  <tbody>
                    {(detail.gift_cards || []).length === 0 && <tr><td colSpan={6} className="ops-empty">No gift card transactions</td></tr>}
                    {(detail.gift_cards || []).map((row: any) => (
                      <tr key={row.txn_no}>
                        <td>{row.txn_no}</td>
                        <td>{row.card_code}</td>
                        <td>{row.action}</td>
                        <td>{money(row.amount)}</td>
                        <td>{money(row.balance_after)}</td>
                        <td>{row.invoice_no || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>Outstanding collections</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Outstanding</th><th>Credit</th><th>Date</th><th>Method</th><th>Amount</th><th>Reference</th></tr></thead>
                  <tbody>
                    {(detail.outstanding_payments || []).length === 0 && <tr><td colSpan={6} className="ops-empty">No outstanding collections on this order</td></tr>}
                    {(detail.outstanding_payments || []).map((row: any) => (
                      <tr key={row.id}>
                        <td>{row.outstanding_no || '—'}</td>
                        <td>{row.credit_no || '—'}</td>
                        <td>{historyDate(row.payment_date)}</td>
                        <td>{String(row.payment_method || '').replace(/_/g, ' ')}</td>
                        <td>{money(row.amount)}</td>
                        <td>{row.reference_no || row.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>Customer analytics</h3>
              <div className="history-totals">
                <div><span>Orders</span><strong>{detail.analytics?.orders || 0}</strong></div>
                <div><span>Purchase frequency / month</span><strong>{detail.analytics?.purchase_frequency || 0}</strong></div>
                <div><span>Average order value</span><strong>{money(detail.analytics?.average_order_value)}</strong></div>
                <div><span>Lifetime spending</span><strong>{money(detail.analytics?.lifetime_spending)}</strong></div>
              </div>

              <h3>WhatsApp and email</h3>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Channel</th><th>Event</th><th>Status</th><th>Recipient</th></tr></thead>
                  <tbody>
                    {(detail.notifications || []).length === 0 && <tr><td colSpan={4} className="ops-empty">No notifications yet</td></tr>}
                    {(detail.notifications || []).map((row: any, index: number) => (
                      <tr key={`${row.channel}-${index}`}>
                        <td>{row.channel}</td>
                        <td>{row.event_key}</td>
                        <td>{row.status}</td>
                        <td>{row.recipient || row.skip_reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="ops-drawer-foot history-foot">
              <button type="button" className="ops-btn" onClick={() => setPreview(true)}>Print invoice</button>
              <button
                type="button"
                className="ops-btn"
                onClick={() => downloadOrderPdf('invoice', detail.order, detail.items || [], detail.company, detail.invoice)}
              >
                Download invoice
              </button>
              <button type="button" className="ops-btn" disabled={busy} onClick={() => share('invoice')}>Share invoice</button>
              <button type="button" className="ops-btn" disabled={busy} onClick={() => share('refund')}>Refund confirmation</button>
              <button type="button" className="ops-btn" disabled={busy} onClick={() => share('update')}>Order update</button>
              <button type="button" className="ops-btn" onClick={() => setDetail(null)}>Close</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {detail && preview && (
        <OrderDocumentPreview
          kind="invoice"
          order={detail.order}
          items={detail.items || []}
          invoice={detail.invoice}
          company={detail.company}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
