// src/components/art/studio/guidesDraw.ts: paints the page guides on the editing canvas (never on an export). `k` is document units per screen pixel,
// so every line stays one screen pixel thick however far you zoom. Everything here is off until the designer turns it on.
import type { Doc } from '@/lib/designStudio/model';
import { type PageGuides, marginRect, safeRect, columnEdges, bleedPx } from '@/lib/designStudio/guides';

export function drawGuides(c: CanvasRenderingContext2D, doc: Doc, g: PageGuides, k: number) {
  c.save(); c.lineWidth = k; c.setLineDash([]);
  const line = (x0: number, y0: number, x1: number, y1: number) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  if (g.grid > 0 && g.grid * 1 / k >= 4) { c.strokeStyle = 'rgba(120,200,255,0.20)'; for (let x = g.grid; x < doc.w; x += g.grid) line(x, 0, x, doc.h); for (let y = g.grid; y < doc.h; y += g.grid) line(0, y, doc.w, y); }
  if (g.columns > 1) {
    const r = marginRect(doc, g); const e = columnEdges(doc, g); c.fillStyle = 'rgba(255,80,140,0.10)';
    for (let i = 0; i + 1 < e.length; i += 2) c.fillRect(e[i], r.y, e[i + 1] - e[i], r.h);
    c.strokeStyle = 'rgba(255,80,140,0.45)'; for (const x of e) line(x, r.y, x, r.y + r.h);
  }
  if (g.showMargin && g.margin > 0) { const r = marginRect(doc, g); c.strokeStyle = 'rgba(255,0,200,0.85)'; c.setLineDash([6 * k, 4 * k]); c.strokeRect(r.x, r.y, r.w, r.h); c.setLineDash([]); }
  if (g.showBleed) { const b = bleedPx(doc, g); if (b > 0 && b * 2 < Math.min(doc.w, doc.h)) { c.strokeStyle = 'rgba(255,60,60,0.9)'; c.setLineDash([2 * k, 3 * k]); c.strokeRect(b, b, doc.w - 2 * b, doc.h - 2 * b); c.setLineDash([]); c.fillStyle = 'rgba(255,60,60,0.10)'; c.fillRect(0, 0, doc.w, b); c.fillRect(0, doc.h - b, doc.w, b); c.fillRect(0, b, b, doc.h - 2 * b); c.fillRect(doc.w - b, b, b, doc.h - 2 * b); } }
  if (g.safe) { const r = safeRect(doc); c.strokeStyle = 'rgba(60,255,160,0.9)'; c.setLineDash([10 * k, 5 * k]); c.strokeRect(r.x, r.y, r.w, r.h); c.setLineDash([]); }
  if (g.centre) { c.strokeStyle = 'rgba(255,200,40,0.85)'; line(doc.w / 2, 0, doc.w / 2, doc.h); line(0, doc.h / 2, doc.w, doc.h / 2); }
  c.strokeStyle = 'rgba(0,220,255,0.95)';
  for (const x of g.gx) line(x, 0, x, doc.h);
  for (const y of g.gy) line(0, y, doc.w, y);
  c.restore();
}
