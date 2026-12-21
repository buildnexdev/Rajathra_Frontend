export const ADJUSTMENT_STATUSES = [
  'draft',
  'pending_approval',
  'approved',
  'ledger_updated',
];

export const ADJUSTMENT_TYPES = [
  { key: 'stock_increase', label: 'Stock Increase' },
  { key: 'stock_decrease', label: 'Stock Decrease' },
  { key: 'damaged_stock', label: 'Damaged Stock' },
  { key: 'missing_stock', label: 'Missing Stock' },
  { key: 'physical_count', label: 'Physical Count Correction' },
  { key: 'opening_correction', label: 'Opening Stock Correction' },
];

export type AdjustmentLine = {
  productID: number;
  productVariantID: number;
  warehouseID: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  system_stock: number;
  physical_count: number;
  difference: number;
  adjustment_qty: number;
  unit_cost: number;
  total_value: number;
  final_qty: number;
};

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function adjustmentStatusKey(status: unknown) {
  const value = String(status || 'draft').toLowerCase().replace(/\s+/g, '_');
  if (value === 'posted' || value === 'completed') return 'ledger_updated';
  return value || 'draft';
}

export function adjustmentStatusLabel(status: unknown) {
  const key = adjustmentStatusKey(status);
  const labels: Record<string, string> = {
    draft: 'Draft',
    pending_approval: 'Pending Approval',
    approved: 'Approved',
    ledger_updated: 'Stock Ledger Updated',
  };
  return labels[key] || key.replace(/_/g, ' ');
}

export function adjustmentTypeLabel(type: unknown) {
  return ADJUSTMENT_TYPES.find((row) => row.key === type)?.label || String(type || '').replace(/_/g, ' ') || '—';
}

export function calcAdjustmentLine(line: AdjustmentLine) {
  const system = Math.max(0, Number(line.system_stock) || 0);
  const physical = Math.max(0, Number(line.physical_count) || 0);
  const difference = money2(physical - system);
  const unitCost = Math.max(0, Number(line.unit_cost) || 0);
  return {
    ...line,
    system_stock: system,
    physical_count: physical,
    difference,
    adjustment_qty: difference,
    final_qty: physical,
    unit_cost: unitCost,
    total_value: money2(difference * unitCost),
  };
}

export function calcAdjustmentTotals(lines: AdjustmentLine[]) {
  const next = lines.map(calcAdjustmentLine);
  return {
    increased_qty: next.reduce((sum, line) => sum + Math.max(0, line.difference), 0),
    decreased_qty: next.reduce((sum, line) => sum + Math.max(0, -line.difference), 0),
    adjusted_qty: next.reduce((sum, line) => sum + line.difference, 0),
    amount: money2(next.reduce((sum, line) => sum + line.total_value, 0)),
  };
}

export function adjustmentSummary(rows: any[]) {
  return rows.reduce(
    (acc, row) => {
      acc.total_adjustments += 1;
      acc.stock_increased += Number(row.increased_qty || 0);
      acc.stock_decreased += Number(row.decreased_qty || 0);
      acc.net_adjustment_value = money2(acc.net_adjustment_value + Number(row.amount || 0));
      return acc;
    },
    { total_adjustments: 0, stock_increased: 0, stock_decreased: 0, net_adjustment_value: 0 }
  );
}
