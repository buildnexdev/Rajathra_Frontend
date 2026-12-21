/**
 * Credit Sales Management: outstanding balances, collections and reminders.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { Wallet, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './creditSales.scss';

type Line = {
  product_id: number;
  variant_id: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  unit_price: number;
  discount: number;
  available_qty?: number;
};

const STATUSES = ['pending', 'partial', 'paid', 'overdue'];

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function addDays(base: string, days: number) {
  const date = new Date(`${base}T00:00:00`);
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function money2(value: number) {
  return Number(Number(value || 0).toFixed(2));
}

function calcTotals(lines: Line[], discount: number, taxPercent: number) {
  const subtotal = money2(lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unit_price), 0));
  const itemDiscount = money2(lines.reduce((sum, line) => sum + Number(line.discount || 0), 0));
  const overall = money2(Math.max(0, Number(discount) || 0));
  const taxable = money2(Math.max(0, subtotal - itemDiscount - overall));
  const taxAmount = money2(taxable * Number(taxPercent || 0) / 100);
  return { subtotal, itemDiscount, overall, taxAmount, grandTotal: money2(taxable + taxAmount) };
}

export default function CreditSalesPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const canOverrideDiscount = hasRight(rights, user, 'billing', 'edit');
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [view, setView] = useState<any>(null);
  const [payRow, setPayRow] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [nextNo, setNextNo] = useState('CS-0001');
  const [customer, setCustomer] = useState<any>(null);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);
  const [saleDate, setSaleDate] = useState(today());
  const [terms, setTerms] = useState(30);
  const [dueDate, setDueDate] = useState(addDays(today(), 30));
  const [productQuery, setProductQuery] = useState('');
  const [productHits, setProductHits] = useState<any[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState('0');
  const [groupPricing, setGroupPricing] = useState<any>(null);
  const [membershipBenefit, setMembershipBenefit] = useState<any>(null);
  const [discountOverride, setDiscountOverride] = useState(false);
  const [taxPercent, setTaxPercent] = useState('0');
  const [initialPayment, setInitialPayment] = useState('0');
  const [payMethod, setPayMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(today());
  const [payReference, setPayReference] = useState('');
  const [collectMethod, setCollectMethod] = useState('cash');

  const totals = calcTotals(lines, Number(discount), Number(taxPercent));
  const outstanding = money2(Math.max(0, totals.grandTotal - Number(initialPayment || 0)));

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/pos/credit');
      setRows(data.items || []);
      setSummary(data.summary || {});
      setNextNo(data.next_no || 'CS-0001');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load credit sales');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const term = customerQuery.trim();
    if (term.length < 2) {
      setCustomerHits([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await apiClient.get('/panel/pos/customers', { params: { q: term } });
        setCustomerHits(data.customers || data.items || []);
      } catch {
        setCustomerHits([]);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [customerQuery]);

  useEffect(() => {
    const term = productQuery.trim();
    if (term.length < 2) {
      setProductHits([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await apiClient.get('/panel/pos/credit/products', { params: { q: term } });
        setProductHits(data.items || []);
      } catch {
        setProductHits([]);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [productQuery]);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((row) => {
      if (status && row.status !== status) return false;
      if (!term) return true;
      return [row.credit_no, row.customer_name, row.customer_whatsapp, row.invoice_no, row.status]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [rows, q, status]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const resetForm = () => {
    setCustomer(null);
    setCustomerQuery('');
    setSaleDate(today());
    setTerms(30);
    setDueDate(addDays(today(), 30));
    setLines([]);
    setDiscount('0');
    setGroupPricing(null);
    setDiscountOverride(false);
    setTaxPercent('0');
    setInitialPayment('0');
    setPayMethod('cash');
    setNotes('');
    setProductQuery('');
  };

  const chooseCustomer = async (row: any) => {
    setCustomer(row);
    setCustomerQuery('');
    setCustomerHits([]);
    setDiscountOverride(false);
    try {
      const userId = row.id || row.userID;
      const { data } = await apiClient.get('/panel/customer-groups/pricing', { params: { user_id: userId } });
      setGroupPricing(data);
      try {
        const membership = await apiClient.get(`/panel/memberships/customer/${userId}`);
        setMembershipBenefit(membership.data.membership || null);
      } catch {
        setMembershipBenefit(null);
      }
      const days = Number(data.group?.payment_days ?? 30);
      setTerms(days);
      setDueDate(addDays(saleDate, days));
    } catch {
      setGroupPricing(null);
      setMembershipBenefit(null);
    }
  };

  useEffect(() => {
    if (discountOverride || (!groupPricing?.group && !membershipBenefit)) return;
    const base = money2(lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unit_price) - Number(line.discount || 0), 0));
    const groupExpected = groupPricing?.group ? base * Number(groupPricing.group.discount_percent || 0) / 100 : 0;
    const membershipExpected = membershipBenefit ? base * Number(membershipBenefit.discount_percent || 0) / 100 : 0;
    setDiscount(String(money2(groupExpected + membershipExpected)));
  }, [lines, groupPricing, membershipBenefit, discountOverride]);

  const addProduct = (row: any) => {
    setLines((current) => {
      const existing = current.find((line) => line.variant_id === Number(row.variant_id));
      if (existing) {
        return current.map((line) =>
          line.variant_id === Number(row.variant_id) ? { ...line, quantity: line.quantity + 1 } : line
        );
      }
      return [...current, {
        product_id: Number(row.product_id),
        variant_id: Number(row.variant_id),
        product_name: row.product_name,
        sku: row.sku || '',
        size: row.size || '',
        color: row.color || '',
        quantity: 1,
        unit_price: Number(row.unit_price || 0),
        discount: 0,
        available_qty: Number(row.available_qty || 0),
      }];
    });
    setProductQuery('');
    setProductHits([]);
  };

  const save = async () => {
    if (!customer) return toast.error('Select an existing customer');
    if (!lines.length) return toast.error('Add at least one product');
    if (Number(initialPayment || 0) - totals.grandTotal > 0.01) return toast.error('Initial payment cannot exceed the grand total');
    setBusy(true);
    try {
      const { data } = await apiClient.post('/panel/pos/credit', {
        user_id: customer.id || customer.userID,
        customer_phone: customer.phone,
        customer_whatsapp: customer.whatsapp || customer.phone,
        customer_email: String(customer.email || '').endsWith('.local') ? '' : customer.email,
        sale_date: saleDate,
        due_date: dueDate,
        payment_terms: terms,
        tax_percent: Number(taxPercent) || 0,
        discount: Number(discount) || 0,
        initial_payment: Number(initialPayment) || 0,
        payment_method: payMethod,
        notes,
        lines,
      });
      toast.success(`Credit sale saved. WhatsApp: ${data.notify?.whatsapp || 'skipped'}. Email: ${data.notify?.email || 'skipped'}.`);
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save credit sale');
    } finally {
      setBusy(false);
    }
  };

  const openPay = (row: any) => {
    setPayRow(row);
    setPayAmount(String(row.outstanding || ''));
    setPayDate(today());
    setPayReference('');
    setCollectMethod('cash');
  };

  const collect = async () => {
    if (!payRow) return;
    setBusy(true);
    try {
      const { data } = await apiClient.post(`/panel/pos/credit/${payRow.id}/payments`, {
        amount: Number(payAmount),
        payment_method: collectMethod,
        payment_date: payDate,
        reference_no: payReference,
      });
      toast.success(`Payment collected. Outstanding ${money(data.item?.outstanding)}.`);
      setPayRow(null);
      setView(data.item);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not collect payment');
    } finally {
      setBusy(false);
    }
  };

  const remind = async (row: any) => {
    setBusy(true);
    try {
      const { data } = await apiClient.post(`/panel/pos/credit/${row.id}/reminder`);
      toast.success(`Reminder. WhatsApp: ${data.notify?.whatsapp || 'skipped'}. Email: ${data.notify?.email || 'skipped'}.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not send reminder');
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = async (row: any) => {
    try {
      const response = await apiClient.get(`/panel/pos/credit/${row.id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${row.invoice_no || row.credit_no}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not download invoice PDF');
    }
  };

  const openView = async (row: any) => {
    try {
      const { data } = await apiClient.get(`/panel/pos/credit/${row.id}`);
      setView(data.item);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open credit sale');
    }
  };

  const cards = [
    ['Total Credit Sales', money(summary.total_credit_sales)],
    ['Total Outstanding', money(summary.total_outstanding)],
    ['Partially Paid', money(summary.partially_paid)],
    ['Overdue Amount', money(summary.overdue_amount)],
    ['Collected This Month', money(summary.collected_this_month)],
  ];

  return (
    <div className="ops-page credit-page">
      <section className="ops-panel">
        <PageHeader
          title="Credit Sales Management"
          icon={<Wallet size={16} strokeWidth={1.75} />}
          subtitle="Track credit sales, outstanding balances, partial payments and due-date collections."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Document, customer or WhatsApp"
          filterSlot={
            <select
              className="panel-page-header-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Credit sale status"
            >
              <option value="">All statuses</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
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
          showPrimaryAction={canCreate}
          primaryActionLabel="Add Credit Sale"
          onPrimaryAction={() => {
            resetForm();
            setFormOpen(true);
          }}
        />

        <div className="ops-summary credit-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table credit-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Invoice Amount</th>
                  <th>Paid Amount</th>
                  <th>Due</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={9} className="ops-empty">No credit sales yet</td></tr>}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.credit_no}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.customer_whatsapp || row.customer_phone || '—'}</td>
                    <td>{money(row.invoice_amount)}</td>
                    <td>{money(row.paid_amount)}</td>
                    <td>{money(row.outstanding)}</td>
                    <td>{row.due_date || '—'}</td>
                    <td>{row.status}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => openView(row)}>View</button>
                      {canCreate && row.outstanding > 0 && (
                        <button type="button" className="ops-link" onClick={() => openPay(row)}>Payment</button>
                      )}
                      {canCreate && row.outstanding > 0 && (
                        <button type="button" className="ops-link" disabled={busy} onClick={() => remind(row)}>Reminder</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
        )}
      </section>

      {formOpen && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setFormOpen(false)}>
          <aside className="ops-drawer is-credit" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Add Credit Sale · {nextNo}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body credit-form">
              <div className="credit-block">
                <h3>Customer Details</h3>
                <label className="ops-search credit-search">
                  <Search size={15} />
                  <input value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} placeholder="Search existing customer" />
                </label>
                {customerHits.length > 0 && (
                  <div className="credit-hits">
                    {customerHits.map((row) => (
                      <button type="button" key={row.id} onClick={() => chooseCustomer(row)}>
                        {row.name} · {row.whatsapp || row.phone || 'No phone'} · {row.email || 'No email'}
                      </button>
                    ))}
                  </div>
                )}
                <div className="credit-grid">
                  <label>Customer<input value={customer?.name || ''} readOnly /></label>
                  <label>Phone<input value={customer?.phone || ''} readOnly /></label>
                  <label>WhatsApp<input value={customer?.whatsapp || customer?.phone || ''} readOnly /></label>
                  <label>Email<input value={customer && !String(customer.email || '').endsWith('.local') ? customer.email : ''} readOnly /></label>
                  <label>Credit Sale Date<input type="date" value={saleDate} onChange={(e) => { setSaleDate(e.target.value); setDueDate(addDays(e.target.value, terms)); }} /></label>
                </div>
              </div>

              <div className="credit-block">
                <h3>Invoice Details</h3>
                <label className="ops-search credit-search">
                  <Search size={15} />
                  <input value={productQuery} onChange={(e) => setProductQuery(e.target.value)} placeholder="Search product, SKU, size or colour" />
                </label>
                {productHits.length > 0 && (
                  <div className="credit-hits">
                    {productHits.map((row) => (
                      <button type="button" key={row.variant_id} onClick={() => addProduct(row)}>
                        {row.product_name} · {row.sku} · {row.size || '—'} / {row.color || '—'} · Stock {row.available_qty} · {money(row.unit_price)}
                      </button>
                    ))}
                  </div>
                )}
                <div className="ops-table-wrap">
                  <table className="ops-table credit-items">
                    <thead>
                      <tr>
                        <th>Product</th><th>SKU</th><th>Size</th><th>Colour</th><th>Qty</th><th>Unit Price</th><th>Discount</th><th>Total</th><th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.length === 0 && <tr><td colSpan={9} className="ops-empty">Add products for this credit sale</td></tr>}
                      {lines.map((line) => (
                        <tr key={line.variant_id}>
                          <td>{line.product_name}</td>
                          <td>{line.sku || '—'}</td>
                          <td>{line.size || '—'}</td>
                          <td>{line.color || '—'}</td>
                          <td><input type="number" min="1" value={line.quantity} onChange={(e) => setLines((current) => current.map((item) => item.variant_id === line.variant_id ? { ...item, quantity: Math.max(1, Number(e.target.value) || 1) } : item))} /></td>
                          <td><input type="number" min="0" step="0.01" value={line.unit_price} onChange={(e) => setLines((current) => current.map((item) => item.variant_id === line.variant_id ? { ...item, unit_price: Number(e.target.value) || 0 } : item))} /></td>
                          <td><input type="number" min="0" step="0.01" value={line.discount} onChange={(e) => setLines((current) => current.map((item) => item.variant_id === line.variant_id ? { ...item, discount: Math.max(0, Number(e.target.value) || 0) } : item))} /></td>
                          <td>{money(line.quantity * line.unit_price - line.discount)}</td>
                          <td><button type="button" className="ops-link" onClick={() => setLines((current) => current.filter((item) => item.variant_id !== line.variant_id))}>Remove</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="credit-grid">
                  <label>Discount
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discount}
                      readOnly={Boolean(groupPricing?.group || membershipBenefit) && !canOverrideDiscount}
                      onChange={(e) => {
                        setDiscountOverride(true);
                        setDiscount(e.target.value);
                      }}
                    />
                    {groupPricing?.group && <small>{groupPricing.group.name} · {groupPricing.group.discount_percent}% · credit ₹{Number(groupPricing.group.credit_limit || 0).toLocaleString('en-IN')}</small>}
                    {membershipBenefit && <small>{membershipBenefit.plan_name} · {membershipBenefit.discount_percent}% membership discount</small>}
                  </label>
                  <label>GST %<input type="number" min="0" step="0.01" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} /></label>
                </div>
                <div className="credit-totals">
                  <div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div>
                  <div><span>Item Discount</span><strong>{money(totals.itemDiscount)}</strong></div>
                  <div><span>Discount</span><strong>{money(totals.overall)}</strong></div>
                  <div><span>GST</span><strong>{money(totals.taxAmount)}</strong></div>
                  <div className="credit-grand"><span>Grand Total</span><strong>{money(totals.grandTotal)}</strong></div>
                </div>
              </div>

              <div className="credit-block">
                <h3>Credit & Payment Details</h3>
                <div className="credit-grid">
                  <label>Initial Payment<input type="number" min="0" step="0.01" value={initialPayment} onChange={(e) => setInitialPayment(e.target.value)} /></label>
                  <label>Payment Method
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="card">Card</option>
                    </select>
                  </label>
                  <label>Outstanding Amount<input value={money(outstanding)} readOnly /></label>
                  <label>Payment Terms
                    <select value={terms} onChange={(e) => { const next = Number(e.target.value); setTerms(next); setDueDate(addDays(saleDate, next)); }}>
                      <option value={0}>Immediate</option>
                      <option value={7}>7 days</option>
                      <option value={15}>15 days</option>
                      <option value={30}>30 days</option>
                    </select>
                  </label>
                  <label>Due Date<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></label>
                  <label>Notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
                </div>
                <p className="credit-note">Cash collections need an open POS session and are posted to Cash In / Out.</p>
              </div>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Credit Sale</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {payRow && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setPayRow(null)}>
          <aside className="ops-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>Collect Payment · {payRow.credit_no}</h2>
              <button type="button" onClick={() => setPayRow(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body credit-form">
              <div className="credit-totals">
                <div><span>Invoice Amount</span><strong>{money(payRow.invoice_amount)}</strong></div>
                <div><span>Paid Amount</span><strong>{money(payRow.paid_amount)}</strong></div>
                <div><span>Outstanding</span><strong>{money(payRow.outstanding)}</strong></div>
                <div><span>Due Date</span><strong>{payRow.due_date}</strong></div>
              </div>
              <label>Amount<input type="number" min="0" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></label>
              <label>Payment Date<input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} /></label>
              <label>Payment Method
                <select value={collectMethod} onChange={(e) => setCollectMethod(e.target.value)}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </label>
              <label>Transaction Reference<input value={payReference} onChange={(e) => setPayReference(e.target.value)} /></label>
              <label>Cashier<input value={user?.name || ''} readOnly /></label>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setPayRow(null)}>Close</button>
              <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={collect}>Save Payment</button>
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-credit" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.credit_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <div className="credit-totals">
                <div><span>Customer</span><strong>{view.customer_name}</strong></div>
                <div><span>WhatsApp</span><strong>{view.customer_whatsapp || '—'}</strong></div>
                <div><span>Invoice Amount</span><strong>{money(view.invoice_amount)}</strong></div>
                <div><span>Paid Amount</span><strong>{money(view.paid_amount)}</strong></div>
                <div><span>Outstanding</span><strong>{money(view.outstanding)}</strong></div>
                <div><span>Due Date</span><strong>{view.due_date}</strong></div>
                <div><span>Status</span><strong>{view.status}</strong></div>
                <div><span>Invoice</span><strong>{view.invoice_no || '—'}</strong></div>
              </div>
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead><tr><th>Date</th><th>Method</th><th>Amount</th><th>Reference</th><th>Cashier</th></tr></thead>
                  <tbody>
                    {(view.payments || []).length === 0 && <tr><td colSpan={5} className="ops-empty">No collections yet</td></tr>}
                    {(view.payments || []).map((item: any) => (
                      <tr key={item.id}>
                        <td>{item.payment_date}</td>
                        <td>{item.payment_method}</td>
                        <td>{money(item.amount)}</td>
                        <td>{item.reference_no || '—'}</td>
                        <td>{item.cashier_name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => downloadPdf(view)}>Invoice PDF</button>
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
