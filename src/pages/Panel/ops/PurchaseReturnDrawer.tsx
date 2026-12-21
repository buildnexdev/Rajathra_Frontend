/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Purchase Return Drawer component
 * Edit Date: 2026-12-17
 */
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';
import {
  RETURN_TYPES,
  calcReturnLine,
  calcReturnTotals,
  eligibleQty,
  returnStatusLabel,
  settlementLabel,
  type ReturnLine,
} from './purchaseReturn';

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

export default function PurchaseReturnDrawer({ editing, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const status = String(editing?.status || 'draft');
  const locked = viewOnly || !['draft', 'pending_approval'].includes(status);
  const settlementOpen = !viewOnly && ['confirmed', 'posted'].includes(status);
  const [title, setTitle] = useState(editing?.title || '');
  const [returnDate, setReturnDate] = useState(payload.return_date || todayIso());
  const [supplierId, setSupplierId] = useState(String(payload.supplier_id || ''));
  const [supplierName, setSupplierName] = useState(editing?.party_name || '');
  const [invoiceId, setInvoiceId] = useState(String(payload.invoice_id || ''));
  const [grnId, setGrnId] = useState(String(payload.grn_id || ''));
  const [branchId, setBranchId] = useState(String(payload.branch_id || ''));
  const [warehouseId, setWarehouseId] = useState(String(payload.warehouse_id || ''));
  const [returnType, setReturnType] = useState(payload.return_type || '');
  const [reason, setReason] = useState(payload.reason || '');
  const [notes, setNotes] = useState(payload.notes || '');
  const [inspectionStatus, setInspectionStatus] = useState(payload.inspection_status || 'pending');
  const [inspectionNotes, setInspectionNotes] = useState(payload.inspection_notes || '');
  const [photos, setPhotos] = useState<any[]>(Array.isArray(payload.photos) ? payload.photos : []);
  const [documents, setDocuments] = useState<any[]>(Array.isArray(payload.documents) ? payload.documents : []);
  const [refundExpected, setRefundExpected] = useState(payload.refund_expected != null ? String(payload.refund_expected) : '');
  const [creditExpected, setCreditExpected] = useState(Boolean(payload.credit_note_expected));
  const [replacementExpected, setReplacementExpected] = useState(Boolean(payload.replacement_expected));
  const [settlementStatus, setSettlementStatus] = useState(payload.settlement_status || 'pending');
  const [creditNoteNo, setCreditNoteNo] = useState(payload.credit_note_no || '');
  const [lines, setLines] = useState<ReturnLine[]>(Array.isArray(payload.lines) ? payload.lines : []);
  const [skuQuery, setSkuQuery] = useState('');
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const totals = useMemo(() => calcReturnTotals(lines), [lines]);
  const branchWarehouses = useMemo(() => {
    if (!branchId) return warehouses;
    return warehouses.filter((row) => String(row.branch_id || row.branchID || '') === branchId || (!row.branch_id && !row.branchID));
  }, [branchId, warehouses]);
  const supplierInvoices = invoices.filter((row) => !supplierName || row.party_name === supplierName);
  const supplierReceipts = receipts.filter((row) => !supplierName || row.party_name === supplierName);

  useEffect(() => {
    apiClient.get('/panel/suppliers').then(({ data }) => setSuppliers(data.items || [])).catch(() => setSuppliers([]));
    apiClient.get('/panel/ops/purchase_invoices').then(({ data }) => setInvoices((data.items || []).filter((row: any) => row.status !== 'draft'))).catch(() => setInvoices([]));
    apiClient.get('/panel/ops/purchase_grn').then(({ data }) => setReceipts((data.items || []).filter((row: any) => row.status === 'received' || row.stock_applied))).catch(() => setReceipts([]));
    apiClient.get('/panel/ops/purchase_returns').then(({ data }) => setReturns(data.items || [])).catch(() => setReturns([]));
    apiClient.get('/panel/branches').then(({ data }) => setBranches(data.items || data.branches || [])).catch(() => setBranches([]));
    apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || data.items || [])).catch(() => setWarehouses([]));
  }, []);

  const previouslyReturned = (variantId: number, sourceGrn: string, sourceInvoice: string) => {
    return returns.reduce((sum: number, row: any) => {
      if (editing?.id && Number(row.id) === Number(editing.id)) return sum;
      if (!['confirmed', 'posted'].includes(String(row.status))) return sum;
      const sameSource = (sourceGrn && String(row.payload?.grn_id || '') === sourceGrn) || (sourceInvoice && String(row.payload?.invoice_id || '') === sourceInvoice);
      if (!sameSource) return sum;
      return sum + (row.payload?.lines || []).reduce((lineSum: number, line: any) => Number(line.productVariantID) === variantId ? lineSum + Number(line.qty || 0) : lineSum, 0);
    }, 0);
  };

  const sourceLines = (): ReturnLine[] => {
    const grn = receipts.find((row) => String(row.id) === grnId);
    const invoice = invoices.find((row) => String(row.id) === invoiceId);
    const raw = grn ? (grn.payload?.lines || []) : (invoice?.payload?.lines || []);
    return raw.map((line: any) => {
      const received = Math.max(0, Number(grn ? (line.accepted_qty ?? line.qty) : line.qty) || 0);
      const previous = previouslyReturned(Number(line.productVariantID), grnId, invoiceId);
      return {
        productID: Number(line.productID),
        productVariantID: Number(line.productVariantID),
        warehouseID: Number(warehouseId || line.warehouseID) || undefined,
        product_name: line.product_name,
        sku: line.sku,
        size: line.size,
        color: line.color,
        received_qty: received,
        previously_returned: previous,
        qty: 0,
        rate: Number(line.rate || 0),
        gst_rate: Number(line.gst_rate || 0),
      } as ReturnLine;
    }).filter((line: ReturnLine) => line.received_qty > 0);
  };

  const applySource = (nextInvoice: string, nextGrn: string) => {
    const invoice = invoices.find((row) => String(row.id) === nextInvoice);
    const grn = receipts.find((row) => String(row.id) === nextGrn);
    const source = grn || invoice;
    if (source) {
      setSupplierName(source.party_name || supplierName);
      setBranchId(String(source.payload?.branch_id || branchId));
      setWarehouseId(String(source.payload?.warehouse_id || warehouseId));
      if (!title.trim()) setTitle(`Return ${source.doc_no}`);
    }
  };

  const chooseSupplier = (id: string) => {
    const row = suppliers.find((item) => idOf(item, 'supplierID', 'id') === id);
    setSupplierId(id);
    setSupplierName(row?.name || '');
    setInvoiceId('');
    setGrnId('');
    setLines([]);
  };

  const searchValue = skuQuery.trim().toLowerCase();
  const skuOptions = sourceLines().filter((line: ReturnLine) => {
    if (!searchValue) return false;
    return `${line.product_name} ${line.sku} ${line.size} ${line.color}`.toLowerCase().includes(searchValue);
  });

  const addLine = (line: ReturnLine) => {
    setLines((prev) => prev.some((item) => item.productVariantID === line.productVariantID) ? prev : [...prev, { ...line, qty: Math.min(1, eligibleQty(line)) }]);
    setSkuQuery('');
  };

  const updateLine = (index: number, patch: Partial<ReturnLine>) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const uploadFile = async (file: File | undefined, kind: 'photo' | 'document') => {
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
      if (kind === 'photo') setPhotos((prev) => [...prev, stored].slice(0, 5));
      else setDocuments((prev) => [...prev, stored].slice(0, 5));
      toast.success('File attached');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not upload file');
    } finally {
      setUploading(false);
    }
  };

  const validate = (submit: boolean) => {
    if (!title.trim()) return 'Title is required';
    if (!returnDate) return 'Return date is required';
    if (!supplierName.trim()) return 'Supplier is required';
    if (!branchId) return 'Branch is required';
    if (!warehouseId) return 'Warehouse is required';
    if (!returnType) return 'Return type is required';
    if (!invoiceId && !grnId) return 'Select a purchase invoice or GRN';
    if (!lines.length) return 'Add at least one product SKU';
    if (!reason.trim()) return 'Return reason is required';
    for (const line of lines) {
      if (Number(line.qty) <= 0) return 'Return quantity must be greater than zero';
      if (Number(line.qty) - eligibleQty(line) > 0.001) return `${line.product_name}: return quantity exceeds eligible received quantity`;
    }
    if (submit && inspectionStatus === 'pending') return 'Complete the quality inspection before submitting';
    return '';
  };

  const save = async (nextStatus: string) => {
    if (locked && !settlementOpen) return toast.error('This return can be changed only before confirmation');
    const error = locked ? '' : validate(nextStatus === 'pending_approval');
    if (error) return toast.error(error);
    const branch = branches.find((row) => idOf(row, 'branchID', 'id') === branchId);
    const warehouse = warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId);
    const invoice = invoices.find((row) => String(row.id) === invoiceId);
    const grn = receipts.find((row) => String(row.id) === grnId);
    setSaving(true);
    try {
      const body = {
          title: title.trim(),
          party_name: supplierName.trim(),
          status: settlementOpen ? status : nextStatus,
          amount: totals.amount,
          payload: {
            return_date: returnDate,
            supplier_id: supplierId || null,
            invoice_id: invoiceId ? Number(invoiceId) : null,
            invoice_no: invoice?.doc_no || payload.invoice_no || '',
            grn_id: grnId ? Number(grnId) : null,
            grn_no: grn?.doc_no || payload.grn_no || '',
            branch_id: Number(branchId),
            branch_name: branch?.name || '',
            warehouse_id: Number(warehouseId),
            warehouse_name: warehouse?.name || '',
            return_type: returnType,
            reason: reason.trim(),
            notes: notes.trim(),
            inspection_status: inspectionStatus,
            inspection_notes: inspectionNotes.trim(),
            photos,
            documents,
            refund_expected: refundExpected === '' ? totals.amount : Number(refundExpected),
            credit_note_expected: creditExpected,
            replacement_expected: replacementExpected,
            settlement_status: settlementStatus,
            credit_note_no: creditNoteNo.trim(),
            tax_amount: totals.tax_amount,
            lines: lines.map((line) => ({ ...line, warehouseID: Number(warehouseId) })),
          },
      };
      if (editing?.id) await apiClient.put(`/panel/ops/purchase_returns/${editing.id}`, body);
      else await apiClient.post('/panel/ops/purchase_returns', body);
      toast.success(nextStatus === 'pending_approval' ? 'Return submitted for approval' : 'Return saved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save purchase return');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Purchase Return</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <section className="ops-po-section">
            <h3>Return Information</h3>
            <div className="ops-po-grid">
              <label>
                Return Number
                <input value={editing?.doc_no || 'Auto-generated'} readOnly />
              </label>
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} readOnly={locked} />
              </label>
              <label>
                Return Date
                <input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} readOnly={locked} />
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
                Purchase Invoice
                <select value={invoiceId} disabled={locked} onChange={(e) => { setInvoiceId(e.target.value); applySource(e.target.value, grnId); setLines([]); }}>
                  <option value="">Reference invoice</option>
                  {supplierInvoices.map((row) => (
                    <option key={row.id} value={row.id}>{row.doc_no} · {row.invoice_no || row.payload?.invoice_no || row.title}</option>
                  ))}
                </select>
              </label>
              <label>
                GRN Number
                <select value={grnId} disabled={locked} onChange={(e) => { setGrnId(e.target.value); applySource(invoiceId, e.target.value); setLines([]); }}>
                  <option value="">Reference GRN</option>
                  {supplierReceipts.map((row) => (
                    <option key={row.id} value={row.id}>{row.doc_no} · {row.payload?.po_no || 'No PO'}</option>
                  ))}
                </select>
              </label>
              <label>
                Branch
                <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setWarehouseId(''); }} disabled={locked}>
                  <option value="">Select branch</option>
                  {branches.map((branch) => (
                    <option key={idOf(branch, 'branchID', 'id')} value={idOf(branch, 'branchID', 'id')}>{branch.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Warehouse
                <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} disabled={locked}>
                  <option value="">Select warehouse</option>
                  {branchWarehouses.map((warehouse) => (
                    <option key={idOf(warehouse, 'id', 'warehouseID')} value={idOf(warehouse, 'id', 'warehouseID')}>{warehouse.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Return Type
                <select value={returnType} onChange={(e) => setReturnType(e.target.value)} disabled={locked}>
                  <option value="">Select return type</option>
                  {RETURN_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <label>
                Status
                <input value={returnStatusLabel(status)} readOnly />
              </label>
              <label>
                Amount
                <input value={`₹${totals.amount.toFixed(2)}`} readOnly />
              </label>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Return Products</h3>
            <label>
              Product SKU
              <input value={skuQuery} onChange={(e) => setSkuQuery(e.target.value)} placeholder="Search product, SKU, size or colour" disabled={locked} />
            </label>
            {skuOptions.length > 0 && !locked && (
              <div className="ops-sku-list">
                {skuOptions.slice(0, 8).map((line: ReturnLine) => (
                  <button type="button" key={line.productVariantID} onClick={() => addLine(line)}>
                    <strong>{line.product_name}</strong>
                    <span>{line.color} · {line.size} · {line.sku}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="ops-po-table-wrap">
              <table className="ops-po-table">
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>Variant SKU</th>
                    <th>Size</th>
                    <th>Colour</th>
                    <th>Original Received</th>
                    <th>Previously Returned</th>
                    <th>Return Quantity</th>
                    <th>Unit Cost</th>
                    <th>Tax</th>
                    <th>Total Amount</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 && <tr><td colSpan={11} className="ops-empty">Select an invoice or GRN, then add a product SKU.</td></tr>}
                  {lines.map((line, index) => {
                    const calc = calcReturnLine(line);
                    return (
                      <tr key={`${line.productVariantID}-${index}`}>
                        <td>{line.product_name}</td>
                        <td>{line.sku}</td>
                        <td>{line.size}</td>
                        <td>{line.color}</td>
                        <td>{line.received_qty}</td>
                        <td>{line.previously_returned}</td>
                        <td><input type="number" min="0" max={eligibleQty(line)} value={line.qty} disabled={locked} onChange={(e) => updateLine(index, { qty: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.rate} disabled={locked} onChange={(e) => updateLine(index, { rate: Number(e.target.value) })} /></td>
                        <td>₹{calc.tax.toFixed(2)}</td>
                        <td>₹{calc.total.toFixed(2)}</td>
                        <td>{!locked && <button type="button" className="ops-link" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>Remove</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Reason & Inspection</h3>
            <div className="ops-po-grid">
              <label className="ops-po-span">
                Return Reason
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} readOnly={locked} />
              </label>
              <label>
                Inspection Status
                <select value={inspectionStatus} onChange={(e) => setInspectionStatus(e.target.value)} disabled={locked}>
                  <option value="pending">Pending</option>
                  <option value="passed">Passed</option>
                  <option value="failed">Failed</option>
                </select>
              </label>
              <label className="ops-po-span">
                Return Notes
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} readOnly={locked} />
              </label>
              <label className="ops-po-span">
                Inspection Notes
                <textarea value={inspectionNotes} onChange={(e) => setInspectionNotes(e.target.value)} readOnly={locked} />
              </label>
              <label>
                Product Photos
                <input type="file" accept=".jpg,.jpeg,.png,.webp" disabled={locked || uploading} onChange={(e) => uploadFile(e.target.files?.[0], 'photo')} />
                {photos.map((file) => <a key={file.url} href={file.url} target="_blank" rel="noreferrer">{file.name || 'View photo'}</a>)}
              </label>
              <label>
                Supporting Documents
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" disabled={locked || uploading} onChange={(e) => uploadFile(e.target.files?.[0], 'document')} />
                {documents.map((file) => <a key={file.url} href={file.url} target="_blank" rel="noreferrer">{file.name || 'View document'}</a>)}
              </label>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Refund / Credit Note Summary</h3>
            <div className="ops-po-grid">
              <label>
                Refund Expected
                <input type="number" value={refundExpected === '' ? String(totals.amount) : refundExpected} onChange={(e) => setRefundExpected(e.target.value)} readOnly={viewOnly || status === 'cancelled'} />
              </label>
              <label className="ops-check">
                <input type="checkbox" checked={creditExpected} disabled={viewOnly || status === 'cancelled'} onChange={(e) => setCreditExpected(e.target.checked)} />
                Credit Note Expected
              </label>
              <label className="ops-check">
                <input type="checkbox" checked={replacementExpected} disabled={viewOnly || status === 'cancelled'} onChange={(e) => setReplacementExpected(e.target.checked)} />
                Replacement Expected
              </label>
              <label>
                Settlement Status
                <select value={settlementStatus} onChange={(e) => setSettlementStatus(e.target.value)} disabled={viewOnly || status === 'cancelled'}>
                  <option value="pending">Pending</option>
                  <option value="refund_received">Refund received</option>
                  <option value="credit_note_received">Credit note received</option>
                  <option value="replacement_received">Replacement received</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
              <label>
                Supplier Credit Note Number
                <input value={creditNoteNo} onChange={(e) => setCreditNoteNo(e.target.value)} readOnly={viewOnly || status === 'cancelled'} />
              </label>
              <div className="ops-po-grand"><span>Return Value</span><strong>₹{totals.amount.toFixed(2)}</strong></div>
            </div>
            <p className="ops-po-hint">Stock is reduced only when the return is confirmed. Replacement goods are received later through a new GRN. Current settlement: {settlementLabel(settlementStatus)}.</p>
          </section>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>Cancel</button>
          {!viewOnly && !locked && <button type="button" className="ops-btn" disabled={saving} onClick={() => save('draft')}>Save Draft</button>}
          {!viewOnly && !locked && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save('pending_approval')}>Submit for Approval</button>}
          {settlementOpen && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save(status)}>Update settlement</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
