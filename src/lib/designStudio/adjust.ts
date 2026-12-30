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
  /** photo effects: pixelate (0-100, how big the squares are), sharpen (0-100), noise (0-100, grain) and a two-colour duotone [shadows, highlights] as #rrggbb */
  pixelate?: number; sharpen?: number; noise?: number; duotone?: [string, string];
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
  const px = Math.round(num(r.pixelate, 0, 100, 0)); if (px > 0) o.pixelate = px; const sh = Math.round(num(r.sharpen, 0, 100, 0)); if (sh > 0) o.sharpen = sh; const no = Math.round(num(r.noise, 0, 100, 0)); if (no > 0) o.noise = no;
  if (Array.isArray(r.duotone) && r.duotone.length === 2 && r.duotone.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) o.duotone = [String(r.duotone[0]).toLowerCase(), String(r.duotone[1]).toLowerCase()];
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
const hexRgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Changes RGBA pixels in place. Pass the picture's width and height to also get sharpen and pixelate (they need neighbours). */
export function applyAdjust(data: Uint8ClampedArray, raw: Adjust, w = 0, h = 0): void {
  const a = cleanAdjust(raw); if (isIdentity(a)) return; const { r, g, b } = buildLuts(a); const th = a.threshold;
  const duo = a.duotone ? [hexRgb(a.duotone[0]), hexRgb(a.duotone[1])] : null;
  for (let i = 0; i < data.length; i += 4) {
    const R = r[data[i]], G = g[data[i + 1]], B = b[data[i + 2]];
    if (th) { const y = 0.2126 * R + 0.7152 * G + 0.0722 * B; const v = y >= th ? 255 : 0; data[i] = data[i + 1] = data[i + 2] = v; }
    else if (duo) { const t = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255; data[i] = duo[0][0] + (duo[1][0] - duo[0][0]) * t; data[i + 1] = duo[0][1] + (duo[1][1] - duo[0][1]) * t; data[i + 2] = duo[0][2] + (duo[1][2] - duo[0][2]) * t; }
    else { data[i] = R; data[i + 1] = G; data[i + 2] = B; }
  }
  const ok = w > 0 && h > 0 && data.length >= w * h * 4;
  if (a.sharpen && ok) sharpenPixels(data, w, h, a.sharpen);
  if (a.noise) noisePixels(data, a.noise);
  if (a.pixelate && ok) pixelatePixels(data, w, h, a.pixelate);
}
/** A 3 by 3 unsharp kernel (edges of the picture are left alone). */
export function sharpenPixels(data: Uint8ClampedArray, w: number, h: number, amount: number): void {
  const s = (amount / 100) * 1.4; const src = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) { const v = src[i + c] * (1 + 4 * s) - s * (src[i + c - 4] + src[i + c + 4] + src[i + c - w * 4] + src[i + c + w * 4]); data[i + c] = v; }
  }
}
/** Grain that is the same every time for the same pixel (the screen and the download match). */
export function noisePixels(data: Uint8ClampedArray, amount: number): void {
  const amp = (amount / 100) * 64;
  for (let i = 0; i < data.length; i += 4) { const n = ((Math.imul(i + 1, 2654435761) >>> 24) / 127.5 - 1) * amp; data[i] += n; data[i + 1] += n; data[i + 2] += n; }
}
/** Squares of one average colour; strength 100 is squares of about 6 percent of the long side. */
export function pixelatePixels(data: Uint8ClampedArray, w: number, h: number, strength: number): void {
  const blk = Math.max(2, Math.round((strength / 100) * Math.max(w, h) * 0.06));
  for (let by = 0; by < h; by += blk) for (let bx = 0; bx < w; bx += blk) {
    let R = 0, G = 0, B = 0, A = 0, n = 0; const ye = Math.min(h, by + blk), xe = Math.min(w, bx + blk);
    for (let y = by; y < ye; y++) for (let x = bx; x < xe; x++) { const i = (y * w + x) * 4; R += data[i]; G += data[i + 1]; B += data[i + 2]; A += data[i + 3]; n++; }
    R /= n; G /= n; B /= n; A /= n;
    for (let y = by; y < ye; y++) for (let x = bx; x < xe; x++) { const i = (y * w + x) * 4; data[i] = R; data[i + 1] = G; data[i + 2] = B; data[i + 3] = A; }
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
  { id: 'crisp', name: 'Crisp', hint: 'Sharper detail', adj: { sharpen: 55 } },
  { id: 'duo', name: 'Duotone', hint: 'Navy shadows, gold highlights', adj: { duotone: ['#0b1d3a', '#f6c453'] } },
  { id: 'pixel', name: 'Pixelated', hint: 'Big squares', adj: { pixelate: 35 } },
  { id: 'grainy', name: 'Grainy', hint: 'Film grain', adj: { noise: 35 } },
];
