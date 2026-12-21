// src/lib/legalCtx.ts: builds the LegalCtx (owner name, public email, public place, shop on/off) from the saved settings. Pure so it can be tested;
// the pages pass in what getSiteSettings() returned. Only the PUBLIC place is ever used (a pin or the area), never the real address.
import { publicSettings, type SiteSettings } from '@/lib/siteSettings';
import type { LegalCtx } from '@/lib/legal';

export function legalCtx(settings: SiteSettings | null | undefined, builtInEmail: string): LegalCtx {
  if (!settings) return { name: '', email: builtInEmail, place: '', marketplace: false };
  const pub = publicSettings(settings);
  const email = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(settings.business.email || '') ? settings.business.email : builtInEmail;
  return { name: (settings.business.name || '').trim(), email, place: (pub.business.address || '').trim(), marketplace: !!settings.features.marketplace };
}
