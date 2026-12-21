import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';
import {
  TRANSFER_REASONS,
  calcTransferLine,
  calcTransferTotals,
  transferStatusKey,
  transferStatusLabel,
  type TransferLine,
} from './stockTransfer';

type Props = {
  editing: any;
  requestedBy: string;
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

export default function StockTransferDrawer({ editing, requestedBy, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const status = transferStatusKey(editing?.status || 'draft');
  const locked = viewOnly || !['draft', 'pending_approval'].includes(status);
  const receiving = !viewOnly && ['in_transit', 'partially_received'].includes(status);
  const [title, setTitle] = useState(editing?.title || '');
  const [transferDate, setTransferDate] = useState(payload.transfer_date || todayIso());
  const [fromBranchId, setFromBranchId] = useState(String(payload.from_branch_id || ''));
  const [fromWarehouseId, setFromWarehouseId] = useState(String(payload.from_warehouse_id || ''));
  const [toBranchId, setToBranchId] = useState(String(payload.to_branch_id || ''));
  const [toWarehouseId, setToWarehouseId] = useState(String(payload.to_warehouse_id || ''));
  const [reason, setReason] = useState(payload.transfer_reason || '');
  const [expectedDate, setExpectedDate] = useState(payload.expected_arrival_date || '');
  const [notes, setNotes] = useState(payload.notes || '');
  const [requested, setRequested] = useState(payload.requested_by || requestedBy);
  const [approvedBy, setApprovedBy] = useState(payload.approved_by || '');
  const [dispatchedBy, setDispatchedBy] = useState(payload.dispatched_by || '');
  const [receivedBy, setReceivedBy] = useState(payload.received_by || requestedBy);
  const [dispatchDate, setDispatchDate] = useState(payload.dispatch_date || '');
  const [receivedDate, setReceivedDate] = useState(payload.received_date || todayIso());
  const [vehicleRef, setVehicleRef] = useState(payload.vehicle_ref || '');
  const [attachment, setAttachment] = useState(payload.attachment || null);
  const [receiveNotes, setReceiveNotes] = useState(payload.receive_notes || '');
  const [lines, setLines] = useState<TransferLine[]>(Array.isArray(payload.lines) ? payload.lines.map((line: TransferLine) => calcTransferLine({ ...line, receive_now: 0, reject_now: 0 })) : []);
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

  const totals = useMemo(() => calcTransferTotals(lines), [lines]);
  const fromWarehouses = warehouses.filter((row) => !fromBranchId || String(row.branch_id || row.branchID || '') === fromBranchId);
  const toWarehouses = warehouses.filter((row) => !toBranchId || String(row.branch_id || row.branchID || '') === toBranchId);

  const searchSkus = async (value: string) => {
    setSkuQuery(value);
    if (value.trim().length < 1) {
      setSkuOptions([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ops/stock-options', { params: { q: value.trim() }, skipLoading: true } as any);
      const rows = (data.items || []).filter((sku: any) => !fromWarehouseId || String(sku.warehouseID) === fromWarehouseId);
      setSkuOptions(rows);
    } catch {
      setSkuOptions([]);
    }
  };

  const addLine = (sku: any) => {
    if (!fromWarehouseId || !toWarehouseId) return toast.error('Select the source and destination warehouses first');
    const variantId = Number(sku.productVariantID);
    setLines((prev) => {
      if (prev.some((line) => Number(line.productVariantID) === variantId)) {
        return prev.map((line) => Number(line.productVariantID) === variantId ? calcTransferLine({ ...line, qty: Number(line.qty || 0) + 1 }) : line);
      }
      return [...prev, calcTransferLine({
        productID: Number(sku.productID),
        productVariantID: variantId,
        warehouseID: Number(fromWarehouseId),
        toWarehouseID: Number(toWarehouseId),
        product_name: sku.product_name,
        sku: sku.sku,
        size: sku.size,
        color: sku.color,
        available_qty: Number(sku.available_qty || 0),
        qty: 1,
        unit_cost: Number(sku.purchase_price || 0),
        line_total: 0,
        received_qty: 0,
        rejected_qty: 0,
      })];
    });
    setSkuQuery('');
    setSkuOptions([]);
  };

  const updateLine = (index: number, patch: Partial<TransferLine>) => {
    setLines((prev) => prev.map((line, i) => i === index ? calcTransferLine({ ...line, ...patch }) : line));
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
      toast.success('Attachment added');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not upload attachment');
    } finally {
      setUploading(false);
    }
  };

  const validate = () => {
    if (!title.trim()) return 'Title is required';
    if (!transferDate) return 'Transfer date is required';
    if (!fromBranchId || !fromWarehouseId) return 'From branch and warehouse are required';
    if (!toBranchId || !toWarehouseId) return 'To branch and warehouse are required';
    if (fromBranchId === toBranchId && fromWarehouseId === toWarehouseId) return 'Source and destination cannot be the same branch and warehouse';
    if (fromWarehouseId === toWarehouseId) return 'Source and destination warehouses must be different';
    if (!reason) return 'Transfer reason is required';
    if (!lines.length) return 'Add at least one product SKU';
    for (const line of lines) {
      if (Number(line.qty) <= 0) return 'Transfer quantity must be greater than zero';
      if (Number(line.qty) - Number(line.available_qty) > 0.001) return `${line.product_name}: transfer quantity cannot exceed available stock`;
    }
    return '';
  };

  const body = (nextStatus: string) => ({
    title: title.trim(),
    status: nextStatus,
    amount: totals.amount,
    qty: totals.qty,
    payload: {
      transfer_date: transferDate,
      from_branch_id: Number(fromBranchId),
      from_warehouse_id: Number(fromWarehouseId),
      to_branch_id: Number(toBranchId),
      to_warehouse_id: Number(toWarehouseId),
      from_branch_name: branches.find((row) => idOf(row, 'branchID', 'id') === fromBranchId)?.name || payload.from_branch_name || '',
      from_warehouse_name: warehouses.find((row) => idOf(row, 'id', 'warehouseID') === fromWarehouseId)?.name || payload.from_warehouse_name || '',
      to_branch_name: branches.find((row) => idOf(row, 'branchID', 'id') === toBranchId)?.name || payload.to_branch_name || '',
      to_warehouse_name: warehouses.find((row) => idOf(row, 'id', 'warehouseID') === toWarehouseId)?.name || payload.to_warehouse_name || '',
      transfer_reason: reason,
      expected_arrival_date: expectedDate,
      notes: notes.trim(),
      requested_by: requested.trim(),
      approved_by: approvedBy.trim(),
      dispatched_by: dispatchedBy.trim(),
      received_by: receivedBy.trim(),
      dispatch_date: dispatchDate,
      received_date: receivedDate,
      vehicle_ref: vehicleRef.trim(),
      attachment,
      receive_notes: receiveNotes.trim(),
      lines: lines.map((line) => calcTransferLine({ ...line, warehouseID: Number(fromWarehouseId), toWarehouseID: Number(toWarehouseId) })),
    },
  });

  const save = async (nextStatus: string) => {
    if (locked) return toast.error('This transfer can be changed only before approval');
    const error = validate();
    if (error) return toast.error(error);
    setSaving(true);
    try {
      if (editing?.id) await apiClient.put(`/panel/ops/stock_transfer/${editing.id}`, body('draft'));
      else {
        const { data } = await apiClient.post('/panel/ops/stock_transfer', body('draft'));
        if (nextStatus === 'pending_approval' && data.item?.id) {
          await apiClient.post(`/panel/ops/stock_transfer/${data.item.id}/status`, { status: 'pending_approval' });
        }
      }
      if (editing?.id && nextStatus === 'pending_approval') {
        await apiClient.post(`/panel/ops/stock_transfer/${editing.id}/status`, { status: 'pending_approval' });
      }
      toast.success(nextStatus === 'pending_approval' ? 'Transfer submitted for approval' : 'Transfer saved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save stock transfer');
    } finally {
      setSaving(false);
    }
  };

  const receive = async (rejectAll = false) => {
    setSaving(true);
    try {
      await apiClient.post(`/panel/ops/stock_transfer/${editing.id}/status`, {
        status: rejectAll ? 'rejected' : 'received',
        received_by: receivedBy.trim(),
        received_date: receivedDate,
        receive_notes: receiveNotes.trim(),
        lines: lines.map((line) => ({
          productVariantID: line.productVariantID,
          received_qty: rejectAll ? 0 : Number(line.receive_now) || 0,
          rejected_qty: rejectAll ? Math.max(0, Number(line.qty) - Number(line.received_qty || 0) - Number(line.rejected_qty || 0)) : Number(line.reject_now) || 0,
        })),
      });
      toast.success(rejectAll ? 'Transfer rejected at destination' : 'Receipt confirmed');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not confirm receipt');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Stock Transfer</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <fieldset className="ops-drawer-lock" disabled={locked}>
            <section className="ops-po-section">
              <h3>Transfer Information</h3>
              <div className="ops-po-grid">
                <label>
                  Transfer Number
                  <input value={editing?.doc_no || 'Auto-generated'} readOnly />
                </label>
                <label>
                  Title
                  <input value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label>
                  Transfer Date
                  <input type="date" value={transferDate} onChange={(e) => setTransferDate(e.target.value)} />
                </label>
                <label>
                  Status
                  <input value={transferStatusLabel(status)} readOnly />
                </label>
                <label>
                  From Branch
                  <select value={fromBranchId} onChange={(e) => { setFromBranchId(e.target.value); setFromWarehouseId(''); }}>
                    <option value="">Select branch</option>
                    {branches.map((row) => <option key={idOf(row, 'branchID', 'id')} value={idOf(row, 'branchID', 'id')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  From Warehouse
                  <select value={fromWarehouseId} onChange={(e) => setFromWarehouseId(e.target.value)}>
                    <option value="">Select warehouse</option>
                    {fromWarehouses.map((row) => <option key={idOf(row, 'id', 'warehouseID')} value={idOf(row, 'id', 'warehouseID')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  To Branch
                  <select value={toBranchId} onChange={(e) => { setToBranchId(e.target.value); setToWarehouseId(''); }}>
                    <option value="">Select branch</option>
                    {branches.map((row) => <option key={idOf(row, 'branchID', 'id')} value={idOf(row, 'branchID', 'id')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  To Warehouse
                  <select value={toWarehouseId} onChange={(e) => setToWarehouseId(e.target.value)}>
                    <option value="">Select warehouse</option>
                    {toWarehouses.map((row) => <option key={idOf(row, 'id', 'warehouseID')} value={idOf(row, 'id', 'warehouseID')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  Transfer Reason
                  <select value={reason} onChange={(e) => setReason(e.target.value)}>
                    <option value="">Select reason</option>
                    {TRANSFER_REASONS.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label>
                  Expected Arrival Date
                  <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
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
                      <th>SKU</th>
                      <th>Size</th>
                      <th>Colour</th>
                      <th>Available Qty</th>
                      <th>Transfer Qty</th>
                      <th>Unit Cost</th>
                      <th>Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.length === 0 && <tr><td colSpan={9}>Search and select a product SKU.</td></tr>}
                    {lines.map((line, index) => (
                      <tr key={line.productVariantID}>
                        <td>{line.product_name}</td>
                        <td>{line.sku}</td>
                        <td>{line.size}</td>
                        <td>{line.color}</td>
                        <td>{line.available_qty}</td>
                        <td><input type="number" min="1" max={line.available_qty} value={line.qty} onChange={(e) => updateLine(index, { qty: Number(e.target.value) })} /></td>
                        <td>₹{Number(line.unit_cost || 0).toFixed(2)}</td>
                        <td>₹{Number(line.line_total || 0).toFixed(2)}</td>
                        <td><button type="button" className="ops-link" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>Remove</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ops-po-summary">
                <div><span>Total Qty</span><strong>{totals.qty}</strong></div>
                <div className="ops-po-grand"><span>Transfer Value</span><strong>₹{totals.amount.toFixed(2)}</strong></div>
              </div>
            </section>

            <section className="ops-po-section">
              <h3>Dispatch & Approval</h3>
              <div className="ops-po-grid">
                <label>
                  Requested By
                  <input value={requested} onChange={(e) => setRequested(e.target.value)} />
                </label>
                <label>
                  Approved By
                  <input value={approvedBy} onChange={(e) => setApprovedBy(e.target.value)} />
                </label>
                <label>
                  Dispatched By
                  <input value={dispatchedBy} onChange={(e) => setDispatchedBy(e.target.value)} />
                </label>
                <label>
                  Dispatch Date
                  <input type="date" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} />
                </label>
                <label>
                  Vehicle / Courier Reference
                  <input value={vehicleRef} onChange={(e) => setVehicleRef(e.target.value)} />
                </label>
                <label>
                  Attachment
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx" disabled={uploading || locked} onChange={(e) => uploadAttachment(e.target.files?.[0])} />
                  {attachment?.url && <a href={attachment.url} target="_blank" rel="noreferrer">{attachment.name || 'View attachment'}</a>}
                </label>
              </div>
            </section>
          </fieldset>

          <section className="ops-po-section">
            <h3>Receiving Confirmation</h3>
            <div className="ops-po-grid">
              <label>
                Received By
                <input value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} readOnly={!receiving} />
              </label>
              <label>
                Received Date
                <input type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} readOnly={!receiving} />
              </label>
              <label className="ops-po-span">
                Receiving Notes
                <textarea value={receiveNotes} onChange={(e) => setReceiveNotes(e.target.value)} readOnly={!receiving} />
              </label>
            </div>
            <div className="ops-po-table-wrap">
              <table className="ops-po-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Transfer Qty</th>
                    <th>Already Received</th>
                    <th>Receive Now</th>
                    <th>Reject Now</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => {
                    const remaining = Math.max(0, Number(line.qty) - Number(line.received_qty || 0) - Number(line.rejected_qty || 0));
                    return (
                      <tr key={`recv-${line.productVariantID}`}>
                        <td>{line.product_name}</td>
                        <td>{line.sku}</td>
                        <td>{line.qty}</td>
                        <td>{line.received_qty || 0}</td>
                        <td><input type="number" min="0" max={remaining} value={line.receive_now || 0} readOnly={!receiving} onChange={(e) => updateLine(index, { receive_now: Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" max={remaining} value={line.reject_now || 0} readOnly={!receiving} onChange={(e) => updateLine(index, { reject_now: Number(e.target.value) })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="ops-po-hint">Source stock leaves at dispatch. Destination stock increases only after this receipt is confirmed. Quantity still in transit stays separate until it is received or rejected.</p>
          </section>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>{viewOnly || locked ? 'Close' : 'Cancel'}</button>
          {!locked && <button type="button" className="ops-btn" disabled={saving} onClick={() => save('draft')}>Save Draft</button>}
          {!locked && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save('pending_approval')}>Submit for Approval</button>}
          {receiving && <button type="button" className="ops-btn" disabled={saving} onClick={() => receive(true)}>Reject at Destination</button>}
          {receiving && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => receive(false)}>Confirm Receipt</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
