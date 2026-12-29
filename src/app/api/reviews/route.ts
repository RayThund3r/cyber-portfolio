// src/app/api/reviews/route.ts — a customer leaves a review for a finished request (proved with the reference and their phone or email).
import { NextResponse } from 'next/server';
import { guessBlocked, guessNoted, overLimit } from '@/server/guard';
import { clean, clientIp, rateLimit, readJsonLimited, sameOrigin } from '@/server/util';
import { submitReview } from '@/server/reviews';
import { judgeMessage } from '@/lib/spamFilter';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Request blocked.' }, { status: 403 });
  if (await overLimit(`review:${clientIp(req)}`, 6, 30 * 60_000)) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  const parsed = await readJsonLimited(req, 4096);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const b: any = parsed.body;
  if (clean(b?.website, 50)) return NextResponse.json({ ok: true, status: 'pending' });
  const id = clean(b?.ticket, 20).toUpperCase();
  if (await guessBlocked(`guess:${id}`, 10, 60 * 60_000)) return NextResponse.json({ error: 'Too many attempts for this reference.' }, { status: 429 });
  const text = clean(b?.text, 500);
  if (judgeMessage({ name: '', email: '', phone: '', details: text }).level === 'block') return NextResponse.json({ error: 'That message could not be accepted.' }, { status: 400 });
  const r = await submitReview(id, clean(b?.contact, 254), Number(b?.rating), text);
  if (!r.ok) { if (/match/.test(r.error || '')) await guessNoted(`guess:${id}`, 10, 60 * 60_000); return NextResponse.json({ error: r.error }, { status: 400 }); }
  return NextResponse.json({ ok: true, status: r.status });
}
