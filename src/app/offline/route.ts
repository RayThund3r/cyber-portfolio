// src/app/offline/route.ts — the page the service worker shows when there is no connection. Plain HTML with the owner's current
// contact details (Admin → Settings), so a customer without signal still sees how to call or WhatsApp.
import { offlineHtml } from '@/lib/pwa/offlinePage';
import { getSiteSettings } from '@/server/store';
import { SITE } from '@/utils/chatEngine/siteConfig';

export const dynamic = 'force-dynamic';

export async function GET() {
  let b: Awaited<ReturnType<typeof getSiteSettings>>['business'] | null = null;
  try { b = (await getSiteSettings()).business; } catch { /* storage unavailable: use the built-in details */ }
  const html = offlineHtml({
    name: b?.name || 'System Portfolio',
    phone: b?.phone || '',
    whatsapp: b?.whatsapp || SITE.whatsapp,
    email: b?.email || SITE.email,
    hours: b?.hours || SITE.hours,
  });
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex' } });
}
