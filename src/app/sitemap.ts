import type { MetadataRoute } from 'next';
import { SITE } from '@/utils/chatEngine/siteConfig';
import { getProjects, getSiteContent, getSiteSettings } from '@/server/store';
import { publicProducts } from '@/server/market';
import { allGuides } from '@/lib/builtinGuides';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const settings = await getSiteSettings().catch(() => null) ?? { features: { marketplace: false } };
  const pages = ['', '/portfolio', '/art', '/art/studio', '/services', '/remote', '/builder', '/contact', '/guides', '/games', ...(settings.features.marketplace ? ['/software'] : []), '/privacy', '/terms'].map((p) => ({
    url: `${SITE.url}${p}`, lastModified: now, changeFrequency: 'monthly' as const, priority: p === '' ? 1 : 0.7,
  }));
  const projects = (await getProjects()).map((p) => ({
    url: `${SITE.url}/portfolio/${p.id}`, lastModified: now, changeFrequency: 'yearly' as const, priority: 0.5,
  }));
  const software = settings.features.marketplace ? (await publicProducts().catch(() => [])).map((p) => ({ url: `${SITE.url}/software/${p.slug}`, lastModified: new Date(p.updatedAt), changeFrequency: 'monthly' as const, priority: 0.6 })) : [];
  const guides = allGuides((await getSiteContent().catch(() => null))?.guides).map((g) => ({ url: `${SITE.url}/guides/${g.id}`, lastModified: g.date ? new Date(g.date) : now, changeFrequency: 'monthly' as const, priority: 0.6 }));
  return [...pages, ...projects, ...guides, ...software];
}
