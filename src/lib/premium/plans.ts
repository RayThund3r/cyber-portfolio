// src/lib/premium/plans.ts: the Premium catalogue (pure, shared by the server, the admin and the public screens).
//
// A "pass" unlocks FEATURES for a while. Plans are just named bundles of features with a price and a length, and the owner can edit them.
// Builder features are enforced on the server (the zip export, saves, the AI quota). Studio features run in the browser, so the print PDF is
// built on the server (it needs a pass) and the other studio tools check with the server first; a determined developer could bypass the
// client-only ones, which is why the print file, the part customers pay most for, is made server-side.

export type Scope = 'builder' | 'studio';
export type Feature = 'seo' | 'deploy' | 'history' | 'bigassets' | 'aiplus' | 'print' | 'social' | 'hires' | 'brandkit';

export interface FeatureDef { id: Feature; scope: Scope; name: string; blurb: string }
export const FEATURES: FeatureDef[] = [
  { id: 'seo', scope: 'builder', name: 'SEO pack', blurb: 'Search-ready export: sitemap, robots file, business schema for Google, social share tags and a checklist.' },
  { id: 'deploy', scope: 'builder', name: 'Deploy kit', blurb: 'Hosting files for Netlify, Vercel and Cloudflare, security headers, and a step-by-step custom domain guide.' },
  { id: 'history', scope: 'builder', name: 'Version history', blurb: 'Restore points: go back to any of the last 40 saved versions of your site.' },
  { id: 'bigassets', scope: 'builder', name: 'More pictures', blurb: 'Up to 200 pictures and 40 MB per site, instead of 60 pictures and 14 MB.' },
  { id: 'aiplus', scope: 'builder', name: 'AI boost', blurb: 'Four times the daily AI edits for each site.' },
  { id: 'print', scope: 'studio', name: 'Print-ready PDF', blurb: 'Real paper sizes, bleed and crop marks, trim and bleed boxes: the file a print shop asks for.' },
  { id: 'social', scope: 'studio', name: 'Social pack', blurb: 'One tap exports your design in every common social size, zipped.' },
  { id: 'hires', scope: 'studio', name: 'High-resolution export', blurb: 'Export at up to 4 times the size for big banners and sharp screens.' },
  { id: 'brandkit', scope: 'studio', name: 'Brand kits', blurb: 'Save your colours, fonts and logo, then apply them to any design in one tap.' },
];
export const FEATURE_IDS = FEATURES.map((f) => f.id);
export const isFeature = (v: unknown): v is Feature => typeof v === 'string' && (FEATURE_IDS as string[]).includes(v);
export const featureDef = (id: string) => FEATURES.find((f) => f.id === id);

export interface PlanDef { id: string; name: string; price: string; days: number; features: Feature[]; note: string }
export const BUILDER_FEATURES: Feature[] = FEATURES.filter((f) => f.scope === 'builder').map((f) => f.id);
export const STUDIO_FEATURES: Feature[] = FEATURES.filter((f) => f.scope === 'studio').map((f) => f.id);

export const DEFAULT_PLANS: PlanDef[] = [
  { id: 'studio', name: 'Studio Pro', price: 'UGX 25,000', days: 30, features: STUDIO_FEATURES, note: 'Print-ready PDFs, social pack, high-resolution export and brand kits for 30 days' },
  { id: 'builder', name: 'Builder Pro', price: 'UGX 40,000', days: 30, features: BUILDER_FEATURES, note: 'SEO pack, deploy kit, version history, more pictures and AI boost for 30 days' },
  { id: 'all', name: 'All access', price: 'UGX 55,000', days: 30, features: FEATURE_IDS, note: 'Everything in Studio Pro and Builder Pro for 30 days' },
  { id: 'year', name: 'All access, one year', price: 'UGX 450,000', days: 365, features: FEATURE_IDS, note: 'Everything, for a full year (two months free)' },
];

/* ───────── limits that follow the features ───────── */
export interface Limits { maxAssets: number; maxTotalBytes: number; history: number; aiMultiplier: number; maxScale: 2 | 4; brandKits: number }
export const FREE_LIMITS: Limits = { maxAssets: 60, maxTotalBytes: 14 * 1024 * 1024, history: 3, aiMultiplier: 1, maxScale: 2, brandKits: 0 };
export function limitsFor(features: readonly Feature[]): Limits {
  const has = (f: Feature) => features.includes(f);
  return {
    maxAssets: has('bigassets') ? 200 : FREE_LIMITS.maxAssets,
    maxTotalBytes: has('bigassets') ? 40 * 1024 * 1024 : FREE_LIMITS.maxTotalBytes,
    history: has('history') ? 40 : FREE_LIMITS.history,
    aiMultiplier: has('aiplus') ? 4 : 1,
    maxScale: has('hires') ? 4 : 2,
    brandKits: has('brandkit') ? 5 : 0,
  };
}

/* ───────── owner settings ───────── */
export interface PremiumConfig { enabled: boolean; maxDevicesPerPass: number; maxProjectsPerPass: number; plans: PlanDef[]; payInfo: string }
export const defaultConfig = (payInfo = ''): PremiumConfig => ({ enabled: true, maxDevicesPerPass: 3, maxProjectsPerPass: 3, plans: DEFAULT_PLANS.map((p) => ({ ...p, features: [...p.features] })), payInfo });

// Text from the owner or from storage: no markup, no control or invisible characters, bounded length.
const INVISIBLE = new RegExp('[\\u0000-\\u001f\\u007f\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u2069\\ufeff]', 'g');
const text = (v: unknown, max: number) => (typeof v === 'string' ? v : '').replace(/[<>]/g, ' ').replace(INVISIBLE, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const block = (v: unknown, max: number) => (typeof v === 'string' ? v : '').replace(/[<>]/g, ' ').replace(INVISIBLE, (c) => (c === '\n' ? '\n' : '')).replace(/[ \t]+\n/g, '\n').trim().slice(0, max);
const int = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function sanitizeConfig(input: unknown, payInfoFallback = ''): PremiumConfig {
  const o = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const base = defaultConfig(payInfoFallback);
  const seen = new Set<string>(); const plans: PlanDef[] = [];
  const src = Array.isArray(o.plans) ? o.plans : base.plans;
  for (const raw of src.slice(0, 8)) {
    if (!raw || typeof raw !== 'object') continue; const p = raw as Record<string, unknown>;
    const features = [...new Set(Array.isArray(p.features) ? p.features.filter(isFeature) : [])];
    if (!features.length) continue;
    let id = text(p.id, 24).toLowerCase().replace(/[^a-z0-9]/g, '') || 'plan';
    if (seen.has(id)) { let i = 2; while (seen.has(id + i)) i++; id += i; }
    seen.add(id);
    plans.push({ id, name: text(p.name, 40) || 'Plan', price: text(p.price, 30), days: int(p.days, 1, 3650, 30), features, note: text(p.note, 160) });
  }
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : base.enabled,
    maxDevicesPerPass: int(o.maxDevicesPerPass, 1, 20, base.maxDevicesPerPass),
    maxProjectsPerPass: int(o.maxProjectsPerPass, 1, 20, base.maxProjectsPerPass),
    plans: plans.length || Array.isArray(o.plans) ? plans : base.plans,
    payInfo: typeof o.payInfo === 'string' ? block(o.payInfo, 600) : payInfoFallback,
  };
}

/** PRM-XXXX-XXXX-XXXX typed any way the customer likes (lower case, spaces, missing dashes). '' when it cannot be a code. */
export function normalizeCode(v: unknown): string {
  const s = (typeof v === 'string' ? v : '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^PRM([A-Z2-9]{12})$/.exec(s);
  return m ? `PRM-${m[1].slice(0, 4)}-${m[1].slice(4, 8)}-${m[1].slice(8, 12)}` : '';
}
