// src/app/api/cron/automation/route.ts: called once a day by Vercel Cron (see vercel.json). Idempotent and throttled, so a stray call is harmless.
import { NextResponse } from 'next/server';
import { runAutomation } from '@/server/automation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET || '';
  const auth = req.headers.get('authorization') || '';
  // With CRON_SECRET set, only Vercel Cron (which sends it) may call this. Without it, only requests that look like Vercel Cron get through
  // (the header can be forged, but the run is idempotent and throttled, so a forged call changes nothing).
  const fromVercel = /^vercel-cron\//i.test(req.headers.get('user-agent') || '');
  if (secret ? auth !== `Bearer ${secret}` : !fromVercel) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 });
  try { return NextResponse.json(await runAutomation(), { headers: { 'Cache-Control': 'no-store' } }); }
  catch (e) { console.error('[cron] automation failed', e); return NextResponse.json({ error: 'Failed.' }, { status: 500 }); }
}
