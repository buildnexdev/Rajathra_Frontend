export type GrnLine = {
  productID: number;
  productVariantID: number;
  warehouseID?: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  warehouse_name?: string;
  ordered_qty: number;
  previously_received: number;
  qty: number;
  accepted_qty: number;
  rejected_qty: number;
  damaged_qty: number;
  rate: number;
  batch_no?: string;
  expiry_date?: string;
  expiry_relevant?: boolean;
};

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function grnStatusLabel(status: unknown) {
  const value = String(status || 'draft').toLowerCase();
  if (value === 'received' || value === 'posted') return 'Received';
  if (value === 'reversed') return 'Reversed';
  return 'Draft';
}

export function lineReceivedValue(line: GrnLine) {
  return money2(Math.max(0, Number(line.accepted_qty) || 0) * Math.max(0, Number(line.rate) || 0));
}

export function calcGrnSummary(lines: GrnLine[]) {
  const ordered = lines.reduce((sum, line) => sum + Math.max(0, Number(line.ordered_qty) || 0), 0);
  const previous = lines.reduce((sum, line) => sum + Math.max(0, Number(line.previously_received) || 0), 0);
  const current = lines.reduce((sum, line) => sum + Math.max(0, Number(line.qty) || 0), 0);
  const accepted = lines.reduce((sum, line) => sum + Math.max(0, Number(line.accepted_qty) || 0), 0);
  const rejected = lines.reduce((sum, line) => sum + Math.max(0, Number(line.rejected_qty) || 0), 0);
  const damaged = lines.reduce((sum, line) => sum + Math.max(0, Number(line.damaged_qty) || 0), 0);
  const value = money2(lines.reduce((sum, line) => sum + lineReceivedValue(line), 0));
  return {
    ordered_qty: money2(ordered),
    previously_received: money2(previous),
    current_received: money2(current),
    accepted_qty: money2(accepted),
    rejected_qty: money2(rejected),
    damaged_qty: money2(damaged),
    received_value: value,
  };
}

export function remainingQty(line: GrnLine) {
  return Math.max(0, Number(line.ordered_qty || 0) - Number(line.previously_received || 0));
}
