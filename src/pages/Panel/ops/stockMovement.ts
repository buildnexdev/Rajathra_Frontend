export const MOVEMENT_TYPES = [
  { key: 'purchase', label: 'Purchase' },
  { key: 'sale', label: 'Sale' },
  { key: 'return', label: 'Customer Return' },
  { key: 'supplier_return', label: 'Supplier Return' },
  { key: 'transfer', label: 'Stock Transfer' },
  { key: 'adjust', label: 'Stock Adjustment' },
  { key: 'damaged', label: 'Damaged' },
  { key: 'reserve', label: 'Reserved' },
  { key: 'release', label: 'Reservation Release' },
  { key: 'opening', label: 'Opening' },
  { key: 'in', label: 'Stock In' },
  { key: 'out', label: 'Stock Out' },
  { key: 'pos', label: 'Sale' },
  { key: 'cancel', label: 'Cancel' },
];

export function movementTypeKey(row: any) {
  const type = String(row?.type || row?.movement_type || '').toLowerCase();
  if (type === 'pos') return 'sale';
  if (type === 'out' && String(row?.ref_type || '') === 'purchase_returns') return 'supplier_return';
  return type;
}

export function movementTypeLabel(row: any) {
  const key = movementTypeKey(row);
  return MOVEMENT_TYPES.find((item) => item.key === key)?.label || key.replace(/_/g, ' ') || 'Movement';
}

export function movementTone(row: any) {
  const key = movementTypeKey(row);
  if (['purchase', 'return', 'release', 'in', 'opening'].includes(key)) return 'is-in';
  if (['sale', 'supplier_return', 'damaged', 'reserve', 'out', 'cancel'].includes(key)) return 'is-out';
  if (key === 'transfer') return 'is-transfer';
  return 'is-adjust';
}

export function signedQty(value: unknown) {
  const qty = Number(value) || 0;
  if (qty > 0) return `+${qty}`;
  return String(qty);
}

export function movementDateTime(value: unknown) {
  const text = String(value || '');
  if (!text) return '—';
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text.replace('T', ' ').replace(/\.\d+Z?$/i, '');
  const day = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

export function movementSummary(rows: any[]) {
  return {
    total_movements: rows.length,
    stock_in: rows.reduce((sum, row) => sum + Math.max(0, Number(row.qty) || 0), 0),
    stock_out: rows.reduce((sum, row) => sum + Math.abs(Math.min(0, Number(row.qty) || 0)), 0),
    adjustments: rows.filter((row) => movementTypeKey(row) === 'adjust').length,
  };
}
