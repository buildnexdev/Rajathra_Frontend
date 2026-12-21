import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';
import {
  PAYMENT_METHODS,
  invoiceOutstanding,
  methodRefLabel,
  methodRefRequired,
  money2,
  paymentStatusLabel,
  paymentTotals,
  type PaymentAllocation,
} from './supplierPayment';

type Props = {
  editing: any;
  viewOnly?: boolean;
  onClose: () => void;
  onSaved: () => void;
};

type Account = {
  id: string;
  name: string;
  kind: 'cash' | 'bank';
};

function idOf(row: any, ...keys: string[]) {
  for (const key of keys) {
    if (row?.[key] != null && row[key] !== '') return String(row[key]);
  }
  return '';
}

function allocationFromInvoice(row: any, paying = 0): PaymentAllocation {
  return {
    invoice_id: Number(row.id),
    invoice_no: row.invoice_no || row.payload?.invoice_no || row.doc_no,
    invoice_amount: money2(row.amount || row.payload?.grand_total || 0),
    outstanding: invoiceOutstanding(row),
    paying_now: money2(paying),
  };
}

export default function SupplierPaymentDrawer({ editing, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const status = String(editing?.status || 'draft');
  const locked = viewOnly || ['paid', 'cancelled'].includes(status);
  const [title, setTitle] = useState(editing?.title || '');
  const [supplierId, setSupplierId] = useState(String(payload.supplier_id || ''));
  const [supplierName, setSupplierName] = useState(editing?.party_name || '');
  const [paymentDate, setPaymentDate] = useState(payload.payment_date || payload.paid_on || todayIso());
  const [method, setMethod] = useState(payload.method === 'Bank' ? 'Bank Transfer' : payload.method || 'Cash');
  const [accountId, setAccountId] = useState(String(payload.account_id || (payload.method === 'Cash' ? 'cash' : 'bank')));
  const [methodRef, setMethodRef] = useState(payload.method_ref || payload.upi_txn_id || payload.utr_no || payload.cheque_no || payload.bank_reference || '');
  const [reference, setReference] = useState(payload.reference || '');
  const [amount, setAmount] = useState(editing?.amount != null ? String(editing.amount) : '');
  const [notes, setNotes] = useState(payload.notes || payload.payment_notes || '');
  const [statusValue, setStatusValue] = useState(status === 'failed' ? 'failed' : 'draft');
  const [allocations, setAllocations] = useState<PaymentAllocation[]>(Array.isArray(payload.allocations) ? payload.allocations : []);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([{ id: 'cash', name: 'Cash', kind: 'cash' }, { id: 'bank', name: 'Bank', kind: 'bank' }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient.get('/panel/suppliers').then(({ data }) => setSuppliers(data.items || [])).catch(() => setSuppliers([]));
    apiClient.get('/panel/ops/purchase_invoices').then(({ data }) => setInvoices(data.items || [])).catch(() => setInvoices([]));
    apiClient.get('/panel/ops/supplier_payments').then(({ data }) => setPayments(data.items || [])).catch(() => setPayments([]));
    apiClient.get('/panel/ops/supplier-payment-accounts').then(({ data }) => {
      if (Array.isArray(data.accounts) && data.accounts.length) setAccounts(data.accounts);
    }).catch(() => null);
  }, []);

  const totals = useMemo(() => paymentTotals(amount, allocations), [amount, allocations]);
  const openBalance = useMemo(() => {
    if (!supplierName) return 0;
    const invoiceOpen = invoices
      .filter((row) => row.party_name === supplierName && ['unpaid', 'partial'].includes(String(row.status)))
      .reduce((sum, row) => sum + invoiceOutstanding(row), 0);
    const priorCredit = payments.reduce((sum, row) => {
      if (editing?.id && Number(row.id) === Number(editing.id)) return sum;
      if (row.party_name !== supplierName || String(row.status) !== 'paid') return sum;
      if (Array.isArray(row.payload?.allocations)) return sum + Number(row.payload?.unallocated_amount || 0);
      return sum + Number(row.amount || 0);
    }, 0);
    return money2(invoiceOpen - priorCredit);
  }, [editing?.id, invoices, payments, supplierName]);
  const remainingBalance = money2(openBalance - (locked && status === 'paid' ? 0 : totals.total));
  const accountOptions = method === 'Cash'
    ? accounts.filter((row) => row.kind === 'cash')
    : method === 'Credit / Debit Adjustment'
      ? accounts
      : accounts.filter((row) => row.kind === 'bank');

  const loadOutstanding = (name: string, saved: PaymentAllocation[] = []) => {
    const open = invoices
      .filter((row) => row.party_name === name && ['unpaid', 'partial'].includes(String(row.status)) && invoiceOutstanding(row) > 0)
      .sort((a, b) => String(a.invoice_date || a.payload?.invoice_date || '').localeCompare(String(b.invoice_date || b.payload?.invoice_date || '')));
    const savedMap = new Map(saved.map((row) => [Number(row.invoice_id), row]));
    const next = open.map((row) => {
      const previous = savedMap.get(Number(row.id));
      return allocationFromInvoice(row, previous?.paying_now || 0);
    });
    saved.forEach((row) => {
      if (!next.some((item) => item.invoice_id === Number(row.invoice_id))) next.push({ ...row, paying_now: money2(row.paying_now) });
    });
    setAllocations(next);
  };

  useEffect(() => {
    if (!supplierName || !invoices.length) return;
    if (locked) {
      setAllocations(Array.isArray(payload.allocations) ? payload.allocations : []);
      return;
    }
    loadOutstanding(supplierName, Array.isArray(payload.allocations) ? payload.allocations : allocations.filter((row) => row.paying_now > 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierName, invoices]);

  const chooseSupplier = (id: string) => {
    const row = suppliers.find((item) => idOf(item, 'supplierID', 'id') === id);
    setSupplierId(id);
    setSupplierName(row?.name || '');
    setAllocations([]);
  };

  const chooseMethod = (value: string) => {
    setMethod(value);
    if (value === 'Cash') setAccountId('cash');
    else if (value !== 'Credit / Debit Adjustment') setAccountId((prev) => (accounts.find((row) => row.id === prev)?.kind === 'bank' ? prev : 'bank'));
  };

  const updatePaying = (invoiceId: number, value: string) => {
    const paying = money2(Math.max(0, Number(value) || 0));
    setAllocations((prev) => prev.map((row) => row.invoice_id === invoiceId ? { ...row, paying_now: Math.min(paying, row.outstanding) } : row));
  };

  const payInFull = (invoiceId: number) => {
    setAllocations((prev) => prev.map((row) => row.invoice_id === invoiceId ? { ...row, paying_now: row.outstanding } : row));
  };

  const allocatePayment = () => {
    let left = money2(Math.max(0, Number(amount) || 0));
    setAllocations((prev) => prev.map((row) => {
      const paying = money2(Math.min(row.outstanding, left));
      left = money2(Math.max(0, left - paying));
      return { ...row, paying_now: paying };
    }));
  };

  const validate = (confirm: boolean) => {
    if (!supplierName.trim()) return 'Supplier is required';
    if (!paymentDate) return 'Payment date is required';
    if (!method) return 'Payment method is required';
    if (!accountId) return 'Bank / Cash Account is required';
    if (totals.total <= 0) return 'Payment amount is required';
    if (totals.allocated - totals.total > 0.001) return 'Allocated amount cannot be higher than the payment amount';
    for (const row of allocations) {
      if (row.paying_now - row.outstanding > 0.001) return `${row.invoice_no}: paying amount cannot be higher than the outstanding balance`;
    }
    if (confirm && methodRefRequired(method) && !methodRef.trim()) return `${methodRefLabel(method)} is required`;
    return '';
  };

  const save = async (confirm: boolean) => {
    if (locked) return toast.error('Confirmed payments cannot be edited');
    const error = validate(confirm);
    if (error) return toast.error(error);
    const account = accounts.find((row) => row.id === accountId) || accountOptions[0];
    const refLabel = methodRefLabel(method);
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        party_name: supplierName.trim(),
        status: confirm ? 'paid' : statusValue === 'failed' ? 'failed' : 'draft',
        amount: totals.total,
        payload: {
          payment_date: paymentDate,
          paid_on: paymentDate,
          supplier_id: supplierId || null,
          supplier_name: supplierName.trim(),
          method,
          account_id: account?.id || accountId,
          account_name: account?.name || accountId,
          account_kind: account?.kind || (method === 'Cash' ? 'cash' : 'bank'),
          method_ref: methodRef.trim(),
          method_ref_label: refLabel,
          upi_txn_id: method === 'UPI' ? methodRef.trim() : '',
          utr_no: method === 'NEFT' || method === 'RTGS' || method === 'IMPS' ? methodRef.trim() : '',
          cheque_no: method === 'Cheque' ? methodRef.trim() : '',
          bank_reference: method === 'Bank Transfer' || method === 'Credit / Debit Adjustment' ? methodRef.trim() : '',
          reference: reference.trim(),
          notes: notes.trim(),
          allocations: allocations.map((row) => ({ ...row, paying_now: money2(row.paying_now) })),
          allocated_amount: totals.allocated,
          unallocated_amount: totals.unallocated,
          remaining_balance: remainingBalance,
          stock_unchanged: true,
        },
      };
      if (editing?.id) await apiClient.put(`/panel/ops/supplier_payments/${editing.id}`, body);
      else await apiClient.post('/panel/ops/supplier_payments', body);
      toast.success(confirm ? 'Payment confirmed' : 'Payment saved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save supplier payment');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Supplier Payment</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <section className="ops-po-section">
            <h3>Payment Information</h3>
            <div className="ops-po-grid">
              <label>
                Payment Number
                <input value={editing?.doc_no || 'Auto-generated'} readOnly />
              </label>
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} readOnly={locked} placeholder="Optional" />
              </label>
              <label>
                Supplier
                <select value={supplierId} onChange={(e) => chooseSupplier(e.target.value)} disabled={locked}>
                  <option value="">Select supplier</option>
                  {suppliers.map((row) => (
                    <option key={idOf(row, 'supplierID', 'id')} value={idOf(row, 'supplierID', 'id')}>{row.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Payment Date
                <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} readOnly={locked} />
              </label>
              <label>
                Payment Amount
                <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} readOnly={locked} />
              </label>
              <label>
                Status
                <select value={locked ? status : statusValue} onChange={(e) => setStatusValue(e.target.value)} disabled={locked}>
                  <option value="draft">Draft</option>
                  <option value="failed">Failed</option>
                  {status === 'paid' && <option value="paid">Paid</option>}
                  {status === 'cancelled' && <option value="cancelled">Cancelled</option>}
                </select>
              </label>
              <label className="ops-po-span">
                Payment Notes
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} readOnly={locked} />
              </label>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Invoice Allocation</h3>
            <p className="ops-po-hint">Select a supplier to load outstanding invoices. Allocate a full, partial, multiple, advance, or unallocated payment.</p>
            {!locked && (
              <button type="button" className="ops-btn" onClick={allocatePayment} disabled={!supplierName || totals.total <= 0}>Allocate payment</button>
            )}
            <div className="ops-po-table-wrap">
              <table className="ops-po-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Invoice Amount</th>
                    <th>Outstanding</th>
                    <th>Paying Now</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.length === 0 && (
                    <tr>
                      <td colSpan={5}>{supplierName ? 'No outstanding invoices. This payment can stay unallocated as an advance.' : 'Select a supplier to load outstanding invoices.'}</td>
                    </tr>
                  )}
                  {allocations.map((row) => (
                    <tr key={row.invoice_id}>
                      <td>{row.invoice_no}</td>
                      <td>₹{money2(row.invoice_amount).toFixed(2)}</td>
                      <td>₹{money2(row.outstanding).toFixed(2)}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={row.outstanding}
                          value={row.paying_now || ''}
                          readOnly={locked}
                          onChange={(e) => updatePaying(row.invoice_id, e.target.value)}
                        />
                      </td>
                      <td>
                        {!locked && <button type="button" className="ops-link" onClick={() => payInFull(row.invoice_id)}>Pay full</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Payment Method & Details</h3>
            <div className="ops-po-grid">
              <label>
                Payment Method
                <select value={method} onChange={(e) => chooseMethod(e.target.value)} disabled={locked}>
                  {PAYMENT_METHODS.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label>
                Bank / Cash Account
                <select value={accountId} onChange={(e) => setAccountId(e.target.value)} disabled={locked}>
                  <option value="">Select account</option>
                  {(accountOptions.length ? accountOptions : accounts).map((row) => (
                    <option key={row.id} value={row.id}>{row.name}</option>
                  ))}
                </select>
              </label>
              <label>
                {methodRefLabel(method)}
                <input value={methodRef} onChange={(e) => setMethodRef(e.target.value)} readOnly={locked} placeholder={methodRefRequired(method) ? 'Required on confirm' : 'Optional'} />
              </label>
              <label>
                Reference
                <input value={reference} onChange={(e) => setReference(e.target.value)} readOnly={locked} placeholder="Optional" />
              </label>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Payment Summary</h3>
            <div className="ops-po-summary">
              <div><span>Total Payment</span><strong>₹{totals.total.toFixed(2)}</strong></div>
              <div><span>Allocated Amount</span><strong>₹{totals.allocated.toFixed(2)}</strong></div>
              <div><span>Unallocated Amount</span><strong>₹{totals.unallocated.toFixed(2)}</strong></div>
              <div><span>Remaining Supplier Balance</span><strong>₹{remainingBalance.toFixed(2)}</strong></div>
              <div className="ops-po-grand"><span>Status</span><strong>{paymentStatusLabel(locked ? status : statusValue)}</strong></div>
            </div>
          </section>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>Close</button>
          {!locked && <button type="button" className="ops-btn" disabled={saving} onClick={() => save(false)}>Save Draft</button>}
          {!locked && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save(true)}>Confirm Payment</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
