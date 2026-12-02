// src/app/api/market/dl/route.ts — the private download link. Counts the download, then sends the buyer to the file.
import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/server/util';
import { getSiteSettings } from '@/server/store';
import { useDownload } from '@/server/market';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const page = (msg: string, status: number) => new NextResponse(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Download</title><body style="font-family:system-ui,sans-serif;background:#09090b;color:#e4e4e7;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px"><div style="max-width:420px"><h1 style="font-size:20px">Download unavailable</h1><p style="color:#a1a1aa;line-height:1.6">${msg.replace(/[<>&]/g, '')}</p><p><a style="color:#22d3ee" href="/software">Back to software</a></p></div>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

export async function GET(req: Request) {
  if (!(await getSiteSettings()).features.marketplace) return page('This page is not available.', 404);
  if (rateLimit(`dl:${clientIp(req)}`, 20, 10 * 60_000)) return page('Too many attempts. Try again in a few minutes.', 429);
  const r = await useDownload(new URL(req.url).searchParams.get('t') || '');
  if (!r.url) return page(r.reason || 'This link is not valid.', 403);
  return NextResponse.redirect(r.url, { status: 302, headers: { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}
