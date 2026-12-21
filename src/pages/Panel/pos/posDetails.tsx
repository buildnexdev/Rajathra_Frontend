/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: POS section details for counter billing
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import {
  CircleDollarSign,
  Download,
  Eye,
  Package,
  Receipt,
  X,
  ChevronLeft,
  ChevronRight,
  ReceiptText,
  IndianRupee,
  BadgeCheck,
  Ban,
  CalendarDays,
  Banknote,
  Smartphone,
  CreditCard,
  Clock3,
  Undo2,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { Loader } from '../../../components/ui/Loader';
import StatusFilter from '../../../components/panel/StatusFilter';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import { downloadOrderPdf } from '../sales/orders/orderPdf';
import '../channelDetails.scss';
import './posDetails.scss';

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function moneyExact(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function when(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function lineAmount(item: any) {
  const unit = Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0));
  return unit * Number(item.quantity || 0);
}

const PAGE_SIZE = 15;

export default function PosDetailsPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [drawer, setDrawer] = useState<{ mode: 'products' | 'order'; bill: any; detail: any } | null>(null);

  useEffect(() => {
    apiClient
      .get('/panel/pos/details')
      .then((res) => setData(res.data))
      .catch((err: any) => setError(err?.response?.data?.message || 'Failed to load POS details'));
  }, []);

  const loadBill = async (bill: any) => {
    const lookup = bill.billingID || bill.id || bill.invoice_no;
    const { data: detail } = await apiClient.get(`/panel/billings/${encodeURIComponent(String(lookup))}`);
    return detail;
  };

  const openDrawer = async (bill: any, mode: 'products' | 'order') => {
    const id = Number(bill.billingID || bill.id || 0);
    setBusyId(id || -1);
    try {
      const detail = await loadBill(bill);
      setDrawer({ mode, bill, detail });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load bill details');
    } finally {
      setBusyId(null);
    }
  };

  const bills = data?.recent || [];
  const term = q.trim().toLowerCase();
  const visible = useMemo(() => bills.filter((row: any) => {
    if (status && String(row.status || '').toLowerCase() !== status) return false;
    if (dateFrom || dateTo) {
      const d = row.created_at ? String(row.created_at).slice(0, 10) : '';
      if (dateFrom && (!d || d < dateFrom)) return false;
      if (dateTo && (!d || d > dateTo)) return false;
    }
    if (!term) return true;
    return [row.invoice_no, row.customer_name, row.payment_method, row.status, row.order_number, row.total, when(row.created_at)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(term);
  }), [bills, status, term, dateFrom, dateTo]);

  useEffect(() => {
    setPage(1);
  }, [q, status, dateFrom, dateTo]);

  const downloadBillDoc = async (bill: any, kind: 'invoice' | 'slip') => {
    const id = Number(bill.billingID || bill.id || 0);
    setBusyId(id || -1);
    try {
      const detail = await loadBill(bill);
      const order = {
        ...(detail.order || {}),
        customer_name: detail.invoice?.customer_name || bill.customer_name,
        paid_amount: detail.order?.paid_amount || detail.order?.amount_received || detail.totals?.amount_received || 0,
      };
      downloadOrderPdf(kind, order, detail.items || [], detail.company, detail.invoice || bill);
      toast.success(kind === 'invoice' ? 'Invoice PDF downloaded' : 'Order bill PDF downloaded');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Download failed');
    } finally {
      setBusyId(null);
    }
  };

  if (error) return <div className="channel-error">{error}</div>;
  if (!data) {
    return (
      <div className="channel-status">
        <Loader />
        <p>Loading POS details...</p>
      </div>
    );
  }

  const stats = data.stats || {};
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const from = visible.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(currentPage * PAGE_SIZE, visible.length);

  const exportExcel = () => {
    if (!visible.length) {
      toast.error('No bills to export');
      return;
    }
    const rows = visible.map((row: any) => ({
      Invoice: row.invoice_no || '',
      Customer: row.customer_name || 'Walk-in',
      Payment: row.payment_method || '',
      Total: Number(row.total || 0),
      Status: row.status || '',
      Date: when(row.created_at),
      Order: row.order_number || '',
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'POS Bills');
    XLSX.writeFile(book, 'pos-bills.xlsx');
    toast.success('Excel downloaded');
  };

  const kpis = [
    { label: 'Bills', value: String(Number(stats.bills || 0)), hint: `${Number(stats.today_bills || 0)} today`, icon: ReceiptText },
    { label: 'POS revenue', value: money(stats.revenue), hint: `${money(stats.today_revenue)} today`, icon: IndianRupee },
    { label: 'Paid bills', value: String(Number(stats.paid || 0)), hint: `${Number(stats.open_bills || 0)} still open`, icon: BadgeCheck },
    { label: 'Cancelled', value: String(Number(stats.cancelled || 0)), hint: 'Excluded from revenue', icon: Ban },
    { label: "Today's sales", value: money(stats.today_sales ?? stats.today_revenue), hint: `${Number(stats.today_bills || 0)} bills today`, icon: CalendarDays },
    { label: 'Cash collection', value: money(stats.cash_collection), hint: 'Paid cash tenders', icon: Banknote },
    { label: 'UPI collection', value: money(stats.upi_collection), hint: 'Paid UPI tenders', icon: Smartphone },
    { label: 'Card collection', value: money(stats.card_collection), hint: 'Paid card tenders', icon: CreditCard },
    { label: 'Pending amount', value: money(stats.pending_amount), hint: 'Credit and unpaid tenders', icon: Clock3 },
    { label: 'Refund amount', value: money(stats.refund_amount), hint: 'Returned or refunded sales', icon: Undo2 },
  ];

  const detailOrder = drawer?.detail?.order || {};
  const detailItems = drawer?.detail?.items || [];
  const detailInvoice = drawer?.detail?.invoice || drawer?.bill || {};

  return (
    <div className="channel-page pos-details-page">
      <PageHeader
        title="POS Details"
        icon={<CircleDollarSign size={16} strokeWidth={1.75} />}
        totalCount={Number(stats.bills || bills.length)}
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search invoice, customer, payment"
        filterSlot={
          <StatusFilter
            value={status}
            onChange={setStatus}
            options={[
              { value: '', label: 'All status' },
              ...Array.from(new Set(bills.map((row: any) => String(row.status || '').toLowerCase()).filter(Boolean))).map((value) => ({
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
        showExport
        exportHandlers={{ onExcel: exportExcel }}
        showPrimaryAction
        primaryActionLabel="Add Bill"
        primaryActionHref="/panel/billing"
        extraActions={
          <Link to="/panel/billing" className="panel-page-header-btn">
            <Receipt size={15} strokeWidth={1.75} /> Open POS Billing
          </Link>
        }
      />

      <section className="pos-kpi-row">
        {kpis.map((card, index) => {
          const Icon = card.icon;
          return (
            <article key={card.label} className={`pos-kpi-card tone-${index + 1}`}>
              <div className="pos-kpi-top">
                <span>{card.label}</span>
                <i><Icon size={16} /></i>
              </div>
              <strong>{card.value}</strong>
              <em>{card.hint}</em>
            </article>
          );
        })}
      </section>

      <section className="pos-details-grid">
        <article className="pos-bills-card">
          <div className="pos-bills-toolbar">
            <h2>POS bills</h2>
          </div>
          {bills.length === 0 ? (
            <p className="channel-empty">No POS bills yet. Create the first bill from POS Billing.</p>
          ) : visible.length === 0 ? (
            <p className="channel-empty">No POS bills match this search.</p>
          ) : (
            <>
            <div className="pos-bills-table-wrap">
              <table className="pos-bills-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Customer</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((row: any, index: number) => {
                    const id = Number(row.billingID || row.id || 0);
                    const busy = busyId === id;
                    return (
                      <tr key={row.id || row.invoice_no} style={{ animationDelay: `${Math.min(index, 12) * 0.04}s` }}>
                        <td data-label="Invoice">{row.invoice_no || '—'}</td>
                        <td data-label="Customer">{row.customer_name || 'Walk-in'}</td>
                        <td data-label="Payment">{row.payment_method || '—'}</td>
                        <td data-label="Total">{moneyExact(row.total)}</td>
                        <td data-label="Status"><span className={`pos-status-pill is-${String(row.status || 'unknown').toLowerCase()}`}>{row.status || '—'}</span></td>
                        <td data-label="Date">{when(row.created_at)}</td>
                        <td data-label="Actions" className="pos-actions-cell">
                          <div className="pos-bill-actions">
                            <button type="button" className="pos-bill-btn view-product" disabled={busy} onClick={() => openDrawer(row, 'products')}>
                              <Package size={12} /> View product
                            </button>
                            <button type="button" className="pos-bill-btn view-order" disabled={busy} onClick={() => openDrawer(row, 'order')}>
                              <Eye size={12} /> View order
                            </button>
                            <button type="button" className="pos-bill-btn download-invoice" disabled={busy} onClick={() => downloadBillDoc(row, 'invoice')}>
                              <Download size={12} /> Invoice
                            </button>
                            <button type="button" className="pos-bill-btn download-bill" disabled={busy} onClick={() => downloadBillDoc(row, 'slip')}>
                              <Download size={12} /> Order bill
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="pos-bills-pager">
              <p>Showing {from}–{to} of {visible.length} · 20 per page</p>
              <div>
                <button type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                  <ChevronLeft size={15} /> Prev
                </button>
                <span>Page {currentPage} / {totalPages}</span>
                <button type="button" disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>
                  Next <ChevronRight size={15} />
                </button>
              </div>
            </div>
            </>
          )}
        </article>
      </section>

      {drawer &&
        createPortal(
          <div className="pos-drawer-layer" role="dialog" aria-modal="true">
            <button type="button" className="pos-drawer-backdrop" aria-label="Close details" onClick={() => setDrawer(null)} />
            <aside className="pos-drawer">
              <div className="pos-drawer-head">
                <div>
                  <h2>{drawer.mode === 'products' ? 'Product details' : 'Order details'}</h2>
                  <p>{detailInvoice.invoice_no || drawer.bill.invoice_no} · {detailOrder.order_number || 'POS order'}</p>
                </div>
                <button type="button" className="pos-drawer-close" onClick={() => setDrawer(null)} aria-label="Close">
                  <X size={16} />
                </button>
              </div>

              {drawer.mode === 'order' && (
                <div className="pos-order-block">
                  <div className="pos-order-grid">
                    <div><span>Customer</span><strong>{detailOrder.shipping_name || detailInvoice.customer_name || 'Walk-in'}</strong></div>
                    <div><span>Phone</span><strong>{detailOrder.shipping_phone || '—'}</strong></div>
                    <div><span>Payment</span><strong>{detailOrder.payment_method || '—'} · {detailOrder.payment_status || detailInvoice.status || '—'}</strong></div>
                    <div><span>Status</span><strong>{detailOrder.status || detailInvoice.status || '—'}</strong></div>
                    <div><span>Subtotal</span><strong>{moneyExact(detailOrder.subtotal || detailInvoice.amount)}</strong></div>
                    <div><span>GST</span><strong>{moneyExact(detailOrder.tax_amount || detailInvoice.tax)}</strong></div>
                    <div><span>Discount</span><strong>{moneyExact(Number(detailOrder.discount || 0) + Number(detailOrder.coupon_discount || 0))}</strong></div>
                    <div><span>Grand total</span><strong>{moneyExact(detailOrder.total || detailInvoice.total)}</strong></div>
                  </div>
                  <p>{[detailOrder.shipping_address, detailOrder.shipping_city, detailOrder.shipping_state, detailOrder.shipping_pincode].filter(Boolean).join(', ') || 'Store pickup'}</p>
                </div>
              )}

              {detailItems.length === 0 ? (
                <p className="channel-empty">No products on this bill</p>
              ) : (
                detailItems.map((item: any) => (
                  <div key={item.orderItemID || item.id || `${item.product_name}-${item.size}-${item.color}`} className="pos-product-card">
                    <strong>{item.product_name || 'Item'}</strong>
                    <span>SKU {item.sku || item.stock_code || '—'} · {item.color || '—'} / {item.size || '—'}</span>
                    <span>Qty {item.quantity} · Rate {moneyExact(Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0)))}</span>
                    <span>Line total {moneyExact(lineAmount(item))}</span>
                  </div>
                ))
              )}
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}
