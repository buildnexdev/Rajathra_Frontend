type DocKind = 'invoice' | 'slip';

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

function wrap(value: string, width: number) {
  const words = text(value).split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';
  words.forEach((word) => {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width) {
      if (current) lines.push(current);
      current = word.length > width ? word.slice(0, width) : word;
    } else {
      current = next;
    }
  });
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

function lineAmount(item: any) {
  const unit = Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0));
  return unit * Number(item.quantity || 0);
}

function companyLines(company: any) {
  return [
    company?.legal_name || company?.name || 'Rajathra',
    [company?.address, company?.city, company?.state, company?.pincode].filter(Boolean).join(', '),
    [company?.phone, company?.email].filter(Boolean).join(' · '),
    company?.gstin ? `GSTIN ${company.gstin}` : '',
  ].filter(Boolean);
}

export function documentNumber(kind: DocKind, order: any, invoice?: any) {
  if (kind === 'invoice') return invoice?.invoice_no || `INV-${order?.order_number || order?.id || ''}`;
  return `SLIP-${order?.order_number || order?.id || ''}`;
}

export function buildOrderPdf(kind: DocKind, order: any, items: any[], company?: any, invoice?: any) {
  const pageWidth = 595;
  const pageHeight = 842;
  const pages: string[] = [];
  let commands: string[] = [];
  let y = 800;

  const add = (cmd: string) => commands.push(cmd);
  const write = (value: string, x: number, size = 10, bold = false) => {
    add(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfEscape(value)}) Tj ET`);
  };
  const rule = () => {
    add(`0.75 w 36 ${y} m 559 ${y} l S`);
  };
  const newPage = () => {
    pages.push(commands.join('\n'));
    commands = [];
    y = 800;
  };
  const ensure = (need: number) => {
    if (y - need < 48) newPage();
  };

  const title = kind === 'invoice' ? 'TAX INVOICE' : 'ORDER SLIP';
  const docNo = documentNumber(kind, order, invoice);

  write(company?.name || 'Rajathra', 36, 18, true);
  y -= 16;
  companyLines(company).forEach((line) => {
    write(line, 36, 9);
    y -= 12;
  });
  y = 800;
  write(title, 400, 16, true);
  y -= 16;
  write(docNo, 400, 10, true);
  y -= 12;
  write(`Order ${order?.order_number || ''}`, 400, 9);
  y -= 12;
  write(String(order?.created_at || '').slice(0, 16).replace('T', ' '), 400, 9);
  y = 700;
  rule();
  y -= 18;

  write('Bill to', 36, 10, true);
  write('Ship to', 310, 10, true);
  y -= 14;
  const bill = [
    order?.billing_name || order?.shipping_name || order?.customer_name,
    order?.billing_phone || order?.shipping_phone,
    order?.billing_address || order?.shipping_address,
    [order?.billing_city || order?.shipping_city, order?.billing_state || order?.shipping_state, order?.billing_pincode || order?.shipping_pincode]
      .filter(Boolean)
      .join(', '),
    order?.billing_country || order?.shipping_country || 'India',
    order?.billing_gstin || order?.gstin ? `GSTIN ${order.billing_gstin || order.gstin}` : '',
  ];
  const ship = [
    order?.shipping_name,
    order?.shipping_phone,
    order?.shipping_address,
    [order?.shipping_city, order?.shipping_state, order?.shipping_pincode].filter(Boolean).join(', '),
    order?.shipping_country || 'India',
  ];
  for (let i = 0; i < 6; i += 1) {
    write(bill[i] || '', 36, 9);
    write(ship[i] || '', 310, 9);
    y -= 12;
  }

  y -= 6;
  write(
    `Payment ${text(order?.payment_method).toUpperCase()} / ${text(order?.payment_status)}    Status ${text(order?.status)}    Fulfillment ${text(order?.fulfillment_status || 'unfulfilled')}`,
    36,
    9
  );
  y -= 16;
  rule();
  y -= 16;

  const headers = kind === 'invoice'
    ? ['Product', 'SKU', 'Size', 'Colour', 'Qty', 'Rate', 'Amount']
    : ['Product', 'SKU', 'Size / Colour', 'Qty', 'Rate', 'Amount'];
  const cols = kind === 'invoice' ? [36, 170, 250, 300, 360, 410, 480] : [36, 200, 290, 390, 440, 500];
  headers.forEach((header, index) => write(header, cols[index], 9, true));
  y -= 8;
  rule();
  y -= 14;

  (items || []).forEach((item) => {
    ensure(28);
    const unit = Math.max(0, Number(item.price || 0) - Number(item.item_discount || 0));
    const values = kind === 'invoice'
      ? [
          item.product_name || 'Item',
          item.sku || '-',
          item.size || '-',
          item.color || '-',
          String(item.quantity || 0),
          money(unit),
          money(lineAmount(item)),
        ]
      : [
          item.product_name || 'Item',
          item.sku || '-',
          `${item.size || '-'} / ${item.color || '-'}`,
          String(item.quantity || 0),
          money(unit),
          money(lineAmount(item)),
        ];
    const nameLines = wrap(values[0], kind === 'invoice' ? 22 : 26);
    nameLines.forEach((line, lineIndex) => {
      if (lineIndex === 0) {
        values.forEach((value, index) => write(index === 0 ? line : value, cols[index], 9));
      } else {
        write(line, cols[0], 9);
      }
      y -= 12;
    });
  });

  ensure(120);
  y -= 8;
  rule();
  y -= 18;
  const totals = [
    ['Subtotal', money(order?.subtotal)],
    ['Discount', money(order?.discount)],
    ['Coupon', money(order?.coupon_discount)],
    ['GST / Tax', money(order?.tax_amount)],
    ['Shipping', money(order?.shipping_fee)],
    ['Grand total', money(order?.total)],
    ['Paid', money(order?.paid_amount)],
    ['Balance', money(Math.max(0, Number(order?.total || 0) - Number(order?.paid_amount || 0)))],
  ];
  totals.forEach(([label, value], index) => {
    write(label, 360, index === 5 ? 11 : 9, index === 5);
    write(value, 470, index === 5 ? 11 : 9, index === 5);
    y -= 14;
  });

  if (order?.courier || order?.tracking_number) {
    y -= 8;
    write(`Courier ${order.courier || '-'}  Tracking ${order.tracking_number || '-'}`, 36, 9);
    y -= 12;
  }
  y -= 10;
  write(kind === 'invoice' ? 'This is a computer generated tax invoice.' : 'This order slip is for packing and dispatch.', 36, 8);
  pages.push(commands.join('\n'));

  const objects: string[] = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  const pageIds = pages.map((_, index) => 3 + index * 2);
  objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  pages.forEach((content, index) => {
    const pageId = 3 + index * 2;
    const contentId = pageId + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${3 + pages.length * 2} 0 R /F2 ${4 + pages.length * 2} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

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
  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadOrderPdf(kind: DocKind, order: any, items: any[], company?: any, invoice?: any) {
  const blob = buildOrderPdf(kind, order, items, company, invoice);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${documentNumber(kind, order, invoice)}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
