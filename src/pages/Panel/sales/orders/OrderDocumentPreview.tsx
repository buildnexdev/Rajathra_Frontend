import { Download, Printer, X } from 'lucide-react';
import { documentNumber, downloadOrderPdf } from './orderPdf';

type DocKind = 'invoice' | 'slip';

function money(value: unknown) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

function formatDate(value: unknown) {
  if (!value) return '—';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function lineAmount(item: any) {
  const unit = Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0));
  return unit * Number(item.quantity || 0);
}

export default function OrderDocumentPreview({
  kind,
  order,
  items,
  invoice,
  company,
  onClose,
}: {
  kind: DocKind;
  order: any;
  items: any[];
  invoice?: any;
  company?: any;
  onClose: () => void;
}) {
  const title = kind === 'invoice' ? 'Tax Invoice' : 'Order Slip';
  const docNo = documentNumber(kind, order, invoice);
  const balance = Math.max(0, Number(order?.total || 0) - Number(order?.paid_amount || 0));

  const printDocument = () => {
    window.print();
  };

  return (
    <div className="ord-doc-layer" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="ord-doc-backdrop" aria-label="Close document" onClick={onClose} />
      <div className="ord-doc-shell">
        <div className="ord-doc-toolbar">
          <div>
            <strong>{title}</strong>
            <span>{docNo}</span>
          </div>
          <div className="ord-doc-toolbar-actions">
            <button type="button" className="ord-mini-btn" onClick={printDocument}>
              <Printer size={14} /> Print
            </button>
            <button
              type="button"
              className="ord-btn-primary"
              onClick={() => downloadOrderPdf(kind, order, items, company, invoice)}
            >
              <Download size={14} /> Download PDF
            </button>
            <button type="button" className="ord-mini-btn" onClick={onClose} aria-label="Close">
              <X size={15} />
            </button>
          </div>
        </div>

        <article className="ord-doc-paper" id="ord-print-document">
          <header className="ord-doc-head">
            <div>
              <p className="ord-doc-kicker">Rajathra</p>
              <h2>{company?.legal_name || company?.name || 'Rajathra'}</h2>
              <p>{[company?.address, company?.city, company?.state, company?.pincode].filter(Boolean).join(', ') || 'Clothing order document'}</p>
              <p>{[company?.phone, company?.email].filter(Boolean).join(' · ')}</p>
              {company?.gstin ? <p>GSTIN {company.gstin}</p> : null}
            </div>
            <div className="ord-doc-head-meta">
              <em>{title}</em>
              <strong>{docNo}</strong>
              <span>Order {order?.order_number}</span>
              <span>{formatDate(order?.created_at)}</span>
              <span className="capitalize">{order?.order_source || 'admin'}</span>
            </div>
          </header>

          <div className="ord-doc-parties">
            <section>
              <h3>Bill to</h3>
              <strong>{order?.billing_name || order?.shipping_name || order?.customer_name}</strong>
              <p>{order?.billing_phone || order?.shipping_phone}</p>
              <p>{order?.billing_address || order?.shipping_address}</p>
              <p>
                {[order?.billing_city || order?.shipping_city, order?.billing_state || order?.shipping_state, order?.billing_pincode || order?.shipping_pincode]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p>{order?.billing_country || order?.shipping_country || 'India'}</p>
              {(order?.billing_gstin || order?.gstin) ? <p>GSTIN {order.billing_gstin || order.gstin}</p> : null}
            </section>
            <section>
              <h3>Ship to</h3>
              <strong>{order?.shipping_name}</strong>
              <p>{order?.shipping_phone}</p>
              <p>{order?.shipping_address}</p>
              <p>{[order?.shipping_city, order?.shipping_state, order?.shipping_pincode].filter(Boolean).join(', ')}</p>
              <p>{order?.shipping_country || 'India'}</p>
            </section>
            <section>
              <h3>Order status</h3>
              <p><span>Status</span><strong className="capitalize">{String(order?.status || '').replace(/_/g, ' ')}</strong></p>
              <p><span>Fulfillment</span><strong className="capitalize">{String(order?.fulfillment_status || 'unfulfilled').replace(/_/g, ' ')}</strong></p>
              <p><span>Payment</span><strong className="capitalize">{order?.payment_method} · {String(order?.payment_status || '').replace(/_/g, ' ')}</strong></p>
              {order?.tracking_number ? <p><span>Tracking</span><strong>{order.courier || 'Courier'} {order.tracking_number}</strong></p> : null}
            </section>
          </div>

          <table className="ord-doc-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Size</th>
                <th>Colour</th>
                <th>Qty</th>
                <th>Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {(items || []).length === 0 && (
                <tr><td colSpan={7}>No items</td></tr>
              )}
              {(items || []).map((item) => (
                <tr key={item.id || `${item.product_name}-${item.sku}`}>
                  <td>{item.product_name}</td>
                  <td>{item.sku || '—'}</td>
                  <td>{item.size || '—'}</td>
                  <td>{item.color || '—'}</td>
                  <td>{item.quantity}</td>
                  <td>{money(Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0)))}</td>
                  <td>{money(lineAmount(item))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ord-doc-totals">
            <div><span>Subtotal</span><strong>{money(order?.subtotal)}</strong></div>
            <div><span>Discount</span><strong>{money(order?.discount)}</strong></div>
            <div><span>Coupon</span><strong>{money(order?.coupon_discount)}</strong></div>
            <div><span>GST / Tax</span><strong>{money(order?.tax_amount)}</strong></div>
            <div><span>Shipping</span><strong>{money(order?.shipping_fee)}</strong></div>
            <div className="is-grand"><span>Grand total</span><strong>{money(order?.total)}</strong></div>
            <div><span>Paid</span><strong>{money(order?.paid_amount)}</strong></div>
            <div><span>Balance</span><strong>{money(balance)}</strong></div>
          </div>

          <footer className="ord-doc-foot">
            {kind === 'invoice'
              ? 'Computer generated tax invoice. Please keep this document for your records.'
              : 'Order slip for packing, dispatch and customer handover.'}
          </footer>
        </article>
      </div>
    </div>
  );
}
