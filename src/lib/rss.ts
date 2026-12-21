// src/lib/rss.ts: an RSS 2.0 feed of the published guides (/guides/feed.xml). Pure: escapes everything, caps the item count, never throws.
export interface FeedItem { id: string; title: string; summary: string; date: string }
const esc = (s: string) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const rfc822 = (iso: string): string => { const d = /^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(iso.slice(0, 10) + 'T08:00:00Z') : null; return d && !Number.isNaN(d.getTime()) ? d.toUTCString() : ''; };

export function guidesFeed(opts: { siteUrl: string; title: string; description: string; items: FeedItem[]; now?: Date }): string {
  const base = opts.siteUrl.replace(/\/+$/, '');
  const items = opts.items.slice(0, 40).map((g) => {
    const link = `${base}/guides/${encodeURIComponent(g.id)}`; const pub = rfc822(g.date);
    return `    <item>\n      <title>${esc(g.title)}</title>\n      <link>${esc(link)}</link>\n      <guid isPermaLink="true">${esc(link)}</guid>\n${pub ? `      <pubDate>${pub}</pubDate>\n` : ''}      <description>${esc(g.summary)}</description>\n    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>${esc(opts.title)}</title>\n    <link>${esc(base + '/guides')}</link>\n    <description>${esc(opts.description)}</description>\n    <language>en</language>\n    <lastBuildDate>${(opts.now ?? new Date()).toUTCString()}</lastBuildDate>\n    <atom:link href="${esc(base + '/guides/feed.xml')}" rel="self" type="application/rss+xml" />\n${items.join('\n')}\n  </channel>\n</rss>\n`;
}
