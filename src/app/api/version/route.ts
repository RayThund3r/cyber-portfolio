// GET /api/version: the live-site stamp. `v` changes on every owner save, `b` changes on every new deployment.
// Open pages poll this (components/site/LiveUpdates.tsx) and refresh, or offer a reload, when either one moves.
import { BUILD_ID, getSiteVersionCached } from '@/server/liveVersion';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() {
  return new Response(JSON.stringify({ v: await getSiteVersionCached(), b: BUILD_ID }), { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store, max-age=0' } });
}
