import { grnStatusLabel } from './goodsReceipt';
import { invoiceStatusLabel } from './purchaseInvoice';
import { poStatusLabel } from './purchaseOrder';
import { returnStatusLabel } from './purchaseReturn';
import { paymentStatusLabel } from './supplierPayment';

export const HISTORY_TYPES = [
  { key: 'purchase_orders', label: 'Purchase Order' },
  { key: 'purchase_grn', label: 'Goods Receipt' },
  { key: 'purchase_invoices', label: 'Purchase Invoice' },
  { key: 'purchase_returns', label: 'Purchase Return' },
  { key: 'supplier_payments', label: 'Supplier Payment' },
];

export function historyTypeLabel(pageKey: unknown) {
  return HISTORY_TYPES.find((row) => row.key === pageKey)?.label || String(pageKey || '').replace(/_/g, ' ');
}

export function historyStatusLabel(pageKey: unknown, status: unknown) {
  if (pageKey === 'purchase_orders') return poStatusLabel(status);
  if (pageKey === 'purchase_grn') return grnStatusLabel(status);
  if (pageKey === 'purchase_invoices') return invoiceStatusLabel(status);
  if (pageKey === 'purchase_returns') return returnStatusLabel(status);
  if (pageKey === 'supplier_payments') return paymentStatusLabel(status);
  return String(status || '').replace(/_/g, ' ');
}

export function historyDate(value: unknown) {
  const text = String(value || '');
  return text ? text.slice(0, 10) : '—';
}

export function historySummary(rows: any[]) {
  const invoices = rows.filter((row) => row.page_key === 'purchase_invoices');
  const orders = rows.filter((row) => row.page_key === 'purchase_orders');
  const receipts = rows.filter((row) => row.page_key === 'purchase_grn');
  const payments = rows.filter((row) => row.page_key === 'supplier_payments' && String(row.status) === 'paid');
  const purchaseValue = (invoices.length ? invoices : orders).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  return {
    total_documents: rows.length,
    purchase_value: purchaseValue,
    total_received_qty: receipts.reduce((sum, row) => sum + Number(row.accepted_qty ?? row.qty ?? 0), 0),
    supplier_payments: payments.reduce((sum, row) => sum + Number(row.amount || 0), 0),
  };
}

export function documentPrintHtml(row: any) {
  const payload = row.payload || {};
  const lines = Array.isArray(payload.lines) ? payload.lines : [];
  const allocations = Array.isArray(payload.allocations) ? payload.allocations : [];
  const lineRows = lines.map((line: any) => `<tr>
    <td>${line.product_name || ''}</td>
    <td>${line.sku || ''}</td>
    <td>${line.size || ''}</td>
    <td>${line.color || ''}</td>
    <td>${line.accepted_qty ?? line.qty ?? 0}</td>
    <td>${Number(line.line_total ?? line.rate ?? 0).toFixed(2)}</td>
  </tr>`).join('');
  const allocationRows = allocations.map((line: any) => `<tr>
    <td>${line.invoice_no || ''}</td>
    <td>${Number(line.invoice_amount || 0).toFixed(2)}</td>
    <td>${Number(line.outstanding || 0).toFixed(2)}</td>
    <td>${Number(line.paying_now || 0).toFixed(2)}</td>
  </tr>`).join('');
  const tax = row.page_key === 'purchase_invoices'
    ? `<p>Taxable: ₹${Number(payload.taxable_amount || 0).toFixed(2)}<br/>CGST: ₹${Number(payload.cgst || 0).toFixed(2)}<br/>SGST: ₹${Number(payload.sgst || 0).toFixed(2)}<br/>IGST: ₹${Number(payload.igst || 0).toFixed(2)}<br/>Tax: ₹${Number(payload.tax_amount || payload.tax || 0).toFixed(2)}<br/>Balance: ₹${Number(payload.balance_amount ?? row.amount ?? 0).toFixed(2)}</p>`
    : '';
  const payment = row.page_key === 'supplier_payments'
    ? `<p>Method: ${payload.method || '—'}<br/>Account: ${payload.account_name || '—'}<br/>Allocated: ₹${Number(payload.allocated_amount || 0).toFixed(2)}<br/>Unallocated: ₹${Number(payload.unallocated_amount || 0).toFixed(2)}</p>
       <table><thead><tr><th>Invoice</th><th>Invoice Amount</th><th>Outstanding</th><th>Paying Now</th></tr></thead><tbody>${allocationRows}</tbody></table>`
    : '';
  return `<html><head><title>${row.doc_no || 'Purchase document'}</title><style>
    body{font-family:sans-serif;padding:24px;color:#091f44}
    table{width:100%;border-collapse:collapse;margin-top:12px}
    th,td{border:1px solid #d5deea;padding:6px;text-align:left;font-size:13px}
  </style></head><body>
    <h1>${historyTypeLabel(row.page_key)} ${row.doc_no || ''}</h1>
    <p>${row.title || ''}<br/>Supplier: ${row.party_name || '—'}<br/>Status: ${historyStatusLabel(row.page_key, row.status)}<br/>Date: ${historyDate(row.document_date || row.created_at)}<br/>Branch: ${row.branch_name || '—'}<br/>Warehouse: ${row.warehouse_name || '—'}<br/>Amount: ₹${Number(row.amount || 0).toFixed(2)}</p>
    ${tax}
    ${payment}
    ${lines.length ? `<table><thead><tr><th>Product</th><th>SKU</th><th>Size</th><th>Colour</th><th>Qty</th><th>Amount</th></tr></thead><tbody>${lineRows}</tbody></table>` : ''}
  </body></html>`;
}
