import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';
import {
  addDays,
  calcInvoiceLine,
  calcInvoiceTotals,
  creditDaysFromTerms,
  invoiceStatusLabel,
  isIntraState,
  type InvoiceLine,
} from './purchaseInvoice';

type Props = {
  editing: any;
  viewOnly?: boolean;
  onClose: () => void;
  onSaved: () => void;
};

function idOf(row: any, ...keys: string[]) {
  for (const key of keys) {
    if (row?.[key] != null && row[key] !== '') return String(row[key]);
  }
  return '';
}

export default function PurchaseInvoiceDrawer({ editing, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const posted = viewOnly || Boolean(payload.posted) || ['unpaid', 'partial', 'paid'].includes(String(editing?.status || ''));
  const [title, setTitle] = useState(editing?.title || '');
  const [supplierId, setSupplierId] = useState(String(payload.supplier_id || ''));
  const [supplierName, setSupplierName] = useState(editing?.party_name || '');
  const [invoiceNo, setInvoiceNo] = useState(payload.invoice_no || '');
  const [invoiceDate, setInvoiceDate] = useState(payload.invoice_date || todayIso());
  const [dueDate, setDueDate] = useState(payload.due_date || '');
  const [dueTouched, setDueTouched] = useState(Boolean(payload.due_date));
  const [purchaseOrderId, setPurchaseOrderId] = useState(String(payload.purchase_order_id || ''));
  const [grnIds, setGrnIds] = useState<string[]>(Array.isArray(payload.grn_ids) ? payload.grn_ids.map(String) : payload.grn_id ? [String(payload.grn_id)] : []);
  const [branchId, setBranchId] = useState(String(payload.branch_id || ''));
  const [warehouseId, setWarehouseId] = useState(String(payload.warehouse_id || ''));
  const [notes, setNotes] = useState(payload.notes || '');
  const [additional, setAdditional] = useState(payload.additional_charges != null ? String(payload.additional_charges) : '');
  const [roundOff, setRoundOff] = useState(payload.round_off != null ? String(payload.round_off) : '');
  const [roundTouched, setRoundTouched] = useState(payload.round_off != null);
  const [supplierAmount, setSupplierAmount] = useState(payload.supplier_invoice_amount != null ? String(payload.supplier_invoice_amount) : '');
  const [paymentTerms, setPaymentTerms] = useState(payload.payment_terms || '');
  const [paidAmount, setPaidAmount] = useState(payload.paid_amount != null ? String(payload.paid_amount) : '');
  const [paymentReference, setPaymentReference] = useState(payload.payment_reference || '');
  const [internalNotes, setInternalNotes] = useState(payload.internal_notes || '');
  const [invoicePdf, setInvoicePdf] = useState(payload.invoice_pdf || null);
  const [attachments, setAttachments] = useState<any[]>(Array.isArray(payload.attachments) ? payload.attachments : []);
  const [lines, setLines] = useState<InvoiceLine[]>(Array.isArray(payload.lines) ? payload.lines : []);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [company, setCompany] = useState<{ gstin?: string; state?: string }>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [invoiceWarning, setInvoiceWarning] = useState(payload.invoice_duplicate ? 'This supplier invoice number is already used.' : '');

  const supplier = suppliers.find((row) => idOf(row, 'supplierID', 'id') === supplierId);
  const intraState = isIntraState(company, supplier || {});
  const totals = useMemo(
    () => calcInvoiceTotals(lines, {
      additional_charges: additional,
      round_off: roundTouched ? roundOff : null,
      paid_amount: paidAmount,
    }, intraState),
    [lines, additional, roundOff, roundTouched, paidAmount, intraState]
  );
  const branchWarehouses = useMemo(() => {
    if (!branchId) return warehouses;
    return warehouses.filter((row) => String(row.branch_id || row.branchID || '') === branchId || (!row.branch_id && !row.branchID));
  }, [branchId, warehouses]);
  const supplierReceipts = receipts.filter((row) => !supplierName || String(row.party_name || '') === supplierName);
  const supplierOrders = purchaseOrders.filter((row) => !supplierName || String(row.party_name || '') === supplierName);
  const receivedValue = lines.reduce((sum, line) => sum + calcInvoiceLine(line).total, 0);
  const reconcileGap = supplierAmount === '' ? null : Math.abs(totals.grand_total - Number(supplierAmount || 0));

  useEffect(() => {
    apiClient.get('/panel/suppliers').then(({ data }) => setSuppliers(data.items || [])).catch(() => setSuppliers([]));
    apiClient.get('/panel/ops/purchase_orders').then(({ data }) => setPurchaseOrders(data.items || [])).catch(() => setPurchaseOrders([]));
    apiClient.get('/panel/ops/purchase_grn').then(({ data }) => {
      setReceipts((data.items || []).filter((row: any) => row.status === 'received' || row.stock_applied));
    }).catch(() => setReceipts([]));
    apiClient.get('/panel/branches').then(({ data }) => setBranches(data.items || data.branches || [])).catch(() => setBranches([]));
    apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || data.items || [])).catch(() => setWarehouses([]));
    apiClient.get('/panel/ops/purchase-tax-profile').then(({ data }) => setCompany(data.company || {})).catch(() => setCompany({}));
  }, []);

  useEffect(() => {
    if (dueTouched || !invoiceDate) return;
    setDueDate(addDays(invoiceDate, creditDaysFromTerms(paymentTerms, supplier?.credit_days)));
  }, [invoiceDate, paymentTerms, supplier?.credit_days, dueTouched]);

  const linesFromReceipts = (ids: string[]) => {
    const next: InvoiceLine[] = [];
    receipts.filter((row) => ids.includes(String(row.id))).forEach((grn) => {
      (Array.isArray(grn.payload?.lines) ? grn.payload.lines : []).forEach((line: any) => {
        const received = Math.max(0, Number(line.accepted_qty ?? line.qty) || 0);
        if (received <= 0) return;
        next.push({
          grn_id: Number(grn.id),
          grn_no: grn.doc_no,
          productID: Number(line.productID),
          productVariantID: Number(line.productVariantID),
          product_name: line.product_name,
          sku: line.sku,
          size: line.size,
          color: line.color,
          qty: received,
          received_qty: received,
          rate: Number(line.rate || 0),
          discount: Number(line.discount || 0),
          gst_rate: Number(line.gst_rate || 0),
        });
      });
    });
    return next;
  };

  const chooseSupplier = (id: string) => {
    const row = suppliers.find((item) => idOf(item, 'supplierID', 'id') === id);
    setSupplierId(id);
    setSupplierName(row?.name || '');
    setPaymentTerms(row?.payment_terms || paymentTerms);
    setDueTouched(false);
    setGrnIds([]);
    setLines([]);
  };

  const toggleGrn = (id: string) => {
    const next = grnIds.includes(id) ? grnIds.filter((item) => item !== id) : [...grnIds, id];
    setGrnIds(next);
    const selected = receipts.filter((row) => next.includes(String(row.id)));
    const first = selected[0];
    if (first) {
      setPurchaseOrderId(String(first.payload?.purchase_order_id || purchaseOrderId));
      setBranchId(String(first.payload?.branch_id || branchId));
      setWarehouseId(String(first.payload?.warehouse_id || warehouseId));
      if (!supplierName) setSupplierName(first.party_name || '');
    }
    setLines(linesFromReceipts(next));
  };

  const updateLine = (index: number, patch: Partial<InvoiceLine>) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const uploadFile = async (file: File | undefined, kind: 'invoice' | 'support') => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await apiClient.post('/panel/upload/purchase-document', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        skipLoading: true,
      } as any);
      const url = data?.data?.url || data?.url;
      if (!url) throw new Error('Upload failed');
      const stored = { url, name: data?.data?.original_name || file.name };
      if (kind === 'invoice') setInvoicePdf(stored);
      else setAttachments((prev) => [...prev, stored].slice(0, 5));
      toast.success('Document attached');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not upload document');
    } finally {
      setUploading(false);
    }
  };

  const validate = (post: boolean) => {
    if (!title.trim()) return 'Title is required';
    if (!supplierName.trim()) return 'Supplier is required';
    if (!invoiceNo.trim()) return 'Supplier invoice number is required';
    if (!invoiceDate) return 'Invoice date is required';
    if (!dueDate) return 'Due date is required';
    if (dueDate < invoiceDate) return 'Due date cannot be before the invoice date';
    if (!branchId) return 'Branch is required';
    if (!warehouseId) return 'Warehouse is required';
    if (post && supplierReceipts.length > 0 && !grnIds.length) return 'Select the goods receipt for this invoice';
    if (post && !lines.length) return 'Add the received goods before posting the invoice';
    if (lines.some((line) => Number(line.qty) > Number(line.received_qty) + 0.001)) return 'Invoice quantity cannot exceed received goods';
    if (Number(paidAmount || 0) - totals.grand_total > 0.001) return 'Paid amount cannot be higher than the grand total';
    if (post && supplierAmount !== '' && Math.abs(totals.grand_total - Number(supplierAmount)) > 1) {
      return 'Invoice total does not reconcile with the supplier invoice amount';
    }
    if (post && lines.length && Math.abs(totals.grand_total - totals.round_off - receivedValue - totals.additional_charges) > 1) {
      return 'Invoice total does not reconcile with the received goods';
    }
    return '';
  };

  const save = async (post: boolean) => {
    const error = validate(post);
    if (error) return toast.error(error);
    const branch = branches.find((row) => idOf(row, 'branchID', 'id') === branchId);
    const warehouse = warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId);
    const order = purchaseOrders.find((row) => String(row.id) === purchaseOrderId);
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        party_name: supplierName.trim(),
        status: post || posted ? totals.payment_status : 'draft',
        amount: totals.grand_total,
        payload: {
          supplier_id: supplierId || null,
          invoice_no: invoiceNo.trim(),
          invoice_date: invoiceDate,
          due_date: dueDate,
          purchase_order_id: purchaseOrderId ? Number(purchaseOrderId) : null,
          po_no: order?.doc_no || '',
          grn_ids: grnIds.map(Number),
          grn_nos: receipts.filter((row) => grnIds.includes(String(row.id))).map((row) => row.doc_no),
          branch_id: Number(branchId),
          branch_name: branch?.name || '',
          warehouse_id: Number(warehouseId),
          warehouse_name: warehouse?.name || '',
          notes: notes.trim(),
          additional_charges: totals.additional_charges,
          round_off: totals.round_off,
          supplier_invoice_amount: supplierAmount === '' ? null : Number(supplierAmount),
          payment_terms: paymentTerms.trim(),
          paid_amount: totals.paid_amount,
          balance_amount: totals.balance_amount,
          payment_status: totals.payment_status,
          payment_reference: paymentReference.trim(),
          internal_notes: internalNotes.trim(),
          invoice_pdf: invoicePdf,
          attachments,
          tax_type: intraState ? 'intra' : 'inter',
          lines,
          posted: post || posted,
        },
      };
      const response = editing?.id
        ? await apiClient.put(`/panel/ops/purchase_invoices/${editing.id}`, body)
        : await apiClient.post('/panel/ops/purchase_invoices', body);
      if (response.data?.invoice_warning) {
        setInvoiceWarning(response.data.invoice_warning);
        toast(response.data.invoice_warning);
      }
      toast.success(post ? 'Invoice posted to accounts payable' : 'Invoice saved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save purchase invoice');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Purchase Invoice</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <fieldset className="ops-drawer-lock" disabled={viewOnly}>
          <section className="ops-po-section">
            <h3>Invoice Information</h3>
            <div className="ops-po-grid">
              <label>
                Internal Invoice Number
                <input value={editing?.doc_no || 'Auto-generated'} readOnly />
              </label>
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} readOnly={posted} />
              </label>
              <label>
                Supplier
                <select value={supplierId} onChange={(e) => chooseSupplier(e.target.value)} disabled={posted}>
                  <option value="">Select supplier</option>
                  {suppliers.map((row) => (
                    <option key={idOf(row, 'supplierID', 'id')} value={idOf(row, 'supplierID', 'id')}>{row.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Supplier Invoice Number
                <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} readOnly={posted} />
              </label>
              <label>
                Invoice Date
                <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} readOnly={posted} />
              </label>
              <label>
                Due Date
                <input type="date" value={dueDate} onChange={(e) => { setDueTouched(true); setDueDate(e.target.value); }} readOnly={posted} />
              </label>
              <label>
                Purchase Order
                <select value={purchaseOrderId} onChange={(e) => setPurchaseOrderId(e.target.value)} disabled={posted}>
                  <option value="">Optional purchase order</option>
                  {supplierOrders.map((row) => (
                    <option key={row.id} value={row.id}>{row.doc_no} · {row.party_name}</option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <input value={invoiceStatusLabel(posted ? editing?.status : 'draft')} readOnly />
              </label>
              <label>
                Branch
                <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setWarehouseId(''); }} disabled={posted}>
                  <option value="">Select branch</option>
                  {branches.map((branch) => (
                    <option key={idOf(branch, 'branchID', 'id')} value={idOf(branch, 'branchID', 'id')}>{branch.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Warehouse
                <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} disabled={posted}>
                  <option value="">Select warehouse</option>
                  {branchWarehouses.map((warehouse) => (
                    <option key={idOf(warehouse, 'id', 'warehouseID')} value={idOf(warehouse, 'id', 'warehouseID')}>{warehouse.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Amount
                <input value={`₹${totals.grand_total.toFixed(2)}`} readOnly />
              </label>
              <label>
                Tax
                <input value={`₹${totals.tax_amount.toFixed(2)}`} readOnly />
              </label>
              <div className="ops-po-span">
                <span className="ops-po-hint">GRN Reference</span>
                {supplierReceipts.length === 0 && <p className="ops-po-hint">No posted goods receipt is available for this supplier yet.</p>}
                {supplierReceipts.map((row) => (
                  <label key={row.id} className="ops-check">
                    <input type="checkbox" checked={grnIds.includes(String(row.id))} disabled={posted} onChange={() => toggleGrn(String(row.id))} />
                    {row.doc_no} · {row.payload?.po_no || 'No PO'} · {row.party_name}
                  </label>
                ))}
              </div>
              <label className="ops-po-span">
                Notes
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
              {invoiceWarning && <p className="ops-po-warning ops-po-span">{invoiceWarning}</p>}
            </div>
          </section>

          <section className="ops-po-section">
            <h3>GRN / Purchase Items</h3>
            <div className="ops-po-table-wrap">
              <table className="ops-po-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>GRN</th>
                    <th>Received</th>
                    <th>Invoice Qty</th>
                    <th>Unit Cost</th>
                    <th>Discount</th>
                    <th>GST %</th>
                    <th>Taxable Amount</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 && (
                    <tr><td colSpan={9} className="ops-empty">Select a posted goods receipt to load received items.</td></tr>
                  )}
                  {lines.map((line, index) => {
                    const calc = calcInvoiceLine(line);
                    return (
                      <tr key={`${line.grn_id}-${line.productVariantID}-${index}`}>
                        <td>{line.product_name}<div>{line.color} · {line.size} · {line.sku}</div></td>
                        <td>{line.grn_no}</td>
                        <td>{line.received_qty}</td>
                        <td><input type="number" min="0" value={line.qty} disabled={posted} onChange={(e) => updateLine(index, { qty: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.rate} disabled={posted} onChange={(e) => updateLine(index, { rate: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.discount} disabled={posted} onChange={(e) => updateLine(index, { discount: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.gst_rate} disabled={posted} onChange={(e) => updateLine(index, { gst_rate: Number(e.target.value) })} /></td>
                        <td>₹{calc.taxable.toFixed(2)}</td>
                        <td>₹{calc.total.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Tax & Financial Summary</h3>
            <div className="ops-po-summary">
              <div><span>Subtotal</span><strong>₹{totals.subtotal.toFixed(2)}</strong></div>
              <div><span>Discount</span><strong>₹{totals.discount.toFixed(2)}</strong></div>
              <div><span>Taxable Amount</span><strong>₹{totals.taxable_amount.toFixed(2)}</strong></div>
              <div><span>CGST</span><strong>₹{totals.cgst.toFixed(2)}</strong></div>
              <div><span>SGST</span><strong>₹{totals.sgst.toFixed(2)}</strong></div>
              <div><span>IGST</span><strong>₹{totals.igst.toFixed(2)}</strong></div>
              <label>
                Additional Charges
                <input type="number" value={additional} disabled={posted} onChange={(e) => { setAdditional(e.target.value); setRoundTouched(false); }} />
              </label>
              <label>
                Round Off
                <input type="number" value={roundTouched ? roundOff : String(totals.round_off)} disabled={posted} onChange={(e) => { setRoundTouched(true); setRoundOff(e.target.value); }} />
              </label>
              <label>
                Supplier Invoice Amount
                <input type="number" value={supplierAmount} onChange={(e) => setSupplierAmount(e.target.value)} />
              </label>
              <div className="ops-po-grand"><span>Grand Total</span><strong>₹{totals.grand_total.toFixed(2)}</strong></div>
            </div>
            <p className="ops-po-hint">{intraState ? 'Same state supply uses CGST and SGST.' : 'Inter-state supply uses IGST.'}</p>
            {reconcileGap != null && reconcileGap > 1 && <p className="ops-po-warning">Grand total differs from the supplier invoice amount.</p>}
          </section>

          <section className="ops-po-section">
            <h3>Payment & Attachments</h3>
            <div className="ops-po-grid">
              <label>
                Payment Terms
                <input value={paymentTerms} onChange={(e) => { setPaymentTerms(e.target.value); setDueTouched(false); }} />
              </label>
              <label>
                Paid Amount
                <input type="number" min="0" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} />
              </label>
              <label>
                Balance Amount
                <input value={`₹${totals.balance_amount.toFixed(2)}`} readOnly />
              </label>
              <label>
                Payment Status
                <input value={invoiceStatusLabel(totals.payment_status)} readOnly />
              </label>
              <label>
                Payment Reference
                <input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} />
              </label>
              <label>
                Supplier Invoice PDF
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={uploading} onChange={(e) => uploadFile(e.target.files?.[0], 'invoice')} />
                {invoicePdf?.url && <a href={invoicePdf.url} target="_blank" rel="noreferrer">{invoicePdf.name || 'View invoice'}</a>}
              </label>
              <label className="ops-po-span">
                Supporting Documents
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx" disabled={uploading || attachments.length >= 5} onChange={(e) => uploadFile(e.target.files?.[0], 'support')} />
                {attachments.map((file) => (
                  <a key={file.url} href={file.url} target="_blank" rel="noreferrer">{file.name || 'View document'}</a>
                ))}
              </label>
              <label className="ops-po-span">
                Internal Notes
                <textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} />
              </label>
            </div>
          </section>
          </fieldset>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>{viewOnly ? 'Close' : 'Cancel'}</button>
          {!viewOnly && <button type="button" className="ops-btn" disabled={saving} onClick={() => save(false)}>{posted ? 'Update payment' : 'Save Draft'}</button>}
          {!viewOnly && !posted && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save(true)}>Post Invoice</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
