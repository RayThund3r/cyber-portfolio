// src/lib/premium/seo.ts: the Premium "SEO pack" for an exported site (pure).
//   sitemap.xml, robots.txt and SEO-CHECKLIST.md as extra files, plus a <head> block (canonical link, share tags, LocalBusiness data for Google)
//   that is injected into index.html. Nothing here talks to the network.
import type { SiteConfig } from '@/lib/builder/schema';

export const DOMAIN_PLACEHOLDER = 'https://YOUR-DOMAIN.com';

/** "WWW.Example.com/path?x" -> "https://www.example.com". Returns '' for anything that is not a plain domain (schemes other than http(s), ports, IPs, spaces, localhost). */
export function cleanDomain(v: unknown): string {
  if (typeof v !== 'string') return '';
  let s = v.trim().toLowerCase();
  if (!s || s.length > 300) return '';
  s = s.replace(/^https?:\/\//, '');
  s = s.split(/[/?#]/)[0];
  if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(s)) return '';
  return 'https://' + s;
}

const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const oneLine = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').split(LS).join(' ').split(PS).join(' ').replace(/\s+/g, ' ').trim().slice(0, max);
/** JSON for a <script type="application/ld+json"> block: cannot close the script tag, and has no line separators. */
const jsonLd = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029');

export interface Facts { name: string; description: string; phone: string; email: string; address: string; hours: string; lang: string }
/** The business facts, from a classic site's contact section or from a Pro site's business details. */
export function factsOf(cfg: SiteConfig): Facts {
  const meta = cfg?.meta ?? ({} as SiteConfig['meta']);
  const contact = (cfg?.sections ?? []).find((s) => s?.type === 'contact')?.data ?? {};
  const biz = (cfg?.kind === 'pro' && (cfg.pro as Record<string, any> | undefined)?.business) || {};
  const phone = biz.phone || contact.phone || '';
  return {
    name: oneLine(biz.name || cfg?.brand?.name || meta.title, 80),
    description: oneLine(meta.description || biz.tag || biz.about, 300),
    phone: oneLine(phone || (biz.wa ? '+' + String(biz.wa).replace(/\D/g, '') : '') || (contact.whatsapp ? '+' + String(contact.whatsapp).replace(/\D/g, '') : ''), 40),
    email: oneLine(biz.email || contact.email, 100),
    address: oneLine(biz.addr || contact.address, 200),
    hours: oneLine(biz.hours, 120),
    lang: /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(meta.lang || '') ? meta.lang : 'en',
  };
}

export interface SeoPack { files: Array<{ name: string; text: string }>; head: string; checklist: string; domain: string; placeholder: boolean }
const START = '<!-- seo:start -->', END = '<!-- seo:end -->';

export function buildSeoPack(cfg: SiteConfig, domainIn?: unknown): SeoPack {
  const clean = cleanDomain(domainIn); const domain = clean || DOMAIN_PLACEHOLDER; const placeholder = !clean;
  const f = factsOf(cfg); const url = domain + '/';
  const title = oneLine(cfg?.meta?.title || f.name, 120) || f.name;
  const ld: Record<string, unknown> = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: f.name, url };
  if (f.description) ld.description = f.description;
  if (f.phone) ld.telephone = f.phone;
  if (f.email) ld.email = f.email;
  if (f.address) ld.address = { '@type': 'PostalAddress', streetAddress: f.address };
  if (f.hours) ld.openingHours = f.hours;
  const head = [START,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="website">`, `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:site_name" content="${esc(f.name)}">`, `<meta property="og:title" content="${esc(title)}">`,
    ...(f.description ? [`<meta property="og:description" content="${esc(f.description)}">`] : []),
    `<meta name="twitter:card" content="summary">`, `<meta name="twitter:title" content="${esc(title)}">`,
    ...(f.description ? [`<meta name="twitter:description" content="${esc(f.description)}">`] : []),
    `<script type="application/ld+json">${jsonLd(ld)}</script>`, END].join('\n');
  const day = new Date().toISOString().slice(0, 10);
  const checklist = [
    `# SEO checklist for ${f.name || 'your website'}`, '',
    placeholder ? `**Before anything else:** your files use \`${DOMAIN_PLACEHOLDER}\` because no website address was entered. Replace it with your real address in \`sitemap.xml\`, \`robots.txt\` and \`index.html\` (search for YOUR-DOMAIN), or download the site again after typing your address.` : `Your address in these files is ${domain}.`, '',
    '1. Put the site live, then open it on your phone and check that everything loads.',
    '2. Add the site to Google Search Console (search.google.com/search-console), choose "URL prefix", paste your address and verify it.',
    '3. In Search Console open Sitemaps and submit `sitemap.xml`.',
    '4. Create or claim your Google Business Profile (business.google.com) with the same name, phone number and address as on your site.',
    '5. Make sure the title and description of the page say what you do and where, in plain words.',
    '6. Give every picture a short description (alt text) and keep pictures small so the page loads fast on mobile data.',
    '7. Ask happy customers for a Google review and put your website address in your social media profiles.', '',
    'Search results take days or weeks to change. Keep the site up to date and check Search Console once a month.', ''].join('\n');
  return {
    files: [
      { name: 'sitemap.xml', text: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${esc(url)}</loc><lastmod>${day}</lastmod></url>\n</urlset>\n` },
      { name: 'robots.txt', text: `User-agent: *\nAllow: /\n\nSitemap: ${domain}/sitemap.xml\n` },
      { name: 'SEO-CHECKLIST.md', text: checklist },
    ], head, checklist, domain, placeholder,
  };
}

/** Puts the head block before </head>. Running it again replaces the old block, so it never doubles. A page with no </head> is returned untouched. */
export function injectHead(html: string, head: string): string {
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a !== -1 && b > a) return html.slice(0, a) + head + html.slice(b + END.length);
  const i = html.search(/<\/head>/i);
  return i === -1 ? html : html.slice(0, i) + head + '\n' + html.slice(i);
}
