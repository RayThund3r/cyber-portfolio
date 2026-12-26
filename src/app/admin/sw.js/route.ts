// src/app/admin/sw.js/route.ts: the admin app's service worker, scoped to /admin only (the public site keeps its own at /sw.js).
import { adminSwSource } from '@/lib/pwa/adminSw';
import { BUILD_ID } from '@/server/liveVersion';

export const dynamic = 'force-static';

export async function GET() {
  return new Response(adminSwSource(BUILD_ID || 'dev'), {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Service-Worker-Allowed': '/admin' },
  });
}
