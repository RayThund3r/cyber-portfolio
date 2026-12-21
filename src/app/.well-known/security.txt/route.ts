import { getSiteSettings } from '@/server/store';
import { SITE } from '@/utils/chatEngine/siteConfig';
import { legalCtx } from '@/lib/legalCtx';
import { securityTxt } from '@/lib/securityTxt';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = legalCtx(await getSiteSettings().catch(() => null), process.env.NEXT_PUBLIC_CONTACT_EMAIL || SITE.email);
  return new Response(securityTxt({ siteUrl: SITE.url, email: ctx.email }), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
