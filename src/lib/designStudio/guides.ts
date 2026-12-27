// src/lib/designStudio/guides.ts: the studio's page guides: rulers, margins, bleed, safe area, columns, grid, centre lines, your own guide
// lines, and a decorative page border. Every one of them is OFF until the designer turns it on. Pure TypeScript (no DOM), so it is tested.
// Guides are editing aids and are never part of an exported picture. The border is the exception: it is built from ordinary layers.
import type { Doc, Layer, Paint } from './model';

export type GuideUnit = 'px' | 'mm' | 'in';
export type BorderStyle = 'line' | 'double' | 'dashed' | 'dotted' | 'rounded' | 'corners';
export interface PageGuides {
  rulers: boolean; unit: GuideUnit;
  /** margin as a percentage of the shorter side (0 to 20) */
  margin: number; showMargin: boolean;
  /** bleed in millimetres (0 to 10); drawn outside the page edge as a reminder for printers */
  bleed: number; showBleed: boolean;
  safe: boolean; centre: boolean;
  columns: number; gutter: number;
  /** grid cell in pixels (0 = off) */
  grid: number;
  snap: boolean;
  /** guide lines cannot be grabbed on the canvas (rulers can still add new ones) */
  lock: boolean;
  /** your own guide lines, as positions in pixels */
  gx: number[]; gy: number[];
}
export const UNITS: { id: GuideUnit; name: string }[] = [{ id: 'px', name: 'Pixels' }, { id: 'mm', name: 'Millimetres' }, { id: 'in', name: 'Inches' }];
export const defaultGuides = (): PageGuides => ({ rulers: false, unit: 'px', margin: 0, showMargin: false, bleed: 3, showBleed: false, safe: false, centre: false, columns: 0, gutter: 2, grid: 0, snap: true, lock: false, gx: [], gy: [] });
const num = (v: unknown, a: number, b: number, d: number) => { const n = typeof v === 'number' && Number.isFinite(v) ? v : d; return Math.max(a, Math.min(b, n)); };
const bool = (v: unknown, d = false) => (typeof v === 'boolean' ? v : d);
/** Accepts anything (a saved file, a request) and returns a safe, complete set. Unknown or invalid values fall back to "off". */
export function cleanGuides(raw: unknown): PageGuides {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>; const d = defaultGuides();
  const list = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 20000).map((x) => Math.round(x * 10) / 10))].slice(0, 24).sort((a, b) => a - b) : []);
  return {
    rulers: bool(r.rulers), unit: UNITS.some((u) => u.id === r.unit) ? (r.unit as GuideUnit) : d.unit,
    margin: Math.round(num(r.margin, 0, 20, 0) * 10) / 10, showMargin: bool(r.showMargin), bleed: Math.round(num(r.bleed, 0, 10, 3) * 10) / 10, showBleed: bool(r.showBleed),
    safe: bool(r.safe), centre: bool(r.centre), columns: Math.round(num(r.columns, 0, 12, 0)), gutter: Math.round(num(r.gutter, 0, 8, 2) * 10) / 10,
    grid: Math.round(num(r.grid, 0, 400, 0)), snap: bool(r.snap, true), lock: bool(r.lock), gx: list(r.gx), gy: list(r.gy),
  };
}
export const guidesOf = (doc: Pick<Doc, 'guides'>): PageGuides => cleanGuides((doc as { guides?: unknown }).guides);
/** true when anything at all would be drawn on the page */
export const anyGuide = (g: PageGuides) => g.rulers || g.showMargin || g.showBleed || g.safe || g.centre || g.columns > 0 || g.grid > 0 || g.gx.length > 0 || g.gy.length > 0;

/** How many millimetres one pixel of this design is when printed. Poster and flyer are an A4 page, a business card is 3.5 inches wide; anything else is screen-sized (96 per inch). */
export function mmPerPx(doc: Pick<Doc, 'w' | 'formatId'>): number {
  const w = Math.max(1, doc.w);
  if (doc.formatId === 'poster' || doc.formatId === 'flyer') return 210 / w;
  if (doc.formatId === 'card') return 88.9 / w;
  return 25.4 / 96;
}
export const pxToUnit = (px: number, doc: Pick<Doc, 'w' | 'formatId'>, u: GuideUnit) => (u === 'px' ? px : u === 'mm' ? px * mmPerPx(doc) : (px * mmPerPx(doc)) / 25.4);
export const unitToPx = (v: number, doc: Pick<Doc, 'w' | 'formatId'>, u: GuideUnit) => (u === 'px' ? v : u === 'mm' ? v / mmPerPx(doc) : (v * 25.4) / mmPerPx(doc));
export const fmtUnit = (v: number, u: GuideUnit) => (u === 'px' ? String(Math.round(v)) : u === 'mm' ? (Math.abs(v) >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10)) : String(Math.round(v * 100) / 100));

export interface Rect { x: number; y: number; w: number; h: number }
export const marginPx = (doc: Pick<Doc, 'w' | 'h'>, g: PageGuides) => (Math.min(doc.w, doc.h) * g.margin) / 100;
export const marginRect = (doc: Pick<Doc, 'w' | 'h'>, g: PageGuides): Rect => { const m = marginPx(doc, g); return { x: m, y: m, w: Math.max(1, doc.w - 2 * m), h: Math.max(1, doc.h - 2 * m) }; };
export const bleedPx = (doc: Pick<Doc, 'w' | 'formatId'>, g: PageGuides) => g.bleed / mmPerPx(doc);
/** The part of the page most apps never crop. Stories and status lose the top and bottom to buttons and captions; everything else keeps a 5% border. */
export function safeRect(doc: Pick<Doc, 'w' | 'h' | 'formatId'>): Rect {
  if (doc.formatId === 'story') { const t = doc.h * 0.13, b = doc.h * 0.18, s = doc.w * 0.06; return { x: s, y: t, w: doc.w - 2 * s, h: doc.h - t - b }; }
  const m = Math.min(doc.w, doc.h) * 0.05; return { x: m, y: m, w: doc.w - 2 * m, h: doc.h - 2 * m };
}
/** x positions of column edges (each column's left and right) inside the margin box. */
export function columnEdges(doc: Pick<Doc, 'w' | 'h'>, g: PageGuides): number[] {
  if (g.columns < 2) return []; const r = marginRect(doc, g); const gut = (r.w * g.gutter) / 100; const cw = (r.w - gut * (g.columns - 1)) / g.columns; const out: number[] = [];
  for (let i = 0; i < g.columns; i++) { const x = r.x + i * (cw + gut); out.push(x, x + cw); } return out.map((v) => Math.round(v * 100) / 100);
}
/** Where a moving item should click into place. Empty when snapping is off or no guide is showing. */
export function snapLines(doc: Pick<Doc, 'w' | 'h' | 'formatId'>, g: PageGuides): { xs: number[]; ys: number[] } {
  if (!g.snap) return { xs: [], ys: [] }; const xs: number[] = [...g.gx], ys: number[] = [...g.gy];
  if (g.showMargin && g.margin > 0) { const r = marginRect(doc, g); xs.push(r.x, r.x + r.w); ys.push(r.y, r.y + r.h); }
  if (g.safe) { const r = safeRect(doc); xs.push(r.x, r.x + r.w); ys.push(r.y, r.y + r.h); }
  if (g.columns > 1) xs.push(...columnEdges(doc, g));
  if (g.grid > 0) { for (let x = g.grid; x < doc.w; x += g.grid) xs.push(x); for (let y = g.grid; y < doc.h; y += g.grid) ys.push(y); }
  return { xs: xs.slice(0, 600), ys: ys.slice(0, 600) };
}

/** Ruler ticks for a length of `extent` pixels. `perPx` is units per pixel; `minGapPx` is the closest two labelled ticks may sit on screen. */
export function rulerTicks(extent: number, perPx: number, screenPerPx: number, minGapPx = 48): { pos: number; label: string; major: boolean }[] {
  const per = perPx > 0 ? perPx : 1; const target = (minGapPx / Math.max(1e-6, screenPerPx)) * per; // units between labelled ticks, at least
  const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000]; const step = steps.find((s) => s >= target) ?? 10000; const minor = step / (step === 25 || step === 250 || step === 0.25 ? 5 : step.toString().startsWith('2') ? 4 : 5);
  const out: { pos: number; label: string; major: boolean }[] = []; const max = extent * per; const dec = step < 1 ? 1 : 0;
  for (let v = 0, i = 0; v <= max + 1e-9 && i < 2000; v = Math.round((v + minor) * 1000) / 1000, i++) {
    const major = Math.abs(v / step - Math.round(v / step)) < 1e-6; out.push({ pos: v / per, label: major ? (dec ? v.toFixed(dec) : String(Math.round(v))) : '', major });
  }
  return out;
}

/* ---------------- page border: ordinary layers, so it saves, exports and undoes like everything else ---------------- */
export const BORDER_STYLES: { id: BorderStyle; name: string }[] = [{ id: 'line', name: 'Line' }, { id: 'double', name: 'Double' }, { id: 'dashed', name: 'Dashed' }, { id: 'dotted', name: 'Dotted' }, { id: 'rounded', name: 'Rounded' }, { id: 'corners', name: 'Corners' }];
export interface BorderOpts { style: BorderStyle; /** line thickness as a percentage of the shorter side (0.2 to 3) */ width: number; /** distance from the page edge, percent of the shorter side (0 to 15) */ inset: number; paint: Paint }
export const isBorder = (l: Layer) => l.name === 'border';
const rrPts = (r: number, n = 9): number[] => { const p: number[] = []; const arc = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); p.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } };
  arc(1 - r, r, -Math.PI / 2); arc(1 - r, 1 - r, 0); arc(r, 1 - r, Math.PI / 2); arc(r, r, Math.PI); return p.map((v) => Math.round(v * 1e4) / 1e4); };
const RECT = [0, 0, 1, 0, 1, 1, 0, 1];
/** Builds the border as layers (replace any earlier border first: see withoutBorder). `id` makes each layer's id. */
export function buildBorderLayers(doc: Pick<Doc, 'w' | 'h'>, o: BorderOpts, id: () => string): Layer[] {
  const min = Math.min(doc.w, doc.h); const sw = Math.max(1, (min * Math.max(0.2, Math.min(3, o.width))) / 100); const ins = (min * Math.max(0, Math.min(15, o.inset))) / 100;
  const box = (k: number) => { const i = ins + k + sw / 2; return { x: i, y: i, w: Math.max(4, doc.w - 2 * i), h: Math.max(4, doc.h - 2 * i) }; };
  const mk = (b: Rect, extra: Partial<Layer>): Layer => ({ id: id(), kind: 'draw', ...b, rot: 0, opacity: 1, fill: o.paint, name: 'border', strokeW: sw, closed: true, filled: false, smooth: false, pts: RECT, ...extra });
  if (o.style === 'double') return [mk(box(0), {}), mk(box(sw * 2.6), { strokeW: Math.max(1, sw / 2.5) })];
  if (o.style === 'dashed') return [mk(box(0), { dash: 'dashed' })];
  if (o.style === 'dotted') return [mk(box(0), { dash: 'dotted' })];
  if (o.style === 'rounded') { const b = box(0); return [mk(b, { pts: rrPts(Math.min(0.5, (min * 0.05) / Math.min(b.w, b.h))) })]; }
  if (o.style === 'corners') {
    const b = box(0); const L = Math.min(b.w, b.h) * 0.16;
    // each corner is an L drawn in its own small box: from the end of one arm, to the corner, to the end of the other arm
    const arm = (x: number, y: number, sx: 1 | -1, sy: 1 | -1): Layer => mk({ x: sx > 0 ? x : x - L, y: sy > 0 ? y : y - L, w: L, h: L }, { closed: false, pts: sx > 0 && sy > 0 ? [1, 0, 0, 0, 0, 1] : sx < 0 && sy > 0 ? [0, 0, 1, 0, 1, 1] : sx > 0 && sy < 0 ? [0, 0, 0, 1, 1, 1] : [1, 0, 1, 1, 0, 1] });
    return [arm(b.x, b.y, 1, 1), arm(b.x + b.w, b.y, -1, 1), arm(b.x, b.y + b.h, 1, -1), arm(b.x + b.w, b.y + b.h, -1, -1)];
  }
  return [mk(box(0), {})];
}
export const withoutBorder = (layers: Layer[]) => layers.filter((l) => !isBorder(l));

// ---------- dragging guide lines (mouse and touch). Guide lines are tracked by their value, because cleaning sorts them.
const r10 = (v: number) => Math.round(v * 10) / 10;
/** The guide line nearest to a point (document units) and within `tol`, or null. Vertical lines win a tie only when closer. */
export function guideAt(g: Pick<PageGuides, 'gx' | 'gy'>, p: { x: number; y: number }, tol: number): { axis: 'x' | 'y'; at: number } | null {
  let best: { axis: 'x' | 'y'; at: number; d: number } | null = null;
  for (const v of g.gx) { const d = Math.abs(v - p.x); if (d <= tol && (!best || d < best.d)) best = { axis: 'x', at: v, d }; }
  for (const v of g.gy) { const d = Math.abs(v - p.y); if (d <= tol && (!best || d < best.d)) best = { axis: 'y', at: v, d }; }
  return best ? { axis: best.axis, at: best.at } : null;
}
/** Moves one guide line: take away the one at `from` (null = a new line), put it at `to` (null, or off the page = gone). Always returns clean guides. */
export function moveGuide(doc: Pick<Doc, 'w' | 'h'>, g: PageGuides, axis: 'x' | 'y', from: number | null, to: number | null): PageGuides {
  const list = (axis === 'x' ? g.gx : g.gy).slice();
  if (from != null) { const i = list.findIndex((v) => Math.abs(v - from) < 0.05); if (i >= 0) list.splice(i, 1); }
  const size = axis === 'x' ? doc.w : doc.h;
  if (to != null && Number.isFinite(to) && to >= 0 && to <= size) list.push(r10(to));
  return cleanGuides({ ...g, ...(axis === 'x' ? { gx: list } : { gy: list }) });
}
/** Where a dragged line would rest: it clings to the middle of the page when close. */
export const snapGuide = (v: number, size: number, tol: number) => (Math.abs(v - size / 2) <= tol ? size / 2 : v);
