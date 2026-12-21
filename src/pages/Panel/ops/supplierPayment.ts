export const PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'NEFT',
  'RTGS',
  'IMPS',
  'Cheque',
  'Bank Transfer',
  'Credit / Debit Adjustment',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type PaymentAllocation = {
  invoice_id: number;
  invoice_no: string;
  invoice_amount: number;
  outstanding: number;
  paying_now: number;
};

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function paymentStatusLabel(status: unknown) {
  const value = String(status || 'draft').toLowerCase();
  if (value === 'paid') return 'Paid';
  if (value === 'failed') return 'Failed';
  if (value === 'cancelled') return 'Cancelled';
  return 'Draft';
}

export function methodRefLabel(method: string) {
  if (method === 'UPI') return 'UPI Transaction ID';
  if (method === 'NEFT' || method === 'RTGS' || method === 'IMPS') return 'UTR Number';
  if (method === 'Cheque') return 'Cheque Number';
  if (method === 'Bank Transfer' || method === 'Credit / Debit Adjustment') return 'Bank Reference';
  return 'Transaction Reference';
}

export function methodRefRequired(method: string) {
  return method !== 'Cash' && method !== '';
}

export function paymentTotals(amount: unknown, allocations: PaymentAllocation[]) {
  const total = money2(Math.max(0, Number(amount) || 0));
  const allocated = money2(allocations.reduce((sum, row) => sum + Math.max(0, Number(row.paying_now) || 0), 0));
  const unallocated = money2(Math.max(0, total - allocated));
  return { total, allocated, unallocated };
}

export function invoiceOutstanding(row: any) {
  const payload = row?.payload || {};
  if (payload.balance_amount != null && payload.balance_amount !== '') return money2(Math.max(0, Number(payload.balance_amount) || 0));
  return money2(Math.max(0, Number(row?.amount || 0) - Number(payload.paid_amount || 0)));
}
