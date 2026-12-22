// src/lib/art/devices.ts: reusable device frames for the sample art (phone). A frame is drawn at any position and width from a few proportions,
// with a metal edge, a dark bezel, a camera and a glass sheen; the caller supplies what is on the screen (already positioned in the same coordinates).
import { blur, lg, rg, shadow, squircle } from './kit';

export interface PhoneFrame { defs: string; body: string; sx: number; sy: number; sw: number; sh: number; cx: number }

/** A phone `w` wide at (x, y); height is 2.16 x the width. `screen(sx, sy, sw, sh)` returns the markup for the display. */
export function phoneFrame(id: string, x: number, y: number, w: number, screen: (sx: number, sy: number, sw: number, sh: number) => string, opts: { tint?: string; shadowOn?: boolean; radius?: number } = {}): PhoneFrame {
  const h = Math.round(w * 2.16), edge = Math.max(8, w * 0.048), bez = Math.max(3, w * 0.022); const r = opts.radius ?? w * 0.2;
  const sx = x + edge, sy = y + edge, sw = w - edge * 2, sh = h - edge * 2; const cx = x + w / 2; const tint = opts.tint ?? '#2c3240';
  const defs =
    lg(`${id}fr`, [[0, '#7a8296'], [0.2, tint], [0.5, '#171b24'], [0.8, tint], [1, '#626a7e']], 0, 0, 1, 1) +
    lg(`${id}rim`, [[0, '#ffffff', 0.6], [0.5, '#ffffff', 0.08], [1, '#ffffff', 0.4]], 0, 0, 1, 1) +
    lg(`${id}gl`, [[0, '#ffffff', 0.15], [0.36, '#ffffff', 0.04], [0.37, '#ffffff', 0], [1, '#ffffff', 0]], 0, 0, 1, 1) +
    rg(`${id}lens`, [[0, '#6272e0'], [0.45, '#1a1f46'], [1, '#05060c']], 0.4, 0.35, 0.65) +
    shadow(`${id}sh`, 0, Math.round(w * 0.1), Math.round(w * 0.09), 0.55) + blur(`${id}sd`, Math.round(w * 0.04)) +
    `<clipPath id='${id}cl'><path d='${squircle(sx, sy, sw, sh, r - edge * 0.7)}'/></clipPath>`;
  const btn = (bx: number, by: number, bh: number, left: boolean) => `<rect x='${left ? bx - 3.5 : bx}' y='${by}' width='3.5' height='${bh}' rx='1.6' fill='${tint}'/>`;
  const body =
    (opts.shadowOn === false ? '' : `<ellipse cx='${cx}' cy='${y + h + w * 0.05}' rx='${w * 0.52}' ry='${w * 0.05}' fill='#000' opacity='.45' filter='url(#${id}sd)'/>`) +
    btn(x, y + h * 0.18, h * 0.06, true) + btn(x, y + h * 0.27, h * 0.1, true) + btn(x, y + h * 0.4, h * 0.1, true) + btn(x + w, y + h * 0.3, h * 0.16, false) +
    `<path d='${squircle(x, y, w, h, r)}' fill='url(#${id}fr)' filter='url(#${id}sh)'/>` +
    `<path d='${squircle(x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 1)}' fill='none' stroke='url(#${id}rim)' stroke-width='1.5'/>` +
    `<path d='${squircle(x + edge - bez, y + edge - bez, w - 2 * (edge - bez), h - 2 * (edge - bez), r - (edge - bez) * 0.8)}' fill='#04050a'/>` +
    `<g clip-path='url(#${id}cl)'>${screen(sx, sy, sw, sh)}</g>` +
    `<path d='${squircle(sx, sy, sw, sh, r - edge * 0.7)}' fill='url(#${id}gl)'/>` +
    `<circle cx='${cx}' cy='${sy + Math.max(9, w * 0.05)}' r='${Math.max(4, w * 0.028)}' fill='#06070c'/><circle cx='${cx}' cy='${sy + Math.max(9, w * 0.05)}' r='${Math.max(2.6, w * 0.018)}' fill='url(#${id}lens)'/>`;
  return { defs, body, sx, sy, sw, sh, cx };
}
