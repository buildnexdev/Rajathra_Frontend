/**
 * Author: Nandhakumar
 * Version: 0.0.1
 * Desc: Barcode preview drawer
 * Edit Date: 2026-12-17
*/
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { barcodeSvgMarkup, downloadBarcodePng, safeBarcodeFileName } from '../../../utils/barcode';

type Props = {
  row: any;
  symbology: string;
  showPrice: boolean;
  onClose: () => void;
  onPrint: () => void;
};

export default function BarcodePreview({ row, symbology, showPrice, onClose, onPrint }: Props) {
  const barcode = String(row?.barcode || '').trim();
  const svg = barcode ? barcodeSvgMarkup(barcode, { format: symbology, height: 64 }) : '';
  return createPortal(
    <div className="ops-drawer-backdrop" onClick={onClose}>
      <aside className="ops-drawer" onClick={(event) => event.stopPropagation()}>
        <div className="ops-drawer-head">
          <h2>Barcode Preview</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="ops-drawer-body">
          <section className="ops-po-section">
            <h3>{row.product_name || 'Product'}</h3>
            <div className="ops-barcode-preview" dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="ops-move-detail">
              <div><span>Brand</span><strong>{row.brand || 'Rajathra'}</strong></div>
              <div><span>Product Code</span><strong>{row.product_code || '—'}</strong></div>
              <div><span>Variant SKU</span><strong>{row.sku || '—'}</strong></div>
              <div><span>Size</span><strong>{row.size || '—'}</strong></div>
              <div><span>Colour</span><strong>{row.color || '—'}</strong></div>
              <div><span>MRP</span><strong>{Number(row.mrp || 0).toFixed(2)}</strong></div>
              {showPrice && <div><span>Price</span><strong>{Number(row.sale_price || row.mrp || 0).toFixed(2)}</strong></div>}
              <div><span>Barcode</span><strong>{barcode || '—'}</strong></div>
              <div><span>Warehouse</span><strong>{row.warehouse || '—'}</strong></div>
              <div><span>Available</span><strong>{row.available_qty ?? '—'}</strong></div>
            </div>
          </section>
        </div>
        <div className="ops-drawer-foot">
          <button type="button" className="ops-btn" onClick={onClose}>Close</button>
          <button
            type="button"
            className="ops-btn"
            disabled={!barcode}
            onClick={() => downloadBarcodePng(barcode, safeBarcodeFileName([row.sku, row.color, row.size]))}
          >
            Download
          </button>
          <button type="button" className="ops-btn ops-btn-primary" disabled={!barcode} onClick={onPrint}>Print</button>
        </div>
      </aside>
    </div>,
    document.body
  );
}
