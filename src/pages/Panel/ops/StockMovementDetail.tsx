/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Stock Movement detail popup
 * Edit Date: 2026-12-17
*/
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { movementDateTime, movementTone, movementTypeLabel, signedQty } from './stockMovement';

type Props = {
  row: any;
  onClose: () => void;
};

export default function StockMovementDetail({ row, onClose }: Props) {
  const saleFromReserve = movementTypeLabel(row) === 'Sale' && Number(row.qty_before) === Number(row.qty_after);
  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer" onClick={(event) => event.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>Movement Details</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <section className="ops-po-section">
            <h3>Posted movement</h3>
            <div className="ops-move-detail">
              <div><span>Movement ID</span><strong>{row.id || '—'}</strong></div>
              <div><span>Date & Time</span><strong>{movementDateTime(row.when)}</strong></div>
              <div><span>Product</span><strong>{row.product_name || '—'}</strong></div>
              <div><span>SKU</span><strong>{row.sku || '—'}</strong></div>
              <div><span>Size</span><strong>{row.size || '—'}</strong></div>
              <div><span>Colour</span><strong>{row.color || '—'}</strong></div>
              <div>
                <span>Movement Type</span>
                <strong><span className={`ops-status ops-move ${movementTone(row)}`}>{movementTypeLabel(row)}</span></strong>
              </div>
              <div><span>From Warehouse</span><strong>{row.from_warehouse || '—'}</strong></div>
              <div><span>To Warehouse</span><strong>{row.to_warehouse || '—'}</strong></div>
              <div><span>Reference</span><strong>{row.reference || '—'}</strong></div>
              <div><span>Source Document</span><strong>{row.ref_type && row.ref_id ? `${row.ref_type} #${row.ref_id}` : '—'}</strong></div>
              <div><span>Performed By</span><strong>{row.performed_by || '—'}</strong></div>
            </div>
          </section>
          <section className="ops-po-section">
            <h3>Balance</h3>
            <div className="ops-move-balance">
              <div><span>Previous balance</span><strong>{row.qty_before ?? '—'}</strong></div>
              <div><span>Movement quantity</span><strong className={Number(row.qty) < 0 ? 'is-minus' : 'is-plus'}>{signedQty(row.qty)}</strong></div>
              <div><span>Resulting balance</span><strong>{row.qty_after ?? '—'}</strong></div>
            </div>
            {saleFromReserve && <p className="ops-move-note">Available stock was already reduced when this sale was reserved. This entry converts the reserved quantity into a sale.</p>}
            {row.note && <p className="ops-move-note">{row.note}</p>}
            {row.linked_movement_id && <p className="ops-move-note">Linked movement ID: {row.linked_movement_id}</p>}
            {row.reversed_movement_id && <p className="ops-move-note">Reversal of movement ID: {row.reversed_movement_id}</p>}
            <p className="ops-move-note">Posted movements stay on the ledger. A correction is recorded as a new reversal entry.</p>
          </section>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>Close</button>
        </div>
      </aside>
    </div>,
    document.body
  );
}
