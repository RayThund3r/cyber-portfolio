// src/app/admin/manifest.webmanifest/route.ts: lets the owner install the admin panel as its own app (separate from the public site).
import { adminManifest } from '@/lib/pwa/adminSw';

export const dynamic = 'force-static';

export async function GET() {
  return new Response(JSON.stringify(adminManifest()), { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
