// src/components/art/studio/draw.ts — paints a studio document onto a canvas. The same function draws the live preview,
// the little template thumbnails and the exported picture, so what you see is what you download.
import { FONTS, ICONS, colorOf, paletteOf, wrapText, textHeight, type Doc, type Layer, type Measure } from '@/lib/designStudio/model';

export type Imgs = Map<string, HTMLImageElement>;
export const fontCss = (l: Layer) => `${l.bold === false ? 400 : FONTS[l.font ?? 'clean'].weight} ${l.size ?? 40}px ${FONTS[l.font ?? 'clean'].css}`;

let mctx: CanvasRenderingContext2D | null = null;
/** A text measurer that works before any canvas is on screen. */
export const measure: Measure = (t, l) => {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  if (!mctx) return t.length * (l.size ?? 40) * 0.55;
  mctx.font = fontCss(l);
  (mctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(l.spacing ?? 0) * (l.size ?? 40)}px`;
  return mctx.measureText(t).width;
};

export const layerBox = (l: Layer) => (l.kind === 'text' ? { x: l.x, y: l.y, w: l.w, h: textHeight(l, wrapText(l, measure).length) } : { x: l.x, y: l.y, w: l.w, h: l.h });

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + rr, y); c.arcTo(x + w, y, x + w, y + h, rr); c.arcTo(x + w, y + h, x, y + h, rr); c.arcTo(x, y + h, x, y, rr); c.arcTo(x, y, x + w, y, rr); c.closePath();
}

function paintBg(c: CanvasRenderingContext2D, doc: Doc, pal: ReturnType<typeof paletteOf>) {
  const { w, h } = doc; const st = doc.bgStyle ?? 'solid'; const u = Math.min(w, h);
  c.fillStyle = pal.bg; c.fillRect(0, 0, w, h);
  if (st === 'gradient') { const g = c.createLinearGradient(0, 0, w * 0.4, h); g.addColorStop(0, pal.bg); g.addColorStop(1, pal.soft); c.fillStyle = g; c.fillRect(0, 0, w, h); return; }
  c.save(); c.globalAlpha = 0.16; c.fillStyle = pal.accent; c.strokeStyle = pal.accent;
  if (st === 'dots') { const step = u * 0.05; for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) { c.beginPath(); c.arc(x, y, u * 0.006, 0, Math.PI * 2); c.fill(); } }
  else if (st === 'grid') { const step = u * 0.08; c.lineWidth = Math.max(1, u * 0.002); c.beginPath(); for (let x = 0; x <= w; x += step) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = 0; y <= h; y += step) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); }
  else if (st === 'stripes') { const step = u * 0.09; c.lineWidth = step * 0.35; c.beginPath(); for (let x = -h; x < w + h; x += step) { c.moveTo(x, h); c.lineTo(x + h, 0); } c.stroke(); }
  c.restore();
}

export interface Overlay { selected?: string | null; guideX?: boolean; guideY?: boolean; px?: number }

export function drawDoc(c: CanvasRenderingContext2D, doc: Doc, imgs: Imgs, ov: Overlay = {}) {
  const pal = paletteOf(doc.palette);
  c.save(); c.clearRect(0, 0, doc.w, doc.h);
  paintBg(c, doc, pal);
  for (const l of doc.layers) {
    if (l.hidden) continue;
    c.save(); c.globalAlpha = Math.max(0, Math.min(1, l.opacity));
    const b = layerBox(l);
    if (l.rot) { c.translate(b.x + b.w / 2, b.y + b.h / 2); c.rotate((l.rot * Math.PI) / 180); c.translate(-(b.x + b.w / 2), -(b.y + b.h / 2)); }
    const col = colorOf(l.fill, pal);
    if (l.kind === 'rect') { c.fillStyle = col; roundRect(c, l.x, l.y, l.w, l.h, l.radius ?? 0); c.fill(); }
    else if (l.kind === 'ellipse') { c.fillStyle = col; c.beginPath(); c.ellipse(l.x + l.w / 2, l.y + l.h / 2, Math.max(0.5, l.w / 2), Math.max(0.5, l.h / 2), 0, 0, Math.PI * 2); c.fill(); }
    else if (l.kind === 'icon') {
      const ic = ICONS[l.icon ?? 'star'] ?? ICONS.star; const k = Math.min(l.w, l.h) / 24;
      c.save(); c.translate(l.x + (l.w - 24 * k) / 2, l.y + (l.h - 24 * k) / 2); c.scale(k, k);
      const p = new Path2D(ic.d);
      if (ic.fill) { c.fillStyle = col; c.fill(p); } else { c.strokeStyle = col; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(p); }
      c.restore();
    }
    else if (l.kind === 'image') {
      const im = l.img ? imgs.get(l.img) : undefined;
      c.save(); roundRect(c, l.x, l.y, l.w, l.h, l.radius ?? 0); c.clip();
      if (im && im.naturalWidth) { // cover-fit, centred
        const s = Math.max(l.w / im.naturalWidth, l.h / im.naturalHeight); const w = im.naturalWidth * s, h = im.naturalHeight * s;
        c.drawImage(im, l.x + (l.w - w) / 2, l.y + (l.h - h) / 2, w, h);
      } else if (!ov.px || ov.px > 0) { // a placeholder, only in the editor (export passes px = 0)
        c.fillStyle = col; c.fillRect(l.x, l.y, l.w, l.h);
        if (ov.px) { c.fillStyle = pal.ink; c.globalAlpha = 0.5; c.font = `600 ${Math.min(l.w, l.h) * 0.07}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Tap here, then add a photo', l.x + l.w / 2, l.y + l.h / 2); }
      }
      c.restore();
    } else if (l.kind === 'text') {
      c.fillStyle = col; c.font = fontCss(l); c.textBaseline = 'top'; c.textAlign = l.align ?? 'left';
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(l.spacing ?? 0) * (l.size ?? 40)}px`;
      const lines = wrapText(l, measure); const lh = (l.size ?? 40) * (l.lh ?? 1.15); const ax = l.align === 'center' ? l.x + l.w / 2 : l.align === 'right' ? l.x + l.w : l.x;
      const size = l.size ?? 40;
      if (l.shadow) { c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = size * 0.18; c.shadowOffsetY = size * 0.06; }
      lines.forEach((ln, i) => {
        const y = l.y + i * lh + ((l.lh ?? 1.15) - 1) * size * 0.25;
        if (l.outline) { c.save(); c.shadowColor = 'transparent'; c.strokeStyle = pal.bg; c.lineJoin = 'round'; c.lineWidth = size * l.outline * 2; c.strokeText(ln, ax, y); c.restore(); }
        c.fillText(ln, ax, y);
      });
    }
    c.restore();
  }
  // editor-only overlay
  if (ov.px) {
    const k = ov.px; // one screen pixel in document units
    if (ov.guideX || ov.guideY) { c.save(); c.strokeStyle = '#f0abfc'; c.lineWidth = 1.5 * k; c.setLineDash([6 * k, 5 * k]); c.beginPath(); if (ov.guideX) { c.moveTo(doc.w / 2, 0); c.lineTo(doc.w / 2, doc.h); } if (ov.guideY) { c.moveTo(0, doc.h / 2); c.lineTo(doc.w, doc.h / 2); } c.stroke(); c.restore(); }
    const sel = doc.layers.find((l) => l.id === ov.selected);
    if (sel) {
      const b = layerBox(sel); c.save();
      if (sel.rot) { c.translate(b.x + b.w / 2, b.y + b.h / 2); c.rotate((sel.rot * Math.PI) / 180); c.translate(-(b.x + b.w / 2), -(b.y + b.h / 2)); }
      c.strokeStyle = '#22d3ee'; c.lineWidth = 2 * k; c.strokeRect(b.x, b.y, b.w, b.h);
      c.fillStyle = '#22d3ee'; c.beginPath(); c.arc(b.x + b.w, b.y + b.h, 9 * k, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#04141a'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(b.x + b.w - 3.5 * k, b.y + b.h + 3.5 * k); c.lineTo(b.x + b.w + 3.5 * k, b.y + b.h - 3.5 * k); c.stroke();
      c.restore();
    }
  }
  c.restore();
}

/** Topmost layer under a point (document units), ignoring rotation for simplicity of use. */
export function hitTest(doc: Doc, x: number, y: number): Layer | null {
  for (let i = doc.layers.length - 1; i >= 0; i--) { const l = doc.layers[i]; if (l.hidden) continue; const b = layerBox(l); if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return l; }
  return null;
}
