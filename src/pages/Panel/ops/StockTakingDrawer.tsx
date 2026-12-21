import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';
import {
  COUNT_TYPES,
  calcTakingLine,
  calcTakingTotals,
  countTypeLabel,
  loadsWarehouseLines,
  takingStatusKey,
  takingStatusLabel,
  type TakingLine,
} from './stockTaking';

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

function fromSku(sku: any, warehouseId: string): TakingLine {
  const snapshot = Number(sku.available_qty || sku.system_qty || 0);
  return calcTakingLine({
    productID: Number(sku.productID),
    productVariantID: Number(sku.productVariantID),
    warehouseID: Number(warehouseId || sku.warehouseID),
    product_name: sku.product_name,
    sku: sku.sku,
    size: sku.size,
    color: sku.color,
    barcode: sku.barcode || sku.sku,
    category_id: Number(sku.categoryID || sku.category_id || 0) || undefined,
    category_name: sku.category_name || '',
    system_qty: snapshot,
    snapshot_qty: snapshot,
    movement_qty: 0,
    expected_qty: snapshot,
    physical_qty: null,
    damaged_qty: 0,
    difference: null,
    unit_cost: Number(sku.purchase_price || sku.unit_cost || 0),
    variance_value: 0,
  });
}

export default function StockTakingDrawer({ editing, requestedBy, canApprove = false, viewOnly = false, onClose, onSaved }: Props) {
  const payload = editing?.payload || {};
  const status = takingStatusKey(editing?.status || 'draft');
  const locked = viewOnly || !['draft', 'counting'].includes(status);
  const reviewing = !viewOnly && ['review', 'pending_approval', 'approved'].includes(status);
  const [title, setTitle] = useState(editing?.title || '');
  const [countDate, setCountDate] = useState(payload.counted_on || payload.count_date || todayIso());
  const [branchId, setBranchId] = useState(String(payload.branch_id || ''));
  const [warehouseId, setWarehouseId] = useState(String(payload.warehouse_id || ''));
  const [countType, setCountType] = useState(payload.count_type || '');
  const [categoryId, setCategoryId] = useState(String(payload.category_id || ''));
  const [productId, setProductId] = useState(String(payload.product_id || ''));
  const [assignedStaff, setAssignedStaff] = useState(payload.assigned_staff || requestedBy);
  const [notes, setNotes] = useState(payload.notes || '');
  const [countedBy, setCountedBy] = useState(payload.counted_by || requestedBy);
  const [countNotes, setCountNotes] = useState(payload.count_notes || '');
  const [approvedBy, setApprovedBy] = useState(payload.approved_by || '');
  const [approvalNotes, setApprovalNotes] = useState(payload.approval_notes || '');
  const [lines, setLines] = useState<TakingLine[]>(Array.isArray(payload.lines) ? payload.lines.map((line: TakingLine) => calcTakingLine(line)) : []);
  const [skuQuery, setSkuQuery] = useState('');
  const [skuOptions, setSkuOptions] = useState<any[]>([]);
  const [scanValue, setScanValue] = useState('');
  const [branches, setBranches] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [warehouseProducts, setWarehouseProducts] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingSkus, setLoadingSkus] = useState(false);

  useEffect(() => {
    apiClient.get('/panel/branches').then(({ data }) => setBranches(data.items || data.branches || [])).catch(() => setBranches([]));
    apiClient.get('/panel/warehouses').then(({ data }) => setWarehouses(data.warehouses || data.items || [])).catch(() => setWarehouses([]));
    apiClient.get('/panel/categories').then(({ data }) => setCategories(data.items || data.categories || [])).catch(() => setCategories([]));
    apiClient.get('/panel/staff').then(({ data }) => setStaff(data.items || data.staff || [])).catch(() => setStaff([]));
  }, []);

  const totals = useMemo(() => calcTakingTotals(lines), [lines]);
  const branchWarehouses = warehouses.filter((row) => !branchId || String(row.branch_id || row.branchID || '') === branchId);
  const loadWarehouseSkus = async (nextWarehouse = warehouseId, nextType = countType, nextCategory = categoryId, nextProduct = productId) => {
    if (!nextWarehouse || !loadsWarehouseLines(nextType)) return;
    if (nextType === 'category_count' && !nextCategory) return;
    if (nextType === 'product_count' && !nextProduct) {
      setLoadingSkus(true);
      try {
        const { data } = await apiClient.get('/panel/ops/stock-taking-skus', {
          params: { warehouse_id: nextWarehouse, count_type: 'full_count' },
          skipLoading: true,
        } as any);
        const seen = new Map<string, string>();
        const cats = new Map<string, string>();
        (data.items || []).forEach((sku: any) => {
          seen.set(String(sku.productID), sku.product_name);
          if (sku.categoryID) cats.set(String(sku.categoryID), sku.category_name || `Category ${sku.categoryID}`);
        });
        setWarehouseProducts([...seen.entries()].map(([id, name]) => ({ id, name })));
        if (!categories.length && cats.size) setCategories([...cats.entries()].map(([id, name]) => ({ categoryID: id, name })));
      } catch {
        setWarehouseProducts([]);
      } finally {
        setLoadingSkus(false);
      }
      return;
    }
    setLoadingSkus(true);
    try {
      const { data } = await apiClient.get('/panel/ops/stock-taking-skus', {
        params: {
          warehouse_id: nextWarehouse,
          count_type: nextType,
          category_id: nextCategory || undefined,
          product_id: nextProduct || undefined,
        },
        skipLoading: true,
      } as any);
      const rows = data.items || [];
      if (!categories.length) {
        const cats = new Map<string, string>();
        rows.forEach((sku: any) => {
          if (sku.categoryID) cats.set(String(sku.categoryID), sku.category_name || `Category ${sku.categoryID}`);
        });
        if (cats.size) setCategories([...cats.entries()].map(([id, name]) => ({ categoryID: id, name })));
      }
      setLines((prev) => {
        const previous = new Map(prev.map((line) => [Number(line.productVariantID), line]));
        return rows.map((sku: any) => {
          const existing = previous.get(Number(sku.productVariantID));
          if (existing) return calcTakingLine({ ...fromSku(sku, nextWarehouse), ...existing, snapshot_qty: existing.snapshot_qty || Number(sku.available_qty || 0) });
          return fromSku(sku, nextWarehouse);
        });
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not load warehouse products');
    } finally {
      setLoadingSkus(false);
    }
  };

  useEffect(() => {
    if (editing || locked) return;
    if (!warehouseId || !countType) return;
    if (countType === 'selected_sku') {
      setLines([]);
      return;
    }
    loadWarehouseSkus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warehouseId, countType, categoryId, productId]);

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

  const addLine = (sku: any) => {
    if (!warehouseId) return toast.error('Select the warehouse first');
    const variantId = Number(sku.productVariantID);
    if (lines.some((line) => Number(line.productVariantID) === variantId)) {
      toast.error('This SKU is already on the count');
      return;
    }
    setLines((prev) => [...prev, fromSku(sku, warehouseId)]);
    setSkuQuery('');
    setSkuOptions([]);
  };

  const updateLine = (index: number, patch: Partial<TakingLine>) => {
    setLines((prev) => prev.map((line, i) => i === index ? calcTakingLine({
      ...line,
      ...patch,
      counted_at: patch.physical_qty != null ? new Date().toISOString() : line.counted_at,
      counted_by: countedBy,
    }) : line));
  };

  const applyScan = async (raw: string) => {
    const value = raw.trim().toLowerCase();
    if (!value) return;
    if (!warehouseId) return toast.error('Select the warehouse first');
    const existing = lines.find((line) => [line.barcode, line.sku, line.product_name].some((item) => String(item || '').toLowerCase() === value));
    if (existing) {
      const index = lines.findIndex((line) => Number(line.productVariantID) === Number(existing.productVariantID));
      updateLine(index, { physical_qty: Number(existing.physical_qty || 0) + 1 });
      setScanValue('');
      return;
    }
    try {
      const { data } = await apiClient.get('/panel/ops/stock-options', { params: { q: raw.trim() }, skipLoading: true } as any);
      const match = (data.items || []).find((sku: any) => String(sku.warehouseID) === warehouseId && [sku.barcode, sku.sku].some((item: any) => String(item || '').toLowerCase() === value));
      if (!match) return toast.error('No SKU matched this barcode in the selected warehouse');
      if (countType === 'full_count' || countType === 'cycle_count' || countType === 'category_count' || countType === 'product_count') {
        return toast.error('This SKU is not part of the current count list');
      }
      addLine(match);
      setLines((prev) => prev.map((line) => Number(line.productVariantID) === Number(match.productVariantID) ? calcTakingLine({ ...line, physical_qty: 1, counted_at: new Date().toISOString(), counted_by: countedBy }) : line));
      setScanValue('');
    } catch {
      toast.error('Could not resolve the barcode');
    }
  };

  const validateInfo = () => {
    if (!title.trim()) return 'Title is required';
    if (!countDate) return 'Count date is required';
    if (!branchId) return 'Branch is required';
    if (!warehouseId) return 'Warehouse is required';
    if (!countType) return 'Count type is required';
    if (!assignedStaff.trim()) return 'Assigned staff is required';
    if (countType === 'category_count' && !categoryId) return 'Category is required for a category-wise count';
    if (countType === 'product_count' && !productId && !lines.length) return 'Product is required for a product-wise count';
    return '';
  };

  const validateCount = () => {
    const info = validateInfo();
    if (info) return info;
    if (!lines.length) return 'Load or add at least one product SKU';
    const ids = new Set<number>();
    for (const line of lines) {
      if (ids.has(Number(line.productVariantID))) return 'The same SKU cannot be counted twice';
      ids.add(Number(line.productVariantID));
    }
    if (!countedBy.trim()) return 'Counted by is required';
    if (countType === 'full_count' && lines.some((line) => line.physical_qty == null)) return 'Full stock count needs a physical quantity for every SKU';
    if (!lines.some((line) => line.physical_qty != null)) return 'Enter a physical quantity for at least one SKU';
    return '';
  };

  const body = () => ({
    title: title.trim(),
    status: 'draft',
    amount: totals.variance_value,
    qty: totals.total_difference,
    payload: {
      counted_on: countDate,
      count_date: countDate,
      branch_id: Number(branchId),
      warehouse_id: Number(warehouseId),
      branch_name: branches.find((row) => idOf(row, 'branchID', 'id') === branchId)?.name || payload.branch_name || '',
      warehouse_name: warehouses.find((row) => idOf(row, 'id', 'warehouseID') === warehouseId)?.name || payload.warehouse_name || '',
      count_type: countType,
      category_id: categoryId ? Number(categoryId) : null,
      product_id: productId ? Number(productId) : null,
      assigned_staff: assignedStaff.trim(),
      notes: notes.trim(),
      counted_by: countedBy.trim(),
      count_notes: countNotes.trim(),
      approved_by: approvedBy.trim(),
      approval_notes: approvalNotes.trim(),
      snapshot_at: payload.snapshot_at || null,
      lines: lines.map((line) => calcTakingLine({ ...line, warehouseID: Number(warehouseId), counted_by: countedBy.trim() })),
    },
  });

  const save = async (nextStatus = '') => {
    if (locked && nextStatus !== 'review') return toast.error('This stock count can be changed only while it is being counted');
    const error = nextStatus === 'review' ? validateCount() : validateInfo();
    if (error) return toast.error(error);
    setSaving(true);
    try {
      let id = editing?.id;
      if (id) await apiClient.put(`/panel/ops/stock_taking/${id}`, body());
      else {
        const { data } = await apiClient.post('/panel/ops/stock_taking', body());
        id = data.item?.id;
      }
      if (nextStatus && id) await apiClient.post(`/panel/ops/stock_taking/${id}/status`, { status: nextStatus });
      toast.success(nextStatus === 'counting' ? 'Stock count started' : nextStatus === 'review' ? 'Variance ready for review' : 'Stock count saved');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save stock count');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (nextStatus: string) => {
    if (nextStatus === 'approved' && !approvedBy.trim()) return toast.error('Approved by is required');
    setSaving(true);
    try {
      await apiClient.post(`/panel/ops/stock_taking/${editing.id}/status`, {
        status: nextStatus,
        approved_by: approvedBy.trim(),
        approval_notes: approvalNotes.trim(),
      });
      toast.success(nextStatus === 'adjustment_created' ? 'Stock adjustment created' : nextStatus === 'approved' ? 'Stock count approved' : 'Stock count updated');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not update stock count');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{viewOnly ? 'View' : editing ? 'Edit' : 'Add'} Stock Taking</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <fieldset className="ops-drawer-lock" disabled={locked}>
            <section className="ops-po-section">
              <h3>Count Information</h3>
              <div className="ops-po-grid">
                <label>
                  Stock Count Number
                  <input value={editing?.doc_no || 'Auto-generated'} readOnly />
                </label>
                <label>
                  Title
                  <input value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label>
                  Count Date
                  <input type="date" value={countDate} onChange={(e) => setCountDate(e.target.value)} />
                </label>
                <label>
                  Status
                  <input value={takingStatusLabel(status)} readOnly />
                </label>
                <label>
                  Branch
                  <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setWarehouseId(''); setLines([]); }}>
                    <option value="">Select branch</option>
                    {branches.map((row) => <option key={idOf(row, 'branchID', 'id')} value={idOf(row, 'branchID', 'id')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  Warehouse
                  <select value={warehouseId} onChange={(e) => { setWarehouseId(e.target.value); setLines([]); setProductId(''); }}>
                    <option value="">Select warehouse</option>
                    {branchWarehouses.map((row) => <option key={idOf(row, 'id', 'warehouseID')} value={idOf(row, 'id', 'warehouseID')}>{row.name}</option>)}
                  </select>
                </label>
                <label>
                  Count Type
                  <select value={countType} onChange={(e) => { setCountType(e.target.value); setCategoryId(''); setProductId(''); setLines([]); }}>
                    <option value="">Select count type</option>
                    {COUNT_TYPES.map((row) => <option key={row.key} value={row.key}>{row.label}</option>)}
                  </select>
                </label>
                <label>
                  Assigned Staff
                  {staff.length ? (
                    <select value={assignedStaff} onChange={(e) => setAssignedStaff(e.target.value)}>
                      <option value="">Select staff</option>
                      {staff.map((row) => <option key={idOf(row, 'id', 'userID', 'staffID')} value={row.name || row.full_name}>{row.name || row.full_name}</option>)}
                    </select>
                  ) : (
                    <input value={assignedStaff} onChange={(e) => setAssignedStaff(e.target.value)} />
                  )}
                </label>
                {countType === 'category_count' && (
                  <label>
                    Category
                    <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                      <option value="">Select category</option>
                      {categories.map((row) => <option key={idOf(row, 'categoryID', 'id')} value={idOf(row, 'categoryID', 'id')}>{row.name}</option>)}
                    </select>
                  </label>
                )}
                {countType === 'product_count' && (
                  <label>
                    Product
                    <select value={productId} onChange={(e) => setProductId(e.target.value)}>
                      <option value="">Select product</option>
                      {warehouseProducts.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                    </select>
                  </label>
                )}
                <label className="ops-po-span">
                  Notes
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                </label>
              </div>
            </section>

            <section className="ops-po-section">
              <h3>Product Counting</h3>
              <div className="ops-po-grid">
                <label>
                  Product / SKU Search
                  <input value={skuQuery} onChange={(e) => searchSkus(e.target.value)} placeholder="Search product, SKU, size or colour" />
                </label>
                <label>
                  Barcode Scanner
                  <input
                    value={scanValue}
                    onChange={(e) => setScanValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyScan(scanValue); } }}
                    placeholder="Scan barcode and press Enter"
                  />
                </label>
                <label>
                  Counted By
                  <input value={countedBy} onChange={(e) => setCountedBy(e.target.value)} />
                </label>
                <label>
                  Count Notes
                  <input value={countNotes} onChange={(e) => setCountNotes(e.target.value)} />
                </label>
              </div>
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
              {loadingSkus && <p className="ops-po-hint">Loading warehouse products and variants.</p>}
              <div className="ops-po-table-wrap">
                <table className="ops-po-table">
                  <thead>
                    <tr>
                      <th>Product / SKU</th>
                      <th>System Qty</th>
                      <th>Expected Qty</th>
                      <th>Physical Qty</th>
                      <th>Damaged Qty</th>
                      <th>Difference</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.length === 0 && <tr><td colSpan={7}>Select a warehouse to load products, or search a SKU.</td></tr>}
                    {lines.map((line, index) => (
                      <tr key={line.productVariantID}>
                        <td>{line.product_name} – {line.color} {line.size}<br />{line.sku}</td>
                        <td>{line.system_qty}</td>
                        <td>{line.expected_qty}</td>
                        <td><input type="number" min="0" value={line.physical_qty ?? ''} onChange={(e) => updateLine(index, { physical_qty: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                        <td><input type="number" min="0" value={line.damaged_qty || 0} onChange={(e) => updateLine(index, { damaged_qty: Number(e.target.value) })} /></td>
                        <td>{line.difference == null ? '—' : line.difference > 0 ? `+${line.difference}` : line.difference}</td>
                        <td>{countType === 'selected_sku' && <button type="button" className="ops-link" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>Remove</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="ops-po-hint">System quantity is snapshotted when the count starts. Later stock movements update the expected quantity, and the difference is physical quantity minus expected quantity. Each SKU stays on one line.</p>
            </section>
          </fieldset>

          <section className="ops-po-section">
            <h3>Variance Review</h3>
            <div className="ops-po-summary">
              <div><span>Total SKUs Counted</span><strong>{totals.total_skus_counted}</strong></div>
              <div><span>Total System Quantity</span><strong>{totals.total_system_qty}</strong></div>
              <div><span>Total Physical Quantity</span><strong>{totals.total_physical_qty}</strong></div>
              <div><span>Total Difference</span><strong>{totals.total_difference}</strong></div>
              <div className="ops-po-grand"><span>Variance Value</span><strong>₹{totals.variance_value.toFixed(2)}</strong></div>
            </div>
            <p className="ops-po-hint">Stock taking records the variance. Inventory changes only after an approved difference is posted through Stock Adjustment.</p>
          </section>

          <section className="ops-po-section">
            <h3>Approval & Adjustment</h3>
            <div className="ops-po-grid">
              <label>
                Approved By
                <input value={approvedBy} onChange={(e) => setApprovedBy(e.target.value)} readOnly={viewOnly || status !== 'pending_approval'} />
              </label>
              <label className="ops-po-span">
                Approval Notes
                <textarea value={approvalNotes} onChange={(e) => setApprovalNotes(e.target.value)} readOnly={viewOnly || !['review', 'pending_approval'].includes(status)} />
              </label>
            </div>
            {payload.adjustment_doc_no && <p className="ops-po-hint">Stock adjustment {payload.adjustment_doc_no} was created from this count.</p>}
            {reviewing && <p className="ops-po-hint">Count type: {countTypeLabel(countType)}. Manager approval creates the next step, then the approved variance can become a stock adjustment.</p>}
          </section>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>{viewOnly || (locked && !reviewing) ? 'Close' : 'Cancel'}</button>
          {!locked && status === 'draft' && <button type="button" className="ops-btn" disabled={saving} onClick={() => save('draft')}>Save Draft</button>}
          {!locked && ['draft', 'counting'].includes(status) && <button type="button" className="ops-btn" disabled={saving} onClick={() => save(status === 'draft' ? 'counting' : '')}>{status === 'draft' ? 'Start Count' : 'Save Count'}</button>}
          {!locked && status === 'counting' && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => save('review')}>Submit for Review</button>}
          {!viewOnly && canApprove && status === 'review' && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => changeStatus('pending_approval')}>Send for Approval</button>}
          {!viewOnly && canApprove && status === 'pending_approval' && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => changeStatus('approved')}>Approve</button>}
          {!viewOnly && canApprove && status === 'approved' && <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={() => changeStatus('adjustment_created')}>Create Stock Adjustment</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
