// src/lib/siteSettings.ts
//
// Everything about the public site that the owner can change from Admin → SETTINGS without touching code: business details,
// opening hours, social links, an maintenance mode, search-engine text and a few on/off switches.
// Isomorphic (types, defaults and the validator); the server stores it, the layout passes it to every page.
import { safeLink } from './safeText';

export interface SiteSettings {
  business: { name: string; tagline: string; phone: string; whatsapp: string; email: string; address: string; hours: string; publicLocation: string; mapQuery?: string; owner: string; languages: string };
  social: { instagram: string; facebook: string; tiktok: string; youtube: string; x: string };
  maintenance: { enabled: boolean; message: string };
  seo: { title: string; description: string };
  features: { chat: boolean; builder: boolean; smartPricing: boolean; dragDrop: boolean; visitorLocation: boolean; exactAddress: boolean; marketplace: boolean; hideAdmin: boolean };
}

export const DEFAULT_SETTINGS: SiteSettings = {
  business: { name: '', tagline: '', phone: '', whatsapp: '', email: '', address: '', hours: '', publicLocation: '', owner: '', languages: '' },
  social: { instagram: '', facebook: '', tiktok: '', youtube: '', x: '' },
  maintenance: { enabled: false, message: 'We are making some improvements and will be back shortly. Thank you for your patience.' },
  seo: { title: '', description: '' },
  features: { chat: true, builder: true, smartPricing: false, dragDrop: false, visitorLocation: true, exactAddress: false, marketplace: false, hideAdmin: false },
};

const t = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const digits = (v: unknown, max: number) => String(v ?? '').replace(/[^\d+\-()\s]/g, '').trim().slice(0, max);

/** Rebuilds settings from anything (a form, a stored file): unknown keys dropped, links must be https:// or /path, text length-limited. */
export function normalizeSettings(input: unknown): SiteSettings {
  const s = (input && typeof input === 'object' ? input : {}) as any;
  const d = DEFAULT_SETTINGS;
  // a handle like mybrand, or a full https:// link. Anything else with a scheme (javascript:, http:, data:…) is dropped, not "cleaned".
  const handle = (v: unknown) => { const x = t(v, 200); if (/^https:\/\//i.test(x)) return safeLink(x, 200); if (/:/.test(x)) return ''; return x.replace(/^@/, '').replace(/[^A-Za-z0-9._\-/]/g, '').slice(0, 60); };
  return {
    business: {
      name: t(s.business?.name, 60), tagline: t(s.business?.tagline, 120), phone: digits(s.business?.phone, 30), whatsapp: String(s.business?.whatsapp ?? '').replace(/\D/g, '').slice(0, 15),
      email: /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(s.business?.email ?? '').trim()) ? String(s.business.email).trim().slice(0, 100) : '', address: t(s.business?.address, 160), hours: t(s.business?.hours, 120), publicLocation: t(s.business?.publicLocation, 120), owner: t(s.business?.owner, 60), languages: t(s.business?.languages, 80),
    },
    social: { instagram: handle(s.social?.instagram), facebook: handle(s.social?.facebook), tiktok: handle(s.social?.tiktok), youtube: handle(s.social?.youtube), x: handle(s.social?.x) },
    maintenance: { enabled: !!s.maintenance?.enabled, message: t(s.maintenance?.message, 400) || d.maintenance.message },
    seo: { title: t(s.seo?.title, 70), description: t(s.seo?.description, 170) },
    features: { chat: s.features?.chat !== false, builder: s.features?.builder !== false, smartPricing: s.features?.smartPricing === true, dragDrop: s.features?.dragDrop === true, visitorLocation: s.features?.visitorLocation !== false, exactAddress: s.features?.exactAddress === true, marketplace: s.features?.marketplace === true, hideAdmin: s.features?.hideAdmin === true },
  };
}

/** What the PUBLIC may see of an address. Unless the owner opts in to the exact address, street / road / plot / house parts are dropped
 *  and only the area stays ("Plot 5, Kigo Rd, Ndejje, Kampala" becomes "Ndejje, Kampala"). */
export function publicPlace(address: string, exact = false): string {
  const a = String(address || '').trim();
  if (!a || exact) return a;
  const keep = a.split(/[,;\n]/).map((x) => x.trim()).filter((x) => x && !/\d/.test(x) && !/\b(plot|street|st|road|rd|avenue|ave|lane|ln|drive|close|crescent|house|building|bldg|apartment|apt|flat|block|floor|opposite|opp|near|behind|beside|next to|junction|stage|arcade|mall|plaza|towers?|estate|trading centre)\b\.?/i.test(x));
  return keep.slice(-3).join(', ') || 'Kampala, Uganda';
}

const COORDS = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
/** The pin the owner chose to show instead of the real address: "Ndejje, Kampala", "0.2631, 32.5700" or "Our workshop | 0.2631, 32.5700". */
export function parsePin(raw: string): { label: string; query: string } | null {
  const v = String(raw || '').trim();
  if (!v) return null;
  const [a, b] = v.includes('|') ? v.split('|', 2).map((x) => x.trim()) : [v, ''];
  const coords = [a, b].find((x) => x && COORDS.test(x));
  const text = [a, b].find((x) => x && !COORDS.test(x)) || '';
  return { label: text || 'Location pinned on the map', query: coords ? coords.replace(/\s+/g, '') : text };
}
export const isCoords = (q: string) => COORDS.test(q);

/** The copy of the settings that may leave the server. The visitor's browser (and view-source) must never receive the real address:
 *  it gets the pin the owner chose, or just the area. `exactAddress: true` on the copy only means "already final, show as is". */
export function publicSettings(s: SiteSettings): SiteSettings {
  const pin = parsePin(s.business.publicLocation);
  const address = pin ? pin.label : publicPlace(s.business.address, s.features.exactAddress);
  return { ...s, business: { ...s.business, address, publicLocation: '', mapQuery: pin ? pin.query : '' }, features: { ...s.features, exactAddress: true } };
}
