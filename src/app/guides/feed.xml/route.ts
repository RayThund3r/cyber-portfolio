import { getSiteContent, getSiteSettings } from '@/server/store';
import { SITE } from '@/utils/chatEngine/siteConfig';
import { allGuides } from '@/lib/builtinGuides';
import { guidesFeed } from '@/lib/rss';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [content, settings] = await Promise.all([getSiteContent().catch(() => null), getSiteSettings().catch(() => null)]);
  const name = (settings?.business.name || '').trim();
  const items = allGuides(content?.guides).sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((g) => ({ id: g.id, title: g.title, summary: g.summary, date: g.date }));
  const xml = guidesFeed({ siteUrl: SITE.url, title: name ? `${name}: guides` : 'Guides', description: 'Practical phone, computer, website and design guides.', items });
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=900' } });
}
