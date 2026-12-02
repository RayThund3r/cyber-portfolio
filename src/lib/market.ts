// src/lib/market.ts — the software marketplace: types, cleaning and the small rules (pure, no I/O, easy to test).
// Products are described by the owner; buyers pay by mobile money (same flow as repair deposits) and get a private download link.

export type ProductStatus = 'draft' | 'soon' | 'live';
export type OrderStatus = 'pending' | 'paid' | 'rejected';
export const CATEGORIES = ['Tool', 'App', 'Game', 'Template', 'Script', 'Other'] as const;
export const PLATFORMS = ['Windows', 'Android', 'macOS', 'Linux', 'Web', 'iOS'] as const;

export interface Release { v: string; date: string; notes: string }
export interface Product {
  id: string; slug: string; name: string; tagline: string; description: string; category: string;
  priceUGX: number; status: ProductStatus; featured: boolean; version: string; platforms: string[]; size: string; requirements: string;
  features: string[]; releases: Release[]; downloadUrl: string; demoUrl: string; maxDownloads: number; linkDays: number;
  createdAt: string; updatedAt: string; notifiedAt: string;
}
export interface Order {
  id: string; productId: string; productName: string; name: string; email: string; phone: string; amountUGX: number;
  network: 'MTN' | 'AIRTEL' | 'OTHER' | ''; txId: string; status: OrderStatus; token: string; licenseKey: string;
  downloads: number; createdAt: string; paidAt: string; expiresAt: string; note: string; auto: boolean;
}
export interface WaitEntry { email: string; productId: string; at: string; notified: string }

const t = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
const nl = (v: unknown, max: number) => String(v ?? '').replace(/\r/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, '').trim().slice(0, max);
const int = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
/** Only https links are accepted, so a download button can never run script or point at a local file. */
export function httpsUrl(v: unknown): string { const s = String(v ?? '').trim().slice(0, 600); try { const u = new URL(s); return u.protocol === 'https:' ? u.toString() : ''; } catch { return ''; } }

export function normalizeProduct(raw: unknown, prev?: Partial<Product>): Product {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>; const now = new Date().toISOString();
  const name = t(r.name, 80) || 'Untitled software';
  const rel: Release[] = (Array.isArray(r.releases) ? r.releases : []).slice(0, 30).map((x: any) => ({ v: t(x?.v, 20), date: t(x?.date, 10), notes: nl(x?.notes, 600) })).filter((x: Release) => x.v);
  return {
    id: /^PRD-[A-Z0-9]{6}$/.test(String(r.id)) ? String(r.id) : prev?.id || '', slug: slugify(t(r.slug, 60) || name) || 'software',
    name, tagline: t(r.tagline, 140), description: nl(r.description, 6000), category: (CATEGORIES as readonly string[]).includes(r.category) ? r.category : 'Tool',
    priceUGX: int(r.priceUGX, 0, 50_000_000, 0), status: r.status === 'live' || r.status === 'soon' ? r.status : 'draft', featured: !!r.featured,
    version: t(r.version, 20), platforms: (Array.isArray(r.platforms) ? r.platforms : []).map((p: unknown) => t(p, 20)).filter((p: string) => (PLATFORMS as readonly string[]).includes(p)).slice(0, 6),
    size: t(r.size, 20), requirements: t(r.requirements, 200), features: (Array.isArray(r.features) ? r.features : []).map((f: unknown) => t(f, 120)).filter(Boolean).slice(0, 12),
    releases: rel, downloadUrl: httpsUrl(r.downloadUrl), demoUrl: httpsUrl(r.demoUrl), maxDownloads: int(r.maxDownloads, 1, 50, 5), linkDays: int(r.linkDays, 1, 365, 30),
    createdAt: prev?.createdAt || t(r.createdAt, 30) || now, updatedAt: now, notifiedAt: prev?.notifiedAt || '',
  };
}

/** What anyone may see. The private download link never leaves the server. */
export function publicProduct(p: Product) { const { downloadUrl, notifiedAt, ...rest } = p; return { ...rest, hasFile: !!downloadUrl }; }
export type PublicProduct = ReturnType<typeof publicProduct>;

export const isFree = (p: Pick<Product, 'priceUGX'>) => p.priceUGX === 0;
export const visible = (p: Product) => p.status !== 'draft';
export const buyable = (p: Product) => p.status === 'live' && !!p.downloadUrl;

export function licenseKey(bytes: Uint8Array): string {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < 16; i++) s += A[bytes[i] % A.length];
  return s.replace(/(.{4})/g, '$1-').replace(/-$/, '');
}
export function downloadState(o: Pick<Order, 'status' | 'downloads' | 'expiresAt'>, p: Pick<Product, 'maxDownloads'>, now = Date.now()): 'ok' | 'unpaid' | 'expired' | 'used-up' {
  if (o.status !== 'paid') return 'unpaid';
  if (o.expiresAt && Date.parse(o.expiresAt) < now) return 'expired';
  if (o.downloads >= p.maxDownloads) return 'used-up';
  return 'ok';
}
export const fmtUGX = (n: number) => (n === 0 ? 'Free' : 'UGX ' + n.toLocaleString('en-US'));
