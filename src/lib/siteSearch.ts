// src/lib/siteSearch.ts: the search behind /search. Pure (no storage, no React) so it can be tested: builds one list of searchable entries from the
// public pages, guides, price list, packages, FAQs and software, then ranks them. Every word of the query must match somewhere (a close spelling
// of a title word counts), and when nothing matches every word it falls back to "any word" and says so.
import type { PriceItem, FaqItem, Package } from './siteContent';

export type SearchKind = 'page' | 'guide' | 'price' | 'package' | 'faq' | 'software';
export interface SearchDoc { kind: SearchKind; title: string; text: string; href: string; hint?: string }
export interface SearchHit extends SearchDoc { score: number }
export interface SearchResult { query: string; hits: SearchHit[]; partial: boolean }

const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'for', 'in', 'on', 'at', 'is', 'are', 'my', 'me', 'i', 'do', 'you', 'your', 'how', 'can', 'what', 'with', 'it', 'be']);
const clean = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\u0000-\u001f]/g, ' ').replace(/[^a-z0-9\s'-]/g, ' ').replace(/\s+/g, ' ').trim();
export const queryOf = (raw: unknown): string => String(raw ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

/** Lower-case words of the query without filler words, at most 8, each at least 2 characters (a lone digit is kept: "3d"). */
export function tokens(q: string): string[] {
  const all = clean(q).split(' ').map((w) => w.replace(/^['-]+|['-]+$/g, '')).filter(Boolean);
  const keep = all.filter((w) => !STOP.has(w) && (w.length >= 2 || /\d/.test(w)));
  return [...new Set(keep.length ? keep : all.filter((w) => w.length >= 2))].slice(0, 8);
}

/** One simple suffix strip so "repairs" finds "repair" and "websites" finds "website". */
const stem = (w: string) => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** Edit distance of at most 1 (one letter changed, added, removed or two swapped); cheap enough for title words. */
function near(a: string, b: string): boolean {
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) { if (a.slice(i + 1) === b.slice(i + 1)) return true; return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}

function scoreDoc(d: SearchDoc, toks: string[], needAll: boolean): number {
  const title = clean(d.title), body = clean(d.text + ' ' + (d.hint || ''));
  const tWords = title.split(' ').map(stem), bWords = new Set(body.split(' ').map(stem));
  let total = 0, matched = 0;
  for (const raw of toks) {
    const t = stem(raw); let s = 0;
    if (tWords.includes(t)) s = 8; else if (tWords.some((w) => w.startsWith(t) && t.length >= 3)) s = 6; else if (title.includes(raw)) s = 4;
    else if (tWords.some((w) => near(w, t))) s = 3;
    else if (bWords.has(t)) s = 2; else if ([...bWords].some((w) => w.startsWith(t) && t.length >= 3)) s = 1.5; else if (body.includes(raw)) s = 1;
    if (s) matched++; total += s;
  }
  if (needAll && matched < toks.length) return 0;
  if (!matched) return 0;
  if (title.includes(toks.join(' '))) total += 6; // the whole phrase in the title
  if (d.kind === 'page') total += 0.5;           // a tie goes to the page itself
  return total;
}

export function search(raw: unknown, docs: SearchDoc[], limit = 20): SearchResult {
  const query = queryOf(raw), toks = tokens(query);
  if (!toks.length) return { query, hits: [], partial: false };
  const run = (needAll: boolean) => docs.map((d) => ({ ...d, score: scoreDoc(d, toks, needAll) })).filter((h) => h.score > 0).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  let hits = run(true), partial = false;
  if (!hits.length && toks.length > 1) { hits = run(false); partial = hits.length > 0; }
  const seen = new Set<string>(); const out: SearchHit[] = [];
  for (const h of hits) { const k = h.kind + '|' + h.href + '|' + h.title; if (!seen.has(k)) { seen.add(k); out.push(h); } if (out.length >= limit) break; }
  return { query, hits: out, partial };
}

/** The pages themselves, in plain words people actually type. The software page is listed only when the shop is on. */
export function pageDocs(marketplace: boolean): SearchDoc[] {
  const P = (title: string, href: string, text: string): SearchDoc => ({ kind: 'page', title, href, text });
  return [
    P('Home', '/', 'start page overview hardware repair design websites'),
    P('Services and prices', '/services', 'phone repair laptop repair screen replacement battery water damage software fix virus graphic design logo poster website price list packages quote cost how much'),
    P('Remote support', '/remote', 'fix my computer from home remote help screen sharing virus removal slow computer setup teamviewer anydesk'),
    P('Track a repair', '/track', 'track my repair status ticket request code reference progress collect pickup ready'),
    P('Contact and booking', '/contact', 'book appointment visit whatsapp call phone email message location address directions opening hours map'),
    P('Guides', '/guides', 'help articles how to tips phone computer safety scam wet phone slow phone battery'),
    P('Portfolio', '/portfolio', 'projects work examples case studies past work'),
    P('Art gallery', '/art', 'artwork graphic design logos posters flyers brand identity gallery commission start a project'),
    P('Design studio', '/art/studio', 'make a poster flyer business card design tool editor templates print'),
    P('Website builder', '/builder', 'make a website build a site online shop booking site templates domain hosting premium'),
    P('Games', '/games', 'play arcade brain games puzzle chess snake'),
    ...(marketplace ? [P('Software', '/software', 'programs apps tools download buy software marketplace')] : []),
    P('Privacy notice', '/privacy', 'privacy data cookies what we keep personal information delete my data'),
    P('Terms and policies', '/terms', 'terms conditions warranty refund cancellation policy payment backup'),
  ];
}

const money = (n: number) => `UGX ${Math.round(n).toLocaleString('en-US')}`;
export function buildDocs(src: {
  marketplace: boolean;
  prices?: PriceItem[]; packages?: Package[]; faqs?: FaqItem[];
  guides?: Array<{ id: string; title: string; summary: string; category?: string }>;
  products?: Array<{ slug: string; name: string; tagline: string; category: string }>;
}): SearchDoc[] {
  const docs = pageDocs(src.marketplace);
  for (const p of src.prices ?? []) if (p.shown && p.name) docs.push({ kind: 'price', title: p.name, href: '/services#prices-heading', text: `${p.group} ${p.note}`, hint: p.to > p.from ? `${money(p.from)} to ${money(p.to)}` : p.from ? `from ${money(p.from)}` : '' });
  for (const p of src.packages ?? []) if (p.shown && p.name) docs.push({ kind: 'package', title: p.name, href: p.kind === 'remote' ? '/remote' : '/services#packages-heading', text: `${p.blurb} ${(p.includes || []).join(' ')} ${p.turnaround}`, hint: p.from ? `from ${money(p.from)}` : '' });
  for (const f of src.faqs ?? []) if (f.shown && f.q) docs.push({ kind: 'faq', title: f.q, href: '/services#faq-heading', text: f.a });
  for (const g of src.guides ?? []) docs.push({ kind: 'guide', title: g.title, href: `/guides/${g.id}`, text: g.summary, hint: g.category });
  if (src.marketplace) for (const p of src.products ?? []) docs.push({ kind: 'software', title: p.name, href: `/software/${p.slug}`, text: p.tagline, hint: p.category });
  return docs;
}

export const KIND_LABEL: Record<SearchKind, string> = { page: 'Page', guide: 'Guide', price: 'Price', package: 'Package', faq: 'Question', software: 'Software' };
export const SUGGESTIONS = ['screen repair', 'website', 'track my repair', 'warranty', 'logo design', 'remote support'];
