// src/app/api/market/route.ts — public side of the software marketplace: list, order, pay, waitlist, order status.
// Nothing here works while the owner has the marketplace switched off.
import { NextResponse } from 'next/server';
import { clean, clientIp, EMAIL_RE, PHONE_RE, rateLimit, readJsonLimited, sameOrigin } from '@/server/util';
import { getSiteSettings } from '@/server/store';
import { getPayDetails } from '@/server/payDetails';
import { getAutomation } from '@/server/automation';
import { guessBlocked, guessNoted, overLimit } from '@/server/guard';
import { alertOwnerPayment, createOrder, deliverEmail, findOrder, joinWaitlist, listProducts, ownsOrder, publicProducts, submitPayment } from '@/server/market';
import { buyable, publicProduct, visible, type Order } from '@/lib/market';
import { judgeMessage } from '@/lib/spamFilter';
import { fakeLookingTx, txUsedElsewhere } from '@/server/payguard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const off = () => NextResponse.json({ error: 'Not available.' }, { status: 404 });
const on = async () => (await getSiteSettings()).features.marketplace;

/** What a buyer may see of an order (never the owner's notes beyond the short status line). */
const view = (o: Order) => ({ id: o.id, productId: o.productId, productName: o.productName, amountUGX: o.amountUGX, status: o.status, network: o.network, txId: o.txId ? o.txId.slice(0, 3) + '***' : '', createdAt: o.createdAt, expiresAt: o.expiresAt, downloads: o.downloads, note: o.note, ...(o.status === 'paid' ? { token: o.token, licenseKey: o.licenseKey } : {}) });

export async function GET(req: Request) {
  if (!(await on())) return off();
  const u = new URL(req.url); const id = u.searchParams.get('order');
  if (id) {
    if (rateLimit(`mkt-get:${clientIp(req)}`, 60, 10 * 60_000)) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    const email = clean(u.searchParams.get('email'), 254);
    if (await guessBlocked(`guess:${id}`, 10, 3600_000)) return NextResponse.json({ error: 'Too many attempts. Try again in an hour.' }, { status: 429 });
    const ek = `guess-e:${email.toLowerCase()}`;
    if (email && await guessBlocked(ek, 20, 3600_000)) return NextResponse.json({ error: 'Too many attempts. Try again in an hour.' }, { status: 429 });
    const o = await findOrder(clean(id, 20).toUpperCase());
    if (!o || !ownsOrder(o, email)) { await guessNoted(`guess:${id}`, 10, 3600_000); await guessNoted(ek, 20, 3600_000); return NextResponse.json({ error: 'Order not found. Check the order number and the email you used.' }, { status: 404 }); }
    return NextResponse.json({ order: view(o), pay: o.status === 'paid' ? null : await getPayDetails() });
  }
  return NextResponse.json({ products: (await publicProducts()).map(publicProduct) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Request blocked.' }, { status: 403 });
  if (!(await on())) return off();
  if (await overLimit(`mkt:${clientIp(req)}`, 12, 10 * 60_000)) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  const parsed = await readJsonLimited(req, 4096);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const b: any = parsed.body; const action = String(b?.action || '');
  if (String(b?.website || '').trim()) return NextResponse.json({ ok: true }); // honeypot: pretend it worked
  const email = clean(b?.email, 254).toLowerCase();

  if (action === 'waitlist') {
    if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    const pid = clean(b?.productId, 20) === 'any' ? 'any' : clean(b?.productId, 20);
    if (pid !== 'any' && !(await listProducts()).some((p) => p.id === pid && visible(p))) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    await joinWaitlist(email, pid);
    return NextResponse.json({ ok: true });
  }

  if (action === 'order') {
    const name = clean(b?.name, 80); const phone = clean(b?.phone, 30);
    if (name.length < 2) return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
    if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Enter a valid email address. Your download link is sent there.' }, { status: 400 });
    if (phone && !PHONE_RE.test(phone)) return NextResponse.json({ error: 'That phone number does not look right.' }, { status: 400 });
    if (judgeMessage({ name, email, phone, details: '' }).level === 'block') return NextResponse.json({ error: 'Please check your details.' }, { status: 400 });
    const p = (await listProducts()).find((x) => x.id === clean(b?.productId, 20));
    if (!p || !buyable(p)) return NextResponse.json({ error: 'This software is not available to download yet.' }, { status: 400 });
    const o = await createOrder(p, { name, email, phone });
    if (o.status === 'paid') await deliverEmail(o).catch(() => undefined);
    return NextResponse.json({ order: view(o), pay: o.status === 'paid' ? null : await getPayDetails() });
  }

  if (action === 'pay') {
    const id = clean(b?.order, 20).toUpperCase();
    if (await guessBlocked(`guess:${id}`, 10, 3600_000)) return NextResponse.json({ error: 'Too many attempts for this order. Try again in an hour.' }, { status: 429 });
    const ek = `guess-e:${email}`;
    if (email && await guessBlocked(ek, 20, 3600_000)) return NextResponse.json({ error: 'Too many attempts. Try again in an hour.' }, { status: 429 });
    const o = await findOrder(id);
    if (!o || !ownsOrder(o, email)) { await guessNoted(`guess:${id}`, 10, 3600_000); await guessNoted(ek, 20, 3600_000); return NextResponse.json({ error: 'Order not found.' }, { status: 404 }); }
    const network = ['MTN', 'AIRTEL', 'OTHER'].includes(b?.network) ? b.network : 'OTHER';
    const txId = clean(b?.txId, 30).toUpperCase();
    if (!/^[A-Z0-9._-]{6,30}$/.test(txId)) return NextResponse.json({ error: 'Enter the transaction ID from your payment confirmation SMS (6 to 30 letters or numbers).' }, { status: 400 });
    if (o.status !== 'paid' && await txUsedElsewhere(txId, { order: o.id })) return NextResponse.json({ error: 'That transaction ID has already been used on another order. Check the ID in your payment SMS, or message us.' }, { status: 409 });
    const auto = await getAutomation().catch(() => null);
    const r = await submitPayment(o.id, network, txId, fakeLookingTx(txId) ? 0 : auto?.payments.trustMarketUpToUGX || 0);
    if (r.error || !r.order) return NextResponse.json({ error: r.error || 'Could not record the payment.' }, { status: 409 });
    if (o.status !== 'paid') { await alertOwnerPayment(r.order, !!r.trusted).catch(() => undefined); if (r.order.status === 'paid') await deliverEmail(r.order).catch(() => undefined); }
    return NextResponse.json({ order: view(r.order) });
  }
  return NextResponse.json({ error: 'Unknown request.' }, { status: 400 });
}
