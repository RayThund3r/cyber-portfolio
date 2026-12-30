// src/lib/designStudio/effects.ts: layer effects (a shadow or glow you can tune) and whole-picture finishing (vignette, film grain).
// Pure TypeScript, no DOM, so it is tested. Sizes are fractions of a reference length (the font size for words, the shorter side for
// shapes and photos), which means an effect scales with the item when it is resized or the canvas changes size.
import type { Doc, Layer } from './model';

export interface Shadow { x: number; y: number; blur: number; color: string; opacity: number }
export const SHADOW_PRESETS: { id: string; name: string; hint: string; fx: Shadow | null }[] = [
  { id: 'none', name: 'None', hint: 'No shadow', fx: null },
  { id: 'soft', name: 'Soft', hint: 'A gentle drop shadow', fx: { x: 0, y: 0.045, blur: 0.09, color: '#000000', opacity: 0.42 } },
  { id: 'hard', name: 'Hard', hint: 'A solid offset, like a sticker', fx: { x: 0.04, y: 0.04, blur: 0, color: '#000000', opacity: 0.9 } },
  { id: 'lift', name: 'Lifted', hint: 'Floats well above the page', fx: { x: 0, y: 0.1, blur: 0.18, color: '#000000', opacity: 0.35 } },
  { id: 'glow', name: 'Glow', hint: 'A soft light around it', fx: { x: 0, y: 0, blur: 0.14, color: '#ffffff', opacity: 0.85 } },
  { id: 'neon', name: 'Neon', hint: 'A bright coloured glow', fx: { x: 0, y: 0, blur: 0.2, color: '#22d3ee', opacity: 1 } },
];
const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown, a: number, b: number, d: number) => { const n = typeof v === 'number' && Number.isFinite(v) ? v : d; return Math.max(a, Math.min(b, n)); };
/** Accepts anything and returns a safe shadow, or null. */
export function cleanShadow(raw: unknown): Shadow | null {
  if (!raw || typeof raw !== 'object') return null; const r = raw as Record<string, unknown>;
  return { x: Math.round(num(r.x, -0.5, 0.5, 0) * 1000) / 1000, y: Math.round(num(r.y, -0.5, 0.5, 0.04) * 1000) / 1000, blur: Math.round(num(r.blur, 0, 0.6, 0.08) * 1000) / 1000,
    color: typeof r.color === 'string' && HEX.test(r.color) ? r.color.toLowerCase() : '#000000', opacity: Math.round(num(r.opacity, 0, 1, 0.4) * 100) / 100 };
}
const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.round(a * 1000) / 1000})`; };
export interface ShadowPaint { color: string; blur: number; ox: number; oy: number }
/** What to give the canvas (device pixels): the tuned shadow if there is one, else the old on/off shadow exactly as it always looked, else null.
 *  `ref` is the font size (words) or the shorter side (everything else); `K` is device pixels per document unit. */
export function shadowFor(l: Pick<Layer, 'fx' | 'shadow' | 'kind'>, ref: number, K: number): ShadowPaint | null {
  const f = l.fx?.shadow ? cleanShadow(l.fx.shadow) : null;
  if (f) return { color: rgba(f.color, f.opacity), blur: f.blur * ref * K, ox: f.x * ref * K, oy: f.y * ref * K };
  if (!l.shadow) return null;
  return l.kind === 'text' ? { color: 'rgba(0,0,0,0.45)', blur: ref * 0.18 * K, ox: 0, oy: ref * 0.06 * K } : { color: 'rgba(0,0,0,0.42)', blur: Math.max(6, ref * 0.08) * K, ox: 0, oy: Math.max(3, ref * 0.035) * K };
}
/** Which preset (if any) a shadow matches, for highlighting the button. */
export const presetOf = (s: Shadow | null | undefined): string => { if (!s) return 'none'; const c = cleanShadow(s)!; return SHADOW_PRESETS.find((p) => p.fx && Math.abs(p.fx.x - c.x) < 0.002 && Math.abs(p.fx.y - c.y) < 0.002 && Math.abs(p.fx.blur - c.blur) < 0.002 && p.fx.color === c.color && Math.abs(p.fx.opacity - c.opacity) < 0.01)?.id ?? 'custom'; };

/* ---------------- whole-picture finishing ---------------- */
export interface Finish { vignette: number; grain: number }
export const noFinish = (): Finish => ({ vignette: 0, grain: 0 });
export function cleanFinish(raw: unknown): Finish { const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>; return { vignette: Math.round(num(r.vignette, 0, 100, 0)), grain: Math.round(num(r.grain, 0, 100, 0)) }; }
export const finishOf = (d: Pick<Doc, 'finish'>): Finish => cleanFinish((d as { finish?: unknown }).finish);
export const hasFinish = (f: Finish) => f.vignette > 0 || f.grain > 0;
/** Darkness at the very edge for a vignette strength (0 to 100): never fully black, so it stays a mood and not a hole. */
export const vignetteAlpha = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 0.0075 * 1000) / 1000;
/** A repeatable film-grain tile, the same every time (so an export and the editor match and a download is repeatable). RGBA, grey noise. */
export function grainTile(size = 128, seed = 1337): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4); let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < size * size; i++) { const v = Math.round(rnd() * 255); out[i * 4] = v; out[i * 4 + 1] = v; out[i * 4 + 2] = v; out[i * 4 + 3] = 255; }
  return out;
}
/** How strongly the grain tile is laid over the picture (0 to 0.5). */
export const grainAlpha = (g: number) => Math.round(Math.max(0, Math.min(100, g)) * 0.0045 * 1000) / 1000;

/* ───────── fade masks: let a layer fade out in a direction, or from the centre (Photopea's gradient layer mask, in one tap) ───────── */
export interface Fade { shape: 'linear' | 'radial'; /** direction in degrees, 0 = fades towards the right, 90 = towards the bottom (relative to the layer, so it turns with it) */ angle: number; /** where the fade starts and where the layer is gone, 0 to 1 across the layer */ from: number; to: number; /** reverse it: hidden at the start, solid at the end */ invert?: boolean }
const nf = (v: unknown, a: number, b: number, d: number) => { const n = typeof v === 'number' && Number.isFinite(v) ? v : d; return Math.max(a, Math.min(b, n)); };
/** Anything in, a safe Fade or undefined out (undefined = no fade). */
export function cleanFade(raw: unknown): Fade | undefined {
  if (!raw || typeof raw !== 'object') return undefined; const r = raw as Record<string, unknown>;
  if (r.shape !== 'linear' && r.shape !== 'radial') return undefined;
  const from = Math.round(nf(r.from, 0, 0.98, 0.4) * 100) / 100; const to = Math.round(Math.max(from + 0.02, nf(r.to, 0.02, 1, 1)) * 100) / 100;
  const f: Fade = { shape: r.shape, angle: Math.round(((nf(r.angle, -3600, 3600, 0) % 360) + 360) % 360), from, to: Math.min(1, to) };
  if (r.invert === true) f.invert = true; return f;
}
export const FADE_PRESETS: { id: string; name: string; fade: Fade | null }[] = [
  { id: 'none', name: 'No fade', fade: null },
  { id: 'right', name: 'Fade right', fade: { shape: 'linear', angle: 0, from: 0.4, to: 1 } },
  { id: 'left', name: 'Fade left', fade: { shape: 'linear', angle: 180, from: 0.4, to: 1 } },
  { id: 'down', name: 'Fade down', fade: { shape: 'linear', angle: 90, from: 0.4, to: 1 } },
  { id: 'up', name: 'Fade up', fade: { shape: 'linear', angle: 270, from: 0.4, to: 1 } },
  { id: 'edges', name: 'Soft edges', fade: { shape: 'radial', angle: 0, from: 0.55, to: 1 } },
  { id: 'spot', name: 'Spotlight', fade: { shape: 'radial', angle: 0, from: 0.55, to: 1, invert: true } },
];
export type FadeGeometry = { kind: 'linear'; x0: number; y0: number; x1: number; y1: number } | { kind: 'radial'; cx: number; cy: number; r: number };
/** The gradient line (or circle) of a fade in document units for a layer's box, turning with the layer. */
export function fadeGeometry(l: { x: number; y: number; w: number; h: number; rot?: number }, f: Fade): FadeGeometry {
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  if (f.shape === 'radial') return { kind: 'radial', cx, cy, r: Math.max(1, Math.hypot(l.w, l.h) / 2) };
  const own = (f.angle * Math.PI) / 180; const world = ((f.angle + (l.rot || 0)) * Math.PI) / 180;
  const half = Math.max(1, (Math.abs(l.w * Math.cos(own)) + Math.abs(l.h * Math.sin(own))) / 2);
  const dx = Math.cos(world), dy = Math.sin(world);
  return { kind: 'linear', x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half };
}
/** Colour stops as [offset, alpha]; alpha 1 keeps the layer, 0 hides it. */
export const fadeStops = (f: Fade): [number, number][] => { const a = f.invert ? 0 : 1; return [[0, a], [f.from, a], [f.to, 1 - a], [1, 1 - a]]; };
export const hasFade = (l: { fade?: Fade }): boolean => !!cleanFade(l.fade);
