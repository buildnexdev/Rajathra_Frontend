export type InvoiceLine = {
  grn_id: number;
  grn_no: string;
  productID: number;
  productVariantID: number;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  qty: number;
  received_qty: number;
  rate: number;
  discount: number;
  gst_rate: number;
};

export function money2(value: unknown) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function invoiceStatusLabel(status: unknown) {
  const value = String(status || 'draft').toLowerCase();
  if (value === 'unpaid') return 'Unpaid';
  if (value === 'partial') return 'Partial';
  if (value === 'paid') return 'Paid';
  return 'Draft';
}

export function creditDaysFromTerms(terms: unknown, creditDays?: unknown) {
  const stored = Number(creditDays);
  if (Number.isFinite(stored) && stored > 0) return stored;
  const text = String(terms || '').trim();
  if (!text) return 0;
  if (/advance|immediate|cash|due on receipt/i.test(text)) return 0;
  const match = text.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export function addDays(isoDate: string, days: number) {
  if (!isoDate) return '';
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  date.setDate(date.getDate() + Math.max(0, days));
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isIntraState(company: { gstin?: string; state?: string }, supplier: { gstin?: string; state?: string }) {
  const companyCode = String(company.gstin || '').trim().slice(0, 2);
  const supplierCode = String(supplier.gstin || '').trim().slice(0, 2);
  if (/^\d{2}$/.test(companyCode) && /^\d{2}$/.test(supplierCode)) return companyCode === supplierCode;
  const companyState = String(company.state || '').trim().toLowerCase();
  const supplierState = String(supplier.state || '').trim().toLowerCase();
  if (companyState && supplierState) return companyState === supplierState;
  return true;
}

export function calcInvoiceLine(line: InvoiceLine) {
  const qty = Math.max(0, Number(line.qty) || 0);
  const rate = Math.max(0, Number(line.rate) || 0);
  const discount = Math.max(0, Number(line.discount) || 0);
  const gst = Math.max(0, Number(line.gst_rate) || 0);
  const gross = money2(qty * rate);
  const taxable = money2(Math.max(0, gross - discount));
  const tax = money2((taxable * gst) / 100);
  return { gross, taxable, tax, total: money2(taxable + tax) };
}

export function calcInvoiceTotals(
  lines: InvoiceLine[],
  charges: { additional_charges?: unknown; round_off?: unknown; paid_amount?: unknown },
  intraState: boolean
) {
  const computed = lines.map((line) => calcInvoiceLine(line));
  const subtotal = money2(computed.reduce((sum, line) => sum + line.gross, 0));
  const discount = money2(lines.reduce((sum, line) => sum + Math.max(0, Number(line.discount) || 0), 0));
  const taxable = money2(computed.reduce((sum, line) => sum + line.taxable, 0));
  const tax = money2(computed.reduce((sum, line) => sum + line.tax, 0));
  const cgst = intraState ? money2(tax / 2) : 0;
  const sgst = intraState ? money2(tax - cgst) : 0;
  const igst = intraState ? 0 : tax;
  const additional = money2(charges.additional_charges);
  const beforeRound = money2(taxable + tax + additional);
  const roundOff = charges.round_off === '' || charges.round_off == null
    ? money2(Math.round(beforeRound) - beforeRound)
    : money2(charges.round_off);
  const grandTotal = money2(beforeRound + roundOff);
  const paid = Math.max(0, money2(charges.paid_amount));
  const balance = money2(Math.max(0, grandTotal - paid));
  const paymentStatus = paid <= 0 ? 'unpaid' : balance <= 0 ? 'paid' : 'partial';
  return {
    subtotal,
    discount,
    taxable_amount: taxable,
    tax_amount: tax,
    cgst,
    sgst,
    igst,
    additional_charges: additional,
    round_off: roundOff,
    grand_total: grandTotal,
    paid_amount: Math.min(paid, grandTotal),
    balance_amount: balance,
    payment_status: paymentStatus,
  };
}
