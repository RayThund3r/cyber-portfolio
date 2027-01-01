// src/components/art/studio/draw.ts — paints a studio document onto a canvas. The same function draws the live preview,
// the little template thumbnails and the exported picture, so what you see is what you download.
import { drawGuides } from './guidesDraw';
import { adjustedSource, grainCanvas } from './adjustCanvas';
import { cleanPaint, hardness, pagePoints, radiusOf, spacingOf, stamps } from '@/lib/designStudio/paintMask';
import { cleanFade, fadeGeometry, fadeStops, shadowFor, finishOf, hasFinish, vignetteAlpha, grainAlpha, grainTile, type ShadowPaint } from '@/lib/designStudio/effects';
import type { PageGuides } from '@/lib/designStudio/guides';
import { FONTS, iconOf, colorOf, fontOf, fontsUrl, paletteOf, wrapText, textHeight, type Doc, type Layer, type Measure, type Palette } from '@/lib/designStudio/model';

export type Imgs = Map<string, HTMLImageElement>;
export const fontCss = (l: Layer) => { const f = fontOf(l.font); return `${l.italic ? 'italic ' : ''}${l.bold === false ? f.reg : f.weight} ${l.size ?? 40}px ${f.css}`; };

// ---- web fonts: only fetched when a design (or the font picker) actually needs them -----------------------------------
const loaded = new Set<string>();
export function ensureFonts(keys: string[]): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  const need = [...new Set(keys)].filter((k) => FONTS[k]?.g && !loaded.has(k)); if (!need.length) return Promise.resolve();
  const url = fontsUrl(need); if (!url) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { need.forEach((k) => loaded.add(k)); resolve(); };
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = url;
    link.onload = () => { Promise.all(need.flatMap((k) => [document.fonts.load(`${FONTS[k].reg} 24px ${FONTS[k].css}`), document.fonts.load(`${FONTS[k].weight} 24px ${FONTS[k].css}`)])).then(done, done); };
    link.onerror = () => resolve();
    document.head.appendChild(link); setTimeout(resolve, 7000);
  });
}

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
function polyPath(c: CanvasRenderingContext2D, l: Layer) {
  const n = Math.max(3, Math.min(12, Math.round(l.sides ?? 5))); const cx = l.x + l.w / 2, cy = l.y + l.h / 2, rx = l.w / 2, ry = l.h / 2; c.beginPath();
  const steps = l.star ? n * 2 : n;
  for (let i = 0; i < steps; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / steps; const k = l.star && i % 2 ? 0.45 : 1; const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
  c.closePath();
}
export const MASKS: Record<string, { sides: number; star?: boolean }> = { hexagon: { sides: 6 }, star: { sides: 5, star: true }, diamond: { sides: 4 }, triangle: { sides: 3 } };
function maskPath(c: CanvasRenderingContext2D, l: Layer) {
  if (l.mask === 'circle') { c.beginPath(); c.ellipse(l.x + l.w / 2, l.y + l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2); return; }
  const m = MASKS[l.mask ?? '']; if (!m) { roundRect(c, l.x, l.y, l.w, l.h, l.radius ?? 0); return; }
  polyPath(c, { ...l, sides: m.sides, star: m.star });
}
function dashFor(c: CanvasRenderingContext2D, l: Layer, w: number) { c.setLineDash(l.dash === 'dashed' ? [w * 3, w * 2] : l.dash === 'dotted' ? [w * 0.1, w * 2] : []); if (l.dash === 'dotted') c.lineCap = 'round'; }
function shapePath(c: CanvasRenderingContext2D, l: Layer) {
  if (l.kind === 'ellipse') { c.beginPath(); c.ellipse(l.x + l.w / 2, l.y + l.h / 2, Math.max(0.5, l.w / 2), Math.max(0.5, l.h / 2), 0, 0, Math.PI * 2); }
  else if (l.kind === 'poly') polyPath(c, l);
  else roundRect(c, l.x, l.y, l.w, l.h, l.radius ?? 0);
}
function fillFor(c: CanvasRenderingContext2D, l: Layer, pal: Palette, b: { x: number; y: number; w: number; h: number }): string | CanvasGradient {
  const a = colorOf(l.fill, pal); if (!l.fill2) return a;
  const r = ((l.angle ?? 45) * Math.PI) / 180; const cx = b.x + b.w / 2, cy = b.y + b.h / 2; const len = Math.abs(b.w * Math.cos(r)) + Math.abs(b.h * Math.sin(r));
  const g = c.createLinearGradient(cx - (Math.cos(r) * len) / 2, cy - (Math.sin(r) * len) / 2, cx + (Math.cos(r) * len) / 2, cy + (Math.sin(r) * len) / 2);
  g.addColorStop(0, a); g.addColorStop(1, colorOf(l.fill2, pal)); return g;
}
const applyShadow = (c: CanvasRenderingContext2D, p: ShadowPaint | null) => { if (!p) return; c.shadowColor = p.color; c.shadowBlur = p.blur; c.shadowOffsetX = p.ox; c.shadowOffsetY = p.oy; };
const filterOf = (l: Layer) => { const f = l.filters; if (!f) return 'none'; const p: string[] = []; if (f.bright != null && f.bright !== 100) p.push(`brightness(${f.bright}%)`); if (f.contrast != null && f.contrast !== 100) p.push(`contrast(${f.contrast}%)`); if (f.sat != null && f.sat !== 100) p.push(`saturate(${f.sat}%)`); if (f.gray) p.push(`grayscale(${f.gray}%)`); if (f.sepia) p.push(`sepia(${f.sepia}%)`); if (f.hue) p.push(`hue-rotate(${f.hue}deg)`); if (f.blur) p.push(`blur(${f.blur}px)`); return p.length ? p.join(' ') : 'none'; };

/** Text bent along a circle: positive curve arches up like a rainbow, negative sags down like a smile. */
function drawCurved(c: CanvasRenderingContext2D, l: Layer, fill: string | CanvasGradient, K: number) {
  const size = l.size ?? 40; const text = wrapText(l, measure).join(' '); const cv = Math.max(-100, Math.min(100, l.curve ?? 0)); const up = cv > 0;
  c.fillStyle = fill; c.font = fontCss(l); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  const sp = (l.spacing ?? 0) * size; const widths = [...text].map((ch) => measure(ch, { ...l, spacing: 0 }) + sp); const total = widths.reduce((a, b) => a + b, 0) - sp;
  const theta = (Math.abs(cv) / 100) * Math.PI * 1.7; const R = total / Math.max(0.05, theta); const cx = l.x + l.w / 2;
  applyShadow(c, shadowFor(l, size, K));
  const cy = up ? l.y + size + R : l.y + (l.h || size * 1.2) - size - R + size; let acc = 0;
  [...text].forEach((ch, i) => {
    const mid = acc + widths[i] / 2 - sp / 2 * 0; acc += widths[i]; const a = (mid - total / 2) / R; // angle from the top (or bottom)
    c.save();
    if (up) { c.translate(cx + Math.sin(a) * R, cy - Math.cos(a) * R); c.rotate(a); } else { c.translate(cx + Math.sin(a) * R, cy + Math.cos(a) * R); c.rotate(-a); }
    c.fillText(ch, -widths[i] / 2 + sp / 2, up ? 0 : size * 0.8); c.restore();
  });
}

function paintBg(c: CanvasRenderingContext2D, doc: Doc, pal: Palette, editor: boolean) {
  const { w, h } = doc; const st = doc.bgStyle ?? 'solid'; const u = Math.min(w, h); const base = doc.bgColor || pal.bg;
  if (doc.transparent) {
    if (editor) { const s = Math.max(12, u / 40); c.fillStyle = '#2a2f36'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a414a'; for (let y = 0; y * s < h; y++) for (let x = 0; x * s < w; x++) if ((x + y) % 2) c.fillRect(x * s, y * s, s, s); }
    return;
  }
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  if (st === 'gradient') { const g = c.createLinearGradient(0, 0, w * 0.4, h); g.addColorStop(0, base); g.addColorStop(1, pal.soft); c.fillStyle = g; c.fillRect(0, 0, w, h); return; }
  c.save(); c.globalAlpha = 0.16; c.fillStyle = pal.accent; c.strokeStyle = pal.accent;
  if (st === 'dots') { const step = u * 0.05; for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) { c.beginPath(); c.arc(x, y, u * 0.006, 0, Math.PI * 2); c.fill(); } }
  else if (st === 'grid') { const step = u * 0.08; c.lineWidth = Math.max(1, u * 0.002); c.beginPath(); for (let x = 0; x <= w; x += step) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = 0; y <= h; y += step) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); }
  else if (st === 'stripes') { const step = u * 0.09; c.lineWidth = step * 0.35; c.beginPath(); for (let x = -h; x < w + h; x += step) { c.moveTo(x, h); c.lineTo(x + h, 0); } c.stroke(); }
  c.restore();
}

/** Where a layer's grab handles sit (rotation included), for drawing them and for testing a click against them. */
export type Handle = 'nw' | 'ne' | 'se' | 'sw' | 'rot';
export function handlePoints(l: Layer, k: number): { id: Handle; x: number; y: number }[] {
  const b = layerBox(l); const cx = b.x + b.w / 2, cy = b.y + b.h / 2; const r = ((l.rot || 0) * Math.PI) / 180; const cos = Math.cos(r), sin = Math.sin(r);
  const loc: [Handle, number, number][] = [['nw', -b.w / 2, -b.h / 2], ['ne', b.w / 2, -b.h / 2], ['se', b.w / 2, b.h / 2], ['sw', -b.w / 2, b.h / 2], ['rot', 0, -b.h / 2 - 34 * k]];
  return loc.map(([id, x, y]) => ({ id, x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }));
}

export interface Overlay { extra?: string[]; marquee?: { x0: number; y0: number; x1: number; y1: number } | null; pen?: { pts: number[]; closing: boolean } | null; selected?: string | null; guideX?: number | null; guideY?: number | null; px?: number; grid?: boolean; guidesOn?: PageGuides | null; stroke?: { pts: number[]; w: number; color: string } | null }

export function drawDoc(c: CanvasRenderingContext2D, doc: Doc, imgs: Imgs, ov: Overlay = {}) {
  const pal = paletteOf(doc.palette); const editor = !!ov.px; const K = Math.max(0.0001, c.getTransform().a); // device pixels per document unit
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.clearRect(0, 0, doc.w, doc.h);
  paintBg(c, doc, pal, editor);
  const paintLayer = (c: CanvasRenderingContext2D, l: Layer) => {
    c.save(); c.globalAlpha = Math.max(0, Math.min(1, l.opacity)); if (l.blend && l.blend !== 'source-over') c.globalCompositeOperation = l.blend;
    const fl = filterOf(l); if (fl !== 'none') c.filter = fl;
    const b = layerBox(l);
    if (l.rot) { c.translate(b.x + b.w / 2, b.y + b.h / 2); c.rotate((l.rot * Math.PI) / 180); c.translate(-(b.x + b.w / 2), -(b.y + b.h / 2)); }
    if ((l.flipX || l.flipY) && l.kind !== 'text') { c.translate(b.x + b.w / 2, b.y + b.h / 2); c.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1); c.translate(-(b.x + b.w / 2), -(b.y + b.h / 2)); }
    const m = Math.min(Math.abs(b.w), Math.abs(b.h)) || 1;
    // a thin line has a tiny box, so a shadow sized from the box would be invisible: size it from the line's width instead
    if (l.kind !== 'text') applyShadow(c, shadowFor(l, l.kind === 'draw' ? Math.max(m, (l.strokeW ?? 8) * 3) : m, K));
    const sw = l.strokeW ?? 0; const hasStroke = !!l.stroke && sw > 0;
    if (l.kind === 'rect' || l.kind === 'ellipse' || l.kind === 'poly') {
      shapePath(c, l); c.fillStyle = fillFor(c, l, pal, b); c.fill();
      if (hasStroke) { c.shadowColor = 'transparent'; c.lineWidth = sw; c.lineJoin = 'round'; c.strokeStyle = colorOf(l.stroke!, pal); dashFor(c, l, sw); c.stroke(); c.setLineDash([]); }
    } else if (l.kind === 'icon') {
      const ic = iconOf(l.icon); const k = Math.min(l.w, l.h) / 24;
      c.save(); c.translate(l.x + (l.w - 24 * k) / 2, l.y + (l.h - 24 * k) / 2); c.scale(k, k);
      const p = new Path2D(ic.d);
      if (ic.fill) { c.fillStyle = fillFor(c, l, pal, { x: 0, y: 0, w: 24, h: 24 }); c.fill(p); if (hasStroke) { c.shadowColor = 'transparent'; c.strokeStyle = colorOf(l.stroke!, pal); c.lineWidth = sw / k; c.lineJoin = 'round'; c.stroke(p); } }
      else { c.strokeStyle = fillFor(c, l, pal, { x: 0, y: 0, w: 24, h: 24 }); c.lineWidth = l.strokeW && !l.stroke ? l.strokeW / k : 2; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(p); }
      c.restore();
    } else if (l.kind === 'draw') {
      const pts = l.pts ?? []; c.lineCap = 'round'; c.lineJoin = 'round'; const fs = fillFor(c, l, pal, b);
      const P = (i: number) => [l.x + pts[i] * l.w, l.y + pts[i + 1] * l.h];
      const trace = () => { c.beginPath(); const [x0, y0] = P(0); c.moveTo(x0, y0);
        if (l.smooth === false) { for (let i = 2; i < pts.length; i += 2) { const [x, y] = P(i); c.lineTo(x, y); } }
        else { for (let i = 2; i < pts.length - 2; i += 2) { const [x1, y1] = P(i), [x2, y2] = P(i + 2); c.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2); } const [xe, ye] = P(pts.length - 2); c.lineTo(xe, ye); }
        if (l.closed) c.closePath(); };
      if (pts.length === 2) { const [x, y] = P(0); c.fillStyle = fs; c.beginPath(); c.arc(x, y, Math.max(1, l.strokeW ?? 8) / 2, 0, Math.PI * 2); c.fill(); }
      else if (pts.length >= 4) {
        if (l.filled && l.closed) { trace(); c.fillStyle = fs; c.fill(); if (hasStroke) { c.shadowColor = 'transparent'; c.lineWidth = sw; c.strokeStyle = colorOf(l.stroke!, pal); dashFor(c, l, sw); c.stroke(); c.setLineDash([]); } }
        else { trace(); c.lineWidth = Math.max(1, l.strokeW ?? 8); c.strokeStyle = fs; dashFor(c, l, c.lineWidth); c.stroke(); c.setLineDash([]); }
      }
    } else if (l.kind === 'image') {
      const im = l.img ? imgs.get(l.img) : undefined; const src: CanvasImageSource | undefined = im && l.adjust ? adjustedSource(im, l.adjust, editor ? 1400 : 3000) : im;
      c.save(); if (l.mask) { maskPath(c, l); } else roundRect(c, l.x, l.y, l.w, l.h, l.radius ?? 0); c.clip();
      if (im && im.naturalWidth) { // cover-fit, then zoomed and moved by the person
        const s = Math.max(l.w / im.naturalWidth, l.h / im.naturalHeight) * Math.max(1, l.imgZoom ?? 1); const w = im.naturalWidth * s, h = im.naturalHeight * s;
        c.drawImage(src as CanvasImageSource, l.x + (l.w - w) / 2 + (l.imgX ?? 0) * ((w - l.w) / 2), l.y + (l.h - h) / 2 + (l.imgY ?? 0) * ((h - l.h) / 2), w, h);
      } else if (editor) { // a placeholder, only in the editor
        c.fillStyle = colorOf(l.fill, pal); c.fillRect(l.x, l.y, l.w, l.h);
        c.fillStyle = pal.ink; c.globalAlpha = 0.5; c.font = `600 ${Math.min(l.w, l.h) * 0.07}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Tap here, then add a photo', l.x + l.w / 2, l.y + l.h / 2);
      }
      c.restore();
      if (hasStroke) { c.shadowColor = 'transparent'; c.lineWidth = sw * 2; c.save(); if (l.mask) maskPath(c, l); else roundRect(c, l.x, l.y, l.w, l.h, l.radius ?? 0); c.clip(); c.strokeStyle = colorOf(l.stroke!, pal); dashFor(c, l, sw); c.stroke(); c.restore(); }
    } else if (l.kind === 'text') {
      const size = l.size ?? 40; c.fillStyle = fillFor(c, l, pal, b); c.font = fontCss(l); c.textBaseline = 'top'; c.textAlign = l.align ?? 'left';
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(l.spacing ?? 0) * size}px`;
      if (l.curve) { drawCurved(c, l, fillFor(c, l, pal, b), K); c.restore(); return; }
      const lines = wrapText(l, measure); const lh = size * (l.lh ?? 1.15); const ax = l.align === 'center' ? l.x + l.w / 2 : l.align === 'right' ? l.x + l.w : l.x;
      applyShadow(c, shadowFor(l, size, K));
      lines.forEach((ln, i) => {
        const y = l.y + i * lh + ((l.lh ?? 1.15) - 1) * size * 0.25;
        if (l.outline) { c.save(); c.shadowColor = 'transparent'; c.strokeStyle = l.stroke ? colorOf(l.stroke, pal) : pal.bg; c.lineJoin = 'round'; c.lineWidth = size * l.outline * 2; c.strokeText(ln, ax, y); c.restore(); }
        c.fillText(ln, ax, y);
        if (l.underline && ln) { const wd = measure(ln, l); const sx = l.align === 'center' ? ax - wd / 2 : l.align === 'right' ? ax - wd : ax; c.shadowColor = 'transparent'; c.fillRect(sx, y + size * 0.97, wd, Math.max(2, size * 0.06)); }
      });
    }
    c.restore();
  };
  let scratch: HTMLCanvasElement | null = null; let maskCv: HTMLCanvasElement | null = null;
  for (const l of doc.layers) {
    if (l.hidden) continue;
    const fade = cleanFade(l.fade); const pm = cleanPaint(l.paint);
    if ((!fade && !pm) || typeof document === 'undefined') { paintLayer(c, l); continue; }
    // a fade mask and/or a hand-painted mask: paint the layer alone, cut it, then lay it over the picture with its own opacity and blend mode
    const W = c.canvas.width, H = c.canvas.height; const T = c.getTransform();
    if (!scratch) scratch = document.createElement('canvas');
    if (scratch.width !== W || scratch.height !== H) { scratch.width = W; scratch.height = H; }
    const o = scratch.getContext('2d'); if (!o) { paintLayer(c, l); continue; }
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.clearRect(0, 0, W, H); o.setTransform(T);
    paintLayer(o, { ...l, opacity: 1, blend: 'source-over', fade: undefined, paint: undefined });
    if (fade) {
      const gm = fadeGeometry(l, fade); const gr = gm.kind === 'linear' ? o.createLinearGradient(gm.x0, gm.y0, gm.x1, gm.y1) : o.createRadialGradient(gm.cx, gm.cy, 0, gm.cx, gm.cy, gm.r);
      for (const [off, al] of fadeStops(fade)) gr.addColorStop(off, `rgba(0,0,0,${al})`);
      o.save(); o.globalCompositeOperation = 'destination-in'; o.fillStyle = gr; o.fillRect(0, 0, doc.w, doc.h); o.restore();
    }
    if (pm) {
      // the painted mask: a sheet that is solid everywhere, with "hide" strokes wiped out of it and "show" strokes painted back in
      if (!maskCv) maskCv = document.createElement('canvas'); if (maskCv.width !== W || maskCv.height !== H) { maskCv.width = W; maskCv.height = H; }
      const m = maskCv.getContext('2d');
      if (m) {
        m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1; m.clearRect(0, 0, W, H); m.setTransform(T); m.fillStyle = '#000'; m.fillRect(0, 0, doc.w, doc.h);
        const bx = layerBox(l);
        for (const st of pm.strokes) {
          const r = radiusOf(bx, st); const h = hardness(st); const pts = stamps(pagePoints(bx, l, st), spacingOf(r));
          m.globalCompositeOperation = st.mode === 'hide' ? 'destination-out' : 'source-over';
          for (let i = 0; i + 1 < pts.length; i += 2) {
            if (h >= 0.95) { m.fillStyle = '#000'; m.beginPath(); m.arc(pts[i], pts[i + 1], r, 0, Math.PI * 2); m.fill(); continue; }
            const g = m.createRadialGradient(pts[i], pts[i + 1], 0, pts[i], pts[i + 1], r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(h, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            m.fillStyle = g; m.beginPath(); m.arc(pts[i], pts[i + 1], r, 0, Math.PI * 2); m.fill();
          }
        }
        m.globalCompositeOperation = 'source-over';
        o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'destination-in'; o.drawImage(maskCv, 0, 0); o.restore();
      }
    }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = Math.max(0, Math.min(1, l.opacity)); if (l.blend && l.blend !== 'source-over') c.globalCompositeOperation = l.blend; c.drawImage(scratch, 0, 0); c.restore();
  }
  // finishing touches over the whole picture (in the download too): a vignette and film grain
  const fin = finishOf(doc);
  if (hasFinish(fin)) {
    c.save(); c.globalCompositeOperation = 'source-over';
    if (fin.vignette > 0) { const cx = doc.w / 2, cy = doc.h / 2, R = Math.hypot(cx, cy); const g = c.createRadialGradient(cx, cy, R * 0.32, cx, cy, R); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${vignetteAlpha(fin.vignette)})`); c.fillStyle = g; c.fillRect(0, 0, doc.w, doc.h); }
    if (fin.grain > 0) { const tile = grainCanvas(() => grainTile(128, 1337), 128); const pat = tile ? c.createPattern(tile, 'repeat') : null; if (pat) { const sc = Math.max(1, Math.min(doc.w, doc.h) / 700); try { pat.setTransform(new DOMMatrix().scale(sc)); } catch { /* old browsers: the grain is just finer */ } c.globalCompositeOperation = 'overlay'; c.globalAlpha = Math.min(1, grainAlpha(fin.grain) * 2); c.fillStyle = pat; c.fillRect(0, 0, doc.w, doc.h); } }
    c.restore();
  }
  // editor-only overlay: grid, guides, the stroke being drawn and the selection with its handles
  if (editor) {
    const k = ov.px!; // one screen pixel in document units
    if (ov.guidesOn) drawGuides(c, doc, ov.guidesOn, k);
    if (ov.grid) { c.save(); c.strokeStyle = 'rgba(120,200,255,0.22)'; c.lineWidth = 1 * k; const step = Math.min(doc.w, doc.h) / 10; c.beginPath(); for (let x = step; x < doc.w; x += step) { c.moveTo(x, 0); c.lineTo(x, doc.h); } for (let y = step; y < doc.h; y += step) { c.moveTo(0, y); c.lineTo(doc.w, y); } c.stroke(); c.restore(); }
    if (ov.guideX != null || ov.guideY != null) { c.save(); c.strokeStyle = '#f0abfc'; c.lineWidth = 1.5 * k; c.setLineDash([6 * k, 5 * k]); c.beginPath(); if (ov.guideX != null) { c.moveTo(ov.guideX, 0); c.lineTo(ov.guideX, doc.h); } if (ov.guideY != null) { c.moveTo(0, ov.guideY); c.lineTo(doc.w, ov.guideY); } c.stroke(); c.restore(); }
    if (ov.stroke && ov.stroke.pts.length >= 2) { const s = ov.stroke; c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = s.w; c.strokeStyle = s.color; c.fillStyle = s.color; if (s.pts.length === 2) { c.beginPath(); c.arc(s.pts[0], s.pts[1], s.w / 2, 0, Math.PI * 2); c.fill(); } else { c.beginPath(); c.moveTo(s.pts[0], s.pts[1]); for (let i = 2; i < s.pts.length - 2; i += 2) c.quadraticCurveTo(s.pts[i], s.pts[i + 1], (s.pts[i] + s.pts[i + 2]) / 2, (s.pts[i + 1] + s.pts[i + 3]) / 2); c.lineTo(s.pts[s.pts.length - 2], s.pts[s.pts.length - 1]); c.stroke(); } c.restore(); }
    for (const id of ov.extra ?? []) { const o = doc.layers.find((l) => l.id === id); if (!o || o.hidden) continue; const bb = layerBox(o); c.save(); c.translate(bb.x + bb.w / 2, bb.y + bb.h / 2); c.rotate(((o.rot || 0) * Math.PI) / 180); c.strokeStyle = '#22d3ee'; c.lineWidth = 1.5 * k; c.setLineDash([5 * k, 4 * k]); c.strokeRect(-bb.w / 2, -bb.h / 2, bb.w, bb.h); c.restore(); }
    if (ov.marquee) { const m = ov.marquee; c.save(); c.fillStyle = 'rgba(34,211,238,0.12)'; c.strokeStyle = '#22d3ee'; c.lineWidth = 1 * k; c.fillRect(Math.min(m.x0, m.x1), Math.min(m.y0, m.y1), Math.abs(m.x1 - m.x0), Math.abs(m.y1 - m.y0)); c.strokeRect(Math.min(m.x0, m.x1), Math.min(m.y0, m.y1), Math.abs(m.x1 - m.x0), Math.abs(m.y1 - m.y0)); c.restore(); }
    if (ov.pen && ov.pen.pts.length >= 2) { const p = ov.pen.pts; c.save(); c.strokeStyle = '#22d3ee'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); for (let i = 0; i < p.length; i += 2) { c.beginPath(); c.arc(p[i], p[i + 1], (i === 0 ? 7 : 4.5) * k, 0, Math.PI * 2); c.fillStyle = i === 0 ? (ov.pen.closing ? '#22d3ee' : '#fff') : '#fff'; c.fill(); c.stroke(); } c.restore(); }
    const sel = doc.layers.find((l) => l.id === ov.selected);
    if (sel && !sel.hidden) {
      const b = layerBox(sel); c.save();
      c.translate(b.x + b.w / 2, b.y + b.h / 2); c.rotate(((sel.rot || 0) * Math.PI) / 180); c.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
      c.strokeStyle = '#22d3ee'; c.lineWidth = 1.5 * k; c.strokeRect(b.x, b.y, b.w, b.h);
      if (!sel.locked) {
        c.beginPath(); c.moveTo(b.x + b.w / 2, b.y); c.lineTo(b.x + b.w / 2, b.y - 34 * k); c.stroke();
        const sq = 5.5 * k; c.fillStyle = '#ffffff'; c.lineWidth = 1.5 * k;
        for (const [hx, hy] of [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]]) { c.beginPath(); c.rect(hx - sq, hy - sq, sq * 2, sq * 2); c.fill(); c.stroke(); }
        c.beginPath(); c.arc(b.x + b.w / 2, b.y - 34 * k, 6.5 * k, 0, Math.PI * 2); c.fillStyle = '#22d3ee'; c.fill(); c.strokeStyle = '#04141a'; c.lineWidth = 1.5 * k; c.beginPath(); c.arc(b.x + b.w / 2, b.y - 34 * k, 3 * k, -Math.PI * 0.8, Math.PI * 0.55); c.stroke();
      }
      c.restore();
    }
  }
  c.restore();
}

/** Topmost visible, unlocked layer under a point (document units), turning the point into the layer's own tilted frame first. */
export function hitTest(doc: Doc, x: number, y: number, includeLocked = false): Layer | null {
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const l = doc.layers[i]; if (l.hidden || (l.locked && !includeLocked)) continue; const b = layerBox(l);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2; const r = (-(l.rot || 0) * Math.PI) / 180; const dx = x - cx, dy = y - cy;
    const lx = cx + dx * Math.cos(r) - dy * Math.sin(r), ly = cy + dx * Math.sin(r) + dy * Math.cos(r);
    if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h) return l;
  }
  return null;
}
