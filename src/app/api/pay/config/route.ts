import { NextResponse } from 'next/server';
import { getPayConfig } from '@/server/payConfig';
import { clientIp, rateLimit } from '@/server/util';

export const runtime = 'nodejs';

/** Public: the network charges and dial-code shortcuts the pay card needs. Nothing private (no numbers, names or secrets). */
export async function GET(req: Request) {
  if (rateLimit(`payconfig:${clientIp(req)}`, 60, 10 * 60_000)) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  const config = await getPayConfig().catch(() => null);
  return NextResponse.json({ config }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } });
}
