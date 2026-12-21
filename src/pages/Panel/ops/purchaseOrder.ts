export const PO_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  partially_received: 'Partially Received',
  fully_received: 'Fully Received',
  cancelled: 'Cancelled',
  sent: 'Approved',
  partial: 'Partially Received',
  closed: 'Fully Received',
};

export function poStatusKey(status: unknown) {
  const value = String(status || 'draft').toLowerCase().replace(/\s+/g, '_');
  if (value === 'sent' || value === 'confirmed') return 'approved';
  if (value === 'partial') return 'partially_received';
  if (value === 'closed' || value === 'received') return 'fully_received';
  return value || 'draft';
}

export function poStatusLabel(status: unknown) {
  const key = poStatusKey(status);
  return PO_STATUS_LABELS[key] || key.replace(/_/g, ' ');
}

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export type PoLine = {
  productID: number;
  productVariantID: number;
  warehouseID?: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  warehouse_name?: string;
  qty: number;
  rate: number;
  discount: number;
  gst_rate: number;
  received_qty?: number;
};

export function calcPoLine(line: PoLine) {
  const qty = Math.max(0, Number(line.qty) || 0);
  const rate = Math.max(0, Number(line.rate) || 0);
  const discount = Math.max(0, Number(line.discount) || 0);
  const gst = Math.max(0, Number(line.gst_rate) || 0);
  const gross = money2(qty * rate);
  const taxable = money2(Math.max(0, gross - discount));
  const tax = money2((taxable * gst) / 100);
  return {
    gross,
    taxable,
    tax,
    total: money2(taxable + tax),
  };
}

export function calcPoTotals(lines: PoLine[], charges: { additional_charges?: unknown; shipping_charges?: unknown; round_off?: unknown }) {
  const computed = lines.map((line) => calcPoLine(line));
  const subtotal = money2(computed.reduce((sum, line) => sum + line.gross, 0));
  const itemDiscount = money2(lines.reduce((sum, line) => sum + Math.max(0, Number(line.discount) || 0), 0));
  const gstAmount = money2(computed.reduce((sum, line) => sum + line.tax, 0));
  const additional = money2(charges.additional_charges);
  const shipping = money2(charges.shipping_charges);
  const beforeRound = money2(subtotal - itemDiscount + additional + gstAmount + shipping);
  const roundOff = charges.round_off === '' || charges.round_off == null
    ? money2(Math.round(beforeRound) - beforeRound)
    : money2(charges.round_off);
  return {
    subtotal,
    item_discount: itemDiscount,
    additional_charges: additional,
    gst_amount: gstAmount,
    shipping_charges: shipping,
    round_off: roundOff,
    grand_total: money2(beforeRound + roundOff),
  };
}

export function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
