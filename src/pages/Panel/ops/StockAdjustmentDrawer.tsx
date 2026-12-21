import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';
import {
  ADJUSTMENT_TYPES,
  adjustmentStatusKey,
  adjustmentStatusLabel,
  calcAdjustmentLine,
  calcAdjustmentTotals,
  type AdjustmentLine,
} from './stockAdjustment';

type Props = {
  editing: any;
  requestedBy: string;
  canApprove?: boolean;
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

export default function StockAdjustmentDrawer({ editing, requestedBy, canApprove = false, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const status = adjustmentStatusKey(editing?.status || 'draft');
  const locked = viewOnly || !['draft', 'pending_approval'].includes(status);
  const confirming = !viewOnly && status === 'approved';
  const [title, setTitle] = useState(editing?.title || '');
  const [adjustmentDate, setAdjustmentDate] = useState(payload.adjustment_date || todayIso());
  const [branchId, setBranchId] = useState(String(payload.branch_id || ''));
  const [warehouseId, setWarehouseId] = useState(String(payload.warehouse_id || ''));
  const [adjustmentType, setAdjustmentType] = useState(payload.adjustment_type || '');
  const [reason, setReason] = useState(payload.reason || '');
  const [notes, setNotes] = useState(payload.notes || '');
  const [requested, setRequested] = useState(payload.requested_by || requestedBy);
  const [approvedBy, setApprovedBy] = useState(payload.approved_by || '');
  const [adjustmentReason, setAdjustmentReason] = useState(payload.adjustment_reason || payload.reason || '');
  const [confirmationDate, setConfirmationDate] = useState(payload.confirmation_date || todayIso());
  const [attachment, setAttachment] = useState(payload.attachment || null);
  const [lines, setLines] = useState<AdjustmentLine[]>(Array.isArray(payload.lines) ? payload.lines.map((line: AdjustmentLine) => calcAdjustmentLine(line)) : []);
  const [skuQuery, setSkuQuery] = useState('');
  const [skuOptions, setSkuOptions] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    apiClient.get('/panel/branches').then(({ data }) => setBranches(data.items || data.branches || [])).catch(() => setBranches([]));
    apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || data.items || [])).catch(() => setWarehouses([]));
  }, []);

  const totals = useMemo(() => calcAdjustmentTotals(lines), [lines]);
  const branchWarehouses = warehouses.filter((row) => !branchId || String(row.branch_id || row.branchID || '') === branchId);

  const searchSkus = async (value: string) => {
    setSkuQuery(value);
    if (value.trim().length < 1) {
      setSkuOptions([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ops/stock-options', { params: { q: value.trim() }, skipLoading: true } as any);
      const rows = (data.items || []).filter((sku: any) => !warehouseId || String(sku.warehouseID) === warehouseId);
      setSkuOptions(rows);
    } catch {
      setSkuOptions([]);
    }
  };

  const addLine = (sku: any) => {
    if (!warehouseId) return toast.error('Select the warehouse first');
    const variantId = Number(sku.productVariantID);
    const system = Number(sku.available_qty || 0);
    setLines((prev) => {
      if (prev.some((line) => Number(line.productVariantID) === variantId)) return prev;
      return [...prev, calcAdjustmentLine({
        productID: Number(sku.productID),
        productVariantID: variantId,
        warehouseID: Number(warehouseId),
        product_name: sku.product_name,
        sku: sku.sku,
        size: sku.size,
        color: sku.color,
        system_stock: system,
        physical_count: system,
        difference: 0,
        adjustment_qty: 0,
        unit_cost: Number(sku.purchase_price || 0),
        total_value: 0,
        final_qty: system,
      })];
    });
    setSkuQuery('');
    setSkuOptions([]);
  };

  const updateLine = (index: number, patch: Partial<AdjustmentLine>) => {
    setLines((prev) => prev.map((line, i) => i === index ? calcAdjustmentLine({ ...line, ...patch }) : line));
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
      toast.success('Supporting document added');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not upload supporting document');
    } finally {
      setUploading(false);
    }
  };

  const validate = () => {
    if (!title.trim()) return 'Title is required';
    if (!adjustmentDate) return 'Adjustment date is required';
    if (!branchId) return 'Branch is required';
    if (!warehouseId) return 'Warehouse is required';
    if (!adjustmentType) return 'Adjustment type is required';
    if (!reason.trim()) return 'Reason is required';
    if (!requested.trim()) return 'Requested by is required';
    if (!adjustmentReason.trim()) return 'Adjustment reason is required';
    if (!lines.length) return 'Add at least one product SKU';
    for (const line of lines) {
      if (Number(line.difference) === 0) return `${line.product_name}: physical count must differ from system stock`;
      if (adjustmentType === 'stock_increase' && Number(line.difference) < 0) return `${line.product_name}: stock increase needs a higher physical count`;
      if (['stock_decrease', 'damaged_stock', 'missing_stock'].includes(adjustmentType) && Number(line.difference) > 0) {
        return `${line.product_name}: this adjustment type needs a lower physical count`;
      }
    }
    return '';
  };

  const body = () => ({
    title: title.trim(),
    status: 'draft',
    amount: totals.amount,
    qty: totals.adjusted_qty,
    payload: {
      adjustment_date: adjustmentDate,
      branch_id: Number(branchId),
      warehouse_id: Number(warehouseId),
      branch_name: branches.find((row) => idOf(row, 'branchID', 'id') === branchId)?.name || payload.branch_name || '',
      warehouse_name: warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId)?.name || payload.warehouse_name || '',
      adjustment_type: adjustmentType,
      reason: reason.trim(),
      notes: notes.trim(),
      requested_by: requested.trim(),
      approved_by: approvedBy.trim(),
      adjustment_reason: adjustmentReason.trim(),
      confirmation_date: confirmationDate,
      attachment,
      lines: lines.map((line) => calcAdjustmentLine({ ...line, warehouseID: Number(warehouseId) })),
    },
  });

  const save = async (nextStatus: string) => {
    if (locked) return toast.error('This adjustment can be changed only before approval');
    const error = validate();
    if (error) return toast.error(error);
    setSaving(true);
    try {
      if (editing?.id) await apiClient.put(`/panel/ops/stock_adjustment/${editing.id}`, body());
      else {
        const { data } = await apiClient.post('/panel/ops/stock_adjustment', body());
        if (nextStatus === 'pending_approval' && data.item?.id) {
          await apiClient.post(`/panel/ops/stock_adjustment/${data.item.id}/status`, { status: 'pending_approval' });
        }
      }
      if (editing?.id && nextStatus === 'pending_approval') {
        await apiClient.post(`/panel/ops/stock_adjustment/${editing.id}/status`, { status: 'pending_approval' });
      }
      toast.success(nextStatus === 'pending_approval' ? 'Adjustment submitted for approval' : 'Adjustment saved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save stock adjustment');
    } finally {
      setSaving(false);
    }
  };

  const approve = async () => {
    if (!approvedBy.trim()) return toast.error('Approved by is required');
    setSaving(true);
    try {
      await apiClient.post(`/panel/ops/stock_adjustment/${editing.id}/status`, {
        status: 'approved',
        approved_by: approvedBy.trim(),
      });
      toast.success('Adjustment approved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not approve stock adjustment');
    } finally {
      setSaving(false);
    }
  };

  const updateLedger = async () => {
    if (!approvedBy.trim()) return toast.error('Approved by is required');
    if (!confirmationDate) return toast.error('Confirmation date is required');
    setSaving(true);
    try {
      await apiClient.post(`/panel/ops/stock_adjustment/${editing.id}/status`, {
        status: 'ledger_updated',
        approved_by: approvedBy.trim(),
        confirmation_date: confirmationDate,
        adjustment_reason: adjustmentReason.trim(),
        attachment,
      });
      toast.success('Stock ledger updated');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update the stock ledger');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Stock Adjustment</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <fieldset className="ops-drawer-lock" disabled={locked}>
            <section className="ops-po-section">
              <h3>Adjustment Information</h3>
              <div className="ops-po-grid">
                <label>
                  Adjustment Number
                  <input value={editing?.doc_no || 'Auto-generated'} readOnly />
                </label>
                <label>
                  Title
                  <input value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label>
                  Adjustment Date
                  <input type="date" value={adjustmentDate} onChange={(e) => setAdjustmentDate(e.target.value)} />
                </label>
                <label>
                  Status
                  <input value={adjustmentStatusLabel(status)} readOnly />
                </label>
                <label>
                  Branch
                  <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setWarehouseId(''); }}>
                    <option value="">Select branch</option>
                    {branches.map((row) => <option key={idOf(row, 'branchID', 'id')} value={idOf(row, 'branchID', 'id')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  Warehouse
                  <select value={warehouseId} onChange={(e) => { setWarehouseId(e.target.value); setLines([]); }}>
                    <option value="">Select warehouse</option>
                    {branchWarehouses.map((row) => <option key={idOf(row, 'id', 'warehouseID')} value={idOf(row, 'id', 'warehouseID')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  Adjustment Type
                  <select value={adjustmentType} onChange={(e) => setAdjustmentType(e.target.value)}>
                    <option value="">Select type</option>
                    {ADJUSTMENT_TYPES.map((row) => <option key={row.key} value={row.key}>{row.label}</option>)}
                  </select>
                </label>
                <label className="ops-po-span">
                  Reason
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
                <label className="ops-po-span">
                  Notes
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                </label>
              </div>
            </section>

            <section className="ops-po-section">
              <h3>Product & Quantity</h3>
              <label>
                Product / SKU Search
                <input value={skuQuery} onChange={(e) => searchSkus(e.target.value)} placeholder="Search product, SKU, size or colour" />
              </label>
              {skuOptions.length > 0 && (
                <div className="ops-sku-list">
                  {skuOptions.slice(0, 8).map((sku) => (
                    <button type="button" key={`${sku.inventory_id}-${sku.productVariantID}`} onClick={() => addLine(sku)}>
                      <strong>{sku.product_name}</strong>
                      <span>{sku.color} · {sku.size} · {sku.sku} · {sku.warehouse_name} · {sku.available_qty}</span>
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
                      <th>System Stock</th>
                      <th>Physical Count</th>
                      <th>Difference</th>
                      <th>Adjustment Qty</th>
                      <th>Unit Cost</th>
                      <th>Total Value</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.length === 0 && <tr><td colSpan={9}>Search and select a product SKU.</td></tr>}
                    {lines.map((line, index) => (
                      <tr key={line.productVariantID}>
                        <td>{line.product_name}</td>
                        <td>{line.sku} · {line.color} / {line.size}</td>
                        <td>{line.system_stock}</td>
                        <td><input type="number" min="0" value={line.physical_count} onChange={(e) => updateLine(index, { physical_count: Number(e.target.value) })} /></td>
                        <td>{line.difference}</td>
                        <td>{line.adjustment_qty}</td>
                        <td>₹{Number(line.unit_cost || 0).toFixed(2)}</td>
                        <td>₹{Number(line.total_value || 0).toFixed(2)}</td>
                        <td><button type="button" className="ops-link" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>Remove</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ops-po-summary">
                <div><span>Stock Increased</span><strong>{totals.increased_qty}</strong></div>
                <div><span>Stock Decreased</span><strong>{totals.decreased_qty}</strong></div>
                <div className="ops-po-grand"><span>Adjustment Value</span><strong>₹{totals.amount.toFixed(2)}</strong></div>
              </div>
              <p className="ops-po-hint">Difference is physical count minus system stock. Adjustment quantity and value are calculated from stock valuation.</p>
            </section>
          </fieldset>

          <section className="ops-po-section">
            <h3>Approval & Confirmation</h3>
            <div className="ops-po-grid">
              <label>
                Requested By
                <input value={requested} onChange={(e) => setRequested(e.target.value)} readOnly={locked && !confirming} />
              </label>
              <label>
                Approved By
                <input value={approvedBy} onChange={(e) => setApprovedBy(e.target.value)} readOnly={viewOnly || (!confirming && status !== 'pending_approval')} />
              </label>
              <label className="ops-po-span">
                Adjustment Reason
                <textarea value={adjustmentReason} onChange={(e) => setAdjustmentReason(e.target.value)} readOnly={locked && !confirming} />
              </label>
              <label>
                Supporting Document / Photo
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx" disabled={uploading || (locked && !confirming)} onChange={(e) => uploadAttachment(e.target.files?.[0])} />
                {attachment?.url && <a href={attachment.url} target="_blank" rel="noreferrer">{attachment.name || 'View document'}</a>}
              </label>
              <label>
                Confirmation Date
                <input type="date" value={confirmationDate} onChange={(e) => setConfirmationDate(e.target.value)} readOnly={!confirming} />
              </label>
            </div>
            <p className="ops-po-hint">Positive and negative adjustments both need approval before the stock ledger is updated.</p>
          </section>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>{viewOnly || (locked && !confirming) ? 'Close' : 'Cancel'}</button>
          {!locked && <button type="button" className="ops-btn" disabled={saving} onClick={() => save('draft')}>Save Draft</button>}
          {!locked && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save('pending_approval')}>Submit for Approval</button>}
          {!viewOnly && canApprove && status === 'pending_approval' && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={approve}>Approve</button>}
          {!viewOnly && canApprove && confirming && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={updateLedger}>Update Stock Ledger</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
