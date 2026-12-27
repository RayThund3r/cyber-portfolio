// src/lib/designStudio/adjust.ts: photo adjustments that work in every browser (they change the pixels themselves, so Safari is fine):
// levels, a curve you can bend, warmth and tint, invert, posterize and black-and-white threshold. Pure maths, tested.
export interface Adjust {
  /** levels: input black point (0-254), input white point (1-255), midtones (0.3-3, 1 = unchanged), output black and white */
  inLo?: number; inHi?: number; gamma?: number; outLo?: number; outHi?: number;
  /** a tone curve: points [in, out] from 0 to 255, at least two, sorted by in */
  curve?: [number, number][];
  /** warmth (-100 cooler to 100 warmer) and tint (-100 greener to 100 pinker) */
  temp?: number; tint?: number;
  invert?: boolean; posterize?: number; threshold?: number;
}
const num = (v: unknown, a: number, b: number, d: number) => { const n = typeof v === 'number' && Number.isFinite(v) ? v : d; return Math.max(a, Math.min(b, n)); };
const r1 = (n: number) => Math.round(n * 100) / 100;

/** Accepts anything and returns a safe, minimal set (values that equal "no change" are dropped). */
export function cleanAdjust(raw: unknown): Adjust {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>; const o: Adjust = {};
  const lo = Math.round(num(r.inLo, 0, 254, 0)), hi = Math.round(num(r.inHi, 1, 255, 255)); if (lo > 0 || hi < 255) { o.inLo = Math.min(lo, hi - 1); o.inHi = Math.max(hi, o.inLo + 1); }
  const g = r1(num(r.gamma, 0.3, 3, 1)); if (g !== 1) o.gamma = g;
  const ol = Math.round(num(r.outLo, 0, 254, 0)), oh = Math.round(num(r.outHi, 1, 255, 255)); if (ol > 0 || oh < 255) { o.outLo = Math.min(ol, oh - 1); o.outHi = Math.max(oh, o.outLo + 1); }
  if (Array.isArray(r.curve)) {
    const pts = r.curve.filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).slice(0, 8).map((p) => [Math.round(num(p[0], 0, 255, 0)), Math.round(num(p[1], 0, 255, 0))] as [number, number]).sort((a, b) => a[0] - b[0]);
    const uniq = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0]);
    // a plain two-point diagonal is "no curve"; anything with a middle point is kept so a point you just added stays where you put it
    if (uniq.length >= 2 && !(uniq.length === 2 && uniq.every(([x, y]) => x === y))) o.curve = uniq;
  }
  const t = Math.round(num(r.temp, -100, 100, 0)); if (t) o.temp = t; const ti = Math.round(num(r.tint, -100, 100, 0)); if (ti) o.tint = ti;
  if (r.invert === true) o.invert = true; const po = Math.round(num(r.posterize, 0, 16, 0)); if (po >= 2) o.posterize = po; const th = Math.round(num(r.threshold, 0, 255, 0)); if (th > 0) o.threshold = th;
  return o;
}
export function isIdentity(a: Adjust | undefined | null): boolean {
  if (!a) return true; const c = cleanAdjust(a); const k = Object.keys(c); if (!k.length) return true;
  if (k.length === 1 && c.curve) { const l = curveLut(c.curve); for (let i = 0; i < 256; i++) if (l[i] !== i) return false; return true; }
  return false;
}

/** A smooth, never-overshooting curve through the points (monotone cubic), sampled at 0 to 255. */
export function curveLut(points: [number, number][]): Uint8Array {
  const out = new Uint8Array(256); const p = points.length >= 2 ? points.slice().sort((a, b) => a[0] - b[0]) : [[0, 0], [255, 255]] as [number, number][];
  const n = p.length; const dx: number[] = [], m: number[] = [], t: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx.push(p[i + 1][0] - p[i][0] || 1e-9); m.push((p[i + 1][1] - p[i][1]) / dx[i]); }
  t.push(m[0]); for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2); t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) { if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; } const a = t[i] / m[i], b = t[i + 1] / m[i], h = Math.hypot(a, b); if (h > 3) { t[i] = (3 * a * m[i]) / h; t[i + 1] = (3 * b * m[i]) / h; } }
  for (let x = 0; x < 256; x++) {
    let y: number;
    if (x <= p[0][0]) y = p[0][1]; else if (x >= p[n - 1][0]) y = p[n - 1][1];
    else { let i = 0; while (i < n - 2 && x > p[i + 1][0]) i++; const h = dx[i], s = (x - p[i][0]) / h; const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2; y = h00 * p[i][1] + h10 * h * t[i] + h01 * p[i + 1][1] + h11 * h * t[i + 1]; }
    out[x] = Math.max(0, Math.min(255, Math.round(y)));
  }
  return out;
}
/** One lookup table per colour channel, with every step folded in. */
export function buildLuts(raw: Adjust): { r: Uint8Array; g: Uint8Array; b: Uint8Array } {
  const a = cleanAdjust(raw); const cl = a.curve ? curveLut(a.curve) : null; const inLo = a.inLo ?? 0, inHi = a.inHi ?? 255, gm = a.gamma ?? 1, oLo = a.outLo ?? 0, oHi = a.outHi ?? 255;
  const mk = (shift: number) => { const l = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      let v = (i - inLo) / (inHi - inLo); v = Math.max(0, Math.min(1, v)); v = v ** (1 / gm); v = oLo + v * (oHi - oLo);
      let q = Math.max(0, Math.min(255, Math.round(v))); if (cl) q = cl[q];
      q = Math.max(0, Math.min(255, Math.round(q + shift)));
      if (a.posterize) { const lv = a.posterize - 1; q = Math.round(Math.round((q / 255) * lv) * (255 / lv)); }
      if (a.invert) q = 255 - q; l[i] = q;
    } return l; };
  const t = (a.temp ?? 0) * 0.35, ti = (a.tint ?? 0) * 0.3;
  return { r: mk(t + ti * 0.5), g: mk(-ti), b: mk(-t + ti * 0.5) };
}
/** Changes RGBA pixels in place. */
export function applyAdjust(data: Uint8ClampedArray, raw: Adjust): void {
  const a = cleanAdjust(raw); if (isIdentity(a)) return; const { r, g, b } = buildLuts(a); const th = a.threshold;
  for (let i = 0; i < data.length; i += 4) {
    const R = r[data[i]], G = g[data[i + 1]], B = b[data[i + 2]];
    if (th) { const y = 0.2126 * R + 0.7152 * G + 0.0722 * B; const v = y >= th ? 255 : 0; data[i] = data[i + 1] = data[i + 2] = v; } else { data[i] = R; data[i + 1] = G; data[i + 2] = B; }
  }
}
export interface Histogram { r: number[]; g: number[]; b: number[]; l: number[]; max: number }
export function histogram(data: ArrayLike<number>): Histogram {
  const r = new Array(256).fill(0), g = new Array(256).fill(0), b = new Array(256).fill(0), l = new Array(256).fill(0);
  for (let i = 0; i < data.length; i += 4) { if (data[i + 3] < 8) continue; r[data[i]]++; g[data[i + 1]]++; b[data[i + 2]]++; l[Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2])]++; }
  const max = Math.max(1, ...l.slice(1, 255)); return { r, g, b, l, max };
}
/** "Auto" levels: clip a sliver at each end of the brightness range and stretch the rest. */
export function autoLevels(data: ArrayLike<number>, clip = 0.005): { inLo: number; inHi: number } {
  const h = histogram(data).l; const total = h.reduce((x, y) => x + y, 0); if (!total) return { inLo: 0, inHi: 255 };
  let acc = 0, lo = 0; for (let i = 0; i < 256; i++) { acc += h[i]; if (acc > total * clip) { lo = i; break; } }
  acc = 0; let hi = 255; for (let i = 255; i >= 0; i--) { acc += h[i]; if (acc > total * clip) { hi = i; break; } }
  if (hi - lo < 16) return { inLo: 0, inHi: 255 }; return { inLo: lo, inHi: hi };
}
export const ADJUST_PRESETS: { id: string; name: string; hint: string; adj: Adjust }[] = [
  { id: 'none', name: 'Original', hint: 'No changes', adj: {} },
  { id: 'contrast', name: 'Punchy', hint: 'More contrast', adj: { curve: [[0, 0], [64, 48], [192, 208], [255, 255]] } },
  { id: 'fade', name: 'Faded', hint: 'Lifted blacks, soft film look', adj: { outLo: 28, outHi: 235 } },
  { id: 'warm', name: 'Warm', hint: 'Golden hour', adj: { temp: 40, tint: 6 } },
  { id: 'cool', name: 'Cool', hint: 'Crisp and blue', adj: { temp: -40 } },
  { id: 'bright', name: 'Brighter', hint: 'Lift the midtones', adj: { gamma: 1.35 } },
  { id: 'moody', name: 'Moody', hint: 'Darker midtones', adj: { gamma: 0.75, curve: [[0, 0], [70, 52], [200, 214], [255, 255]] } },
  { id: 'poster', name: 'Poster', hint: 'A few flat tones', adj: { posterize: 5 } },
  { id: 'bw', name: 'Hard B and W', hint: 'Pure black and white', adj: { threshold: 128 } },
  { id: 'invert', name: 'Negative', hint: 'Invert the colours', adj: { invert: true } },
];
