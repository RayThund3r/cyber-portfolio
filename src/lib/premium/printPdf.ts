// src/lib/premium/printPdf.ts: builds a print-ready, one-page PDF from a JPEG (pure; no libraries).
//   MediaBox   = the artwork plus a 9 mm margin that holds the crop marks and an info line (no margin when marks are off)
//   BleedBox   = the artwork (trim + bleed on every side)       TrimBox = the finished paper size       CropBox = MediaBox
//   Crop marks start 1.5 mm outside the artwork and run 5 mm outward, centred on the trim lines, so they never touch the printed picture.

const MM = 72 / 25.4;
const SLUG_MM = 9, MARK_GAP_MM = 1.5, MARK_LEN_MM = 5;

/** Width and height of an RGB JPEG (baseline or progressive). null for grey / CMYK / damaged data. */
export function jpegSize(b: Uint8Array): { w: number; h: number } | null {
  if (!b || b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (m === 0xd9 || m === 0xda) return null;               // end of image / start of scan before any frame header
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
      if (len < 8) return null;
      const prec = b[i + 4], h = (b[i + 5] << 8) | b[i + 6], w = (b[i + 7] << 8) | b[i + 8], comps = b[i + 9];
      if (prec !== 8 || comps !== 3 || !w || !h) return null;
      return { w, h };
    }
    i += 2 + len;
  }
  return null;
}

export interface PrintGeometry { artWmm: number; artHmm: number; pageWpt: number; pageHpt: number; slugPt: number; trim: number[]; bleed: number[]; art: number[] }
export function printGeometry(trimWmm: number, trimHmm: number, bleedMm: number, marks: boolean): PrintGeometry {
  const artWmm = trimWmm + 2 * bleedMm, artHmm = trimHmm + 2 * bleedMm, slug = marks ? SLUG_MM * MM : 0;
  const aw = artWmm * MM, ah = artHmm * MM, b = bleedMm * MM;
  return { artWmm, artHmm, slugPt: slug, pageWpt: aw + 2 * slug, pageHpt: ah + 2 * slug, art: [slug, slug, slug + aw, slug + ah], bleed: [slug, slug, slug + aw, slug + ah], trim: [slug + b, slug + b, slug + aw - b, slug + ah - b] };
}

const num = (n: number) => (Math.round(n * 1000) / 1000).toString();
const ascii = (s: unknown, max: number) => String(s ?? '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export interface PrintInput { jpeg: Uint8Array; pxW: number; pxH: number; trimWmm: number; trimHmm: number; bleedMm: number; marks: boolean; title?: string }
export function buildPrintPdf(o: PrintInput): { pdf: Uint8Array; info: { dpi: number; artWmm: number; artHmm: number; pageWmm: number; pageHmm: number } } {
  const g = printGeometry(o.trimWmm, o.trimHmm, o.bleedMm, o.marks);
  const dpi = Math.round(o.pxW / (g.artWmm / 25.4));
  const title = ascii(o.title, 80);
  const [ax0, ay0, ax1, ay1] = g.art, [tx0, ty0, tx1, ty1] = g.trim;

  let cs = `q ${num(ax1 - ax0)} 0 0 ${num(ay1 - ay0)} ${num(ax0)} ${num(ay0)} cm /Im0 Do Q\n`;
  if (o.marks) {
    const gap = MARK_GAP_MM * MM, len = MARK_LEN_MM * MM; const L: string[] = [];
    const seg = (x1: number, y1: number, x2: number, y2: number) => L.push(`${num(x1)} ${num(y1)} m ${num(x2)} ${num(y2)} l S`);
    for (const y of [ty0, ty1]) { seg(ax0 - gap, y, ax0 - gap - len, y); seg(ax1 + gap, y, ax1 + gap + len, y); }
    for (const x of [tx0, tx1]) { seg(x, ay0 - gap, x, ay0 - gap - len); seg(x, ay1 + gap, x, ay1 + gap + len); }
    cs += `q 0 0 0 1 K 0.25 w\n${L.join('\n')}\nQ\n`;
    const line = ascii(`${title ? title + ' | ' : ''}trim ${num(o.trimWmm)} x ${num(o.trimHmm)} mm | bleed ${num(o.bleedMm)} mm | ${dpi} dpi`, 140);
    cs += `BT /F1 5 Tf 0 0 0 1 k ${num(ax0)} ${num(0.7 * MM)} Td (${line}) Tj ET\n`;
  }
  const box = (a: number[]) => `[${a.map(num).join(' ')}]`;
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const offs: number[] = []; let len = 0;
  const push = (d: string | Uint8Array) => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
  const obj = (n: number, body: string | Uint8Array[]) => { offs[n] = len; push(`${n} 0 obj\n`); if (typeof body === 'string') push(body); else body.forEach(push); push('\nendobj\n'); };

  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(g.pageWpt)} ${num(g.pageHpt)}] /CropBox [0 0 ${num(g.pageWpt)} ${num(g.pageHpt)}] /BleedBox ${box(g.bleed)} /TrimBox ${box(g.trim)} /Resources << /XObject << /Im0 4 0 R >> /Font << /F1 6 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [enc.encode(`<< /Type /XObject /Subtype /Image /Width ${o.pxW} /Height ${o.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${o.jpeg.length} >>\nstream\n`), o.jpeg, enc.encode('\nendstream')]);
  const csb = enc.encode(cs);
  obj(5, [enc.encode(`<< /Length ${csb.length} >>\nstream\n`), csb, enc.encode('endstream')]);
  obj(6, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  obj(7, `<< /Title (${title || 'Print file'}) /Producer (Print-ready export) >>`);
  const xref = len;
  push(`xref\n0 8\n0000000000 65535 f \n${[1, 2, 3, 4, 5, 6, 7].map((n) => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('')}`);
  push(`trailer\n<< /Size 8 /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const pdf = new Uint8Array(len); let p = 0; for (const u of parts) { pdf.set(u, p); p += u.length; }
  return { pdf, info: { dpi, artWmm: g.artWmm, artHmm: g.artHmm, pageWmm: g.pageWpt / MM, pageHmm: g.pageHpt / MM } };
}
