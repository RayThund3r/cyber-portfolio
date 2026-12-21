// src/app/search/page.tsx: search the whole site (pages, guides, prices, packages, FAQs, software) from one box. A plain GET form, so it works
// without JavaScript. Result pages are kept out of search engines (noindex) so they never compete with the real pages.
import type { Metadata } from 'next';
import SearchView from '@/components/site/SearchView';
import { getSiteContent, getSiteSettings } from '@/server/store';
import { publicProducts } from '@/server/market';
import { allGuides } from '@/lib/builtinGuides';
import { buildDocs, queryOf, search } from '@/lib/siteSearch';

export const metadata: Metadata = { title: 'Search', description: 'Search pages, guides, prices and questions on this site.', robots: { index: false, follow: true }, alternates: { canonical: '/search' } };
export const dynamic = 'force-dynamic';

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q; const q = queryOf(Array.isArray(raw) ? raw[0] : raw);
  const [content, settings] = await Promise.all([getSiteContent().catch(() => null), getSiteSettings().catch(() => null)]);
  const marketplace = !!settings?.features.marketplace;
  const products = marketplace && q ? await publicProducts().catch(() => []) : [];
  const res = q ? search(q, buildDocs({ marketplace, prices: content?.prices, packages: content?.packages, faqs: content?.faqs, guides: allGuides(content?.guides), products })) : null;
  return <SearchView q={q} res={res} />;
}
