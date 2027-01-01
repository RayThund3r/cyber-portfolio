// src/lib/designStudio/paintMask.ts: a hand-painted mask on any layer. You paint to hide parts of the item (or paint again to bring them back).
// Pure TypeScript, no DOM, so it is tested. Strokes are stored relative to the item (0 to 1 across and down its box), so the mask follows the item
// when it is moved, resized, rotated or flipped. The canvas (draw.ts) and the SVG export (svg.ts) both read the same list of strokes.

export type MaskMode = 'hide' | 'show';
export interface MaskStroke {
  mode: MaskMode;
  /** brush width as a fraction of the item's shorter side (0.01 to 0.8) */
  size: number;
  /** 0 is a hard edge, 1 is as soft as the brush allows */
  soft: number;
  /** x, y pairs between about -0.5 and 1.5 (a little outside the item is allowed so an edge can be wiped cleanly) */
  pts: number[];
}
export interface PaintMask { strokes: MaskStroke[] }
export interface Box { x: number; y: number; w: number; h: number }
export interface Placed { rot?: number; flipX?: boolean; flipY?: boolean }

export const MAX_STROKES = 120;
export const MAX_COORDS = 800; // numbers per stroke (400 points)
export const MIN_SIZE = 0.01;
export const MAX_SIZE = 0.8;
const num = (v: unknown, lo: number, hi: number, d: number) => { const x = typeof v === 'number' && Number.isFinite(v) ? v : d; return Math.min(hi, Math.max(lo, x)); };
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Accepts anything (a saved design can be edited by hand or come from an older version) and returns a safe mask, or undefined when nothing is left. */
export function cleanPaint(raw: unknown): PaintMask | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const list = (raw as { strokes?: unknown }).strokes; if (!Array.isArray(list)) return undefined;
  const strokes: MaskStroke[] = [];
  for (const s of list.slice(-MAX_STROKES)) {
    if (!s || typeof s !== 'object') continue; const r = s as Record<string, unknown>;
    if (!Array.isArray(r.pts)) continue;
    const pts: number[] = []; const src = r.pts.slice(0, MAX_COORDS);
    for (let i = 0; i + 1 < src.length; i += 2) { const a = src[i], b = src[i + 1]; if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) continue; pts.push(r3(Math.min(1.5, Math.max(-0.5, a))), r3(Math.min(1.5, Math.max(-0.5, b)))); }
    if (pts.length < 2) continue;
    strokes.push({ mode: r.mode === 'show' ? 'show' : 'hide', size: r3(num(r.size, MIN_SIZE, MAX_SIZE, 0.08)), soft: r3(num(r.soft, 0, 1, 0.4)), pts });
  }
  return strokes.length ? { strokes } : undefined;
}

export const hasPaint = (l: { paint?: unknown }) => !!cleanPaint(l.paint);

/** Thin out a path so a long drag does not store thousands of points: drops points closer than `min` (in 0 to 1 units) to the last kept one. */
export function simplify(pts: number[], min = 0.006): number[] {
  if (pts.length <= 4) return pts.slice(0, MAX_COORDS);
  const out = [pts[0], pts[1]]; let lx = pts[0], ly = pts[1];
  for (let i = 2; i < pts.length - 2; i += 2) { if (Math.hypot(pts[i] - lx, pts[i + 1] - ly) >= min) { out.push(pts[i], pts[i + 1]); lx = pts[i]; ly = pts[i + 1]; } }
  out.push(pts[pts.length - 2], pts[pts.length - 1]);
  if (out.length > MAX_COORDS) { const keep: number[] = []; const step = out.length / MAX_COORDS; for (let k = 0; k < MAX_COORDS; k += 2) { const i = Math.floor((k * step) / 2) * 2; keep.push(out[i], out[i + 1]); } keep[keep.length - 2] = out[out.length - 2]; keep[keep.length - 1] = out[out.length - 1]; return keep; }
  return out;
}

/** A point on the page to a point on the item (0 to 1 across and down), undoing the item's rotation and flip. */
export function toLocal(b: Box, l: Placed, px: number, py: number): [number, number] {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2; let x = px - cx, y = py - cy;
  if (l.rot) { const a = (-l.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); [x, y] = [x * c - y * s, x * s + y * c]; }
  if (l.flipX) x = -x; if (l.flipY) y = -y;
  return [r3((x + b.w / 2) / (b.w || 1)), r3((y + b.h / 2) / (b.h || 1))];
}
/** The other way round: a point on the item to a point on the page. */
export function toPage(b: Box, l: Placed, u: number, v: number): [number, number] {
  let x = (u - 0.5) * b.w, y = (v - 0.5) * b.h;
  if (l.flipX) x = -x; if (l.flipY) y = -y;
  if (l.rot) { const a = (l.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); [x, y] = [x * c - y * s, x * s + y * c]; }
  return [b.x + b.w / 2 + x, b.y + b.h / 2 + y];
}
/** A whole stroke on the page, as x, y pairs. */
export function pagePoints(b: Box, l: Placed, s: MaskStroke): number[] {
  const out: number[] = []; for (let i = 0; i + 1 < s.pts.length; i += 2) { const [x, y] = toPage(b, l, s.pts[i], s.pts[i + 1]); out.push(x, y); } return out;
}
/** Brush radius in page pixels. */
export const radiusOf = (b: Box, s: MaskStroke) => Math.max(0.5, (s.size * Math.min(b.w, b.h)) / 2);

/** Evenly spaced stamp positions along a path (one stamp for a single tap). */
export function stamps(pts: number[], spacing: number): number[] {
  if (pts.length < 2) return [];
  const out = [pts[0], pts[1]]; if (pts.length === 2) return out; const step = Math.max(0.5, spacing); let carry = 0;
  for (let i = 2; i + 1 < pts.length; i += 2) {
    const ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1]; const len = Math.hypot(bx - ax, by - ay); if (!len) continue;
    let d = step - carry; while (d <= len) { out.push(ax + ((bx - ax) * d) / len, ay + ((by - ay) * d) / len); d += step; }
    carry = len - (d - step);
  }
  return out;
}
/** The gap between stamps: a fifth of the brush width keeps a soft stroke smooth without piling up alpha. */
export const spacingOf = (radius: number) => Math.max(0.75, radius * 0.4);
/** Where the solid middle of a stamp ends and the soft edge begins, as a fraction of the radius. */
export const hardness = (s: MaskStroke) => Math.min(0.95, Math.max(0, 1 - s.soft));

export function withStroke(p: PaintMask | undefined, s: MaskStroke): PaintMask | undefined {
  const next = cleanPaint({ strokes: [...(p?.strokes ?? []), { ...s, pts: simplify(s.pts) }] }); return next;
}
export function withoutLast(p: PaintMask | undefined): PaintMask | undefined { return p && p.strokes.length > 1 ? { strokes: p.strokes.slice(0, -1) } : undefined; }

const pairs = (pts: number[], n: (v: number) => string | number) => { const o: string[] = []; for (let i = 0; i + 1 < pts.length; i += 2) o.push(`${n(pts[i])},${n(pts[i + 1])}`); return o.join(' '); };

/** SVG for the mask: a white sheet, hide strokes in black, show strokes in white, with a blur for the soft edge. Coordinates are on the page. */
export function svgMaskBody(b: Box, l: Placed, p: PaintMask, id: string, w: number, h: number, n: (v: number) => string | number): { defs: string; mask: string } {
  let defs = ''; const bits: string[] = []; let k = 0;
  for (const s of p.strokes) {
    const pts = pagePoints(b, l, s); const r = radiusOf(b, s); const blur = (s.soft * r) / 2; let fl = '';
    if (blur > 0.3) { const fid = `${id}b${k++}`; defs += `<filter id="${fid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${n(blur)}"/></filter>`; fl = ` filter="url(#${fid})"`; }
    const col = s.mode === 'hide' ? '#000' : '#fff';
    if (pts.length < 4) bits.push(`<circle cx="${n(pts[0])}" cy="${n(pts[1])}" r="${n(r)}" fill="${col}"${fl}/>`);
    else bits.push(`<polyline points="${pairs(pts, n)}" fill="none" stroke="${col}" stroke-width="${n(r * 2)}" stroke-linecap="round" stroke-linejoin="round"${fl}/>`);
  }
  return { defs, mask: `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#fff"/>${bits.join('')}</mask>` };
}
