import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { todayIso } from './purchaseOrder';

type Props = {
  rows: any[];
  onClose: () => void;
  onSaved: () => void;
};

function idOf(row: any, ...keys: string[]) {
  for (const key of keys) {
    if (row?.[key] != null && row[key] !== '') return String(row[key]);
  }
  return '';
}

export default function LowStockReorderDrawer({ rows, onClose, onSaved }: Props) {
  const [supplierId, setSupplierId] = useState(String(rows[0]?.supplier_id || ''));
  const [expectedDate, setExpectedDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [qtyById, setQtyById] = useState<Record<string, number>>(() => Object.fromEntries(rows.map((row) => [String(row.id), Math.max(0, Number(row.suggested_qty ?? row.reorder_qty) || 0)])));
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const single = rows.length === 1 ? rows[0] : null;

  useEffect(() => {
    apiClient.get('/panel/suppliers').then(({ data }) => setSuppliers(data.items || data.suppliers || [])).catch(() => setSuppliers([]));
  }, []);

  const totalQty = useMemo(() => rows.reduce((sum, row) => sum + Math.max(0, Number(qtyById[String(row.id)]) || 0), 0), [rows, qtyById]);

  const createOrder = async () => {
    if (!supplierId) return toast.error('Supplier is required');
    if (!expectedDate) return toast.error('Expected delivery date is required');
    if (expectedDate < todayIso()) return toast.error('Expected delivery cannot be before today');
    if (rows.some((row) => !(Number(qtyById[String(row.id)]) > 0))) return toast.error('Purchase quantity must be greater than zero');
    setSaving(true);
    try {
      const supplier = suppliers.find((row) => idOf(row, 'supplierID', 'id') === supplierId);
      const { data } = await apiClient.post('/panel/ops/low-stock/reorder', {
        supplier_id: Number(supplierId),
        supplier_name: supplier?.name || '',
        expected_date: expectedDate,
        notes: notes.trim(),
        lines: rows.map((row) => ({
          id: row.id,
          productID: row.productID,
          productVariantID: row.productVariantID,
          warehouse_id: row.warehouse_id,
          qty: Number(qtyById[String(row.id)]) || 0,
        })),
      });
      const docs = (data.orders || []).map((order: any) => order.doc_no).filter(Boolean).join(', ');
      toast.success(docs ? `Purchase order ${docs} created` : 'Purchase order created');
      onSaved();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not create purchase order');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer is-po" onClick={(e) => e.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>{rows.length > 1 ? 'Bulk Reorder' : 'Reorder Purchase Request'}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <section className="ops-po-section">
            <h3>Purchase Request</h3>
            <div className="ops-po-grid">
              {single && (
                <>
                  <label>
                    Product Name
                    <input value={single.product_name || ''} readOnly />
                  </label>
                  <label>
                    SKU
                    <input value={`${single.sku || ''} · ${single.color || ''} / ${single.size || ''}`} readOnly />
                  </label>
                  <label>
                    Warehouse
                    <input value={single.warehouse || ''} readOnly />
                  </label>
                  <label>
                    Available Quantity
                    <input value={single.available_qty ?? 0} readOnly />
                  </label>
                  <label>
                    Minimum Quantity
                    <input value={single.min_stock ?? 0} readOnly />
                  </label>
                  <label>
                    Pending PO Qty
                    <input value={single.pending_qty ?? 0} readOnly />
                  </label>
                  <label>
                    Suggested Order Qty
                    <input value={single.suggested_qty ?? single.reorder_qty ?? 0} readOnly />
                  </label>
                </>
              )}
              <label>
                Supplier
                <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Select supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={idOf(supplier, 'supplierID', 'id')} value={idOf(supplier, 'supplierID', 'id')}>{supplier.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Expected Delivery Date
                <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
              </label>
              {single && (
                <label>
                  Purchase Quantity
                  <input type="number" min="1" value={qtyById[String(single.id)] ?? 0} onChange={(e) => setQtyById((prev) => ({ ...prev, [String(single.id)]: Number(e.target.value) }))} />
                </label>
              )}
              <label className="ops-po-span">
                Notes
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </div>
            {single && Number(single.pending_qty) > 0 && (
              <p className="ops-po-hint">Pending purchase orders already cover {single.pending_qty} units for this SKU. Suggested quantity is reduced to avoid a duplicate order.</p>
            )}
          </section>

          {rows.length > 1 && (
            <section className="ops-po-section">
              <h3>Selected SKUs</h3>
              <div className="ops-po-table-wrap">
                <table className="ops-po-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Warehouse</th>
                      <th>Available</th>
                      <th>Minimum</th>
                      <th>Pending PO</th>
                      <th>Suggested</th>
                      <th>Purchase Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td>{row.product_name}</td>
                        <td>{row.sku} · {row.color} / {row.size}</td>
                        <td>{row.warehouse}</td>
                        <td>{row.available_qty}</td>
                        <td>{row.min_stock}</td>
                        <td>{row.pending_qty || 0}</td>
                        <td>{row.reorder_qty}</td>
                        <td><input type="number" min="1" value={qtyById[String(row.id)] ?? 0} onChange={(e) => setQtyById((prev) => ({ ...prev, [String(row.id)]: Number(e.target.value) }))} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ops-po-summary">
                <div className="ops-po-grand"><span>Total Purchase Qty</span><strong>{totalQty}</strong></div>
              </div>
            </section>
          )}
          <p className="ops-po-hint">This creates a draft purchase order. Stock stays unchanged until the goods receipt is posted.</p>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="ops-btn ops-btn-primary" disabled={saving} onClick={createOrder}>Create Purchase Order</button>
        </div>
      </aside>
    </div>,
    document.body
  );
}
