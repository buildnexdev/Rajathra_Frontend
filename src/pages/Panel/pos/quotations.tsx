/**
 * Quotation Management: document form, item totals, sharing and order conversion.
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { FileText, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { RootState } from '../../../redux/store';
import { hasRight } from '../../../utils/access';
import { Loader } from '../../../components/ui/Loader';
import TablePagination from '../../../components/panel/TablePagination';
import { useClientPagination } from '../../../hooks/useClientPagination';
import PageHeader from '../../../components/panel/PageHeader';
import type { DatePeriod } from '../../../utils/datePeriod';
import '../ops/ops.scss';
import './quotations.scss';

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

const STATUSES = ['draft', 'sent', 'accepted', 'rejected', 'converted', 'expired'];

function money(value: unknown) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function addDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function money2(value: number) {
  return Number(Number(value || 0).toFixed(2));
}

function lineTotal(line: Line, taxPercent: number) {
  const taxable = Math.max(0, Number(line.quantity) * Number(line.unit_price) - Number(line.discount || 0));
  return money2(taxable + taxable * Number(taxPercent || 0) / 100);
}

function calcTotals(lines: Line[], discount: number, shipping: number, taxPercent: number) {
  const subtotal = money2(lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unit_price), 0));
  const itemDiscount = money2(lines.reduce((sum, line) => sum + Number(line.discount || 0), 0));
  const overall = money2(Math.max(0, Number(discount) || 0));
  const taxable = money2(Math.max(0, subtotal - itemDiscount - overall));
  const taxAmount = money2(taxable * Number(taxPercent || 0) / 100);
  const shippingFee = money2(Math.max(0, Number(shipping) || 0));
  return {
    subtotal,
    itemDiscount,
    overall,
    taxAmount,
    shippingFee,
    grandTotal: money2(taxable + taxAmount + shippingFee),
  };
}

const emptyCustomer = {
  id: 0,
  name: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
};

export default function QuotationsPage() {
  const { user, rights } = useSelector((s: RootState) => s.auth);
  const canCreate = hasRight(rights, user, 'billing', 'create');
  const [rows, setRows] = useState<any[]>([]);
  const [legacy, setLegacy] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [view, setView] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [nextNo, setNextNo] = useState('QUO-0001');
  const [quoteNo, setQuoteNo] = useState('QUO-0001');
  const [title, setTitle] = useState('');
  const [quoteDate, setQuoteDate] = useState(today());
  const [validUntil, setValidUntil] = useState(addDays(15));
  const [formStatus, setFormStatus] = useState('draft');
  const [salesperson, setSalesperson] = useState(user?.name || '');
  const [notes, setNotes] = useState('');
  const [customer, setCustomer] = useState(emptyCustomer);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerHits, setCustomerHits] = useState<any[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ ...emptyCustomer, whatsapp_consent: false });
  const [productQuery, setProductQuery] = useState('');
  const [productHits, setProductHits] = useState<any[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState('0');
  const [taxPercent, setTaxPercent] = useState('0');
  const [shipping, setShipping] = useState('0');

  const totals = calcTotals(lines, Number(discount), Number(shipping), Number(taxPercent));
  const locked = Boolean(editingId && !['draft', 'sent'].includes(formStatus));

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/panel/pos/quotations');
      setRows(data.items || []);
      setLegacy(data.legacy || []);
      setNextNo(data.next_no || 'QUO-0001');
      setSalesperson(data.salesperson_name || user?.name || '');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load quotations');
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
        const { data } = await apiClient.get('/panel/pos/quotations/products', { params: { q: term } });
        setProductHits(data.items || []);
      } catch {
        setProductHits([]);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [productQuery]);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return [...rows, ...legacy].filter((row) => {
      if (status && row.status !== status) return false;
      if (!term) return true;
      return [row.quote_no, row.title, row.customer_name, row.salesperson_name, row.status]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [rows, legacy, q, status]);
  const { rows: pageRows, page, pageSize, total, setPage, setPageSize } = useClientPagination(visible, 15);

  const resetForm = () => {
    setEditingId(null);
    setQuoteNo(nextNo);
    setTitle('');
    setQuoteDate(today());
    setValidUntil(addDays(15));
    setFormStatus('draft');
    setNotes('');
    setCustomer(emptyCustomer);
    setCustomerQuery('');
    setSavedAddresses([]);
    setAddingCustomer(false);
    setLines([]);
    setDiscount('0');
    setTaxPercent('0');
    setShipping('0');
    setProductQuery('');
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const fillForm = (item: any) => {
    setEditingId(item.legacy ? null : Number(item.id));
    setQuoteNo(item.quote_no || nextNo);
    setTitle(item.title || '');
    setQuoteDate(item.quote_date || today());
    setValidUntil(item.valid_until || addDays(15));
    setFormStatus(item.status || 'draft');
    setSalesperson(item.salesperson_name || user?.name || '');
    setNotes(item.notes || '');
    setCustomer({
      id: Number(item.user_id || 0),
      name: item.customer_name || '',
      phone: item.customer_phone || '',
      whatsapp: item.customer_whatsapp || '',
      email: item.customer_email || '',
      address: item.customer_address || '',
      city: item.customer_city || '',
      state: item.customer_state || '',
      pincode: item.customer_pincode || '',
    });
    if (item.user_id) {
      apiClient.get(`/panel/customer-addresses/customer/${item.user_id}`)
        .then(({ data }) => setSavedAddresses(data.addresses || []))
        .catch(() => setSavedAddresses([]));
    } else {
      setSavedAddresses([]);
    }
    setLines((item.lines || []).map((line: any) => ({
      product_id: Number(line.product_id),
      variant_id: Number(line.variant_id),
      product_name: line.product_name,
      sku: line.sku || '',
      size: line.size || '',
      color: line.color || '',
      quantity: Number(line.quantity || 1),
      unit_price: Number(line.unit_price || 0),
      discount: Number(line.discount || 0),
      available_qty: line.available_qty,
    })));
    setDiscount(String(item.discount || 0));
    setTaxPercent(String(item.tax_percent || 0));
    setShipping(String(item.shipping_fee || 0));
  };

  const openEdit = async (row: any) => {
    if (row.legacy) {
      setView(row);
      return;
    }
    try {
      const { data } = await apiClient.get(`/panel/pos/quotations/${row.id}`);
      fillForm(data.item);
      setFormOpen(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not open quotation');
    }
  };

  const chooseCustomer = async (row: any) => {
    const next = {
      id: Number(row.id || row.userID || 0),
      name: row.name || '',
      phone: row.phone || '',
      whatsapp: row.whatsapp || row.phone || '',
      email: String(row.email || '').endsWith('.local') ? '' : row.email || '',
      address: row.address || '',
      city: row.city || '',
      state: row.state || '',
      pincode: row.pincode || '',
    };
    setCustomer(next);
    setCustomerQuery('');
    setCustomerHits([]);
    setAddingCustomer(false);
    if (!next.id) {
      setSavedAddresses([]);
      return;
    }
    try {
      const { data } = await apiClient.get(`/panel/customer-addresses/customer/${next.id}`);
      const addresses = data.addresses || [];
      setSavedAddresses(addresses);
      const shipping = data.shipping;
      if (shipping) {
        setCustomer({
          ...next,
          address: shipping.full_address || shipping.address_line1 || next.address,
          city: shipping.city || next.city,
          state: shipping.state || next.state,
          pincode: shipping.pincode || next.pincode,
          whatsapp: shipping.whatsapp || next.whatsapp,
          phone: shipping.phone || next.phone,
        });
      }
    } catch {
      setSavedAddresses([]);
    }
  };

  const saveCustomer = async () => {
    setBusy(true);
    try {
      const { data } = await apiClient.post('/panel/pos/quotations/customers', newCustomer);
      chooseCustomer(data.customer);
      toast.success(data.message || 'Customer added');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not add customer');
    } finally {
      setBusy(false);
    }
  };

  const addProduct = (row: any) => {
    setLines((current) => {
      const existing = current.find((line) => line.variant_id === Number(row.variant_id));
      if (existing) {
        return current.map((line) =>
          line.variant_id === Number(row.variant_id) ? { ...line, quantity: line.quantity + 1 } : line
        );
      }
      return [
        ...current,
        {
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
        },
      ];
    });
    setProductQuery('');
    setProductHits([]);
  };

  const updateLine = (variantId: number, patch: Partial<Line>) => {
    setLines((current) => current.map((line) => (line.variant_id === variantId ? { ...line, ...patch } : line)));
  };

  const payload = () => ({
    title,
    user_id: customer.id || undefined,
    customer_name: customer.name,
    customer_phone: customer.phone,
    customer_whatsapp: customer.whatsapp,
    customer_email: customer.email,
    customer_address: customer.address,
    customer_city: customer.city,
    customer_state: customer.state,
    customer_pincode: customer.pincode,
    quote_date: quoteDate,
    valid_until: validUntil,
    notes,
    tax_percent: Number(taxPercent) || 0,
    discount: Number(discount) || 0,
    shipping_fee: Number(shipping) || 0,
    lines,
  });

  const save = async () => {
    if (!title.trim()) return toast.error('Enter a quotation title');
    if (!customer.name) return toast.error('Select or add a customer');
    if (!validUntil) return toast.error('Enter the valid until date');
    if (!lines.length) return toast.error('Add at least one quotation item');
    setBusy(true);
    try {
      const request = editingId
        ? apiClient.put(`/panel/pos/quotations/${editingId}`, payload())
        : apiClient.post('/panel/pos/quotations', payload());
      const { data } = await request;
      const warnings = data.stock_warnings || [];
      toast.success(warnings.length ? 'Quotation saved. Some items are short of stock.' : data.message || 'Quotation saved');
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save quotation');
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (row: any, next: string) => {
    setBusy(true);
    try {
      const { data } = await apiClient.post(`/panel/pos/quotations/${row.id}/status`, { status: next });
      if (next === 'sent') {
        const share = data.share || {};
        toast.success(`Quotation sent. WhatsApp: ${share.whatsapp || 'skipped'}. Email: ${share.email || 'skipped'}.`);
      } else if (next === 'converted') {
        toast.success(`Converted to order ${data.converted?.orderNumber || ''} and invoice ${data.converted?.invoiceNo || ''}`);
      } else {
        toast.success(data.message || 'Quotation updated');
      }
      setView(null);
      setFormOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update quotation');
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = async (row: any) => {
    try {
      const response = await apiClient.get(`/panel/pos/quotations/${row.id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${row.quote_no}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not download quotation PDF');
    }
  };

  const cards = [
    ['Quotations', String(rows.length)],
    ['Draft', String(rows.filter((row) => row.status === 'draft').length)],
    ['Sent', String(rows.filter((row) => row.status === 'sent').length)],
    ['Accepted', String(rows.filter((row) => row.status === 'accepted').length)],
    ['Converted', String(rows.filter((row) => row.status === 'converted').length)],
    ['Quotation Value', money(rows.reduce((sum, row) => sum + Number(row.grand_total || 0), 0))],
  ];

  return (
    <div className="ops-page quote-page">
      <section className="ops-panel">
        <PageHeader
          title="Quotation Management"
          icon={<FileText size={16} strokeWidth={1.75} />}
          subtitle="Create quotations, share them, and convert accepted quotes into orders."
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Quotation, customer or salesperson"
          filterSlot={
            <select
              className="panel-page-header-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Quotation status"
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
          primaryActionLabel="Add Quotation"
          onPrimaryAction={openCreate}
        />

        <div className="ops-summary quote-summary">
          {cards.map(([label, value]) => (
            <div className="ops-chip" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>

        {loading ? (
          <div className="ops-loading"><Loader /></div>
        ) : (
          <div className="panel-table-shell">
          <div className="ops-table-wrap">
            <table className="ops-table quote-table">
              <thead>
                <tr>
                  <th>Quotation No</th>
                  <th>Title</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Valid Until</th>
                  <th>Salesperson</th>
                  <th>Grand Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr><td colSpan={9} className="ops-empty">No quotations yet</td></tr>
                )}
                {pageRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.quote_no}</td>
                    <td>{row.title}</td>
                    <td>{row.customer_name}</td>
                    <td>{row.quote_date || '—'}</td>
                    <td>{row.valid_until || '—'}</td>
                    <td>{row.salesperson_name || '—'}</td>
                    <td>{money(row.grand_total)}</td>
                    <td>{row.status}</td>
                    <td className="ops-actions">
                      <button type="button" className="ops-link" onClick={() => (row.legacy ? setView(row) : openEdit(row))}>
                        {row.legacy || !['draft', 'sent'].includes(row.status) ? 'View' : 'Edit'}
                      </button>
                      {!row.legacy && <button type="button" className="ops-link" onClick={() => downloadPdf(row)}>PDF</button>}
                      {!row.legacy && canCreate && row.status === 'draft' && (
                        <button type="button" className="ops-link" disabled={busy} onClick={() => changeStatus(row, 'sent')}>Send</button>
                      )}
                      {!row.legacy && canCreate && row.status === 'sent' && (
                        <>
                          <button type="button" className="ops-link" disabled={busy} onClick={() => changeStatus(row, 'accepted')}>Accept</button>
                          <button type="button" className="ops-link" disabled={busy} onClick={() => changeStatus(row, 'rejected')}>Reject</button>
                        </>
                      )}
                      {!row.legacy && canCreate && row.status === 'accepted' && (
                        <button type="button" className="ops-link" disabled={busy} onClick={() => changeStatus(row, 'converted')}>Convert</button>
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
          <aside className="ops-drawer is-quote" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{editingId ? quoteNo : 'Add Quotation'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body quote-form">
              <div className="quote-grid">
                <label>Quotation Number<input value={quoteNo} readOnly /></label>
                <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} disabled={locked} /></label>
                <label>Quotation Date<input type="date" value={quoteDate} onChange={(e) => setQuoteDate(e.target.value)} disabled={locked} /></label>
                <label>Valid Until<input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} disabled={locked} /></label>
                <label>Status<input value={formStatus} readOnly /></label>
                <label>Salesperson<input value={salesperson} readOnly /></label>
              </div>

              <div className="quote-block">
                <h3>Customer</h3>
                <label className="ops-search quote-search">
                  <Search size={15} />
                  <input
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    placeholder="Search name, phone or email"
                    disabled={locked}
                  />
                </label>
                {customerHits.length > 0 && (
                  <div className="quote-hits">
                    {customerHits.map((row) => (
                      <button type="button" key={row.id} onClick={() => chooseCustomer(row)}>
                        {row.name} · {row.phone || 'No phone'} · {row.email || 'No email'}
                      </button>
                    ))}
                  </div>
                )}
                {!locked && (
                  <button type="button" className="ops-link" onClick={() => setAddingCustomer((open) => !open)}>
                    {addingCustomer ? 'Close new customer' : 'Add new customer'}
                  </button>
                )}
                {addingCustomer && !locked && (
                  <div className="quote-grid">
                    <label>Name<input value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} /></label>
                    <label>Mobile<input value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} /></label>
                    <label>WhatsApp<input value={newCustomer.whatsapp} onChange={(e) => setNewCustomer({ ...newCustomer, whatsapp: e.target.value })} /></label>
                    <label>Email<input value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} /></label>
                    <label>Address<input value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} /></label>
                    <label>City<input value={newCustomer.city} onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })} /></label>
                    <label>State<input value={newCustomer.state} onChange={(e) => setNewCustomer({ ...newCustomer, state: e.target.value })} /></label>
                    <label>Pincode<input value={newCustomer.pincode} onChange={(e) => setNewCustomer({ ...newCustomer, pincode: e.target.value })} /></label>
                    <label className="ops-check">
                      <input type="checkbox" checked={newCustomer.whatsapp_consent} onChange={(e) => setNewCustomer({ ...newCustomer, whatsapp_consent: e.target.checked })} />
                      WhatsApp consent
                    </label>
                    <button type="button" className="ops-btn" disabled={busy} onClick={saveCustomer}>Save customer</button>
                  </div>
                )}
                <div className="quote-grid">
                  <label>Customer<input value={customer.name} readOnly /></label>
                  <label>Phone<input value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} disabled={locked} /></label>
                  <label>WhatsApp<input value={customer.whatsapp} onChange={(e) => setCustomer({ ...customer, whatsapp: e.target.value })} disabled={locked} /></label>
                  <label>Email<input value={customer.email} onChange={(e) => setCustomer({ ...customer, email: e.target.value })} disabled={locked} /></label>
                  {savedAddresses.length > 0 && (
                    <label>Saved address
                      <select
                        value=""
                        disabled={locked}
                        onChange={(e) => {
                          const address = savedAddresses.find((row) => String(row.id) === e.target.value);
                          if (!address) return;
                          setCustomer({
                            ...customer,
                            address: address.full_address || address.address_line1 || '',
                            city: address.city || '',
                            state: address.state || '',
                            pincode: address.pincode || '',
                            whatsapp: address.whatsapp || customer.whatsapp,
                            phone: address.phone || customer.phone,
                          });
                        }}
                      >
                        <option value="">Select saved address</option>
                        {savedAddresses.map((row) => (
                          <option key={row.id} value={row.id}>{row.title} · {row.full_address}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>Address<input value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} disabled={locked} /></label>
                  <label>City<input value={customer.city} onChange={(e) => setCustomer({ ...customer, city: e.target.value })} disabled={locked} /></label>
                  <label>State<input value={customer.state} onChange={(e) => setCustomer({ ...customer, state: e.target.value })} disabled={locked} /></label>
                  <label>Pincode<input value={customer.pincode} onChange={(e) => setCustomer({ ...customer, pincode: e.target.value })} disabled={locked} /></label>
                </div>
              </div>

              <div className="quote-block">
                <h3>Quotation Items</h3>
                <label className="ops-search quote-search">
                  <Search size={15} />
                  <input
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder="Search product, SKU or barcode"
                    disabled={locked}
                  />
                </label>
                {productHits.length > 0 && (
                  <div className="quote-hits">
                    {productHits.map((row) => (
                      <button type="button" key={row.variant_id} onClick={() => addProduct(row)}>
                        {row.product_name} · {row.sku} · {row.size || '—'} / {row.color || '—'} · Stock {row.available_qty} · {money(row.unit_price)}
                      </button>
                    ))}
                  </div>
                )}
                <div className="ops-table-wrap">
                  <table className="ops-table quote-items">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Size</th>
                        <th>Colour</th>
                        <th>Stock</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Discount</th>
                        <th>Tax</th>
                        <th>Total</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.length === 0 && <tr><td colSpan={11} className="ops-empty">Add products to calculate the quotation</td></tr>}
                      {lines.map((line) => (
                        <tr key={line.variant_id}>
                          <td>{line.product_name}</td>
                          <td>{line.sku || '—'}</td>
                          <td>{line.size || '—'}</td>
                          <td>{line.color || '—'}</td>
                          <td className={Number(line.available_qty || 0) < line.quantity ? 'quote-short' : ''}>{line.available_qty ?? '—'}</td>
                          <td><input type="number" min="1" value={line.quantity} disabled={locked} onChange={(e) => updateLine(line.variant_id, { quantity: Math.max(1, Number(e.target.value) || 1) })} /></td>
                          <td><input type="number" min="0" step="0.01" value={line.unit_price} disabled={locked} onChange={(e) => updateLine(line.variant_id, { unit_price: Number(e.target.value) || 0 })} /></td>
                          <td><input type="number" min="0" step="0.01" value={line.discount} disabled={locked} onChange={(e) => updateLine(line.variant_id, { discount: Math.max(0, Number(e.target.value) || 0) })} /></td>
                          <td>GST {taxPercent || 0}%</td>
                          <td>{money(lineTotal(line, Number(taxPercent)))}</td>
                          <td>{!locked && <button type="button" className="ops-link" onClick={() => setLines((current) => current.filter((item) => item.variant_id !== line.variant_id))}>Remove</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="quote-grid">
                <label>Overall Discount<input type="number" min="0" step="0.01" value={discount} disabled={locked} onChange={(e) => setDiscount(e.target.value)} /></label>
                <label>GST / Tax %<input type="number" min="0" step="0.01" value={taxPercent} disabled={locked} onChange={(e) => setTaxPercent(e.target.value)} /></label>
                <label>Shipping Charges<input type="number" min="0" step="0.01" value={shipping} disabled={locked} onChange={(e) => setShipping(e.target.value)} /></label>
                <label>Notes<textarea value={notes} disabled={locked} onChange={(e) => setNotes(e.target.value)} /></label>
              </div>

              <div className="quote-totals">
                <div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div>
                <div><span>Item Discount</span><strong>{money(totals.itemDiscount)}</strong></div>
                <div><span>Overall Discount</span><strong>{money(totals.overall)}</strong></div>
                <div><span>GST / Tax</span><strong>{money(totals.taxAmount)}</strong></div>
                <div><span>Shipping Charges</span><strong>{money(totals.shippingFee)}</strong></div>
                <div className="quote-grand"><span>Grand Total</span><strong>{money(totals.grandTotal)}</strong></div>
              </div>
              <p className="quote-note">Grand total = subtotal − item discount − overall discount + GST + shipping. Amount is calculated from quotation items.</p>
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setFormOpen(false)}>Close</button>
              {canCreate && !locked && (
                <button type="button" className="ops-btn ops-btn-primary" disabled={busy} onClick={save}>Save Draft</button>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}

      {view && createPortal(
        <div className="ops-drawer-backdrop" onClick={() => setView(null)}>
          <aside className="ops-drawer is-quote" onClick={(e) => e.stopPropagation()}>
            <div className="ops-drawer-head">
              <h2>{view.quote_no}</h2>
              <button type="button" onClick={() => setView(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="ops-drawer-body">
              <p>{view.title}</p>
              <p>{view.customer_name} · {view.status} · {money(view.grand_total)}</p>
              {view.legacy && <p className="quote-note">This earlier quotation was saved before item lines. Create a new quotation to use the item workflow.</p>}
              {view.converted_order_number && <p>Order {view.converted_order_number} · Invoice {view.invoice_no}</p>}
            </div>
            <div className="ops-drawer-foot">
              <button type="button" className="ops-btn" onClick={() => setView(null)}>Close</button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
