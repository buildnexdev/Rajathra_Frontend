import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { calcPoLine, calcPoTotals, todayIso, type PoLine } from './purchaseOrder';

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

export default function PurchaseOrderDrawer({ editing, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const [title, setTitle] = useState(editing?.title || '');
  const [supplierId, setSupplierId] = useState(String(payload.supplier_id || ''));
  const [supplierName, setSupplierName] = useState(editing?.party_name || payload.supplier_name || '');
  const [poDate, setPoDate] = useState(payload.po_date || todayIso());
  const [expectedDate, setExpectedDate] = useState(payload.expected_date || '');
  const [branchId, setBranchId] = useState(String(payload.branch_id || ''));
  const [warehouseId, setWarehouseId] = useState(String(payload.warehouse_id || ''));
  const [paymentTerms, setPaymentTerms] = useState(payload.payment_terms || '');
  const [notes, setNotes] = useState(payload.notes || '');
  const [additional, setAdditional] = useState(payload.additional_charges != null ? String(payload.additional_charges) : '');
  const [shipping, setShipping] = useState(payload.shipping_charges != null ? String(payload.shipping_charges) : '');
  const [roundOff, setRoundOff] = useState(payload.round_off != null ? String(payload.round_off) : '');
  const [roundTouched, setRoundTouched] = useState(payload.round_off != null);
  const [supplierRef, setSupplierRef] = useState(payload.supplier_ref || '');
  const [deliveryInstructions, setDeliveryInstructions] = useState(payload.delivery_instructions || '');
  const [internalNotes, setInternalNotes] = useState(payload.internal_notes || '');
  const [attachment, setAttachment] = useState(payload.attachment || null);
  const [lines, setLines] = useState<PoLine[]>(Array.isArray(payload.lines) ? payload.lines : []);
  const [skuQuery, setSkuQuery] = useState('');
  const [skuOptions, setSkuOptions] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    apiClient.get('/panel/suppliers').then(({ data }) => setSuppliers(data.items || data.suppliers || [])).catch(() => setSuppliers([]));
    apiClient.get('/panel/branches').then(({ data }) => setBranches(data.items || data.branches || [])).catch(() => setBranches([]));
    apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || data.items || [])).catch(() => setWarehouses([]));
  }, []);

  const branchWarehouses = useMemo(() => {
    if (!branchId) return warehouses;
    return warehouses.filter((row) => String(row.branch_id || row.branchID || '') === branchId || !row.branch_id && !row.branchID);
  }, [branchId, warehouses]);

  const totals = useMemo(
    () => calcPoTotals(lines, {
      additional_charges: additional,
      shipping_charges: shipping,
      round_off: roundTouched ? roundOff : null,
    }),
    [lines, additional, shipping, roundOff, roundTouched]
  );

  const searchSkus = async (value: string) => {
    setSkuQuery(value);
    if (value.trim().length < 1) {
      setSkuOptions([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ops/stock-options', { params: { q: value.trim() }, skipLoading: true } as any);
      const seen = new Set<number>();
      const unique = (data.items || []).filter((sku: any) => {
        const id = Number(sku.productVariantID);
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      setSkuOptions(unique);
    } catch {
      setSkuOptions([]);
    }
  };

  const addLine = (sku: any) => {
    const variantId = Number(sku.productVariantID);
    setLines((prev) => {
      if (prev.some((line) => Number(line.productVariantID) === variantId)) {
        return prev.map((line) => Number(line.productVariantID) === variantId ? { ...line, qty: Number(line.qty || 0) + 1 } : line);
      }
      const warehouse = warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId);
      return [
        ...prev,
        {
          productID: Number(sku.productID),
          productVariantID: variantId,
          warehouseID: Number(warehouseId) || undefined,
          product_name: sku.product_name,
          sku: sku.sku,
          size: sku.size,
          color: sku.color,
          warehouse_name: warehouse?.name || sku.warehouse_name,
          qty: 1,
          rate: Number(sku.purchase_price || 0),
          discount: 0,
          gst_rate: Number(sku.gst_rate || 0),
          received_qty: 0,
        },
      ];
    });
    setSkuOptions([]);
    setSkuQuery('');
  };

  const updateLine = (index: number, patch: Partial<PoLine>) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const chooseSupplier = (id: string) => {
    setSupplierId(id);
    const supplier = suppliers.find((row) => idOf(row, 'supplierID', 'id') === id);
    setSupplierName(supplier?.name || '');
    if (supplier?.payment_terms) setPaymentTerms(supplier.payment_terms);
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
      setAttachment({ url, name: data?.data?.original_name || file.name });
      toast.success('Document attached');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Could not upload document');
    } finally {
      setUploading(false);
    }
  };

  const save = async (status: 'draft' | 'pending_approval') => {
    if (!title.trim()) return toast.error('Title is required');
    if (!supplierName.trim()) return toast.error('Supplier is required');
    if (!poDate) return toast.error('PO date is required');
    if (!expectedDate) return toast.error('Expected delivery date is required');
    if (!branchId) return toast.error('Branch is required');
    if (!warehouseId) return toast.error('Warehouse is required');
    if (!lines.length) return toast.error('Add at least one product variant');
    if (lines.some((line) => Number(line.qty) <= 0)) return toast.error('Ordered quantity must be greater than zero');
    const branch = branches.find((row) => idOf(row, 'branchID', 'id') === branchId);
    const warehouse = warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId);
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        party_name: supplierName.trim(),
        status,
        amount: totals.grand_total,
        payload: {
          supplier_id: supplierId || null,
          supplier_name: supplierName.trim(),
          po_date: poDate,
          expected_date: expectedDate,
          branch_id: Number(branchId),
          branch_name: branch?.name || '',
          warehouse_id: Number(warehouseId),
          warehouse_name: warehouse?.name || '',
          payment_terms: paymentTerms.trim(),
          notes: notes.trim(),
          additional_charges: totals.additional_charges,
          shipping_charges: totals.shipping_charges,
          round_off: totals.round_off,
          supplier_ref: supplierRef.trim(),
          delivery_instructions: deliveryInstructions.trim(),
          internal_notes: internalNotes.trim(),
          attachment,
          lines: lines.map((line) => ({ ...line, warehouseID: Number(warehouseId), warehouse_name: warehouse?.name || line.warehouse_name })),
        },
      };
      if (editing?.id) await apiClient.put(`/panel/ops/purchase_orders/${editing.id}`, body);
      else await apiClient.post('/panel/ops/purchase_orders', body);
      toast.success(status === 'pending_approval' ? 'Submitted for approval' : 'Draft saved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save purchase order');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Purchase Order</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <fieldset className="ops-drawer-lock" disabled={viewOnly}>
          <section className="ops-po-section">
            <h3>Basic Information</h3>
            <div className="ops-po-grid">
              <label>
                PO Number
                <input value={editing?.doc_no || 'Auto-generated'} readOnly />
              </label>
              <label>
                Title
                <input value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label>
                Supplier
                <select value={supplierId} onChange={(e) => chooseSupplier(e.target.value)}>
                  <option value="">Select supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={idOf(supplier, 'supplierID', 'id')} value={idOf(supplier, 'supplierID', 'id')}>{supplier.name}</option>
                  ))}
                </select>
              </label>
              <label>
                PO Date
                <input type="date" value={poDate} onChange={(e) => setPoDate(e.target.value)} />
              </label>
              <label>
                Expected Delivery Date
                <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
              </label>
              <label>
                Branch
                <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setWarehouseId(''); }}>
                  <option value="">Select branch</option>
                  {branches.map((branch) => (
                    <option key={idOf(branch, 'branchID', 'id')} value={idOf(branch, 'branchID', 'id')}>{branch.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Warehouse
                <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                  <option value="">Select warehouse</option>
                  {branchWarehouses.map((warehouse) => (
                    <option key={idOf(warehouse, 'id', 'warehouseID')} value={idOf(warehouse, 'id', 'warehouseID')}>{warehouse.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Payment Terms
                <input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} placeholder="From supplier, editable" />
              </label>
              <label className="ops-po-span">
                Notes
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Product Items</h3>
            <label>
              Product / Variant SKU
              <input value={skuQuery} onChange={(e) => searchSkus(e.target.value)} placeholder="Search product, SKU, size or colour" />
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
                    <th>Variant SKU</th>
                    <th>Ordered Qty</th>
                    <th>Unit Cost</th>
                    <th>Discount</th>
                    <th>GST %</th>
                    <th>Taxable Amount</th>
                    <th>Total</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 && (
                    <tr><td colSpan={9} className="ops-empty">Search and add products. Multiple products and variants can sit on one purchase order.</td></tr>
                  )}
                  {lines.map((line, index) => {
                    const calc = calcPoLine(line);
                    return (
                      <tr key={`${line.productVariantID}-${index}`}>
                        <td>{line.product_name}</td>
                        <td>{line.color} · {line.size} · {line.sku}</td>
                        <td><input type="number" min="1" value={line.qty} onChange={(e) => updateLine(index, { qty: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.rate} onChange={(e) => updateLine(index, { rate: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.discount} onChange={(e) => updateLine(index, { discount: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.gst_rate} onChange={(e) => updateLine(index, { gst_rate: Number(e.target.value) })} /></td>
                        <td>₹{calc.taxable.toFixed(2)}</td>
                        <td>₹{calc.total.toFixed(2)}</td>
                        <td><button type="button" className="ops-link" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>Remove</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Payment & Summary</h3>
            <div className="ops-po-summary">
              <div><span>Subtotal</span><strong>₹{totals.subtotal.toFixed(2)}</strong></div>
              <div><span>Item Discount</span><strong>₹{totals.item_discount.toFixed(2)}</strong></div>
              <label>
                Additional Charges
                <input type="number" value={additional} onChange={(e) => { setAdditional(e.target.value); setRoundTouched(false); }} />
              </label>
              <div><span>GST Amount</span><strong>₹{totals.gst_amount.toFixed(2)}</strong></div>
              <label>
                Shipping Charges
                <input type="number" value={shipping} onChange={(e) => { setShipping(e.target.value); setRoundTouched(false); }} />
              </label>
              <label>
                Round Off
                <input type="number" value={roundTouched ? roundOff : String(totals.round_off)} onChange={(e) => { setRoundTouched(true); setRoundOff(e.target.value); }} />
              </label>
              <div className="ops-po-grand"><span>Grand Total</span><strong>₹{totals.grand_total.toFixed(2)}</strong></div>
            </div>
          </section>

          <section className="ops-po-section">
            <h3>Additional Information</h3>
            <div className="ops-po-grid">
              <label>
                Supplier Reference Number
                <input value={supplierRef} onChange={(e) => setSupplierRef(e.target.value)} />
              </label>
              <label>
                Attachment
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx" disabled={uploading} onChange={(e) => uploadAttachment(e.target.files?.[0])} />
                {attachment?.url && <a href={attachment.url} target="_blank" rel="noreferrer">{attachment.name || 'View attachment'}</a>}
              </label>
              <label className="ops-po-span">
                Delivery Instructions
                <textarea value={deliveryInstructions} onChange={(e) => setDeliveryInstructions(e.target.value)} />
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
          {!viewOnly && <button type="button" className="ops-btn" disabled={saving} onClick={() => save('draft')}>Save Draft</button>}
          {!viewOnly && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save('pending_approval')}>Submit for Approval</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
