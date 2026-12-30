// src/components/art/studio/adjustCanvas.ts: gives the painter a photo with its Adjust applied (levels, curve, warmth ...). Works in every browser
// because it changes the pixels itself. Results are cached per photo and setting, and large photos are processed at a capped size.
import { applyAdjust, cleanAdjust, isIdentity, type Adjust } from '@/lib/designStudio/adjust';

type Src = HTMLImageElement;
const cache = new WeakMap<Src, Map<string, HTMLCanvasElement | null>>();
const MAX_PER_PHOTO = 6;

/** The photo, adjusted, as something drawImage accepts. Falls back to the plain photo if the browser refuses to read its pixels. */
export function adjustedSource(im: Src, adj: Adjust | undefined, cap: number): CanvasImageSource {
  if (!adj || isIdentity(adj) || !im.naturalWidth) return im;
  const a = cleanAdjust(adj); const key = `${cap}|${JSON.stringify(a)}`;
  let m = cache.get(im); if (!m) { m = new Map(); cache.set(im, m); }
  if (m.has(key)) return m.get(key) ?? im;
  let out: HTMLCanvasElement | null = null;
  try {
    const k = Math.min(1, cap / Math.max(im.naturalWidth, im.naturalHeight)); const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true });
    if (x) { x.drawImage(im, 0, 0, w, h); const px = x.getImageData(0, 0, w, h); applyAdjust(px.data, a, w, h); x.putImageData(px, 0, 0); out = cv; }
  } catch { out = null; }
  if (m.size >= MAX_PER_PHOTO) m.delete(m.keys().next().value as string);
  m.set(key, out); return out ?? im;
}
/** Pixels of a photo at a small size, for the histogram. */
export function samplePixels(im: Src, side = 160): Uint8ClampedArray | null {
  try {
    if (!im.naturalWidth) return null; const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)); const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true }); if (!x) return null;
    x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data;
  } catch { return null; }
}
let grain: HTMLCanvasElement | null = null;
/** One tile of film grain (the same every time, so the screen and the download match). */
export function grainCanvas(make: () => Uint8ClampedArray, size = 128): HTMLCanvasElement | null {
  if (grain) return grain;
  try { const cv = document.createElement('canvas'); cv.width = size; cv.height = size; const x = cv.getContext('2d'); if (!x) return null; const d = new ImageData(new Uint8ClampedArray(make()), size, size); x.putImageData(d, 0, 0); grain = cv; return grain; } catch { return null; }
}
