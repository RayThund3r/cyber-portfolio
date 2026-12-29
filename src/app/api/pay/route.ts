import { guessBlocked, guessNoted, overLimit } from '@/server/guard';
import { getPayDetails } from '@/server/payDetails';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { findTicket, mutateTicket } from '@/server/store';
import { clean, clientIp, isLimited, rateLimit, readJsonLimited, sameOrigin, esc } from '@/server/util';
import { ownsTicket, toPublic } from '@/server/ticketView';
import { notifyOwner } from '@/server/mail';
import { getAutomation } from '@/server/automation';
import { getSiteSettings } from '@/server/store';
import { advanceAfterPayment, trustPayment } from '@/lib/automation';
import { fakeLookingTx, txUsedElsewhere } from '@/server/payguard';
import { pushOwner } from '@/server/webpush';

export const runtime = 'nodejs';

/**
 * Mobile-money deposit — MANUAL verification flow.
 * Customer sends money to your MTN/Airtel number using their ticket id as the reference,
 * then submits the transaction ID here. You confirm it in /admin after checking your wallet.
 * (Automatic confirmation needs a provider API account — MTN MoMo Collections, Airtel, Flutterwave, Pesapal.)
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Request blocked.' }, { status: 403 });
  if (await overLimit(`pay:${clientIp(req)}`, 8, 10 * 60_000)) return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  if ((await getSiteSettings().catch(() => null))?.maintenance.enabled) return NextResponse.json({ error: 'Payments are paused for a short while. Please try again later or message us.' }, { status: 503 });
  const parsed = await readJsonLimited(req, 4096);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body: any = parsed.body;

  // one reference can only be guessed at so often, however many IP addresses the guesses come from
  const refId = clean(body?.ticket, 20).toUpperCase();
  if ((await guessBlocked(`guess:${refId}`, 10, 60 * 60_000))) return NextResponse.json({ error: 'Too many attempts for this reference. Please try again in an hour.' }, { status: 429 });
  // ...and one contact (phone/email) can only try so many references, so nobody can walk through reference numbers
  const contactKey = `guess-c:${clean(body?.contact, 254).toLowerCase().replace(/\D+$/, '').slice(-60)}`;
  if (await guessBlocked(contactKey, 20, 60 * 60_000)) return NextResponse.json({ error: 'Too many attempts. Please try again in an hour.' }, { status: 429 });
  const t = await findTicket(refId);
  if (!t || !ownsTicket(t, clean(body?.contact, 254))) { await guessNoted(`guess:${refId}`, 10, 60 * 60_000); await guessNoted(contactKey, 20, 60 * 60_000); return NextResponse.json({ error: 'Request not found.' }, { status: 404 }); }
  if (!t.depositUGX) return NextResponse.json({ error: 'No deposit is due on this request.' }, { status: 400 });
  if (t.payments.some((p) => p.status === 'CONFIRMED')) return NextResponse.json({ error: 'Deposit already confirmed.' }, { status: 400 });

  const network = ['MTN', 'AIRTEL', 'OTHER'].includes(body?.network) ? body.network : 'OTHER';
  const txId = clean(body?.txId, 30).toUpperCase();
  if (!/^[A-Z0-9._-]{6,30}$/.test(txId)) return NextResponse.json({ error: 'Enter the transaction ID from your payment confirmation SMS (6–30 letters/numbers).' }, { status: 400 });
  if (t.payments.some((p) => p.txId === txId)) return NextResponse.json({ error: 'That transaction ID was already submitted.' }, { status: 409 });
  if (t.payments.filter((p) => p.status === 'SUBMITTED').length >= 3) return NextResponse.json({ error: 'You already have payments waiting to be checked on this request. We will confirm them shortly, or message us if something is wrong.' }, { status: 409 });
  if (await txUsedElsewhere(txId, { ticket: t.id })) return NextResponse.json({ error: 'That transaction ID has already been used on another request. Check the ID in your payment SMS, or message us.' }, { status: 409 });

  // Optional shortcut you switch on yourself (Admin > Automation): small deposits are accepted straight away.
  // Never for a transaction ID that already appears on any other request.
  const auto = await getAutomation().catch(() => null);
  const trusted = !!auto && trustPayment(auto, t.depositUGX) && !fakeLookingTx(txId);
  let dup = false;
  const updated = await mutateTicket(t.id, (x) => {
    // checked again inside the locked update, so two requests sent at the same moment cannot both record the same ID
    if (x.payments.some((p) => p.txId === txId) || x.payments.some((p) => p.status === 'CONFIRMED')) { dup = true; return; }
    x.payments.push({ id: crypto.randomBytes(4).toString('hex'), network, txId, status: trusted ? 'CONFIRMED' : 'SUBMITTED', at: new Date().toISOString() });
    if (trusted && auto) {
      if (x.kind === 'template') x.status = 'COMPLETED'; else x.status = advanceAfterPayment(x.status, auto) as typeof x.status;
      x.history.push({ at: new Date().toISOString(), status: x.status, note: x.kind === 'template' ? 'Payment received. Your website download is unlocked.' : 'Deposit received. Thank you!' });
    } else x.history.push({ at: new Date().toISOString(), status: x.status, note: 'Payment submitted — we will confirm it shortly.' });
  });
  if (dup) return NextResponse.json({ error: 'That payment was already recorded.' }, { status: 409 });
  void pushOwner({ title: 'Payment to check', body: `${t.id} · ${network}`, url: '/admin?tab=tickets', kind: 'money' });
  await notifyOwner(`[${t.id}] Deposit ${trusted ? 'ACCEPTED AUTOMATICALLY, please verify' : 'submitted'} (${network})`, `<p>${esc(t.name)} submitted <strong>${esc(txId)}</strong> on ${esc(network)} for ${esc(t.id)} (deposit UGX ${t.depositUGX}). Verify in your wallet, then confirm in /admin.</p>`);
  return NextResponse.json({ ticket: updated ? toPublic(updated, await getPayDetails()) : undefined });
}
