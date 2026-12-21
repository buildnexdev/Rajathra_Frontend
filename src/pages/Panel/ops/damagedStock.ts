export const DAMAGE_REASONS = [
  'Manufacturing Defect',
  'Customer Return',
  'Transit Damage',
  'Display Damage',
  'Water Damage',
  'Missing Parts',
  'Expired / Unusable',
  'Other',
];

export function damagedStatusKey(status: unknown, stockApplied?: unknown) {
  const value = String(status || 'pending').toLowerCase().replace(/\s+/g, '_');
  if (value === 'posted' || value === 'approved' || Number(stockApplied) === 1) return 'approved';
  if (value === 'rejected' || value === 'cancelled') return 'rejected';
  return 'pending';
}

export function damagedStatusLabel(status: unknown, stockApplied?: unknown) {
  const key = damagedStatusKey(status, stockApplied);
  if (key === 'approved') return 'Approved';
  if (key === 'rejected') return 'Rejected';
  return 'Pending';
}

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
