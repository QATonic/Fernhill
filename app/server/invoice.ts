// Builds a one-page PDF invoice by hand. The PDF format is simple enough for plain
// text on a page that a library would add more weight than it saves.

import type { Order } from '../shared/types.js';

/** PDF strings are Latin-1 here; anything else becomes "?", and delimiters are escaped. */
function pdfText(value: string): string {
  return value
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function dollars(amount: number): string {
  return `$${(amount / 100).toFixed(2)}`;
}

interface TextRun {
  x: number;
  y: number;
  size: number;
  bold?: boolean;
  text: string;
}

export function invoiceFileName(order: Order): string {
  return `fernhill-invoice-${order.id}.pdf`;
}

export function buildInvoicePdf(order: Order): Buffer {
  const runs: TextRun[] = [];
  let y = 780;
  const line = (text: string, options: { x?: number; size?: number; bold?: boolean; gap?: number } = {}) => {
    runs.push({ x: options.x ?? 56, y, size: options.size ?? 11, bold: options.bold, text });
    y -= options.gap ?? 16;
  };

  line('Fernhill Outfitters', { size: 20, bold: true, gap: 26 });
  line('Invoice', { size: 14, bold: true, gap: 22 });
  line(`Order: ${order.id}`);
  line(`Date: ${order.createdAt.slice(0, 10)}`);
  line(`Status: ${order.status}`);
  line(`Paid with card ending ${order.cardLast4}`, { gap: 26 });

  line('Ship to', { bold: true });
  const a = order.shippingAddress;
  line(a.fullName);
  line(a.line1);
  line(`${a.city} ${a.postalCode}`);
  line(a.country, { gap: 28 });

  runs.push({ x: 56, y, size: 11, bold: true, text: 'Item' });
  runs.push({ x: 360, y, size: 11, bold: true, text: 'Qty' });
  runs.push({ x: 410, y, size: 11, bold: true, text: 'Price' });
  runs.push({ x: 480, y, size: 11, bold: true, text: 'Total' });
  y -= 18;
  for (const item of order.items) {
    const label = `${item.name} (${item.variantLabel})`;
    runs.push({ x: 56, y, size: 10, text: label.length > 58 ? `${label.slice(0, 55)}...` : label });
    runs.push({ x: 360, y, size: 10, text: String(item.quantity) });
    runs.push({ x: 410, y, size: 10, text: dollars(item.unitPrice.amount) });
    runs.push({ x: 480, y, size: 10, text: dollars(item.lineTotal.amount) });
    y -= 16;
  }
  y -= 10;
  runs.push({ x: 410, y, size: 11, text: 'Subtotal' });
  runs.push({ x: 480, y, size: 11, text: dollars(order.subtotal.amount) });
  y -= 16;
  runs.push({ x: 410, y, size: 11, text: 'Shipping' });
  runs.push({ x: 480, y, size: 11, text: dollars(order.shipping.amount) });
  y -= 18;
  runs.push({ x: 410, y, size: 12, bold: true, text: 'Total' });
  runs.push({ x: 480, y, size: 12, bold: true, text: dollars(order.total.amount) });

  const content = runs
    .map((r) => `BT /${r.bold ? 'F2' : 'F1'} ${r.size} Tf ${r.x} ${r.y} Td (${pdfText(r.text)}) Tj ET`)
    .join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];

  // The cross-reference table needs the byte offset of every object.
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}
