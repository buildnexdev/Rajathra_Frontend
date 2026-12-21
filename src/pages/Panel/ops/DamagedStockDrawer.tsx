/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Damaged Stock Drawer component
 * Edit Date: 2026-12-17
*/
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';
import { DAMAGE_REASONS, damagedStatusKey, damagedStatusLabel } from './damagedStock';

type Props = {
  editing: any;
  reportedBy: string;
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

export default function DamagedStockDrawer({ editing, reportedBy, canApprove = false, viewOnly = false, onClose, onSaved }: Props) {
 

  const payload = editing?.payload || {};
  const line = Array.isArray(payload.lines) ? payload.lines[0] || {} : {};
  const status = damagedStatusKey(editing?.status, editing?.stock_applied);
  const locked = viewOnly || status !== 'pending' || Boolean(editing?.stock_applied);
  const [warehouseId, setWarehouseId] = useState(String(payload.warehouse_id || line.warehouseID || ''));
  const [skuQuery, setSkuQuery] = useState(line.product_name ? `${line.product_name} · ${line.sku || ''}` : '');
  const [skuOptions, setSkuOptions] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(line.productVariantID ? line : null);
  const [available, setAvailable] = useState(Number(line.available_qty || payload.available_qty || 0));
  const [qty, setQty] = useState(String(line.qty || payload.damaged_qty || ''));
  const [reason, setReason] = useState(payload.damage_reason || '');
  const [damageDate, setDamageDate] = useState(payload.damage_date || todayIso());
  const [description, setDescription] = useState(payload.damage_description || '');
  const reported = payload.reported_by || reportedBy;
  const [evidence, setEvidence] = useState(payload.evidence || null);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || data.items || [])).catch(() => setWarehouses([]));
  }, []);

  const searchSkus = async (value: string) => {
    setSkuQuery(value);
    if (value.trim().length < 1) {
      setSkuOptions([]);
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ops/stock-options', { params: { q: value.trim() }, skipLoading: true } as any);
      setSkuOptions((data.items || []).filter((sku: any) => !warehouseId || String(sku.warehouseID) === warehouseId));
    } catch {
      setSkuOptions([]);
    }
  };

  const chooseSku = (sku: any) => {
    if (!warehouseId) return toast.error('Select the warehouse first');
    setSelected(sku);
    setAvailable(Number(sku.available_qty || 0));
    setSkuQuery(`${sku.product_name} · ${sku.sku} · ${sku.color} / ${sku.size}`);
    setSkuOptions([]);
  };

  const uploadEvidence = async (file?: File) => {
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
      setEvidence({ url, name: data?.data?.original_name || file.name });
      toast.success('Evidence image added');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not upload evidence image');
    } finally {
      setUploading(false);
    }
  };

  const validate = () => {
    if (!warehouseId) return 'Warehouse is required';
    if (!selected?.productVariantID) return 'Product / SKU is required';
    if (!(Number(qty) > 0)) return 'Damaged quantity must be greater than zero';
    if (Number(qty) - available > 0.001) return 'Damaged quantity cannot exceed available stock';
    if (!reason) return 'Damage reason is required';
    if (!damageDate) return 'Damage date is required';
    if (!reported.trim()) return 'Reported by is required';
    return '';
  };

  const body = () => ({
    title: `Damaged ${selected.product_name || ''} ${selected.sku || ''}`.trim(),
    status: 'pending',
    payload: {
      warehouse_id: Number(warehouseId),
      warehouse_name: warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId)?.name || payload.warehouse_name || '',
      available_qty: available,
      damaged_qty: Number(qty),
      damage_reason: reason,
      damage_date: damageDate,
      damage_description: description.trim(),
      reported_by: reported.trim(),
      evidence,
      lines: [{
        productID: Number(selected.productID),
        productVariantID: Number(selected.productVariantID),
        warehouseID: Number(warehouseId),
        product_name: selected.product_name,
        sku: selected.sku,
        size: selected.size,
        color: selected.color,
        warehouse_name: warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId)?.name || selected.warehouse_name || '',
        available_qty: available,
        qty: Number(qty),
      }],
    },
  });

  const save = async () => {
    if (locked) return toast.error('Only a pending damage report can be changed');
    const error = validate();
    if (error) return toast.error(error);
    setSaving(true);
    try {
      if (editing?.id) await apiClient.put(`/panel/ops/damaged_stock/${editing.id}`, body());
      else await apiClient.post('/panel/ops/damaged_stock', body());
      toast.success('Damage report submitted for approval');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save damaged stock');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (nextStatus: string) => {
    setSaving(true);
    try {
      await apiClient.post(`/panel/ops/damaged_stock/${editing.id}/status`, { status: nextStatus });
      toast.success(nextStatus === 'approved' ? 'Damaged stock approved' : 'Damage report rejected');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update damaged stock');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Damaged Stock</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <fieldset className="ops-drawer-lock" disabled={locked}>
            <section className="ops-po-section">
              <h3>Damage Report</h3>
              <div className="ops-po-grid">
                <label>
                  Warehouse
                  <select value={warehouseId} onChange={(e) => { setWarehouseId(e.target.value); setSelected(null); setAvailable(0); setSkuQuery(''); }}>
                    <option value="">Select warehouse</option>
                    {warehouses.map((row) => <option key={idOf(row, 'id', 'warehouseID')} value={idOf(row, 'id', 'warehouseID')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  Product / SKU
                  <input value={skuQuery} onChange={(e) => searchSkus(e.target.value)} placeholder="Search product, SKU, size or colour" />
                </label>
                {skuOptions.length > 0 && (
                  <div className="ops-sku-list ops-po-span">
                    {skuOptions.slice(0, 8).map((sku) => (
                      <button type="button" key={`${sku.inventory_id}-${sku.productVariantID}`} onClick={() => chooseSku(sku)}>
                        <strong>{sku.product_name}</strong>
                        <span>{sku.color} · {sku.size} · {sku.sku} · {sku.warehouse_name} · {sku.available_qty}</span>
                      </button>
                    ))}
                  </div>
                )}
                <label>
                  Available Stock
                  <input value={available} readOnly />
                </label>
                <label>
                  Damaged Quantity
                  <input type="number" min="1" max={available || undefined} value={qty} onChange={(e) => setQty(e.target.value)} />
                </label>
                <label>
                  Damage Reason
                  <select value={reason} onChange={(e) => setReason(e.target.value)}>
                    <option value="">Select reason</option>
                    {DAMAGE_REASONS.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label>
                  Damage Date
                  <input type="date" value={damageDate} onChange={(e) => setDamageDate(e.target.value)} />
                </label>
                <label>
                  Reported By
                  <input value={reported} readOnly />
                </label>
                <label>
                  Status
                  <input value={damagedStatusLabel(status)} readOnly />
                </label>
                <label className="ops-po-span">
                  Damage Description
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
                </label>
                <label className="ops-po-span">
                  Evidence Image
                  <input type="file" accept=".jpg,.jpeg,.png,.webp" disabled={uploading || locked} onChange={(e) => uploadEvidence(e.target.files?.[0])} />
                  {evidence?.url && <a href={evidence.url} target="_blank" rel="noreferrer">{evidence.name || 'View evidence'}</a>}
                </label>
              </div>
              <p className="ops-po-hint">Sellable stock stays unchanged until this report is approved. Approval reduces available stock and moves the quantity into damaged stock.</p>
            </section>
          </fieldset>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>{viewOnly || locked ? 'Close' : 'Cancel'}</button>
          {!locked && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={save}>Submit for Approval</button>}
          {!viewOnly && canApprove && status === 'pending' && editing?.id && <button type="button" className="ops-btn" disabled={saving} onClick={() => changeStatus('rejected')}>Reject</button>}
          {!viewOnly && canApprove && status === 'pending' && editing?.id && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => changeStatus('approved')}>Approve</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
