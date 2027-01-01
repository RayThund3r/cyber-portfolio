// src/lib/designStudio/model.ts — the design studio's document model, ready-made looks, colour palettes and the "coach" that
// checks a design in plain language. Pure TypeScript: no DOM, so it is easy to test.

export type Role = 'bg' | 'ink' | 'accent' | 'soft';
/** A colour is either a palette role (re-colours when the palette changes) or a fixed hex. */
export type Paint = { role: Role } | { hex: string };
export type FontKey = string;
export type Blend = 'source-over' | 'multiply' | 'screen' | 'overlay' | 'soft-light' | 'difference' | 'lighten' | 'darken' | 'color-dodge' | 'color-burn' | 'hard-light' | 'exclusion' | 'hue' | 'saturation' | 'color' | 'luminosity';
export const BLENDS: { id: Blend; name: string }[] = [{ id: 'source-over', name: 'Normal' }, { id: 'multiply', name: 'Multiply' }, { id: 'screen', name: 'Screen' }, { id: 'overlay', name: 'Overlay' }, { id: 'soft-light', name: 'Soft light' }, { id: 'difference', name: 'Difference' }, { id: 'lighten', name: 'Lighten' }, { id: 'darken', name: 'Darken' }, { id: 'color-dodge', name: 'Colour dodge' }, { id: 'color-burn', name: 'Colour burn' }, { id: 'hard-light', name: 'Hard light' }, { id: 'exclusion', name: 'Exclusion' }, { id: 'hue', name: 'Hue' }, { id: 'saturation', name: 'Saturation' }, { id: 'color', name: 'Colour' }, { id: 'luminosity', name: 'Luminosity' }];
export interface Filters { bright?: number; contrast?: number; sat?: number; blur?: number; gray?: number; sepia?: number; hue?: number }

export interface Layer {
  id: string; kind: 'text' | 'rect' | 'ellipse' | 'image' | 'icon' | 'poly' | 'draw';
  x: number; y: number; w: number; h: number; rot: number; opacity: number;
  fill: Paint;
  // text
  text?: string; font?: FontKey; size?: number; bold?: boolean; align?: 'left' | 'center' | 'right'; lh?: number; caps?: boolean; spacing?: number;
  /** a soft shadow, and an outline as a fraction of the font size (0 to 0.2) */
  shadow?: boolean; outline?: number;
  /** hidden layers stay in the design but are not drawn or exported */
  hidden?: boolean;
  italic?: boolean; underline?: boolean;
  /** a border (shapes, icons, photos) and a second colour that turns the fill into a gradient */
  stroke?: Paint; strokeW?: number; fill2?: Paint; angle?: number;
  flipX?: boolean; flipY?: boolean; locked?: boolean; blend?: Blend; filters?: Filters;
  /** a tuned shadow or glow (see effects.ts); wins over the plain on/off `shadow` */
  fx?: { shadow?: import('./effects').Shadow };
  /** a fade mask: the layer fades out in a direction or from the centre (see effects.ts) */
  fade?: import('./effects').Fade;
  /** a hand-painted mask: strokes that hide (or bring back) parts of the item (see paintMask.ts) */
  paint?: import('./paintMask').PaintMask;
  /** photo adjustments: levels, curves, invert, posterize, threshold, warmth (see adjust.ts) */
  adjust?: import('./adjust').Adjust;
  // poly: number of corners, or a star with that many points
  sides?: number; star?: boolean;
  // draw: freehand strokes and pen paths as points between 0 and 1 inside the layer's box; closed paths can be filled
  pts?: number[]; closed?: boolean; filled?: boolean; smooth?: boolean;
  /** border style, curved text (-100 to 100) and a shape cut-out for photos */
  dash?: 'solid' | 'dashed' | 'dotted'; curve?: number; mask?: 'circle' | 'hexagon' | 'star' | 'diamond' | 'triangle';
  // photo framing: zoom from 1, and how far it is moved (-1 to 1)
  imgZoom?: number; imgX?: number; imgY?: number;
  // icon: key into ICONS
  icon?: string;
  // rect
  radius?: number;
  // image: the picture itself lives outside the document (it is large); this is its key
  img?: string; hasImg?: boolean;
  /** pill buttons and badges group a shape and its label so the coach does not call that a contrast problem */
  name?: string;
}
export interface Palette { id: string; name: string; bg: string; ink: string; accent: string; soft: string }
export type BgStyle = 'solid' | 'gradient' | 'dots' | 'grid' | 'stripes';
export const BG_STYLES: { id: BgStyle; name: string }[] = [{ id: 'solid', name: 'Plain' }, { id: 'gradient', name: 'Fade' }, { id: 'dots', name: 'Dots' }, { id: 'grid', name: 'Grid' }, { id: 'stripes', name: 'Stripes' }];
export interface Doc { w: number; h: number; formatId: string; palette: string; bgStyle: BgStyle; layers: Layer[]; title: string; transparent?: boolean; bgColor?: string; /** a vignette and film grain over the whole picture (see effects.ts) */ finish?: import('./effects').Finish; /** editing guides (rulers, margins...): saved with the design, never exported; see guides.ts */ guides?: import('./guides').PageGuides }
export interface Format { id: string; name: string; hint: string; w: number; h: number }

export const FORMATS: Format[] = [
  { id: 'post', name: 'Social post', hint: 'Instagram, Facebook', w: 1080, h: 1080 },
  { id: 'story', name: 'Story or status', hint: 'WhatsApp, Instagram, TikTok', w: 1080, h: 1920 },
  { id: 'poster', name: 'Poster', hint: 'Print A4 or share', w: 1080, h: 1527 },
  { id: 'flyer', name: 'Flyer', hint: 'Handouts, A5', w: 1080, h: 1527 },
  { id: 'banner', name: 'Banner', hint: 'Facebook cover, header', w: 1500, h: 600 },
  { id: 'thumb', name: 'Video thumbnail', hint: 'YouTube, 16:9', w: 1280, h: 720 },
  { id: 'card', name: 'Business card', hint: 'Print, landscape', w: 1050, h: 600 },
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
  { id: 'ocean', name: 'Ocean', bg: '#062b3f', ink: '#e6f7ff', accent: '#4cc9f0', soft: '#0d4663' },
  { id: 'gold', name: 'Midnight gold', bg: '#0c0c0f', ink: '#f7f1e3', accent: '#d4af37', soft: '#1d1d24' },
  { id: 'blush', name: 'Blush', bg: '#fdf0ee', ink: '#3b1d2a', accent: '#e0567a', soft: '#f8d7d2' },
  { id: 'sand', name: 'Sand', bg: '#efe3cf', ink: '#2f2417', accent: '#0f766e', soft: '#dcc9a8' },
  { id: 'lilac', name: 'Lilac', bg: '#f3eeff', ink: '#2a1b4d', accent: '#7c3aed', soft: '#ddd0fb' },
  { id: 'coral', name: 'Coral', bg: '#1b1f3b', ink: '#fff5f0', accent: '#ff6b6b', soft: '#2e3463' },
];
export const paletteOf = (id: string) => PALETTES.find((p) => p.id === id) ?? PALETTES[0];

export type FontCat = 'basic' | 'sans' | 'serif' | 'display' | 'script' | 'hand' | 'mono';
export interface FontDef { name: string; css: string; weight: number; reg: number; cat: FontCat; /** Google Fonts family and weights, loaded only when the font is used */ g?: string }
export const FONT_CATS: { id: FontCat; name: string }[] = [{ id: 'basic', name: 'Basic' }, { id: 'sans', name: 'Clean' }, { id: 'serif', name: 'Elegant' }, { id: 'display', name: 'Poster' }, { id: 'script', name: 'Script' }, { id: 'hand', name: 'Handwritten' }, { id: 'mono', name: 'Code' }];
const G = (id: string, name: string, cat: FontCat, family: string, weights: string, generic = 'sans-serif'): [string, FontDef] => {
  const w = weights.split(';').map(Number); const single = w.length === 1;
  return [id, { name, cat, css: `'${family}', ${generic}`, weight: single ? w[0] : w[w.length - 1], reg: w[0], g: `${family.replace(/ /g, '+')}${single && w[0] === 400 ? '' : `:wght@${weights}`}` }];
};
export const FONTS: Record<FontKey, FontDef> = Object.fromEntries([
  ['bold', { name: 'Bold', css: "'Arial Black', 'Helvetica Neue', Arial, sans-serif", weight: 900, reg: 400, cat: 'basic' }],
  ['serif', { name: 'Classic', css: "Georgia, 'Times New Roman', serif", weight: 700, reg: 400, cat: 'basic' }],
  ['round', { name: 'Friendly', css: "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif", weight: 700, reg: 400, cat: 'basic' }],
  ['clean', { name: 'Clean', css: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif", weight: 600, reg: 400, cat: 'basic' }],
  ['mono', { name: 'Tech', css: "'Courier New', ui-monospace, monospace", weight: 700, reg: 400, cat: 'basic' }],
  G('poppins', 'Poppins', 'sans', 'Poppins', '400;700'), G('montserrat', 'Montserrat', 'sans', 'Montserrat', '400;800'), G('inter', 'Inter', 'sans', 'Inter', '400;800'),
  G('roboto', 'Roboto', 'sans', 'Roboto', '400;700'), G('opensans', 'Open Sans', 'sans', 'Open Sans', '400;800'), G('lato', 'Lato', 'sans', 'Lato', '400;900'),
  G('raleway', 'Raleway', 'sans', 'Raleway', '400;800'), G('nunito', 'Nunito', 'sans', 'Nunito', '400;900'), G('workSans', 'Work Sans', 'sans', 'Work Sans', '400;800'),
  G('rubik', 'Rubik', 'sans', 'Rubik', '400;800'), G('quicksand', 'Quicksand', 'sans', 'Quicksand', '400;700'), G('josefin', 'Josefin Sans', 'sans', 'Josefin Sans', '400;700'),
  G('grotesk', 'Space Grotesk', 'sans', 'Space Grotesk', '400;700'), G('dmsans', 'DM Sans', 'sans', 'DM Sans', '400;800'), G('manrope', 'Manrope', 'sans', 'Manrope', '400;800'),
  G('playfair', 'Playfair Display', 'serif', 'Playfair Display', '400;800', 'serif'), G('lora', 'Lora', 'serif', 'Lora', '400;700', 'serif'), G('merriweather', 'Merriweather', 'serif', 'Merriweather', '400;900', 'serif'),
  G('cinzel', 'Cinzel', 'serif', 'Cinzel', '400;800', 'serif'), G('dmserif', 'DM Serif Display', 'serif', 'DM Serif Display', '400', 'serif'), G('abril', 'Abril Fatface', 'serif', 'Abril Fatface', '400', 'serif'),
  G('baskerville', 'Libre Baskerville', 'serif', 'Libre Baskerville', '400;700', 'serif'),
  G('anton', 'Anton', 'display', 'Anton', '400'), G('bebas', 'Bebas Neue', 'display', 'Bebas Neue', '400'), G('oswald', 'Oswald', 'display', 'Oswald', '400;700'),
  G('archivoBlack', 'Archivo Black', 'display', 'Archivo Black', '400'), G('righteous', 'Righteous', 'display', 'Righteous', '400'), G('bangers', 'Bangers', 'display', 'Bangers', '400', 'cursive'),
  G('russo', 'Russo One', 'display', 'Russo One', '400'), G('teko', 'Teko', 'display', 'Teko', '400;700'), G('orbitron', 'Orbitron', 'display', 'Orbitron', '400;800'),
  G('blackops', 'Black Ops One', 'display', 'Black Ops One', '400', 'cursive'), G('bungee', 'Bungee', 'display', 'Bungee', '400', 'cursive'), G('pressstart', 'Press Start 2P', 'display', 'Press Start 2P', '400', 'monospace'),
  G('pacifico', 'Pacifico', 'script', 'Pacifico', '400', 'cursive'), G('lobster', 'Lobster', 'script', 'Lobster', '400', 'cursive'), G('dancing', 'Dancing Script', 'script', 'Dancing Script', '400;700', 'cursive'),
  G('satisfy', 'Satisfy', 'script', 'Satisfy', '400', 'cursive'), G('greatvibes', 'Great Vibes', 'script', 'Great Vibes', '400', 'cursive'), G('sacramento', 'Sacramento', 'script', 'Sacramento', '400', 'cursive'), G('kaushan', 'Kaushan Script', 'script', 'Kaushan Script', '400', 'cursive'),
  G('caveat', 'Caveat', 'hand', 'Caveat', '400;700', 'cursive'), G('marker', 'Permanent Marker', 'hand', 'Permanent Marker', '400', 'cursive'), G('amatic', 'Amatic SC', 'hand', 'Amatic SC', '400;700', 'cursive'), G('shadows', 'Shadows Into Light', 'hand', 'Shadows Into Light', '400', 'cursive'),
  G('jetbrains', 'JetBrains Mono', 'mono', 'JetBrains Mono', '400;800', 'monospace'), G('firacode', 'Fira Code', 'mono', 'Fira Code', '400;700', 'monospace'), G('spacemono', 'Space Mono', 'mono', 'Space Mono', '400;700', 'monospace'),
] as [string, FontDef][]);
export const fontOf = (k: string | undefined): FontDef => FONTS[k ?? 'clean'] ?? FONTS.clean;
/** the address that loads a set of Google fonts at once (only the ones asked for) */
export const fontsUrl = (keys: string[]) => { const gs = [...new Set(keys.map((k) => FONTS[k]?.g).filter(Boolean))]; return gs.length ? `https://fonts.googleapis.com/css2?${gs.map((g) => `family=${g}`).join('&')}&display=swap` : ''; };

export interface IconDef { name: string; d: string; fill: boolean }
export const ICONS: Record<string, IconDef> = {
  star: { name: 'Star', fill: true, d: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z' },
  heart: { name: 'Heart', fill: true, d: 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z' },
  bolt: { name: 'Bolt', fill: true, d: 'M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2z' },
  crown: { name: 'Crown', fill: true, d: 'M3 18 2 7l5 4 5-7 5 7 5-4-1 11H3z' },
  fire: { name: 'Fire', fill: true, d: 'M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z' },
  sparkle: { name: 'Sparkle', fill: true, d: 'M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3 2-7z' },
  play: { name: 'Play', fill: true, d: 'M7 4l13 8-13 8V4z' },
  check: { name: 'Tick', fill: false, d: 'M5 12.5l4.5 4.5L19 7.5' },
  arrow: { name: 'Arrow', fill: false, d: 'M4 12h15M13 6l6 6-6 6' },
  phone: { name: 'Phone', fill: false, d: 'M6.5 3h3l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L17 13l4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5 2 2 0 0 1 6.5 3z' },
  pin: { name: 'Place', fill: false, d: 'M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z' },
  chat: { name: 'Chat', fill: false, d: 'M4 5h16v11H9l-5 4V5z' },
  shield: { name: 'Shield', fill: false, d: 'M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z' },
  bell: { name: 'Bell', fill: false, d: 'M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15L6 17zM10 21h4' },
  camera: { name: 'Camera', fill: false, d: 'M4 8h3l1.5-2h7L17 8h3v11H4V8zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z' },
  cart: { name: 'Cart', fill: false, d: 'M3 4h2.5l2 11h10l2-8H7M9 20h.1M17 20h.1' },
  gift: { name: 'Gift', fill: false, d: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2.5 0-4-3-1.5-3.5S12 7 12 7zM12 7c2.5 0 4-3 1.5-3.5S12 7 12 7z' },
};

Object.assign(ICONS, {
  wrench: { name: 'Wrench', fill: false, d: 'M14.700 6.300a4 4 0 0 0 5 5L21 12.600l-8.400 8.400a2.100 2.100 0 0 1-3-3L18 9.600l-1.300-1.300a4 4 0 0 1-2-2zM4 20' },
  laptop: { name: 'Laptop', fill: false, d: 'M5 6h14v9H5zM2.500 18h19' },
  mobile: { name: 'Mobile', fill: false, d: 'M8 2.500h8a1.500 1.500 0 0 1 1.500 1.500v16a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500zM11 18.500h2' },
  mail: { name: 'Mail', fill: false, d: 'M3 6h18v12H3zM3 7l9 6 9-6' },
  globe: { name: 'Globe', fill: false, d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18' },
  clock: { name: 'Clock', fill: false, d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
  tag: { name: 'Price tag', fill: false, d: 'M3 12V4h8l10 10-8 8L3 12zM7.500 8.500h.1' },
  percent: { name: 'Percent', fill: false, d: 'M19 5 5 19M7 5.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM17 15.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z' },
  music: { name: 'Music', fill: false, d: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z' },
  home: { name: 'Home', fill: false, d: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6' },
  user: { name: 'Person', fill: false, d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6 8-6s8 2 8 6' },
  wifi: { name: 'Wi-Fi', fill: false, d: 'M2 9a15 15 0 0 1 20 0M5.500 12.500a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.500h.1' },
  battery: { name: 'Battery', fill: false, d: 'M3 8h15v8H3zM21 11v2M6 11v2' },
  rocket: { name: 'Rocket', fill: false, d: 'M12 2c4 2 6 6 5 12l-3 2h-4l-3-2C6 8 8 4 12 2zM9 18l-2 4 3-1M15 18l2 4-3-1M12 9.500h.1' },
  trophy: { name: 'Trophy', fill: false, d: 'M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8M9.500 18h5' },
  thumb: { name: 'Thumbs up', fill: false, d: 'M7 11v9H3v-9h4zM7 11l4-8c2 0 3 1 3 3v3h5.500a1.500 1.500 0 0 1 1.500 1.700l-1.200 7A2 2 0 0 1 17.800 20H7' },
  lock: { name: 'Lock', fill: false, d: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3' },
  circleCheck: { name: 'Tick circle', fill: false, d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.500l3 3 5-6' },
  plusSign: { name: 'Plus', fill: false, d: 'M12 5v14M5 12h14' },
  cross: { name: 'Cross', fill: false, d: 'M6 6l12 12M18 6 6 18' },
  quote: { name: 'Quote', fill: true, d: 'M4 17V11a5 5 0 0 1 5-5v3a2 2 0 0 0-2 2h2v6H4zM14 17V11a5 5 0 0 1 5-5v3a2 2 0 0 0-2 2h2v6h-5z' },
  moon: { name: 'Moon', fill: true, d: 'M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z' },
  sun: { name: 'Sun', fill: false, d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800' },
} as Record<string, IconDef>);
/** Icon for a layer's stored key. Untrusted keys ("constructor", "__proto__") never resolve to an inherited property; unknown keys give the star. */
export const iconOf = (k: unknown): IconDef => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(ICONS, k) ? ICONS[k] : ICONS.star);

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

export interface Look { id: string; name: string; note: string; palette: string; bg?: BgStyle; make: (w: number, h: number) => Layer[] }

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
  { id: 'quote', name: 'Big quote', note: 'One sentence, front and centre', palette: 'forest', bg: 'gradient', make: (w, h) => {
    const m = w * 0.1; const wide = w > h * 1.6;
    return [
      base({ kind: 'icon', icon: 'sparkle', x: m, y: h * (wide ? 0.12 : 0.14), w: w * (wide ? 0.07 : 0.14), h: w * (wide ? 0.07 : 0.14), fill: R('accent') }),
      txt('Good work speaks louder than any advert', m, h * (wide ? 0.3 : 0.3), w - m * 2, w * (wide ? 0.07 : 0.095), { font: 'serif', lh: 1.15 }),
      txt('Your name or business', m, h * (wide ? 0.82 : 0.78), w - m * 2, w * (wide ? 0.026 : 0.036), { font: 'clean', bold: false, fill: R('accent') }),
    ];
  } },
  { id: 'promo', name: 'Product promo', note: 'Offer, price and a call to action', palette: 'sunset', bg: 'dots', make: (w, h) => {
    const m = w * 0.08; const wide = w > h * 1.6;
    return [
      base({ kind: 'icon', icon: 'bolt', x: w - m - w * (wide ? 0.12 : 0.22), y: h * 0.08, w: w * (wide ? 0.12 : 0.22), h: w * (wide ? 0.12 : 0.22), fill: R('accent') }),
      txt('NEW IN STOCK', m, h * (wide ? 0.14 : 0.12), w * (wide ? 0.6 : 0.6), w * (wide ? 0.04 : 0.05), { font: 'clean', caps: true, spacing: 0.1, fill: R('accent') }),
      txt('Your product name', m, h * (wide ? 0.3 : 0.24), w - m * 2, w * (wide ? 0.09 : 0.13), { }),
      txt('UGX 50,000', m, h * (wide ? 0.66 : 0.6), w * 0.7, w * (wide ? 0.06 : 0.1), { fill: R('accent'), shadow: true }),
      base({ kind: 'rect', x: m, y: h * (wide ? 0.82 : 0.78), w: w * (wide ? 0.26 : 0.55), h: h * (wide ? 0.12 : 0.075), radius: 999, fill: R('ink'), name: 'button' }),
      txt('Order on WhatsApp', m + w * 0.03, h * (wide ? 0.845 : 0.8), w * (wide ? 0.24 : 0.5), w * (wide ? 0.022 : 0.038), { fill: R('bg'), font: 'clean' }),
    ];
  } },
  { id: 'hiring', name: 'We are hiring', note: 'Announcements and notices', palette: 'mint', bg: 'stripes', make: (w, h) => {
    const m = w * 0.09; const wide = w > h * 1.6;
    return [
      base({ kind: 'rect', x: m, y: h * 0.12, w: w - m * 2, h: h * (wide ? 0.62 : 0.5), radius: w * 0.03, fill: R('bg') }),
      txt('WE ARE HIRING', m * 1.5, h * (wide ? 0.2 : 0.18), w - m * 3, w * (wide ? 0.07 : 0.11), { fill: R('accent'), caps: true }),
      txt('Phone repair technician. Send your CV or call us.', m * 1.5, h * (wide ? 0.44 : 0.4), w - m * 3, w * (wide ? 0.035 : 0.05), { font: 'clean', bold: false, lh: 1.3 }),
      txt('Apply by Friday', m, h * (wide ? 0.84 : 0.78), w - m * 2, w * (wide ? 0.034 : 0.05), { font: 'clean' }),
    ];
  } },
  { id: 'stamp', name: 'Round stamp', note: 'A logo with curved text', palette: 'gold', make: (w, h) => {
    const u = Math.min(w, h); const s = u * 0.74; const x = (w - s) / 2, y = (h - s) / 2;
    return [
      base({ kind: 'ellipse', x, y, w: s, h: s, fill: R('soft'), stroke: R('accent'), strokeW: u * 0.012, name: 'badge' }),
      base({ kind: 'icon', icon: 'wrench', x: w / 2 - s * 0.16, y: h / 2 - s * 0.2, w: s * 0.32, h: s * 0.32, fill: R('accent') }),
      txt('YOUR BUSINESS NAME', x + s * 0.06, y + s * 0.05, s * 0.88, s * 0.085, { font: 'clean', caps: true, spacing: 0.12, curve: 70, align: 'center', fill: R('ink'), h: s * 0.3 } as Partial<Layer>),
      txt('QUALITY SINCE 2020', x + s * 0.06, y + s * 0.77, s * 0.88, s * 0.06, { font: 'clean', caps: true, spacing: 0.14, align: 'center', fill: R('accent') }),
    ];
  } },
  { id: 'review', name: 'Customer review', note: 'Five stars and a quote', palette: 'lilac', make: (w, h) => {
    const m = w * 0.1; const u = Math.min(w, h); const st = u * 0.09;
    return [
      ...[0, 1, 2, 3, 4].map((i) => base({ kind: 'poly', sides: 5, star: true, x: m + i * st * 1.25, y: h * 0.16, w: st, h: st, fill: R('accent') })),
      txt('Fast, honest and my phone works like new. I recommend them to everyone.', m, h * 0.3, w - m * 2, u * 0.065, { font: 'serif', lh: 1.25 }),
      txt('A happy customer', m, h * 0.78, w - m * 2, u * 0.035, { font: 'clean', bold: false, fill: R('accent') }),
    ];
  } },
  { id: 'repair', name: 'Repair ad', note: 'Phone and computer repair offer', palette: 'ocean', bg: 'grid', make: (w, h) => {
    const m = w * 0.08; const wide = w > h * 1.6; const u = Math.min(w, h);
    return [
      base({ kind: 'icon', icon: 'mobile', x: w - m - u * (wide ? 0.3 : 0.28), y: h * 0.1, w: u * (wide ? 0.3 : 0.28), h: u * (wide ? 0.3 : 0.28), fill: R('accent'), shadow: true }),
      txt('BROKEN SCREEN?', m, h * (wide ? 0.16 : 0.34), w * (wide ? 0.6 : 0.84), w * (wide ? 0.07 : 0.1), { fill: R('accent'), caps: true }),
      txt('Same-day phone and laptop repair', m, h * (wide ? 0.4 : 0.5), w * (wide ? 0.6 : 0.84), w * (wide ? 0.05 : 0.07), { font: 'clean', bold: false, lh: 1.2 }),
      base({ kind: 'rect', x: m, y: h * (wide ? 0.72 : 0.78), w: w * (wide ? 0.34 : 0.7), h: h * (wide ? 0.14 : 0.08), radius: 999, fill: R('accent'), name: 'button' }),
      txt('Call or WhatsApp today', m + w * 0.03, h * (wide ? 0.75 : 0.795), w * (wide ? 0.3 : 0.64), w * (wide ? 0.026 : 0.04), { fill: R('bg'), font: 'clean' }),
    ];
  } },
];

export function startDoc(formatId: string, lookId: string): Doc {
  const f = formatOf(formatId); const look = LOOKS.find((l) => l.id === lookId) ?? LOOKS[0];
  return { w: f.w, h: f.h, formatId: f.id, palette: look.palette, bgStyle: look.bg ?? 'solid', layers: look.make(f.w, f.h), title: look.name };
}
export function blankDoc(formatId: string): Doc {
  const f = formatOf(formatId); return { w: f.w, h: f.h, formatId: f.id, palette: 'mono', bgStyle: 'solid', layers: [], title: 'My design' };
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
