import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
  PackageSearch,
  Download,
  Printer,
  Package,
  MapPin,
  CreditCard,
  History,
  Receipt,
  IndianRupee,
  Eye,
  ArrowLeft,
  FileText,
  Truck,
} from 'lucide-react';
import PageHeader from '../../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../../utils/datePeriod';
import { orderPanelServices } from '../../../../redux/orderPanel/orderPanel.services';
import { RootState } from '../../../../redux/store';
import { Loader } from '../../../../components/ui/Loader';
import TablePagination from '../../../../components/panel/TablePagination';
import { useClientPagination } from '../../../../hooks/useClientPagination';
import {
  buildBillHtml,
  buildInvoiceHtml,
  downloadReceiptHtml,
  printReceiptHtml,
  type ReceiptPayload,
} from '../../../../utils/invoiceReceipt';
import './orderTracking.scss';
import '../../../../components/panel/statusFilter.scss';
import '../../../../components/panel/pageHeader.scss';

type DocKind = 'invoice' | 'bill';

const REFRESH_MS = 30000;

function money(value: unknown) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

function formatDate(value: unknown) {
  if (!value) return '—';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDay(value: unknown) {
  if (!value) return '—';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function labelize(s: string) {
  return String(s || '').replace(/_/g, ' ');
}

function statusClass(status: string) {
  const key = String(status || '').toLowerCase();
  if (['delivered', 'paid', 'confirmed', 'completed', 'refunded'].includes(key)) return 'is-ok';
  if (['shipped', 'processing', 'packed', 'refund_pending'].includes(key)) return 'is-info';
  if (['cancelled', 'failed', 'returned', 'return_requested'].includes(key)) return 'is-bad';
  return 'is-warn';
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoISO(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function sourceLabel(source: unknown) {
  const key = String(source || '').toLowerCase();
  if (key === 'online') return 'Website';
  if (key === 'pos') return 'POS';
  if (key === 'admin') return 'Admin';
  return labelize(key) || '—';
}

function docPayloadFromOrder(payload: {
  invoice: any;
  order: any;
  items: any[];
  payments: any[];
  companyName?: string | null;
  companyLocation?: string | null;
  autoPrint?: boolean;
}): ReceiptPayload {
  const { invoice, order, items, payments, companyName, companyLocation, autoPrint } = payload;
  const mode =
    (payments || [])
      .map((p) => String(p.method || '').toUpperCase())
      .filter(Boolean)
      .join(' + ') ||
    String(order?.payment_method || 'CASH').toUpperCase();
  const subtotal = Number(order?.subtotal || 0);
  const taxTotal = Number(order?.tax_amount || invoice?.tax || 0);
  const taxPercent = subtotal > 0 ? Number(((taxTotal / subtotal) * 100).toFixed(2)) : 0;

  const billAddress = [
    order?.shipping_address,
    order?.shipping_city,
    order?.shipping_state,
    order?.shipping_pincode,
  ]
    .filter(Boolean)
    .join(', ');
  const billName = order?.shipping_name || order?.customer_name || 'Customer';
  const billPhone = order?.shipping_phone || order?.customer_phone || '';
  const billLocation = order?.shipping_city || 'Local';
  return {
    company: {
      name: companyName || 'Rajathra',
      location: companyLocation || undefined,
    },
    invoiceNo: invoice?.invoice_no,
    orderNo: order?.order_number || 'NA',
    date: invoice?.created_at || order?.created_at || new Date(),
    dueDate: invoice?.created_at || order?.created_at || new Date(),
    terms: 'Due on Receipt',
    paymentMode: mode,
    billToName: billName,
    billToPhone: billPhone,
    billToLocation: billLocation,
    billToAddress: billAddress,
    shipToName: billName,
    shipToPhone: billPhone,
    shipToLocation: billLocation,
    shipToAddress: billAddress,
    items: (items || []).map((i) => ({
      product_name: i.product_name || 'Item',
      color: i.color || '',
      size: i.size || '',
      quantity: Number(i.quantity || 0),
      price: Number(i.price || 0),
      item_discount: Number(i.item_discount || 0),
      tax_percent: taxPercent,
    })),
    subtotal,
    taxTotal,
    taxPercent,
    discount: Number(order?.discount || 0) + Number(order?.coupon_discount || 0),
    charges: Number(order?.shipping_fee || 0),
    roundOff: Number(order?.round_off || 0),
    grandTotal: Number(order?.total || invoice?.total || 0),
    amountReceived: Number(order?.amount_received || invoice?.total || 0),
    changeAmount: Number(order?.change_amount || 0),
    payments,
    autoPrint,
  };
}

function buildDocHtml(kind: DocKind, payload: ReceiptPayload) {
  return kind === 'bill' ? buildBillHtml(payload) : buildInvoiceHtml(payload);
}

export default function OrderTrackingPage() {
  const { user } = useSelector((s: RootState) => s.auth);

  const [q, setQ] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [order, setOrder] = useState<any | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [invoice, setInvoice] = useState<any | null>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const orderId = Number(order?.orderID || order?.id || 0);
  const {
    rows: orderPageRows,
    page: orderPage,
    pageSize: orderPageSize,
    total: orderTotal,
    setPage: setOrderPage,
    setPageSize: setOrderPageSize,
  } = useClientPagination(orders, 15);
  const detailOpen = !!order;
  const detailOrderIdRef = useRef(0);
  detailOrderIdRef.current = orderId;

  const billNo = invoice?.invoice_no || order?.invoice_no || order?.order_number || '—';

  const loadOrders = useCallback(
    async (opts?: {
      q?: string;
      dateFrom?: string;
      dateTo?: string;
      source?: string;
      status?: string;
      silent?: boolean;
    }) => {
      const nextQ = opts?.q ?? q;
      const nextFrom = opts?.dateFrom ?? dateFrom;
      const nextTo = opts?.dateTo ?? dateTo;
      const nextSource = opts?.source ?? sourceFilter;
      const nextStatus = opts?.status ?? statusFilter;
      if (!opts?.silent) setListLoading(true);
      try {
        const { data } = await orderPanelServices.http.get('/panel/orders', {
          params: {
            q: nextQ.trim() || undefined,
            date_from: nextFrom || undefined,
            date_to: nextTo || undefined,
            order_source: nextSource || undefined,
            status: nextStatus || undefined,
            is_archived: '0',
          },
        });
        setOrders(data.orders || []);
        setLastSyncedAt(new Date());
      } catch (e: any) {
        setOrders([]);
        if (!opts?.silent) toast.error(e.response?.data?.message || 'Failed to load orders');
      } finally {
        setListLoading(false);
      }
    },
    [q, dateFrom, dateTo, sourceFilter, statusFilter]
  );

  const clearDetail = () => {
    setOrder(null);
    setItems([]);
    setHistory([]);
    setInvoice(null);
    setPayments([]);
  };

  const loadDetail = useCallback(async (id: number, silent = false) => {
    if (!id) return;
    if (!silent) setDetailLoading(true);
    try {
      const { data } = await orderPanelServices.http.get(`/panel/orders/${id}`);
      if (detailOrderIdRef.current && detailOrderIdRef.current !== id && silent) return;
      setOrder(data.order || null);
      setItems(data.items || []);
      setHistory(data.history || []);
      setInvoice(data.invoice || null);
      setPayments(data.payments || []);
      setLastSyncedAt(new Date());
      if (!data.order && !silent) toast.error('Order not found');
    } catch (e: any) {
      if (!silent) {
        clearDetail();
        toast.error(e.response?.data?.message || 'Order not found');
      }
    } finally {
      if (!silent) setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-refresh list (and open detail) so POS / website orders stay in sync
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (detailOrderIdRef.current) {
        loadDetail(detailOrderIdRef.current, true);
      }
      loadOrders({ silent: true });
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadOrders, loadDetail]);

  const openOrder = async (row: any) => {
    const id = Number(row?.orderID || row?.id || 0);
    if (!id) {
      toast.error('Order reference missing');
      return;
    }
    detailOrderIdRef.current = id;
    await loadDetail(id);
  };

  const trackSearch = async () => {
    const query = q.trim();
    if (query) {
      setDetailLoading(true);
      try {
        const { data } = await orderPanelServices.http.get('/panel/orders/track', {
          params: { q: query },
        });
        setOrder(data.order || null);
        setItems(data.items || []);
        setHistory(data.history || []);
        setInvoice(data.invoice || null);
        setPayments(data.payments || []);
        detailOrderIdRef.current = Number(data.order?.orderID || data.order?.id || 0);
        setLastSyncedAt(new Date());
        if (!data.order) toast.error('Order not found');
      } catch (e: any) {
        clearDetail();
        toast.error(e.response?.data?.message || 'Order not found');
      } finally {
        setDetailLoading(false);
      }
    } else {
      clearDetail();
    }
    await loadOrders({ q: query });
  };

  const applyDatePreset = async (preset: 'today' | '7' | '30' | 'all') => {
    let from = '';
    let to = '';
    if (preset === 'today') {
      from = todayISO();
      to = todayISO();
    } else if (preset === '7') {
      from = daysAgoISO(6);
      to = todayISO();
    } else if (preset === '30') {
      from = daysAgoISO(29);
      to = todayISO();
    }
    setDateFrom(from);
    setDateTo(to);
    clearDetail();
    await loadOrders({ dateFrom: from, dateTo: to });
  };

  const onDateFromChange = async (value: string) => {
    setDateFrom(value);
    clearDetail();
    await loadOrders({ dateFrom: value });
  };

  const onDateToChange = async (value: string) => {
    setDateTo(value);
    clearDetail();
    await loadOrders({ dateTo: value });
  };

  const onSourceFilter = async (value: string) => {
    setSourceFilter(value);
    clearDetail();
    await loadOrders({ source: value });
  };

  const onStatusFilter = async (value: string) => {
    setStatusFilter(value);
    clearDetail();
    await loadOrders({ status: value });
  };

  const companyLocation =
    [user?.city, user?.state].filter(Boolean).join(', ') || undefined;

  const makeDoc = (kind: DocKind, autoPrint = false) => {
    if (!order) return null;
    return buildDocHtml(
      kind,
      docPayloadFromOrder({
        invoice,
        order,
        items,
        payments,
        companyName: user?.companyName,
        companyLocation,
        autoPrint,
      })
    );
  };

  const fileBase = () =>
    String(invoice?.invoice_no || order?.order_number || `order-${orderId}`).replace(
      /[^\w.-]+/g,
      '_'
    );

  const onDownloadDoc = (kind: DocKind) => {
    const html = makeDoc(kind, false);
    if (!html) return;
    downloadReceiptHtml(html, `${fileBase()}-${kind}`);
    toast.success(kind === 'bill' ? 'Bill downloaded' : 'Invoice downloaded');
  };

  const onPreviewDoc = (kind: DocKind) => {
    const html = makeDoc(kind, false);
    if (!html) return;
    if (!printReceiptHtml(html, kind)) toast.error('Allow popups to preview');
  };

  const onPrintDoc = (kind: DocKind) => {
    const html = makeDoc(kind, true);
    if (!html) return;
    if (!printReceiptHtml(html, kind)) toast.error('Allow popups to print');
  };

  const shippingLine = [
    order?.shipping_address,
    order?.shipping_city,
    order?.shipping_state,
    order?.shipping_pincode,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="otk-page">
      <div className="otk-panel">
        <PageHeader
          title="Order Tracking"
          icon={<PackageSearch size={16} strokeWidth={1.75} />}
          subtitle={
            <>
              Monitoring only · POS &amp; website · Total: <strong>{orders.length}</strong>
              {lastSyncedAt ? (
                <>
                  {' '}
                  · Synced {lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </>
              ) : null}
            </>
          }
          searchValue={q}
          onSearchChange={setQ}
          onSearchSubmit={trackSearch}
          searchPlaceholder="Order / invoice / customer"
          filterSlot={
            <>
              <select
                className="panel-page-header-select"
                value={sourceFilter}
                onChange={(e) => onSourceFilter(e.target.value)}
                disabled={listLoading}
                aria-label="Source filter"
              >
                <option value="">All sources</option>
                <option value="pos">POS</option>
                <option value="online">Website</option>
                <option value="admin">Admin</option>
              </select>
              <select
                className="panel-page-header-select"
                value={statusFilter}
                onChange={(e) => onStatusFilter(e.target.value)}
                disabled={listLoading}
                aria-label="Status filter"
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing</option>
                <option value="packed">Packed</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
                <option value="returned">Returned</option>
                <option value="refunded">Refunded</option>
              </select>
            </>
          }
          showDatePeriod
          datePeriod={datePeriod}
          onDatePeriodChange={async (p, range) => {
            setDatePeriod(p);
            setDateFrom(range.from);
            setDateTo(range.to);
            clearDetail();
            await loadOrders({ dateFrom: range.from, dateTo: range.to });
          }}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={async (value) => {
            setDatePeriod('custom');
            setDateFrom(value);
            clearDetail();
            await loadOrders({ dateFrom: value });
          }}
          onDateToChange={async (value) => {
            setDatePeriod('custom');
            setDateTo(value);
            clearDetail();
            await loadOrders({ dateTo: value });
          }}
        />

        <div className="otk-presets" role="group" aria-label="Date presets">
          <button type="button" onClick={() => applyDatePreset('today')}>Today</button>
          <button type="button" onClick={() => applyDatePreset('7')}>Last 7 days</button>
          <button type="button" onClick={() => applyDatePreset('30')}>Last 30 days</button>
          <button type="button" onClick={() => applyDatePreset('all')}>All orders</button>
        </div>

        {detailOpen || detailLoading ? (
          <div className="otk-body">
            <button type="button" className="otk-btn otk-back" onClick={clearDetail}>
              <ArrowLeft size={15} /> Back to all orders
            </button>

            {detailLoading ? (
              <div className="otk-loading">
                <Loader />
                <p>Loading order details…</p>
              </div>
            ) : (
              <>
                <div className="otk-summary">
                  <div>
                    <span className="otk-kicker">Invoice / Order</span>
                    <h2>{billNo}</h2>
                    <p>
                      Order ID <strong>{orderId}</strong>
                      {' · '}
                      <strong>{order.order_number}</strong>
                      {' · '}
                      {sourceLabel(order.order_source)}
                      {' · '}
                      {formatDate(order.created_at)}
                    </p>
                  </div>
                  <div className="otk-summary-side">
                    <span className={`otk-badge ${statusClass(order.status)}`}>{labelize(order.status)}</span>
                    <span className={`otk-badge ${statusClass(order.fulfillment_status || order.status)}`}>
                      {labelize(order.fulfillment_status || order.status)}
                    </span>
                    <strong className="otk-total">{money(order.total || invoice?.total)}</strong>
                  </div>
                </div>

                <div className="otk-actions">
                  <button type="button" className="otk-btn" onClick={() => onDownloadDoc('invoice')}>
                    <Download size={15} /> Download Invoice
                  </button>
                  <button type="button" className="otk-btn" onClick={() => onDownloadDoc('bill')}>
                    <Download size={15} /> Download Bill
                  </button>
                  <button type="button" className="otk-btn" onClick={() => onPreviewDoc('invoice')}>
                    <Eye size={15} /> Preview Invoice
                  </button>
                  <button type="button" className="otk-btn" onClick={() => onPreviewDoc('bill')}>
                    <FileText size={15} /> Preview Bill
                  </button>
                  <button type="button" className="otk-btn" onClick={() => onPrintDoc('invoice')}>
                    <Printer size={15} /> Print Invoice
                  </button>
                  <button type="button" className="otk-btn" onClick={() => onPrintDoc('bill')}>
                    <Printer size={15} /> Print Bill
                  </button>
                </div>

                <div className="otk-grid">
                  <section className="otk-card">
                    <h3><Package size={16} /> Products</h3>
                    <div className="otk-table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Item</th>
                            <th>SKU</th>
                            <th>Size</th>
                            <th>Colour</th>
                            <th>Qty</th>
                            <th>Price</th>
                            <th>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.length === 0 ? (
                            <tr>
                              <td colSpan={7}>No items</td>
                            </tr>
                          ) : (
                            items.map((item, idx) => (
                              <tr key={item.orderItemID || item.id || idx}>
                                <td>
                                  <strong>{item.product_name}</strong>
                                </td>
                                <td>{item.sku || '—'}</td>
                                <td>{item.size || '—'}</td>
                                <td>{item.color || '—'}</td>
                                <td>{item.quantity}</td>
                                <td>{money(item.price)}</td>
                                <td>{money(Number(item.price || 0) * Number(item.quantity || 0))}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section className="otk-card">
                    <h3><IndianRupee size={16} /> Totals</h3>
                    <div className="otk-totals">
                      <div><span>Subtotal</span><strong>{money(order.subtotal)}</strong></div>
                      <div>
                        <span>Discount</span>
                        <strong>{money(Number(order.discount || 0) + Number(order.coupon_discount || 0))}</strong>
                      </div>
                      <div><span>GST</span><strong>{money(order.tax_amount || invoice?.tax)}</strong></div>
                      <div><span>Shipping fee</span><strong>{money(order.shipping_fee)}</strong></div>
                      <div><span>Round off</span><strong>{money(order.round_off)}</strong></div>
                      <div className="is-grand">
                        <span>Grand total</span>
                        <strong>{money(order.total || invoice?.total)}</strong>
                      </div>
                      <div><span>Received</span><strong>{money(order.amount_received)}</strong></div>
                    </div>
                  </section>

                  <section className="otk-card">
                    <h3><MapPin size={16} /> Customer</h3>
                    <div className="otk-totals">
                      <div>
                        <span>Name</span>
                        <strong>{order.shipping_name || order.customer_name || '—'}</strong>
                      </div>
                      <div>
                        <span>Phone</span>
                        <strong>{order.customer_phone || order.shipping_phone || '—'}</strong>
                      </div>
                      <div>
                        <span>WhatsApp</span>
                        <strong>{order.customer_whatsapp || order.shipping_phone || '—'}</strong>
                      </div>
                      <div>
                        <span>Email</span>
                        <strong>{order.customer_email || '—'}</strong>
                      </div>
                    </div>
                  </section>

                  <section className="otk-card">
                    <h3><CreditCard size={16} /> Payment</h3>
                    <div className="otk-totals">
                      <div>
                        <span>Method</span>
                        <strong>{String(order.payment_method || '—').toUpperCase()}</strong>
                      </div>
                      <div>
                        <span>Status</span>
                        <strong>
                          <span className={`otk-badge ${statusClass(order.payment_status)}`}>
                            {labelize(order.payment_status || '—')}
                          </span>
                        </strong>
                      </div>
                    </div>
                    {!payments.length ? (
                      <p className="otk-muted">No payment rows recorded</p>
                    ) : (
                      <ul className="otk-list">
                        {payments.map((p) => (
                          <li key={p.posPaymentID || p.id}>
                            <strong>{String(p.method || '').toUpperCase()}</strong>
                            <span>{money(p.amount)}</span>
                            <em>{p.reference_no || p.status || ''}</em>
                          </li>
                        ))}
                      </ul>
                    )}
                    {invoice && (
                      <p className="otk-inv">
                        <Receipt size={14} /> {invoice.invoice_no} · {invoice.status}
                      </p>
                    )}
                  </section>

                  <section className="otk-card">
                    <h3><Truck size={16} /> Shipping &amp; tracking</h3>
                    <div className="otk-totals">
                      <div>
                        <span>Order status</span>
                        <strong>
                          <span className={`otk-badge ${statusClass(order.status)}`}>
                            {labelize(order.status)}
                          </span>
                        </strong>
                      </div>
                      <div>
                        <span>Delivery / fulfillment</span>
                        <strong>
                          <span className={`otk-badge ${statusClass(order.fulfillment_status || '')}`}>
                            {labelize(order.fulfillment_status || '—')}
                          </span>
                        </strong>
                      </div>
                      <div>
                        <span>Address</span>
                        <strong>{shippingLine || '—'}</strong>
                      </div>
                      <div>
                        <span>Courier</span>
                        <strong>{order.courier || '—'}</strong>
                      </div>
                      <div>
                        <span>Tracking no.</span>
                        <strong>{order.tracking_number || '—'}</strong>
                      </div>
                      <div>
                        <span>Tracking URL</span>
                        <strong>
                          {order.tracking_url ? (
                            <a href={order.tracking_url} target="_blank" rel="noreferrer">
                              Open link
                            </a>
                          ) : (
                            '—'
                          )}
                        </strong>
                      </div>
                      <div>
                        <span>Expected delivery</span>
                        <strong>{formatDay(order.expected_delivery_date)}</strong>
                      </div>
                      <div>
                        <span>Shipped at</span>
                        <strong>{formatDate(order.shipped_at)}</strong>
                      </div>
                      <div>
                        <span>Delivered at</span>
                        <strong>{formatDate(order.delivered_at)}</strong>
                      </div>
                      <div>
                        <span>Order date</span>
                        <strong>{formatDate(order.created_at)}</strong>
                      </div>
                    </div>
                  </section>

                  <section className="otk-card span-2">
                    <h3><History size={16} /> Status history</h3>
                    {!history.length ? (
                      <p className="otk-muted">No history yet</p>
                    ) : (
                      <ul className="otk-timeline">
                        {history.map((h) => (
                          <li key={h.orderStatusHistoryID || h.id}>
                            <span className={`otk-badge ${statusClass(h.to_status)}`}>
                              {labelize(h.to_status)}
                            </span>
                            <div>
                              <strong>
                                {h.note ||
                                  `${labelize(h.from_status || '—')} → ${labelize(h.to_status)}`}
                              </strong>
                              <p className="otk-muted">
                                {formatDate(h.created_at)}
                                {h.created_by_name ? ` · ${h.created_by_name}` : ''}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </>
            )}
          </div>
        ) : listLoading ? (
          <div className="otk-loading">
            <Loader />
            <p>Loading orders…</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="otk-empty">
            <PackageSearch size={36} />
            <h3>No orders found</h3>
            <p>Orders from POS and the website appear here automatically for tracking.</p>
          </div>
        ) : (
          <div className="otk-list-wrap panel-table-shell">
            <div className="otk-table-wrap">
              <table className="otk-bills-table">
                <thead>
                  <tr>
                    <th>S.No</th>
                    <th>Order / Invoice</th>
                    <th>Source</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>View</th>
                  </tr>
                </thead>
                <tbody>
                  {orderPageRows.map((row, index) => (
                    <tr
                      key={row.orderID || row.id}
                      className="otk-bill-row"
                      onClick={() => openOrder(row)}
                    >
                      <td>{(orderPage - 1) * orderPageSize + index + 1}</td>
                      <td>
                        <strong>{row.order_number || `Order #${row.orderID || row.id}`}</strong>
                        <div className="otk-muted">
                          {row.invoice_no || (row.orderID || row.id ? `ID ${row.orderID || row.id}` : '—')}
                        </div>
                      </td>
                      <td>
                        <span className="otk-badge is-info">{sourceLabel(row.order_source)}</span>
                      </td>
                      <td>
                        {row.customer_name || row.shipping_name || '—'}
                        <div className="otk-muted">
                          {row.customer_phone || row.shipping_phone || row.customer_email || ''}
                        </div>
                      </td>
                      <td>{formatDay(row.created_at)}</td>
                      <td>
                        <span className={`otk-badge ${statusClass(row.status)}`}>
                          {labelize(row.status)}
                        </span>
                      </td>
                      <td>
                        <span className={`otk-badge ${statusClass(row.payment_status)}`}>
                          {labelize(row.payment_status || '—')}
                        </span>
                      </td>
                      <td>
                        <strong>{money(row.total)}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="otk-icon-btn"
                          title="View order"
                          onClick={(e) => {
                            e.stopPropagation();
                            openOrder(row);
                          }}
                        >
                          <Eye size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={orderPage}
              pageSize={orderPageSize}
              total={orderTotal}
              onPageChange={setOrderPage}
              onPageSizeChange={setOrderPageSize}
            />
          </div>
        )}
      </div>
    </div>
  );
}
