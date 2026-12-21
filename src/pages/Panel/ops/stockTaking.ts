export const TAKING_STATUSES = [
  'draft',
  'counting',
  'review',
  'pending_approval',
  'approved',
  'adjustment_created',
];

export const COUNT_TYPES = [
  { key: 'full_count', label: 'Full Stock Count' },
  { key: 'category_count', label: 'Category-wise Count' },
  { key: 'product_count', label: 'Product-wise Count' },
  { key: 'selected_sku', label: 'Selected SKU Count' },
  { key: 'cycle_count', label: 'Cycle Count' },
];

export type TakingLine = {
  productID: number;
  productVariantID: number;
  warehouseID: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  barcode?: string;
  category_id?: number;
  category_name?: string;
  system_qty: number;
  snapshot_qty: number;
  movement_qty: number;
  expected_qty: number;
  physical_qty: number | null;
  damaged_qty: number;
  difference: number | null;
  unit_cost: number;
  variance_value: number;
  counted_at?: string;
  counted_by?: string;
};

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function takingStatusKey(status: unknown) {
  const value = String(status || 'draft').toLowerCase().replace(/\s+/g, '_');
  if (value === 'posted' || value === 'completed') return 'adjustment_created';
  return value || 'draft';
}

export function takingStatusLabel(status: unknown) {
  const key = takingStatusKey(status);
  const labels: Record<string, string> = {
    draft: 'Draft',
    counting: 'Counting',
    review: 'Review',
    pending_approval: 'Pending Approval',
    approved: 'Approved',
    adjustment_created: 'Adjustment Created',
  };
  return labels[key] || key.replace(/_/g, ' ');
}

export function countTypeLabel(type: unknown) {
  return COUNT_TYPES.find((row) => row.key === type)?.label || String(type || '').replace(/_/g, ' ') || '—';
}

export function isCounted(line: TakingLine) {
  return line.physical_qty != null && line.physical_qty !== ('' as any) && !Number.isNaN(Number(line.physical_qty));
}

export function calcTakingLine(line: TakingLine) {
  const snapshot = Math.max(0, Number(line.snapshot_qty ?? line.system_qty) || 0);
  const movement = Number(line.movement_qty) || 0;
  const expected = line.expected_qty != null && line.expected_qty !== ('' as any)
    ? Number(line.expected_qty)
    : snapshot + movement;
  const counted = isCounted(line);
  const physical = counted ? Math.max(0, Number(line.physical_qty) || 0) : null;
  const difference = counted ? money2(Number(physical) - expected) : null;
  const unitCost = Math.max(0, Number(line.unit_cost) || 0);
  return {
    ...line,
    system_qty: snapshot,
    snapshot_qty: snapshot,
    movement_qty: movement,
    expected_qty: expected,
    physical_qty: physical,
    damaged_qty: Math.max(0, Number(line.damaged_qty) || 0),
    difference,
    unit_cost: unitCost,
    variance_value: difference == null ? 0 : money2(difference * unitCost),
  };
}

export function calcTakingTotals(lines: TakingLine[]) {
  const next = lines.map(calcTakingLine);
  const counted = next.filter(isCounted);
  return {
    total_skus_counted: counted.length,
    total_system_qty: counted.reduce((sum, line) => sum + Number(line.expected_qty || line.system_qty || 0), 0),
    total_physical_qty: counted.reduce((sum, line) => sum + Number(line.physical_qty || 0), 0),
    total_difference: money2(counted.reduce((sum, line) => sum + Number(line.difference || 0), 0)),
    variance_value: money2(counted.reduce((sum, line) => sum + Number(line.variance_value || 0), 0)),
  };
}

export function loadsWarehouseLines(countType: string) {
  return ['full_count', 'category_count', 'product_count', 'cycle_count'].includes(countType);
}
