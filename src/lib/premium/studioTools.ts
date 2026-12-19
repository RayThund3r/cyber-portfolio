// src/lib/premium/studioTools.ts: the maths and data behind the studio's Premium tools (pure, so it can be tested without a browser).
//   print plan   : paper size + bleed -> pixel geometry for the canvas the print PDF is made from
//   cover / fit  : how a design is placed on a different shape (print paper, social sizes)
//   brand kits   : save colours, fonts and a logo; apply them to a design
import { FONTS, PALETTES, type Doc, type Layer, type Paint } from '@/lib/designStudio/model';

export interface PaperSize { id: string; name: string; w: number; h: number }
/** portrait millimetres (width x height) */
export const PAPER_SIZES: PaperSize[] = [
  { id: 'card', name: 'Business card 90 x 55', w: 55, h: 90 },
  { id: 'a6', name: 'A6 (postcard)', w: 105, h: 148 },
  { id: 'dl', name: 'DL flyer 99 x 210', w: 99, h: 210 },
  { id: 'a5', name: 'A5 (flyer)', w: 148, h: 210 },
  { id: 'a4', name: 'A4 (letter, poster)', w: 210, h: 297 },
  { id: 'a3', name: 'A3 (poster)', w: 297, h: 420 },
  { id: 'a2', name: 'A2 (big poster)', w: 420, h: 594 },
  { id: 'sq', name: 'Square 150 x 150', w: 150, h: 150 },
];
export const paperOf = (id: string) => PAPER_SIZES.find((p) => p.id === id) ?? PAPER_SIZES.find((p) => p.id === 'a4')!;

export interface SocialSize { id: string; name: string; w: number; h: number }
export const SOCIAL_SIZES: SocialSize[] = [
  { id: 'ig-square', name: 'Instagram or Facebook post', w: 1080, h: 1080 },
  { id: 'ig-portrait', name: 'Instagram portrait', w: 1080, h: 1350 },
  { id: 'story', name: 'Story, status, reel, TikTok', w: 1080, h: 1920 },
  { id: 'fb-landscape', name: 'Facebook link or post', w: 1200, h: 630 },
  { id: 'x-post', name: 'X (Twitter) post', w: 1600, h: 900 },
  { id: 'linkedin', name: 'LinkedIn post', w: 1200, h: 627 },
  { id: 'yt-thumb', name: 'YouTube thumbnail', w: 1280, h: 720 },
  { id: 'pinterest', name: 'Pinterest pin', w: 1000, h: 1500 },
];

/** Phones limit a canvas to about 16.7 million pixels, so stay below that. */
export const MAX_PIXELS = 16_000_000;

export interface PrintPlan {
  trimWmm: number; trimHmm: number; bleedMm: number;
  trimWpx: number; trimHpx: number; bleedPx: number; artWpx: number; artHpx: number;
  /** resolution of the print file */
  dpi: number;
  /** pixels per inch of the ORIGINAL design on the paper (photos cannot be sharper than this) */
  designDpi: number;
  /** the design has a different shape from the paper, so some of it is cropped (fill) or left blank (fit) */
  shapeDiffers: boolean;
}
export function printPlan(o: { docW: number; docH: number; paper: PaperSize; landscape: boolean; bleedMm: number; fit: 'fill' | 'fit' }): PrintPlan {
  const bleedMm = Math.max(0, Math.min(10, o.bleedMm));
  const trimWmm = o.landscape ? o.paper.h : o.paper.w, trimHmm = o.landscape ? o.paper.w : o.paper.h;
  const artWmm = trimWmm + 2 * bleedMm, artHmm = trimHmm + 2 * bleedMm;
  const dpi = Math.max(72, Math.min(300, Math.sqrt(MAX_PIXELS / ((artWmm / 25.4) * (artHmm / 25.4)))));
  const trimWpx = Math.round(trimWmm / 25.4 * dpi), trimHpx = Math.round(trimHmm / 25.4 * dpi), bleedPx = Math.round(bleedMm / 25.4 * dpi);
  const artWpx = trimWpx + 2 * bleedPx, artHpx = trimHpx + 2 * bleedPx;
  const k = o.fit === 'fill' ? Math.max(trimWpx / o.docW, trimHpx / o.docH) : Math.min(trimWpx / o.docW, trimHpx / o.docH);
  const designDpi = dpi / k;
  const shapeDiffers = Math.abs(o.docW / o.docH - trimWmm / trimHmm) / (trimWmm / trimHmm) > 0.03;
  return { trimWmm, trimHmm, bleedMm, trimWpx, trimHpx, bleedPx, artWpx, artHpx, dpi: Math.round(dpi), designDpi: Math.round(designDpi), shapeDiffers };
}

/** Where a source of sw x sh goes inside a destination of dw x dh. fill = covers it (crops), fit = fits inside (leaves bars). */
export function placeRect(sw: number, sh: number, dw: number, dh: number, mode: 'fill' | 'fit') {
  const k = mode === 'fill' ? Math.max(dw / sw, dh / sh) : Math.min(dw / sw, dh / sh);
  const w = sw * k, h = sh * k;
  return { x: (dw - w) / 2, y: (dh - h) / 2, w, h, k };
}

/* ───────── brand kits ───────── */
export interface BrandKit { id: string; name: string; bg: string; ink: string; accent: string; soft: string; head: string; body: string; logo?: string }
const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown, d: string) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
const font = (v: unknown, d: string) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(FONTS, v) ? v : d);
/** Reads kits out of storage defensively: anything odd is repaired or dropped. */
export function cleanKits(raw: unknown, max: number): BrandKit[] {
  if (!Array.isArray(raw)) return [];
  const out: BrandKit[] = []; const seen = new Set<string>();
  for (const k of raw) {
    if (out.length >= Math.max(0, max)) break;
    if (!k || typeof k !== 'object') continue; const o = k as Record<string, unknown>;
    let id = typeof o.id === 'string' && /^[a-z0-9]{4,16}$/.test(o.id) ? o.id : ''; if (!id || seen.has(id)) id = Math.random().toString(36).slice(2, 10); seen.add(id);
    const logo = typeof o.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(o.logo) && o.logo.length < 400_000 ? o.logo : undefined;
    out.push({ id, name: (typeof o.name === 'string' ? o.name : 'My brand').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 30) || 'My brand', bg: hex(o.bg, '#ffffff'), ink: hex(o.ink, '#111111'), accent: hex(o.accent, '#0891b2'), soft: hex(o.soft, '#e5e5e5'), head: font(o.head, 'bold'), body: font(o.body, 'clean'), logo });
  }
  return out;
}
const paletteOf = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];
/** A kit made from what the design looks like now. */
export function kitFromDoc(doc: Doc, name = 'My brand'): Omit<BrandKit, 'id'> {
  const pal = paletteOf(doc.palette);
  const texts = doc.layers.filter((l) => l.kind === 'text' && !l.hidden).sort((a, b) => (b.size || 0) - (a.size || 0));
  return { name, bg: hex(doc.bgColor, pal.bg), ink: pal.ink, accent: pal.accent, soft: pal.soft, head: font(texts[0]?.font, 'bold'), body: font(texts[texts.length - 1]?.font, 'clean') };
}
const swap = (p: Paint | undefined, kit: BrandKit, pal: ReturnType<typeof paletteOf>): Paint | undefined => {
  if (!p) return p;
  if ('role' in p) return { hex: kit[p.role] };
  // a fixed colour that matched the old palette becomes the matching kit colour; anything else is the designer's own choice and stays
  const h = p.hex.toLowerCase();
  for (const r of ['bg', 'ink', 'accent', 'soft'] as const) if (pal[r].toLowerCase() === h) return { hex: kit[r] };
  return p;
};
/** Applies a kit: colours replace the palette colours, the biggest text gets the heading font and the rest the body font. Photos and icons are untouched. */
export function applyKit(doc: Doc, kit: BrandKit): Doc {
  const pal = paletteOf(doc.palette);
  const texts = doc.layers.filter((l) => l.kind === 'text').sort((a, b) => (b.size || 0) - (a.size || 0));
  const headId = texts[0]?.id;
  const layers: Layer[] = doc.layers.map((l) => {
    const n: Layer = { ...l, fill: swap(l.fill, kit, pal) as Paint };
    if (l.stroke) n.stroke = swap(l.stroke, kit, pal);
    if (l.fill2) n.fill2 = swap(l.fill2, kit, pal);
    if (l.kind === 'text') n.font = l.id === headId ? kit.head : kit.body;
    return n;
  });
  return { ...doc, layers, bgColor: kit.bg, transparent: false };
}
