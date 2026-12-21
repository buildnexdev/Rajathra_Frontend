function money(value: unknown) {
  return `Rs. ${Number(value || 0).toFixed(2)}`;
}

function text(value: unknown) {
  return String(value ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfEscape(value: string) {
  return text(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function lineAmount(item: any) {
  const unit = Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0));
  return unit * Number(item.quantity || 0);
}

export function downloadPosInvoicePdf(payload: {
  invoice?: any;
  orderNumber?: string;
  customer?: any;
  items?: any[];
  totals?: any;
  payments?: any[];
  companyName?: string;
}) {
  const pageWidth = 595;
  const pageHeight = 842;
  const commands: string[] = [];
  let y = 800;
  const write = (value: string, x: number, size = 10, bold = false) => {
    commands.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfEscape(value)}) Tj ET`);
  };
  const rule = () => commands.push(`0.75 w 36 ${y} m 559 ${y} l S`);
  const invoiceNo = payload.invoice?.invoice_no || payload.orderNumber || 'invoice';

  write(payload.companyName || 'Rajathra', 36, 18, true);
  write('TAX INVOICE', 400, 16, true);
  y -= 18;
  write(`Invoice ${invoiceNo}`, 400, 10, true);
  y -= 14;
  write(`Order ${payload.orderNumber || ''}`, 400, 9);
  y -= 18;
  write(`Customer: ${payload.customer?.name || 'Walk-in Customer'}`, 36, 11, true);
  y -= 14;
  write(`Phone: ${payload.customer?.phone || '-'}`, 36, 9);
  y -= 12;
  write(`WhatsApp: ${payload.customer?.whatsapp || payload.customer?.phone || '-'}`, 36, 9);
  y -= 12;
  write(`Email: ${payload.customer?.email || '-'}`, 36, 9);
  y -= 16;
  rule();
  y -= 16;
  write('Item', 36, 9, true);
  write('Qty', 360, 9, true);
  write('Amount', 470, 9, true);
  y -= 12;
  rule();
  y -= 16;
  (payload.items || []).forEach((item) => {
    const title = `${item.product_name || 'Item'} ${item.color || ''} / ${item.size || ''}`.trim();
    write(title.slice(0, 48), 36, 9);
    write(String(item.quantity || 0), 360, 9);
    write(money(lineAmount(item)), 470, 9);
    y -= 14;
  });
  y -= 8;
  rule();
  y -= 18;
  [
    ['Subtotal', money(payload.totals?.subtotal)],
    ['Discount', money(Number(payload.totals?.discount || 0) + Number(payload.totals?.coupon_discount || 0))],
    ['GST', money(payload.totals?.tax_amount)],
    ['Grand total', money(payload.totals?.total || payload.invoice?.total)],
  ].forEach(([label, value], index) => {
    write(label, 360, index === 3 ? 11 : 9, index === 3);
    write(value, 470, index === 3 ? 11 : 9, index === 3);
    y -= 14;
  });
  if (payload.payments?.length) {
    y -= 8;
    write(
      `Payment ${payload.payments.map((row) => `${String(row.method || '').toUpperCase()} ${money(row.amount)}`).join(' + ')}`,
      36,
      9
    );
  }
  y -= 20;
  write('This is a computer generated tax invoice.', 36, 8);

  const content = commands.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${String(invoiceNo).replace(/[^\w.-]+/g, '_')}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
