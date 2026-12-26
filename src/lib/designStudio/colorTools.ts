// src/lib/designStudio/colorTools.ts: colour management for the studio: conversions, harmonies, tints and shades, contrast, colour-blind
// previews, a palette pulled out of a photo, "replace this colour everywhere" and a list of recent colours. Pure TypeScript (no DOM).
import { colorOf, paletteOf, type Doc, type Layer, type Paint } from './model';

export type RGB = [number, number, number];
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const HEX6 = /^#[0-9a-f]{6}$/i;
/** "#abc", "abc", "#AABBCC" -> "#aabbcc"; anything else -> null. */
export function normHex(s: unknown): string | null {
  if (typeof s !== 'string') return null; let t = s.trim().toLowerCase(); if (t[0] !== '#') t = '#' + t;
  if (/^#[0-9a-f]{3}$/.test(t)) t = '#' + [...t.slice(1)].map((c) => c + c).join(''); return HEX6.test(t) ? t : null;
}
export const hexToRgb = (h: string): RGB => { const n = parseInt((normHex(h) || '#000000').slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgbToHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2; const d = mx - mn; if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1)); const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60) % 360, s * 100, l * 100];
}
export function hslToRgb([h, s, l]: [number, number, number]): RGB {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100; const c = (1 - Math.abs(2 * l - 1)) * s; const x = c * (1 - Math.abs(((h / 60) % 2) - 1)); const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
export const hexToHsl = (h: string) => rgbToHsl(hexToRgb(h));
export const hslToHex = (h: number, s: number, l: number) => rgbToHex(hslToRgb([h, s, l]));

export type Harmony = 'complementary' | 'analogous' | 'triadic' | 'split' | 'tetradic' | 'shades';
export const HARMONIES: { id: Harmony; name: string; hint: string }[] = [
  { id: 'complementary', name: 'Opposite', hint: 'Two colours across the wheel: strong contrast' },
  { id: 'analogous', name: 'Neighbours', hint: 'Colours side by side: calm and safe' },
  { id: 'triadic', name: 'Three way', hint: 'Evenly spaced: lively but balanced' },
  { id: 'split', name: 'Split opposite', hint: 'A softer version of opposite colours' },
  { id: 'tetradic', name: 'Four way', hint: 'Rich and varied: use one as the lead' },
  { id: 'shades', name: 'Light to dark', hint: 'One colour in five strengths' },
];
/** Colours that go with `hex`. The first colour is always `hex` itself. */
export function harmony(hex: string, kind: Harmony): string[] {
  const [h, s, l] = hexToHsl(normHex(hex) || '#000000'); const at = (d: number, ss = s, ll = l) => hslToHex(h + d, ss, ll); const base = normHex(hex) || '#000000';
  switch (kind) {
    case 'complementary': return [base, at(180), at(180, s, clamp(l + 18, 8, 92)), at(0, s, clamp(l + 22, 8, 94))];
    case 'analogous': return [at(-40), at(-20), base, at(20), at(40)];
    case 'triadic': return [base, at(120), at(240)];
    case 'split': return [base, at(150), at(210)];
    case 'tetradic': return [base, at(90), at(180), at(270)];
    default: return [clamp(l - 30, 6, 94), clamp(l - 15, 6, 94), l, clamp(l + 15, 6, 96), clamp(l + 30, 6, 97)].map((ll) => (ll === l ? base : hslToHex(h, s, ll)));
  }
}
/** A ramp from nearly white to nearly black through the colour, `n` steps. */
export const ramp = (hex: string, n = 9): string[] => { const [h, s] = hexToHsl(normHex(hex) || '#000000'); return Array.from({ length: Math.max(2, Math.min(15, n)) }, (_, i) => hslToHex(h, s, 95 - (i * 88) / (Math.max(2, Math.min(15, n)) - 1))); };

const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const luminance = (hex: string) => { const [r, g, b] = hexToRgb(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
export type Grade = 'AAA' | 'AA' | 'Large text only' | 'Too low';
/** WCAG grades for normal text: 7 is AAA, 4.5 is AA, 3 is fine only for big headlines. */
export const grade = (ratio: number): Grade => (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'Large text only' : 'Too low');
export const bestText = (bg: string) => (contrast(bg, '#ffffff') >= contrast(bg, '#111111') ? '#ffffff' : '#111111');
/** Nudges `fg` lighter or darker (keeping its hue) until it reaches `target` contrast on `bg`. */
export function fixContrast(fg: string, bg: string, target = 4.5): string {
  const f = normHex(fg) || '#000000'; if (contrast(f, bg) >= target) return f; const [h, s, l] = hexToHsl(f); const up = luminance(bg) < 0.4;
  for (let i = 1; i <= 100; i++) { const c = hslToHex(h, s, clamp(l + (up ? i : -i), 0, 100)); if (contrast(c, bg) >= target) return c; }
  return up ? '#ffffff' : '#000000';
}

export type Vision = 'protanopia' | 'deuteranopia' | 'tritanopia' | 'greyscale';
export const VISIONS: { id: Vision; name: string; hint: string }[] = [
  { id: 'protanopia', name: 'No red', hint: 'Red looks dark and brownish' }, { id: 'deuteranopia', name: 'No green', hint: 'The most common kind' },
  { id: 'tritanopia', name: 'No blue', hint: 'Blue and yellow are confused' }, { id: 'greyscale', name: 'Black and white', hint: 'Does it still read when printed in grey?' },
];
// Machado et al. 2009, severity 1.0, applied in linear light
const M: Record<Exclude<Vision, 'greyscale'>, number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
/** The 20 numbers for an SVG feColorMatrix that shows the whole picture the way this vision sees it (the filter works in linear light, like the table above). Black and white has no matrix: use CSS grayscale. */
export const visionMatrix = (v: Exclude<Vision, 'greyscale'>): string => { const m = M[v]; return `${m[0]} ${m[1]} ${m[2]} 0 0  ${m[3]} ${m[4]} ${m[5]} 0 0  ${m[6]} ${m[7]} ${m[8]} 0 0  0 0 0 1 0`; };
const unlin = (v: number) => { v = clamp(v, 0, 1); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
export function simulate(hex: string, v: Vision): string {
  const [r, g, b] = hexToRgb(hex); if (v === 'greyscale') { const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b); return rgbToHex([y, y, y]); }
  const m = M[v]; const R = lin(r), G = lin(g), B = lin(b); return rgbToHex([unlin(m[0] * R + m[1] * G + m[2] * B), unlin(m[3] * R + m[4] * G + m[5] * B), unlin(m[6] * R + m[7] * G + m[8] * B)]);
}
/** Two colours a person with this vision cannot tell apart: closer than a 1.25:1 contrast AND a small distance after the change. */
export const looksSame = (a: string, b: string, v: Vision) => { const x = hexToRgb(simulate(a, v)), y = hexToRgb(simulate(b, v)); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 40 && contrast(simulate(a, v), simulate(b, v)) < 1.25; };

/** The `n` main colours of a picture (median cut on a sample of its pixels). `data` is RGBA like canvas ImageData. Near-transparent pixels are ignored. */
export function extractPalette(data: ArrayLike<number>, n = 6): string[] {
  const px: RGB[] = []; const step = Math.max(1, Math.floor(data.length / 4 / 6000)); for (let i = 0; i < data.length; i += 4 * step) if (data[i + 3] >= 128) px.push([data[i], data[i + 1], data[i + 2]]);
  if (!px.length) return []; n = Math.max(1, Math.min(12, Math.round(n))); let boxes: RGB[][] = [px];
  while (boxes.length < n) {
    let bi = -1, best = 0; boxes.forEach((b, i) => { if (b.length < 2) return; const rg = [0, 1, 2].map((c) => Math.max(...b.map((p) => p[c])) - Math.min(...b.map((p) => p[c]))); const r = Math.max(...rg) * Math.sqrt(b.length); if (r > best) { best = r; bi = i; } }); if (bi < 0) break;
    const b = boxes[bi]; const rg = [0, 1, 2].map((c) => Math.max(...b.map((p) => p[c])) - Math.min(...b.map((p) => p[c]))); const ch = rg.indexOf(Math.max(...rg)); b.sort((p, q) => p[ch] - q[ch]); const mid = b.length >> 1; boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  // refine: a few rounds of "assign every pixel to its nearest centre, move the centre" keep a median cut from blending two real colours into one
  let cs: RGB[] = boxes.filter((b) => b.length).map((b) => [0, 1, 2].map((k) => b.reduce((a, p) => a + p[k], 0) / b.length) as RGB);
  let groups: RGB[][] = cs.map(() => []);
  for (let it = 0; it < 6; it++) {
    groups = cs.map(() => []); for (const p of px) { let bi = 0, bd = 1e12; cs.forEach((c, i) => { const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); groups[bi].push(p); }
    cs = cs.map((c, i) => (groups[i].length ? ([0, 1, 2].map((k) => groups[i].reduce((a, p) => a + p[k], 0) / groups[i].length) as RGB) : c));
  }
  boxes = groups.filter((g) => g.length);
  const out = boxes.filter((b) => b.length).map((b) => ({ n: b.length, c: rgbToHex([0, 1, 2].map((k) => b.reduce((a, p) => a + p[k], 0) / b.length) as RGB) })).sort((a, b) => b.n - a.n).map((x) => x.c);
  return [...new Set(out)];
}

/** Every distinct colour used by the design's items (palette roles resolved), most used first. */
export function docColours(doc: Doc): { hex: string; uses: number }[] {
  const pal = paletteOf(doc.palette); const m = new Map<string, number>(); const add = (p?: Paint) => { if (!p) return; const h = normHex(colorOf(p, pal)); if (h) m.set(h, (m.get(h) || 0) + 1); };
  for (const l of doc.layers) { add(l.fill); add(l.stroke); add(l.fill2); }
  return [...m.entries()].map(([hex, uses]) => ({ hex, uses })).sort((a, b) => b.uses - a.uses);
}
/** Swaps one colour for another on every item that uses it (palette colours included, they become fixed). Returns how many items changed. */
export function replaceColour(doc: Doc, from: string, to: string): { doc: Doc; changed: number } {
  const f = normHex(from), t = normHex(to); if (!f || !t || f === t) return { doc, changed: 0 }; const pal = paletteOf(doc.palette); let changed = 0;
  const fix = (p: Paint | undefined): Paint | undefined => (p && normHex(colorOf(p, pal)) === f ? { hex: t } : p);
  const layers: Layer[] = doc.layers.map((l) => { const a = fix(l.fill), b = fix(l.stroke), c = fix(l.fill2); if (a === l.fill && b === l.stroke && c === l.fill2) return l; changed++; return { ...l, fill: a as Paint, stroke: b, fill2: c }; });
  return { doc: changed ? { ...doc, layers } : doc, changed };
}
/** Puts `hex` first in a list of recent colours: no repeats, at most `max`. */
export function pushRecent(list: string[], hex: string, max = 12): string[] { const h = normHex(hex); if (!h) return list.slice(0, max); return [h, ...list.filter((x) => x !== h)].slice(0, max); }

/** A plain-English name for a colour ("light blue", "dark green", "navy", "gold"). */
export function colourName(hex: string): string {
  const [h, s, l] = hexToHsl(normHex(hex) || '#000000'); if (l < 8) return 'black'; if (l > 95) return 'white'; if (s < 9) return l < 35 ? 'dark grey' : l > 72 ? 'light grey' : 'grey';
  let base = h < 15 || h >= 345 ? 'red' : h < 40 ? 'orange' : h < 65 ? 'yellow' : h < 90 ? 'lime' : h < 165 ? 'green' : h < 195 ? 'teal' : h < 250 ? 'blue' : h < 290 ? 'purple' : 'pink';
  if ((base === 'orange' || base === 'red' || base === 'yellow') && l < 38 && s < 90) return l < 18 ? 'dark brown' : 'brown';
  if (base === 'yellow' && h < 56 && s > 60 && l >= 38 && l < 62) return 'gold';
  if (base === 'blue' && l < 26) return 'navy';
  if (base === 'red' && l < 28) return 'maroon';
  if ((base === 'red' || base === 'orange') && l > 72 && s > 40) base = h >= 345 || h < 15 ? 'pink' : 'peach';
  if (l < 24) return 'dark ' + base; if (l > 80) return 'light ' + base; return base;
}
