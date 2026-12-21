import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { poStatusKey, todayIso } from './purchaseOrder';
import { calcGrnSummary, remainingQty, type GrnLine } from './goodsReceipt';

type Props = {
  editing: any;
  receivedBy: string;
  canAllowOverReceipt: boolean;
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

function asLines(payload: any): GrnLine[] {
  return (Array.isArray(payload?.lines) ? payload.lines : []).map((line: any) => ({
    productID: Number(line.productID),
    productVariantID: Number(line.productVariantID),
    warehouseID: line.warehouseID,
    product_name: line.product_name || '',
    sku: line.sku || '',
    size: line.size || '',
    color: line.color || '',
    warehouse_name: line.warehouse_name || '',
    ordered_qty: Number(line.ordered_qty ?? line.ordered ?? 0),
    previously_received: Number(line.previously_received ?? line.received_qty ?? 0),
    qty: Number(line.qty || 0),
    accepted_qty: Number(line.accepted_qty ?? line.qty ?? 0),
    rejected_qty: Number(line.rejected_qty || 0),
    damaged_qty: Number(line.damaged_qty || 0),
    rate: Number(line.rate || 0),
    batch_no: line.batch_no || '',
    expiry_date: line.expiry_date || '',
    expiry_relevant: Boolean(line.expiry_relevant),
  }));
}

export default function GoodsReceiptDrawer({ editing, receivedBy, canAllowOverReceipt, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const posted = Boolean(editing?.stock_applied) || ['received', 'reversed'].includes(String(editing?.status || ''));
  const [title, setTitle] = useState(editing?.title || '');
  const [grnDate, setGrnDate] = useState(payload.grn_date || todayIso());
  const [purchaseOrderId, setPurchaseOrderId] = useState(String(payload.purchase_order_id || ''));
  const [poNo, setPoNo] = useState(payload.po_no || '');
  const [supplier, setSupplier] = useState(editing?.party_name || payload.supplier_name || '');
  const [branchId, setBranchId] = useState(String(payload.branch_id || ''));
  const [warehouseId, setWarehouseId] = useState(String(payload.warehouse_id || ''));
  const [invoiceNo, setInvoiceNo] = useState(payload.supplier_invoice_no || '');
  const [notes, setNotes] = useState(payload.notes || '');
  const [allowOverReceipt, setAllowOverReceipt] = useState(Boolean(payload.allow_over_receipt));
  const [inspectionStatus, setInspectionStatus] = useState(payload.inspection_status || 'pending');
  const [inspectionResult, setInspectionResult] = useState(payload.inspection_result || 'pending');
  const [rejectionReason, setRejectionReason] = useState(payload.rejection_reason || '');
  const [inspectionNotes, setInspectionNotes] = useState(payload.inspection_notes || '');
  const [attachments, setAttachments] = useState<any[]>(Array.isArray(payload.attachments) ? payload.attachments : payload.attachment ? [payload.attachment] : []);
  const [lines, setLines] = useState<GrnLine[]>(asLines(payload));
  const [skuQuery, setSkuQuery] = useState('');
  const [skuOptions, setSkuOptions] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [invoiceWarning, setInvoiceWarning] = useState(payload.invoice_duplicate ? 'This supplier invoice number is already used on another goods receipt.' : '');

  const receiver = payload.received_by || receivedBy || 'Current user';
  const summary = useMemo(() => calcGrnSummary(lines), [lines]);
  const branchWarehouses = useMemo(() => {
    if (!branchId) return warehouses;
    return warehouses.filter((row) => String(row.branch_id || row.branchID || '') === branchId || (!row.branch_id && !row.branchID));
  }, [branchId, warehouses]);

  useEffect(() => {
    apiClient.get('/panel/ops/purchase_orders').then(({ data }) => {
      const currentId = String(payload.purchase_order_id || '');
      setPurchaseOrders((data.items || []).filter((row: any) => ['approved', 'partially_received'].includes(poStatusKey(row.status)) || String(row.id) === currentId));
    }).catch(() => setPurchaseOrders([]));
    apiClient.get('/panel/branches').then(({ data }) => setBranches(data.items || data.branches || [])).catch(() => setBranches([]));
    apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || data.items || [])).catch(() => setWarehouses([]));
  }, [payload.purchase_order_id]);

  const selectedPo = purchaseOrders.find((row) => String(row.id) === purchaseOrderId);

  const linesFromPo = (po: any) => {
    const warehouse = warehouses.find((row) => idOf(row, 'id', 'warehouseID') === String(po?.payload?.warehouse_id || warehouseId));
    return (Array.isArray(po?.payload?.lines) ? po.payload.lines : []).map((line: any) => {
      const previously = Math.max(0, Number(line.received_qty) || 0);
      const remaining = Math.max(0, Number(line.qty || 0) - previously);
      return {
        productID: Number(line.productID),
        productVariantID: Number(line.productVariantID),
        warehouseID: Number(po.payload?.warehouse_id || line.warehouseID) || undefined,
        product_name: line.product_name,
        sku: line.sku,
        size: line.size,
        color: line.color,
        warehouse_name: warehouse?.name || line.warehouse_name || po.payload?.warehouse_name,
        ordered_qty: Number(line.qty || 0),
        previously_received: previously,
        qty: remaining,
        accepted_qty: remaining,
        rejected_qty: 0,
        damaged_qty: 0,
        rate: Number(line.rate || 0),
        batch_no: '',
        expiry_date: '',
        expiry_relevant: Boolean(line.expiry_relevant),
      } as GrnLine;
    }).filter((line: GrnLine) => remainingQty(line) > 0 || allowOverReceipt);
  };

  const choosePurchaseOrder = (id: string) => {
    setPurchaseOrderId(id);
    const po = purchaseOrders.find((row) => String(row.id) === id);
    if (!po) {
      setPoNo('');
      setSupplier('');
      setLines([]);
      return;
    }
    setPoNo(po.doc_no || '');
    setSupplier(po.party_name || po.payload?.supplier_name || '');
    setBranchId(String(po.payload?.branch_id || ''));
    setWarehouseId(String(po.payload?.warehouse_id || ''));
    if (!title.trim()) setTitle(`GRN ${po.doc_no}`);
    setLines(linesFromPo(po));
  };

  const updateLine = (index: number, patch: Partial<GrnLine>) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const searchSkus = async (value: string) => {
    setSkuQuery(value);
    if (!purchaseOrderId) {
      setSkuOptions([]);
      return;
    }
    if (value.trim().length < 1) {
      setSkuOptions([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ops/stock-options', { params: { q: value.trim() }, skipLoading: true } as any);
      const allowed = new Set((selectedPo?.payload?.lines || []).map((line: any) => Number(line.productVariantID)));
      const seen = new Set<number>();
      setSkuOptions((data.items || []).filter((sku: any) => {
        const id = Number(sku.productVariantID);
        if (!allowed.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      }));
    } catch {
      setSkuOptions([]);
    }
  };

  const addLine = (sku: any) => {
    const variantId = Number(sku.productVariantID);
    setLines((prev) => {
      if (prev.some((line) => Number(line.productVariantID) === variantId)) return prev;
      const source = (selectedPo?.payload?.lines || []).find((line: any) => Number(line.productVariantID) === variantId);
      if (!source) return prev;
      const previously = Math.max(0, Number(source.received_qty) || 0);
      const remaining = Math.max(0, Number(source.qty || 0) - previously);
      return [...prev, {
        productID: Number(source.productID),
        productVariantID: variantId,
        warehouseID: Number(warehouseId) || undefined,
        product_name: source.product_name || sku.product_name,
        sku: source.sku || sku.sku,
        size: source.size || sku.size,
        color: source.color || sku.color,
        warehouse_name: source.warehouse_name,
        ordered_qty: Number(source.qty || 0),
        previously_received: previously,
        qty: remaining || 1,
        accepted_qty: remaining || 1,
        rejected_qty: 0,
        damaged_qty: 0,
        rate: Number(source.rate || sku.purchase_price || 0),
        batch_no: '',
        expiry_date: '',
        expiry_relevant: Boolean(source.expiry_relevant || /food|cosmetic|medicine|grocery|dairy|beverage|pharma|perish/i.test(`${sku.category_name || ''} ${sku.product_type_name || ''} ${sku.product_name || ''}`)),
      }];
    });
    setSkuOptions([]);
    setSkuQuery('');
  };

  const uploadAttachment = async (file?: File) => {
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
      setAttachments((prev) => [...prev, { url, name: data?.data?.original_name || file.name }].slice(0, 5));
      toast.success('Attachment added');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Could not upload attachment');
    } finally {
      setUploading(false);
    }
  };

  const validate = (confirm: boolean) => {
    if (!title.trim()) return 'Title is required';
    if (!grnDate) return 'GRN date is required';
    if (!purchaseOrderId) return 'Purchase order is required';
    if (!branchId) return 'Branch is required';
    if (!warehouseId) return 'Warehouse is required';
    if (!lines.length) return 'Add at least one size and colour SKU';
    for (const line of lines) {
      const now = Number(line.qty) || 0;
      const accepted = Number(line.accepted_qty) || 0;
      const rejected = Number(line.rejected_qty) || 0;
      const damaged = Number(line.damaged_qty) || 0;
      if (now < 0 || accepted < 0 || rejected < 0 || damaged < 0) return 'Quantities cannot be negative';
      if (Math.abs(accepted + rejected + damaged - now) > 0.001) {
        return `${line.product_name}: accepted, rejected and damaged quantities must equal now received`;
      }
      if (!allowOverReceipt && accepted + damaged - remainingQty(line) > 0.001) {
        return `${line.product_name}: received quantity cannot exceed the remaining purchase order quantity`;
      }
    }
    if (summary.current_received <= 0) return 'Enter the quantity received now';
    if ((summary.rejected_qty > 0 || summary.damaged_qty > 0) && !rejectionReason.trim()) return 'Rejection reason is required';
    if (confirm && inspectionStatus === 'pending') return 'Set the inspection status before confirming';
    if (confirm && inspectionResult === 'pending') return 'Mark the inspection as accepted or rejected before confirming';
    return '';
  };

  const save = async (confirm: boolean) => {
    if (posted) return toast.error('Posted goods receipts can be changed only through reversal');
    const error = validate(confirm);
    if (error) return toast.error(error);
    const branch = branches.find((row) => idOf(row, 'branchID', 'id') === branchId);
    const warehouse = warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId);
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        party_name: supplier.trim(),
        status: 'draft',
        amount: summary.received_value,
        payload: {
          grn_date: grnDate,
          purchase_order_id: Number(purchaseOrderId),
          po_no: poNo,
          supplier_name: supplier.trim(),
          branch_id: Number(branchId),
          branch_name: branch?.name || '',
          warehouse_id: Number(warehouseId),
          warehouse_name: warehouse?.name || '',
          supplier_invoice_no: invoiceNo.trim(),
          received_by: receiver,
          notes: notes.trim(),
          allow_over_receipt: canAllowOverReceipt && allowOverReceipt,
          inspection_status: inspectionStatus,
          inspection_result: inspectionResult,
          rejection_reason: rejectionReason.trim(),
          inspection_notes: inspectionNotes.trim(),
          attachments,
          lines: lines.map((line) => ({
            ...line,
            warehouseID: Number(warehouseId),
            warehouse_name: warehouse?.name || line.warehouse_name,
          })),
        },
      };
      const response = editing?.id
        ? await apiClient.put(`/panel/ops/purchase_grn/${editing.id}`, body)
        : await apiClient.post('/panel/ops/purchase_grn', body);
      const saved = response.data?.item;
      if (response.data?.invoice_warning) {
        setInvoiceWarning(response.data.invoice_warning);
        toast(response.data.invoice_warning);
      }
      if (confirm) {
        const id = saved?.id || editing?.id;
        await apiClient.post(`/panel/ops/purchase_grn/${id}/apply`);
        toast.success('Goods receipt confirmed and stock posted');
      } else {
        toast.success('Goods receipt saved');
      }
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save goods receipt');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po is-grn" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Goods Receipt (GRN)</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <fieldset className="ops-drawer-lock" disabled={viewOnly}>
          <section className="ops-po-section">
            <h3>Basic Information</h3>
            <div className="ops-po-grid">
              <label>
                GRN Number
                <input value={editing?.doc_no || 'Auto-generated'} readOnly />
              </label>
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} readOnly={posted} />
              </label>
              <label>
                GRN Date
                <input type="date" value={grnDate} onChange={(e) => setGrnDate(e.target.value)} readOnly={posted} />
              </label>
              <label>
                Purchase Order
                <select value={purchaseOrderId} onChange={(e) => choosePurchaseOrder(e.target.value)} disabled={posted}>
                  <option value="">Select approved purchase order</option>
                  {purchaseOrders.map((po) => (
                    <option key={po.id} value={po.id}>{po.doc_no} · {po.party_name || 'Supplier'}</option>
                  ))}
                </select>
              </label>
              <label>
                Supplier
                <input value={supplier} readOnly />
              </label>
              <label>
                Status
                <input value={posted ? (editing?.status === 'reversed' ? 'Reversed' : 'Received') : 'Draft'} readOnly />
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
                Supplier Invoice Number
                <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} readOnly={posted} />
              </label>
              <label>
                Received By
                <input value={receiver} readOnly />
              </label>
              <label>
                Amount
                <input value={`₹${summary.received_value.toFixed(2)}`} readOnly />
              </label>
              {canAllowOverReceipt && (
                <label className="ops-check">
                  <input type="checkbox" checked={allowOverReceipt} disabled={posted} onChange={(e) => setAllowOverReceipt(e.target.checked)} />
                  Allow authorized over-receipt
                </label>
              )}
              <label className="ops-po-span">
                Notes
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} readOnly={posted} />
              </label>
              {invoiceWarning && <p className="ops-po-warning ops-po-span">{invoiceWarning}</p>}
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Received Products</h3>
            <label>
              Add Size / Colour SKU
              <input value={skuQuery} onChange={(e) => searchSkus(e.target.value)} placeholder="Search product, SKU or barcode" disabled={posted} />
            </label>
            {skuOptions.length > 0 && (
              <div className="ops-sku-list">
                {skuOptions.slice(0, 8).map((sku) => (
                  <button type="button" key={sku.productVariantID} onClick={() => addLine(sku)}>
                    <strong>{sku.product_name}</strong>
                    <span>{sku.color} · {sku.size} · {sku.sku}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="ops-po-table-wrap">
              <table className="ops-po-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Ordered</th>
                    <th>Received Previously</th>
                    <th>Now Received</th>
                    <th>Accepted</th>
                    <th>Rejected</th>
                    <th>Damaged</th>
                    <th>Unit Cost</th>
                    <th>Batch / Lot</th>
                    <th>Expiry Date</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 && (
                    <tr><td colSpan={11} className="ops-empty">Select a purchase order to load its products.</td></tr>
                  )}
                  {lines.map((line, index) => (
                    <tr key={`${line.productVariantID}-${index}`}>
                      <td>{line.product_name}<div>{line.color} · {line.size} · {line.sku}</div></td>
                      <td>{line.ordered_qty}</td>
                      <td>{line.previously_received}</td>
                      <td><input type="number" min="0" value={line.qty} disabled={posted} onChange={(e) => updateLine(index, { qty: Number(e.target.value) })} /></td>
                      <td><input type="number" min="0" value={line.accepted_qty} disabled={posted} onChange={(e) => updateLine(index, { accepted_qty: Number(e.target.value) })} /></td>
                      <td><input type="number" min="0" value={line.rejected_qty} disabled={posted} onChange={(e) => updateLine(index, { rejected_qty: Number(e.target.value) })} /></td>
                      <td><input type="number" min="0" value={line.damaged_qty} disabled={posted} onChange={(e) => updateLine(index, { damaged_qty: Number(e.target.value) })} /></td>
                      <td><input type="number" min="0" value={line.rate} disabled={posted} onChange={(e) => updateLine(index, { rate: Number(e.target.value) })} /></td>
                      <td><input className="is-wide" value={line.batch_no || ''} disabled={posted} onChange={(e) => updateLine(index, { batch_no: e.target.value })} /></td>
                      <td>
                        {line.expiry_relevant ? (
                          <input type="date" value={line.expiry_date || ''} disabled={posted} onChange={(e) => updateLine(index, { expiry_date: e.target.value })} />
                        ) : '—'}
                      </td>
                      <td>{!posted && <button type="button" className="ops-link" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>Remove</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Quality Inspection</h3>
            <div className="ops-po-grid">
              <label>
                Inspection Status
                <select value={inspectionStatus} disabled={posted} onChange={(e) => setInspectionStatus(e.target.value)}>
                  <option value="pending">Pending</option>
                  <option value="passed">Passed</option>
                  <option value="failed">Failed</option>
                  <option value="partial">Partial</option>
                </select>
              </label>
              <label>
                Accepted / Rejected
                <select value={inspectionResult} disabled={posted} onChange={(e) => setInspectionResult(e.target.value)}>
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="partial">Partial</option>
                </select>
              </label>
              <label className="ops-po-span">
                Rejection Reason
                <textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} readOnly={posted} />
              </label>
              <label className="ops-po-span">
                Inspection Notes
                <textarea value={inspectionNotes} onChange={(e) => setInspectionNotes(e.target.value)} readOnly={posted} />
              </label>
              <label className="ops-po-span">
                Attachment / Product Photos
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={posted || uploading || attachments.length >= 5} onChange={(e) => uploadAttachment(e.target.files?.[0])} />
                {attachments.map((file) => (
                  <a key={file.url} href={file.url} target="_blank" rel="noreferrer">{file.name || 'View attachment'}</a>
                ))}
              </label>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Summary & Confirmation</h3>
            <div className="ops-po-summary">
              <div><span>Total Ordered Quantity</span><strong>{summary.ordered_qty}</strong></div>
              <div><span>Previously Received</span><strong>{summary.previously_received}</strong></div>
              <div><span>Current Received</span><strong>{summary.current_received}</strong></div>
              <div><span>Accepted Quantity</span><strong>{summary.accepted_qty}</strong></div>
              <div><span>Rejected Quantity</span><strong>{summary.rejected_qty}</strong></div>
              <div className="ops-po-grand"><span>Total Received Value</span><strong>₹{summary.received_value.toFixed(2)}</strong></div>
            </div>
            <p className="ops-po-hint">Accepted goods increase the selected warehouse stock only after this goods receipt is confirmed. Rejected and damaged goods do not increase sellable stock.</p>
          </section>
          </fieldset>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>{viewOnly ? 'Close' : 'Cancel'}</button>
          {!viewOnly && !posted && <button type="button" className="ops-btn" disabled={saving} onClick={() => save(false)}>Save Draft</button>}
          {!viewOnly && !posted && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save(true)}>Confirm GRN</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
