// src/lib/designStudio/model.ts — the design studio's document model, ready-made looks, colour palettes and the "coach" that
// checks a design in plain language. Pure TypeScript: no DOM, so it is easy to test.

export type Role = 'bg' | 'ink' | 'accent' | 'soft';
/** A colour is either a palette role (re-colours when the palette changes) or a fixed hex. */
export type Paint = { role: Role } | { hex: string };
export type FontKey = 'bold' | 'serif' | 'round' | 'clean' | 'mono';

export interface Layer {
  id: string; kind: 'text' | 'rect' | 'ellipse' | 'image';
  x: number; y: number; w: number; h: number; rot: number; opacity: number;
  fill: Paint;
  // text
  text?: string; font?: FontKey; size?: number; bold?: boolean; align?: 'left' | 'center' | 'right'; lh?: number; caps?: boolean; spacing?: number;
  // rect
  radius?: number;
  // image: the picture itself lives outside the document (it is large); this is its key
  img?: string; hasImg?: boolean;
  /** pill buttons and badges group a shape and its label so the coach does not call that a contrast problem */
  name?: string;
}
export interface Palette { id: string; name: string; bg: string; ink: string; accent: string; soft: string }
export interface Doc { w: number; h: number; formatId: string; palette: string; bg2: boolean; layers: Layer[]; title: string }
export interface Format { id: string; name: string; hint: string; w: number; h: number }

export const FORMATS: Format[] = [
  { id: 'post', name: 'Social post', hint: 'Instagram, Facebook', w: 1080, h: 1080 },
  { id: 'story', name: 'Story or status', hint: 'WhatsApp, Instagram, TikTok', w: 1080, h: 1920 },
  { id: 'poster', name: 'Poster', hint: 'Print A4 or share', w: 1080, h: 1527 },
  { id: 'flyer', name: 'Flyer', hint: 'Handouts, A5', w: 1080, h: 1527 },
  { id: 'banner', name: 'Banner', hint: 'Facebook cover, header', w: 1500, h: 600 },
  { id: 'logo', name: 'Logo badge', hint: 'Profile picture, stamp', w: 1000, h: 1000 },
];
export const formatOf = (id: string) => FORMATS.find((f) => f.id === id) ?? FORMATS[0];

export const PALETTES: Palette[] = [
  { id: 'cyber', name: 'Cyber', bg: '#0b1217', ink: '#e8fbff', accent: '#22d3ee', soft: '#12303a' },
  { id: 'sunset', name: 'Sunset', bg: '#2b0f2e', ink: '#fff3e6', accent: '#ff7a45', soft: '#4a1d45' },
  { id: 'forest', name: 'Forest', bg: '#0f2a1f', ink: '#f1fbe9', accent: '#9be564', soft: '#1c4331' },
  { id: 'royal', name: 'Royal', bg: '#14183f', ink: '#f5f3ff', accent: '#facc15', soft: '#262c6b' },
  { id: 'paper', name: 'Paper', bg: '#f6f2ea', ink: '#1c1917', accent: '#c2410c', soft: '#e7dfd0' },
  { id: 'mint', name: 'Fresh', bg: '#ecfdf5', ink: '#064e3b', accent: '#059669', soft: '#c9f2dd' },
  { id: 'candy', name: 'Candy', bg: '#fff1f5', ink: '#4a0d2a', accent: '#be185d', soft: '#ffd3e3' },
  { id: 'mono', name: 'Mono', bg: '#ffffff', ink: '#0a0a0a', accent: '#0a0a0a', soft: '#e5e5e5' },
];
export const paletteOf = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];

export const FONTS: Record<FontKey, { name: string; css: string; weight: number }> = {
  bold: { name: 'Bold', css: "'Arial Black', 'Helvetica Neue', Arial, sans-serif", weight: 900 },
  serif: { name: 'Classic', css: "Georgia, 'Times New Roman', serif", weight: 700 },
  round: { name: 'Friendly', css: "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif", weight: 700 },
  clean: { name: 'Clean', css: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif", weight: 600 },
  mono: { name: 'Tech', css: "'Courier New', ui-monospace, monospace", weight: 700 },
};

export const colorOf = (p: Paint, pal: Palette): string => ('hex' in p ? p.hex : pal[p.role]);

// ---- colour maths ------------------------------------------------------------------------------------------------
export function hexToRgb(h: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(h.trim()); const n = m ? parseInt(m[1], 16) : 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05);
}
/** Black or white, whichever reads better on `bg`. */
export const readableOn = (bg: string) => (contrast(bg, '#ffffff') >= contrast(bg, '#0a0a0a') ? '#ffffff' : '#0a0a0a');

// ---- text layout (measure is injected so this works with a canvas or in tests) -----------------------------------
export type Measure = (text: string, layer: Layer) => number;
export function wrapText(layer: Layer, measure: Measure): string[] {
  const src = layer.caps ? (layer.text ?? '').toUpperCase() : (layer.text ?? '');
  const out: string[] = [];
  for (const para of src.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean); let line = '';
    if (!words.length) { out.push(''); continue; }
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (line && measure(t, layer) > layer.w) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
export const textHeight = (layer: Layer, lines: number) => Math.max(1, lines) * (layer.size ?? 40) * (layer.lh ?? 1.15);

// ---- ids -----------------------------------------------------------------------------------------------------------
let seq = 0;
export const newId = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

// ---- ready-made looks ------------------------------------------------------------------------------------------------
const R = (role: Role): Paint => ({ role });
const base = (o: Partial<Layer> & Pick<Layer, 'kind' | 'x' | 'y' | 'w' | 'h'>): Layer => ({ id: newId(), rot: 0, opacity: 1, fill: R('ink'), ...o });
const txt = (text: string, x: number, y: number, w: number, size: number, o: Partial<Layer> = {}): Layer =>
  base({ kind: 'text', x, y, w, h: size * 1.2, text, size, font: 'bold', bold: true, align: 'left', lh: 1.1, ...o });

export interface Look { id: string; name: string; note: string; palette: string; make: (w: number, h: number) => Layer[] }

export const LOOKS: Look[] = [
  { id: 'sale', name: 'Big sale', note: 'One loud word and a clear offer', palette: 'sunset', make: (w, h) => {
    const m = w * 0.08, tall = h > w * 1.2, wide = w > h * 1.6;
    const big = wide ? h * 0.3 : w * (tall ? 0.24 : 0.2);
    return [
      base({ kind: 'ellipse', x: w * 0.55, y: -h * 0.15, w: w * 0.7, h: w * 0.7, fill: R('soft') }),
      txt('MEGA SALE', m, h * (wide ? 0.14 : 0.2), w - m * 2, big, { fill: R('accent'), caps: true }),
      txt('Up to 50% off this week only', m, h * (wide ? 0.58 : 0.2) + big * (wide ? 0 : 2.5), w - m * 2, w * (wide ? 0.04 : 0.055), { font: 'clean', bold: false, lh: 1.25 }),
      base({ kind: 'rect', x: m, y: h * (wide ? 0.78 : 0.78), w: w * (wide ? 0.22 : 0.5), h: h * (wide ? 0.13 : 0.075), radius: 999, fill: R('accent'), name: 'button' }),
      txt('Visit us today', m + w * 0.04, h * (wide ? 0.805 : 0.8), w * (wide ? 0.2 : 0.45), w * (wide ? 0.026 : 0.04), { fill: R('bg'), font: 'clean' }),
    ];
  } },
  { id: 'clean', name: 'Clean and calm', note: 'Lots of space, one idea', palette: 'paper', make: (w, h) => {
    const m = w * 0.09, wide = w > h * 1.6;
    return [
      base({ kind: 'rect', x: m, y: h * 0.12, w: w * 0.12, h: Math.max(8, h * 0.008), fill: R('accent') }),
      txt('Your headline goes here', m, h * 0.18, w * (wide ? 0.6 : 0.82), w * (wide ? 0.07 : 0.1), { font: 'serif', lh: 1.1 }),
      txt('A short line that explains it in plain words. Keep it to one or two sentences.', m, h * (wide ? 0.58 : 0.5), w * (wide ? 0.5 : 0.7), w * (wide ? 0.026 : 0.036), { font: 'clean', bold: false, lh: 1.35, opacity: 0.8 }),
      txt('Call or WhatsApp  0700 000 000', m, h * 0.86, w * 0.8, w * (wide ? 0.024 : 0.034), { font: 'clean', fill: R('accent') }),
    ];
  } },
  { id: 'circle', name: 'Spotlight', note: 'A big shape that frames the message', palette: 'cyber', make: (w, h) => {
    const d = Math.min(w, h) * 0.78; const cx = w / 2, cy = h / 2;
    return [
      base({ kind: 'ellipse', x: cx - d / 2, y: cy - d / 2, w: d, h: d, fill: R('soft') }),
      txt('GRAND OPENING', cx - d * 0.4, cy - d * 0.22, d * 0.8, d * 0.14, { align: 'center', fill: R('accent'), caps: true }),
      txt('Saturday 10am', cx - d * 0.4, cy + d * 0.06, d * 0.8, d * 0.085, { align: 'center', font: 'clean' }),
      txt('Come and see what is new', cx - d * 0.4, cy + d * 0.2, d * 0.8, d * 0.052, { align: 'center', font: 'clean', bold: false, opacity: 0.8 }),
    ];
  } },
  { id: 'split', name: 'Split colour', note: 'Two blocks, easy to read', palette: 'royal', make: (w, h) => {
    const wide = w > h * 1.6; const m = w * 0.07;
    return wide
      ? [base({ kind: 'rect', x: w * 0.55, y: 0, w: w * 0.45, h, fill: R('accent') }), txt('New service', m, h * 0.2, w * 0.45, h * 0.24, { }), txt('Fast, honest and affordable', m, h * 0.62, w * 0.42, h * 0.08, { font: 'clean', bold: false }), txt('NOW OPEN', w * 0.6, h * 0.4, w * 0.35, h * 0.13, { fill: R('bg'), align: 'center', caps: true })]
      : [base({ kind: 'rect', x: 0, y: h * 0.55, w, h: h * 0.45, fill: R('accent') }), txt('New service', m, h * 0.1, w - m * 2, w * 0.15, { }), txt('Fast, honest and affordable', m, h * 0.36, w - m * 2, w * 0.05, { font: 'clean', bold: false }), txt('Call 0700 000 000', m, h * 0.7, w - m * 2, w * 0.07, { fill: R('bg'), font: 'bold' }), txt('Visit us or send a message', m, h * 0.82, w - m * 2, w * 0.04, { fill: R('bg'), font: 'clean', bold: false })];
  } },
  { id: 'photo', name: 'Photo first', note: 'Your picture with a caption', palette: 'mono', make: (w, h) => {
    const m = w * 0.06;
    if (w > h * 1.6) return [
      base({ kind: 'image', x: 0, y: 0, w: w * 0.5, h, fill: R('soft'), name: 'photo' }),
      txt('Caption that says it all', w * 0.54, h * 0.2, w * 0.42, h * 0.14, { font: 'serif' }),
      txt('Add the details underneath, like place, date or price.', w * 0.54, h * 0.62, w * 0.4, h * 0.06, { font: 'clean', bold: false, opacity: 0.75, lh: 1.3 }),
    ];
    return [
      base({ kind: 'image', x: 0, y: 0, w, h: h * 0.6, fill: R('soft'), name: 'photo' }),
      txt('Caption that says it all', m, h * 0.64, w - m * 2, w * 0.075, { font: 'serif' }),
      txt('Add the details underneath, like place, date or price.', m, h * 0.64 + w * 0.12, w - m * 2, w * 0.034, { font: 'clean', bold: false, opacity: 0.75, lh: 1.3 }),
    ];
  } },
  { id: 'menu', name: 'Price list', note: 'Services and prices in a tidy list', palette: 'forest', make: (w, h) => {
    const m = w * 0.09; const row = Math.min(h * 0.09, w * 0.1); const y0 = h * 0.3; const out: Layer[] = [
      txt('Our prices', m, h * 0.09, w - m * 2, w * 0.1, { fill: R('accent') }),
      txt('Honest prices, quoted before we start', m, h * 0.09 + w * 0.12, w - m * 2, w * 0.034, { font: 'clean', bold: false, opacity: 0.8 }),
    ];
    ['Screen repair', 'Battery change', 'Software fix', 'Logo design'].forEach((n, i) => {
      out.push(txt(n, m, y0 + i * row * 1.25, w * 0.55, row * 0.5, { font: 'clean', bold: true }), txt('UGX 000', w * 0.58, y0 + i * row * 1.25, w * 0.33, row * 0.5, { font: 'clean', align: 'right', fill: R('accent') }));
      out.push(base({ kind: 'rect', x: m, y: y0 + i * row * 1.25 + row * 0.78, w: w - m * 2, h: 3, fill: R('soft') }));
    });
    return out;
  } },
  { id: 'badge', name: 'Round badge', note: 'A logo or profile picture', palette: 'royal', make: (w, h) => {
    const d = Math.min(w, h) * 0.86; const cx = w / 2, cy = h / 2;
    return [
      base({ kind: 'ellipse', x: cx - d / 2, y: cy - d / 2, w: d, h: d, fill: R('accent') }),
      base({ kind: 'ellipse', x: cx - d * 0.45, y: cy - d * 0.45, w: d * 0.9, h: d * 0.9, fill: R('bg') }),
      txt('AB', cx - d * 0.3, cy - d * 0.27, d * 0.6, d * 0.34, { align: 'center', fill: R('accent') }),
      txt('YOUR BRAND', cx - d * 0.34, cy + d * 0.12, d * 0.68, d * 0.075, { align: 'center', font: 'clean', caps: true, spacing: 0.12 }),
    ];
  } },
  { id: 'event', name: 'Event night', note: 'Date, place and a bold title', palette: 'candy', make: (w, h) => {
    const m = w * 0.08; const wide = w > h * 1.6;
    return [
      base({ kind: 'rect', x: m, y: h * 0.08, w: w * 0.3, h: h * (wide ? 0.14 : 0.06), radius: 999, fill: R('accent'), name: 'tag' }),
      txt('LIVE', m + w * 0.04, h * (wide ? 0.105 : 0.088), w * 0.2, w * (wide ? 0.035 : 0.045), { fill: R('bg'), font: 'clean', caps: true }),
      txt('Music night', m, h * (wide ? 0.3 : 0.22), w - m * 2, w * (wide ? 0.11 : 0.19), { font: 'round', lh: 1.05 }),
      txt('Friday 8pm  /  Ndejje', m, h * (wide ? 0.68 : 0.62), w - m * 2, w * (wide ? 0.036 : 0.055), { font: 'clean', fill: R('accent') }),
      txt('Entry free. Bring your friends.', m, h * (wide ? 0.8 : 0.72), w - m * 2, w * (wide ? 0.028 : 0.04), { font: 'clean', bold: false, opacity: 0.8 }),
    ];
  } },
];

export function startDoc(formatId: string, lookId: string): Doc {
  const f = formatOf(formatId); const look = LOOKS.find((l) => l.id === lookId) ?? LOOKS[0];
  return { w: f.w, h: f.h, formatId: f.id, palette: look.palette, bg2: false, layers: look.make(f.w, f.h), title: look.name };
}
export function blankDoc(formatId: string): Doc {
  const f = formatOf(formatId); return { w: f.w, h: f.h, formatId: f.id, palette: 'mono', bg2: false, layers: [], title: 'My design' };
}

// ---- the coach -------------------------------------------------------------------------------------------------------
export interface Tip { id: string; ok: boolean; title: string; detail: string; layer?: string; fix?: 'contrast' | 'size' | 'margin' | 'fonts' }
export interface Report { score: number; tips: Tip[] }

export function textBounds(l: Layer, measure: Measure) { const lines = wrapText(l, measure); return { lines, h: textHeight(l, lines.length) }; }

/** What colour is behind the middle of this layer: the topmost shape below it that covers that point, otherwise the background. */
function behind(doc: Doc, idx: number, pal: Palette, measure: Measure): string {
  const l = doc.layers[idx]; const hh = l.kind === 'text' ? textBounds(l, measure).h : l.h; const cx = l.x + l.w / 2, cy = l.y + hh / 2;
  for (let i = idx - 1; i >= 0; i--) {
    const s = doc.layers[i]; if ((s.kind !== 'rect' && s.kind !== 'ellipse') || s.opacity < 0.5) continue;
    const inside = s.kind === 'rect' ? cx >= s.x && cx <= s.x + s.w && cy >= s.y && cy <= s.y + s.h : ((cx - s.x - s.w / 2) / (s.w / 2)) ** 2 + ((cy - s.y - s.h / 2) / (s.h / 2)) ** 2 <= 1;
    if (inside) return colorOf(s.fill, pal);
  }
  return pal.bg;
}

/** Text layers whose colour is too close to what is behind them. */
export function lowContrast(doc: Doc, measure: Measure) {
  const pal = paletteOf(doc.palette); const min = Math.min(doc.w, doc.h);
  return doc.layers.map((l, i) => ({ l, i })).filter((x) => x.l.kind === 'text' && (x.l.text ?? '').trim() && x.l.opacity > 0.3)
    .map((x) => ({ ...x, ratio: contrast(colorOf(x.l.fill, pal), behind(doc, x.i, pal, measure)) }))
    .filter((x) => x.ratio < ((x.l.size ?? 40) >= min * 0.06 ? 3 : 4.5));
}

export function coach(doc: Doc, measure: Measure): Report {
  const pal = paletteOf(doc.palette); const min = Math.min(doc.w, doc.h); const tips: Tip[] = [];
  const texts = doc.layers.map((l, i) => ({ l, i })).filter((x) => x.l.kind === 'text' && (x.l.text ?? '').trim());
  if (!texts.length) return { score: 0, tips: [{ id: 'empty', ok: false, title: 'Add some words', detail: 'A design needs a message. Open the Text tab and add a headline.' }] };

  // 1. contrast
  const bad = lowContrast(doc, measure).map((x) => ({ l: x.l }));
  tips.push(bad.length
    ? { id: 'contrast', ok: false, title: 'Some words are hard to read', detail: `"${(bad[0].l.text ?? '').slice(0, 24)}" blends into its background. Light text needs a dark background, and dark text a light one.`, layer: bad[0].l.id, fix: 'contrast' }
    : { id: 'contrast', ok: true, title: 'Easy to read', detail: 'Your text stands out clearly from what is behind it.' });

  // 2. a clear headline
  const sizes = texts.map((t) => t.l.size ?? 40).sort((a, b) => b - a);
  const hasHead = sizes[0] >= min * 0.07 && (sizes.length === 1 || sizes[0] >= sizes[1] * 1.4);
  tips.push(hasHead ? { id: 'head', ok: true, title: 'Clear headline', detail: 'One piece of text is clearly the biggest, so people know where to look first.' }
    : { id: 'head', ok: false, title: 'Make one thing the star', detail: 'Make your main message at least one and a half times bigger than the rest so the eye lands there first.', layer: texts.sort((a, b) => (b.l.size ?? 0) - (a.l.size ?? 0))[0].l.id });

  // 3. small text
  const tiny = texts.filter((t) => (t.l.size ?? 40) < min * 0.032);
  tips.push(tiny.length ? { id: 'size', ok: false, title: 'Some text is too small', detail: `"${(tiny[0].l.text ?? '').slice(0, 24)}" will be hard to read on a phone screen. Make it bigger or cut it.`, layer: tiny[0].l.id, fix: 'size' }
    : { id: 'size', ok: true, title: 'Text is a good size', detail: 'Even the smallest text should read on a phone.' });

  // 4. fonts
  const fonts = new Set(texts.map((t) => t.l.font ?? 'clean'));
  tips.push(fonts.size > 2 ? { id: 'fonts', ok: false, title: 'Too many fonts', detail: `You are using ${fonts.size} fonts. Stick to two: one for the headline and one for everything else.`, fix: 'fonts' }
    : { id: 'fonts', ok: true, title: fonts.size === 1 ? 'One font, very tidy' : 'Two fonts, a classic pairing', detail: 'Keeping fonts to one or two makes a design feel professional.' });

  // 5. margins
  const edge = min * 0.04; const out = texts.find((t) => { const hh = textBounds(t.l, measure).h; return t.l.x < edge || t.l.y < edge || t.l.x + t.l.w > doc.w - edge || t.l.y + hh > doc.h - edge; });
  tips.push(out ? { id: 'margin', ok: false, title: 'Text is too close to the edge', detail: 'Leave a gap around the edges. It looks calmer and nothing gets cut off when printed.', layer: out.l.id, fix: 'margin' }
    : { id: 'margin', ok: true, title: 'Good breathing room', detail: 'Nothing is pushed up against the edge.' });

  // 6. amount of text
  const words = texts.reduce((n, t) => n + (t.l.text ?? '').split(/\s+/).filter(Boolean).length, 0);
  tips.push(words > 45 ? { id: 'words', ok: false, title: 'A lot of text', detail: `${words} words is a lot for a poster. Keep only what people must know: what, when, where, how to reach you.` }
    : { id: 'words', ok: true, title: 'Short and clear', detail: 'People read posters in two seconds. This one respects that.' });

  // 7. colours
  const used = new Set<string>([pal.bg, ...doc.layers.map((l) => colorOf(l.fill, pal).toLowerCase())].map((c) => c.toLowerCase()));
  tips.push(used.size > 4 ? { id: 'colours', ok: false, title: 'A busy mix of colours', detail: 'Try a ready-made palette from the Colours tab. Three or four colours that belong together look best.' }
    : { id: 'colours', ok: true, title: 'Colours work together', detail: 'A small, matching set of colours keeps the design calm.' });

  const weight: Record<string, number> = { contrast: 25, head: 20, size: 15, fonts: 10, margin: 10, words: 10, colours: 10 };
  const score = Math.round(tips.reduce((s, t) => s + (t.ok ? weight[t.id] ?? 0 : 0), 0));
  return { score, tips: tips.sort((a, b) => Number(a.ok) - Number(b.ok)) };
}

/** Apply the coach's one-tap fix to a document. */
export function applyFix(doc: Doc, tip: Tip, measure: Measure): Doc {
  const pal = paletteOf(doc.palette); const min = Math.min(doc.w, doc.h);
  if (tip.fix === 'fonts') {
    const head = doc.layers.filter((l) => l.kind === 'text').sort((a, b) => (b.size ?? 0) - (a.size ?? 0))[0];
    return { ...doc, layers: doc.layers.map((l) => (l.kind === 'text' ? { ...l, font: l === head ? head.font : 'clean' } : l)) };
  }
  if (tip.fix === 'contrast') { const ids = new Set(lowContrast(doc, measure).map((x) => x.l.id)); return { ...doc, layers: doc.layers.map((l, i) => (ids.has(l.id) ? { ...l, fill: { hex: readableOn(behind(doc, i, pal, measure)) }, opacity: 1 } : l)) }; }
  return { ...doc, layers: doc.layers.map((l, i) => {
    if (l.id !== tip.layer) return l;
    if (tip.fix === 'size') return { ...l, size: Math.round(min * 0.036) };
    if (tip.fix === 'margin') {
      const m = min * 0.06; const hh = textBounds(l, measure).h; const w = Math.min(l.w, doc.w - m * 2);
      return { ...l, w, x: Math.max(m, Math.min(l.x, doc.w - m - w)), y: Math.max(m, Math.min(l.y, doc.h - m - hh)) };
    }
    return l;
  }) };
}
