// src/utils/chatEngine/siteConfig.ts
//
// EDIT THIS FILE (or set the env vars in .env.local). Everything the assistant "knows" about
// you and your business lives here and in knowledgeBase.ts. The AI model is told NOT to invent
// facts, so anything you want it to state confidently (prices, hours, links) goes here.
//
// Contact details are read from NEXT_PUBLIC_* env vars so you can set them without code changes:
//   NEXT_PUBLIC_WHATSAPP="+256700000000"     (international format, digits and + only)
//   NEXT_PUBLIC_CONTACT_EMAIL="you@example.com"
//   NEXT_PUBLIC_HOURS="Mon–Sat, 8am–7pm"

export const SITE = {
  assistantName: 'Cyber Assistant',
  ownerName: 'Ray Thund3r', // used in the AI's persona and the About-the-developer block
  location: 'Ndejje, Makindye Ssabagabo, Uganda',

  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP || '+256752225156', // env var overrides
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'raytbolt@gmail.com',
  hours: process.env.NEXT_PUBLIC_HOURS || '',

  // Public site URL (used for sitemap / social previews). No trailing slash.
  url: process.env.NEXT_PUBLIC_SITE_URL || (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000'),

  // Element ids on your page that the chat can scroll to.
  projectsElementId: 'projects',
  contactElementId: 'contact',

  services: [
    'Phone and PC hardware repair (screens, batteries, charging ports, motherboard-level faults, diagnostics)',
    'Graphic and brand design (logos, posters, brand identity, UI/UX in Figma)',
    'Embroidery and fabric-print file preparation (name lists, vector artwork, DST/PES formats)',
    'Web development (Next.js, React, Tailwind CSS, Framer Motion)',
  ],
};

export const FALLBACK_SUGGESTIONS = [
  'My device is not working',
  'I need a logo',
  'Build me a website',
  'Get a quote',
  'Book a repair',
  'What pages are there?',
];

const BASE = { whatsapp: SITE.whatsapp, email: SITE.email, hours: SITE.hours, location: SITE.location };
/** Lets the owner's saved settings (Admin → SETTINGS) override the built-in/env values at runtime. Empty = back to the built-in value. */
export function applySiteOverrides(o: Partial<Pick<typeof SITE, 'whatsapp' | 'email' | 'hours' | 'location'>>) {
  for (const k of ['whatsapp', 'email', 'hours', 'location'] as const) (SITE as any)[k] = o[k] || BASE[k];
  // an owner who published only a map pin has no place name: say "the location pinned on the map" rather than a generic label or the built-in town
  if (/^Location pinned on the map$/i.test(SITE.location)) SITE.location = 'the location pinned on the map';
}

const CC: Record<string, string> = { uganda: 'UG', kenya: 'KE', tanzania: 'TZ', rwanda: 'RW', burundi: 'BI', 'south sudan': 'SS', 'dr congo': 'CD', drc: 'CD', ethiopia: 'ET', somalia: 'SO', nigeria: 'NG', ghana: 'GH', 'south africa': 'ZA', zambia: 'ZM', zimbabwe: 'ZW', malawi: 'MW', egypt: 'EG', 'united kingdom': 'UK', uk: 'UK', 'united states': 'US', usa: 'US', canada: 'CA', india: 'IN', uae: 'AE', 'united arab emirates': 'AE' };
const PINNED = /pinned on the map/i;
/** Where the business is, from what the owner set in Admin, Settings (the public version of it). `area` is the first part ("Ndejje"),
 *  `code` a short country code ("UG") when the last part is a country we know, `pinned` when only a map pin was published (no place name). */
export function sitePlace() {
  const full = String(SITE.location || '').trim();
  const pinned = !full || PINNED.test(full);
  const parts = pinned ? [] : full.split(',').map((x) => x.trim()).filter(Boolean);
  const area = parts[0] || '';
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  const code = last ? CC[last.toLowerCase()] || '' : '';
  return { full: pinned ? '' : full, area, code, pinned };
}
/** "Ndejje, UG" for terminal-style lines; "" when the owner published only a pin. */
export function siteNode(): string { const p = sitePlace(); return p.area ? (p.code ? `${p.area}, ${p.code}` : p.area) : ''; }
/** " in Ndejje, Makindye Ssabagabo, Uganda" (note the leading "in") or "" when there is no place name to say. */
export function inPlace(): string { const f = sitePlace().full; return f ? ` in ${f}` : ''; }
/** "based in X" or "" */
export function basedIn(): string { const f = sitePlace().full; return f ? `based in ${f}` : ''; }

/** Digits-only WhatsApp number (wa.me format), or '' when not configured. */
export function whatsappDigits(): string {
  return SITE.whatsapp.replace(/[^\d]/g, '');
}

export function hasWhatsApp(): boolean {
  return whatsappDigits().length >= 9;
}

/** Click-to-chat link with an optional prefilled message. Returns '' when WhatsApp isn't configured. */
export function whatsappLink(text = ''): string {
  const n = whatsappDigits();
  if (n.length < 9) return '';
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text.slice(0, 900))}` : ''}`;
}
