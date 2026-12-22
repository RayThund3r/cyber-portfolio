// src/lib/art/kit.ts: a small toolkit for drawing the site's built-in vector art by hand. Pure string builders (no DOM, no fonts to load), so the
// pictures render the same in Node, in the browser and as standalone SVG files, and can be tested. Every number is rounded to 2 decimals.
// Quotes are single so the markup can sit inside a template literal; ids are prefixed per picture so several can share one page.
export type Pt = [number, number];
export const r2 = (n: number): number => Math.round(n * 100) / 100;
export const F = "font-family='Inter,Helvetica Neue,Helvetica,Arial,sans-serif'";

/** A small deterministic random generator (mulberry32): same seed, same picture, so cracks and dust never change between loads. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A smooth curve through the points (Catmull-Rom turned into cubic Beziers). `t` is the tension: 0.5 is natural, 0 is straight lines. */
export function curve(pts: Pt[], closed = false, t = 0.5): string {
  const n = pts.length; if (n < 2) return '';
  const p = (i: number): Pt => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`; const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
    const c1: Pt = [p1[0] + ((p2[0] - p0[0]) * t) / 3, p1[1] + ((p2[1] - p0[1]) * t) / 3];
    const c2: Pt = [p2[0] - ((p3[0] - p1[0]) * t) / 3, p2[1] - ((p3[1] - p1[1]) * t) / 3];
    d += `C${r2(c1[0])} ${r2(c1[1])} ${r2(c2[0])} ${r2(c2[1])} ${r2(p2[0])} ${r2(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

/** A rectangle with "continuous" (squircle) corners, like real phone and app-icon shapes: the curve eases in instead of snapping to a circle. */
export function squircle(x: number, y: number, w: number, h: number, r: number): string {
  const c = Math.min(r, w / 2, h / 2), k = 1.28 * c, a = 0.55 * c; // k: where the curve starts; a: bezier handle
  const X = x + w, Y = y + h;
  return `M${r2(x + k)} ${r2(y)}H${r2(X - k)}C${r2(X - a)} ${r2(y)} ${r2(X)} ${r2(y + a)} ${r2(X)} ${r2(y + k)}V${r2(Y - k)}C${r2(X)} ${r2(Y - a)} ${r2(X - a)} ${r2(Y)} ${r2(X - k)} ${r2(Y)}H${r2(x + k)}C${r2(x + a)} ${r2(Y)} ${r2(x)} ${r2(Y - a)} ${r2(x)} ${r2(Y - k)}V${r2(y + k)}C${r2(x)} ${r2(y + a)} ${r2(x + a)} ${r2(y)} ${r2(x + k)} ${r2(y)}Z`;
}

/** A regular polygon or star as a path. */
export function ngon(cx: number, cy: number, r: number, n: number, rot = -Math.PI / 2, inner = 0): string {
  const steps = inner ? n * 2 : n; let d = '';
  for (let i = 0; i < steps; i++) { const a = rot + (i * 2 * Math.PI) / steps, k = inner && i % 2 ? inner : 1; d += `${i ? 'L' : 'M'}${r2(cx + Math.cos(a) * r * k)} ${r2(cy + Math.sin(a) * r * k)}`; }
  return d + 'Z';
}

/** A circular arc as a path (angles in degrees, 0 = right, clockwise). */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p = (a: number): Pt => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const s = p(a0), e = p(a1), large = Math.abs(a1 - a0) % 360 > 180 ? 1 : 0, sweep = a1 > a0 ? 1 : 0;
  return `M${r2(s[0])} ${r2(s[1])}A${r2(r)} ${r2(r)} 0 ${large} ${sweep} ${r2(e[0])} ${r2(e[1])}`;
}

export type Stop = [number, string] | [number, string, number];
const stops = (s: Stop[]) => s.map((x) => `<stop offset='${x[0]}' stop-color='${x[1]}'${x[2] != null && x[2] < 1 ? ` stop-opacity='${x[2]}'` : ''}/>`).join('');
/** Linear gradient; x1..y2 are fractions of the shape's box unless `abs` is set. */
export const lg = (id: string, s: Stop[], x1 = 0, y1 = 0, x2 = 0, y2 = 1, abs = false) => `<linearGradient id='${id}' x1='${x1}' y1='${y1}' x2='${x2}' y2='${y2}'${abs ? " gradientUnits='userSpaceOnUse'" : ''}>${stops(s)}</linearGradient>`;
/** Radial gradient with an optional off-centre focus (fx, fy). */
export const rg = (id: string, s: Stop[], cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy, abs = false) => `<radialGradient id='${id}' cx='${cx}' cy='${cy}' r='${r}' fx='${fx}' fy='${fy}'${abs ? " gradientUnits='userSpaceOnUse'" : ''}>${stops(s)}</radialGradient>`;
/** Soft drop shadow filter (a blurred, offset, tinted copy under the shape). */
export const shadow = (id: string, dx: number, dy: number, blur: number, op = 0.5, color = '#000') => `<filter id='${id}' x='-30%' y='-30%' width='160%' height='170%' color-interpolation-filters='sRGB'><feDropShadow dx='${dx}' dy='${dy}' stdDeviation='${blur}' flood-color='${color}' flood-opacity='${op}'/></filter>`;
export const blur = (id: string, sd: number) => `<filter id='${id}' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${sd}'/></filter>`;
/** Fine paper/film grain, for flat print pieces. */
export const grain = (id: string, amount = 0.06) => `<filter id='${id}' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='3' result='n'/><feColorMatrix in='n' type='matrix' values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${amount} 0'/></filter>`;

/** The standard wrapper. `w`/`h` are the art's own size; `defs` go in <defs>; `tag` is the small "SAMPLE" label. */
export function doc(w: number, h: number, defs: string, body: string, opts: { tag?: boolean; ink?: string } = {}): string {
  const tag = opts.tag === false ? '' : `<text x='${w - 22}' y='${h - 20}' text-anchor='end' ${F} font-size='${Math.max(10, Math.round(w / 64))}' letter-spacing='2' fill='${opts.ink ?? '#fff'}' opacity='.5'>SAMPLE</text>`;
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}'><defs>${defs}</defs>${body}${tag}</svg>`;
}
