export const RETURN_TYPES = [
  { value: 'damaged_goods', label: 'Damaged Goods' },
  { value: 'wrong_product', label: 'Wrong Product' },
  { value: 'quality_issue', label: 'Quality Issue' },
  { value: 'excess_quantity', label: 'Excess Quantity' },
  { value: 'other', label: 'Other' },
];

export type ReturnLine = {
  productID: number;
  productVariantID: number;
  warehouseID?: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  received_qty: number;
  previously_returned: number;
  qty: number;
  rate: number;
  gst_rate: number;
};

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function returnTypeLabel(value: unknown) {
  return RETURN_TYPES.find((item) => item.value === value)?.label || String(value || '—').replace(/_/g, ' ');
}

export function returnStatusLabel(status: unknown) {
  const value = String(status || 'draft').toLowerCase();
  if (value === 'pending_approval') return 'Pending Approval';
  if (value === 'approved') return 'Approved';
  if (value === 'confirmed' || value === 'posted') return 'Confirmed';
  if (value === 'cancelled') return 'Cancelled';
  return 'Draft';
}

export function settlementLabel(status: unknown) {
  const value = String(status || 'pending').toLowerCase();
  if (value === 'refund_received') return 'Refund';
  if (value === 'credit_note_received') return 'Credit Note';
  if (value === 'replacement_received') return 'Replacement';
  if (value === 'closed') return 'Closed';
  return 'Pending';
}

export function calcReturnLine(line: ReturnLine) {
  const qty = Math.max(0, Number(line.qty) || 0);
  const rate = Math.max(0, Number(line.rate) || 0);
  const gst = Math.max(0, Number(line.gst_rate) || 0);
  const taxable = money2(qty * rate);
  const tax = money2((taxable * gst) / 100);
  return { taxable, tax, total: money2(taxable + tax) };
}

export function calcReturnTotals(lines: ReturnLine[]) {
  const computed = lines.map((line) => calcReturnLine(line));
  return {
    qty: money2(lines.reduce((sum, line) => sum + Math.max(0, Number(line.qty) || 0), 0)),
    tax_amount: money2(computed.reduce((sum, line) => sum + line.tax, 0)),
    amount: money2(computed.reduce((sum, line) => sum + line.total, 0)),
  };
}

export function eligibleQty(line: ReturnLine) {
  return Math.max(0, Number(line.received_qty || 0) - Number(line.previously_returned || 0));
}
