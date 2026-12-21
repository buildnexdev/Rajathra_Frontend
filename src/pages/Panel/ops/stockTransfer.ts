export const TRANSFER_STATUSES = [
  'draft',
  'pending_approval',
  'approved',
  'in_transit',
  'partially_received',
  'received',
  'rejected',
  'cancelled',
];

export const TRANSFER_REASONS = [
  'Branch replenishment',
  'Warehouse rebalancing',
  'Customer order support',
  'Damaged stock replacement',
  'Seasonal stock move',
  'Other',
];

export type TransferLine = {
  productID: number;
  productVariantID: number;
  warehouseID: number;
  toWarehouseID: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  available_qty: number;
  qty: number;
  unit_cost: number;
  line_total: number;
  received_qty: number;
  rejected_qty: number;
  receive_now?: number;
  reject_now?: number;
};

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function transferStatusKey(status: unknown) {
  const value = String(status || 'draft').toLowerCase().replace(/\s+/g, '_');
  if (value === 'posted' || value === 'completed') return 'received';
  return value || 'draft';
}

export function transferStatusLabel(status: unknown) {
  const key = transferStatusKey(status);
  const labels: Record<string, string> = {
    draft: 'Draft',
    pending_approval: 'Pending Approval',
    approved: 'Approved',
    in_transit: 'In Transit',
    partially_received: 'Partially Received',
    received: 'Received',
    rejected: 'Rejected at Destination',
    cancelled: 'Cancelled',
  };
  return labels[key] || key.replace(/_/g, ' ');
}

export function calcTransferLine(line: TransferLine) {
  const qty = Math.max(0, Number(line.qty) || 0);
  const unitCost = Math.max(0, Number(line.unit_cost) || 0);
  return { ...line, qty, unit_cost: unitCost, line_total: money2(qty * unitCost) };
}

export function calcTransferTotals(lines: TransferLine[]) {
  const next = lines.map(calcTransferLine);
  return {
    qty: next.reduce((sum, line) => sum + line.qty, 0),
    amount: money2(next.reduce((sum, line) => sum + line.line_total, 0)),
    received_qty: next.reduce((sum, line) => sum + Math.max(0, Number(line.received_qty) || 0), 0),
    rejected_qty: next.reduce((sum, line) => sum + Math.max(0, Number(line.rejected_qty) || 0), 0),
  };
}
