// src/app/api/csp-report/route.ts — where browsers send Content-Security-Policy violation reports. Always answers 204 (no information for a prober).
import { recordCsp } from '@/server/cspReport';
import { clientIp } from '@/server/util';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  try { await recordCsp(req, clientIp(req)); } catch { /* reporting must never fail a page */ }
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
