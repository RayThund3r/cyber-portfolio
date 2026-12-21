// Link-preview image for one guide: its own title and summary instead of the site-wide card. Falls back to a plain "Guide" card if the slug is unknown.
import { ImageResponse } from 'next/og';
import { getSiteContent, getSiteSettings } from '@/server/store';
import { findGuide } from '@/lib/builtinGuides';
import { guideCard } from '@/lib/ogCard';

export const alt = 'Guide';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const dynamic = 'force-dynamic';

export default async function GuideOg({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const [content, settings] = await Promise.all([getSiteContent().catch(() => null), getSiteSettings().catch(() => null)]);
  const g = findGuide(content?.guides, slug);
  const card = guideCard(g, (settings?.business.name || '').trim());
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#09090b', color: '#f4f4f5', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', fontSize: 26, color: '#22d3ee', letterSpacing: 4 }}>{card.kicker}</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: card.titleSize, fontWeight: 800, lineHeight: 1.1 }}>{card.title}</div>
          {card.summary ? <div style={{ display: 'flex', fontSize: 30, color: '#a1a1aa', marginTop: 28, lineHeight: 1.35 }}>{card.summary}</div> : null}
        </div>
        <div style={{ display: 'flex', height: 6, width: 160, background: '#22d3ee' }} />
      </div>
    ),
    size
  );
}
