// src/app/sw.js/route.ts — serves the service worker at /sw.js (it must live at the site root to cover every page).
import { swSource } from '@/lib/pwa/swSource';
import { BUILD_ID } from '@/server/liveVersion';

export const dynamic = 'force-static';

export async function GET() {
  return new Response(swSource(BUILD_ID || 'dev'), {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      // The browser must always check for a new worker; a stale one would keep an old offline page.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Service-Worker-Allowed': '/',
    },
  });
}
