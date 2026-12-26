// src/lib/builder/tryBrand.ts: "Try your brand". A visitor previewing a Pro design types their business name and picks a colour, fonts and
// corners, and the preview redraws at once, so they see THEIR shop before paying. The same choices are carried into the site they start or buy.
// Everything is validated here (the server uses the same function), so a crafted request can change only these five things, in these ways.
import type { SiteConfig } from './schema';
import { FONT_PAIRS } from './schema';

export interface Brand { name?: string; accent?: string; accent2?: string; fontPair?: string; radius?: string; layout?: string }

/** Curated pairs (main + second colour) that already look good together on a light page. */
export const BRAND_SWATCHES: { id: string; label: string; accent: string; accent2: string }[] = [
  { id: 'cobalt', label: 'Cobalt', accent: '#2563eb', accent2: '#0ea5e9' },
  { id: 'emerald', label: 'Emerald', accent: '#059669', accent2: '#84cc16' },
  { id: 'rose', label: 'Rose', accent: '#be185d', accent2: '#f59e0b' },
  { id: 'violet', label: 'Violet', accent: '#7c3aed', accent2: '#ec4899' },
  { id: 'amber', label: 'Amber', accent: '#d97706', accent2: '#0f766e' },
  { id: 'crimson', label: 'Crimson', accent: '#dc2626', accent2: '#171717' },
  { id: 'teal', label: 'Teal', accent: '#0d9488', accent2: '#f97316' },
  { id: 'indigo', label: 'Indigo', accent: '#4338ca', accent2: '#06b6d4' },
  { id: 'forest', label: 'Forest', accent: '#166534', accent2: '#ca8a04' },
  { id: 'slate', label: 'Slate', accent: '#334155', accent2: '#e11d48' },
];
export const BRAND_RADII = [{ id: 'sharp', label: 'Square' }, { id: 'soft', label: 'Soft' }, { id: 'round', label: 'Round' }];
export const BRAND_LAYOUTS = [{ id: 'classic', label: 'Classic' }, { id: 'split', label: 'Split' }, { id: 'editorial', label: 'Editorial' }, { id: 'center', label: 'Centred' }];
const HEX = /^#[0-9a-fA-F]{6}$/;
const FONT_IDS = FONT_PAIRS.map((f) => f.id);

/** Keeps only valid choices; anything else is dropped (never guessed). */
export function cleanBrand(raw: unknown): Brand {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>; const out: Brand = {};
  const name = String(r.name ?? '').replace(/[\u0000-\u001f\u007f<>"'`\\&]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (name) out.name = name;
  if (typeof r.accent === 'string' && HEX.test(r.accent)) out.accent = r.accent.toLowerCase();
  if (typeof r.accent2 === 'string' && HEX.test(r.accent2)) out.accent2 = r.accent2.toLowerCase();
  if (typeof r.fontPair === 'string' && FONT_IDS.includes(r.fontPair)) out.fontPair = r.fontPair;
  if (typeof r.radius === 'string' && BRAND_RADII.some((x) => x.id === r.radius)) out.radius = r.radius;
  if (typeof r.layout === 'string' && BRAND_LAYOUTS.some((x) => x.id === r.layout)) out.layout = r.layout;
  return out;
}
export const isDefaultBrand = (b: Brand) => !Object.keys(cleanBrand(b)).length;

const initials = (s: string) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** A copy of a Pro design with the visitor's brand applied. Classic designs and an empty brand come back untouched. */
export function applyBrand(config: SiteConfig, brandIn: unknown): SiteConfig {
  const b = cleanBrand(brandIn);
  if (config.kind !== 'pro' || !config.pro || !Object.keys(b).length) return config;
  const c: SiteConfig = JSON.parse(JSON.stringify(config)); const p = c.pro!; const old = p.business.name;
  if (b.name) {
    p.business.name = b.name; p.business.mono = initials(b.name) || p.business.mono; c.brand = { ...(c.brand || {}), name: b.name } as SiteConfig['brand'];
    if (old && p.seo?.title) p.seo.title = p.seo.title.split(old).join(b.name).slice(0, 70);
  }
  if (b.accent) p.look.accent = b.accent;
  if (b.accent2) p.look.accent2 = b.accent2;
  if (b.fontPair) p.look.fontPair = b.fontPair;
  if (b.radius) p.look.radius = b.radius;
  if (b.layout) p.look.layout = b.layout;
  return c;
}
