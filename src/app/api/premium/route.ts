// src/app/api/premium/route.ts: the visitor side of Premium. See plans and your own access, redeem a code, request a pass after paying by mobile money,
// ask whether a studio tool may run ("check"), and build a print-ready PDF ("print", needs the Print-ready PDF feature).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { deviceOf } from '@/server/aiAccess';
import { authProject } from '@/server/projects';
import { guessBlocked, guessNoted, overLimit } from '@/server/guard';
import { OWNER_ENT, createRequest, entitlementsFor, getConfig, has, redeem } from '@/server/premium';
import { clean, clientIp, oneLine, rateLimit, readJsonLimited, sameOrigin } from '@/server/util';
import { FEATURES, isFeature } from '@/lib/premium/plans';
import { buildPrintPdf, jpegSize } from '@/lib/premium/printPdf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const H = { 'Cache-Control': 'no-store' };
const reply = (body: unknown, status: number, cookie = '') => NextResponse.json(body, { status, headers: cookie ? { ...H, 'Set-Cookie': cookie } : H });
const isOwner = async (req: Request) => 'session' in (await requireAdmin(req).catch(() => ({ error: true }) as never));
const PID = /^PRJ-[A-Z0-9]{6}$/;

/** A project id the caller has proven they can edit (same wrong-key limits as the builder), or an error reply. */
async function provenProject(ip: string, raw: unknown, dev: { cookie: string }): Promise<{ id?: string; err?: NextResponse }> {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!o) return {};
  const id = clean(o.id, 12).toUpperCase(), key = clean(o.key, 64);
  if (!PID.test(id)) return { err: reply({ error: 'That website could not be found.' }, 400, dev.cookie) };
  if ((await guessBlocked(`b-loadfail:${ip}`, 20, 10 * 60_000)) || (await guessBlocked(`b-guess:${id}`, 10, 60 * 60_000))) return { err: reply({ error: 'Too many wrong attempts. Please wait a few minutes and try again.' }, 429, dev.cookie) };
  if (!(await authProject(id, key))) {
    await guessNoted(`b-loadfail:${ip}`, 20, 10 * 60_000); await guessNoted(`b-guess:${id}`, 10, 60 * 60_000);
    return { err: reply({ error: 'The edit key for that website is not right.' }, 403, dev.cookie) };
  }
  return { id };
}

export async function GET(req: Request) {
  const dev = deviceOf(req);
  const [cfg, owner] = await Promise.all([getConfig(), isOwner(req)]);
  // GET reports the DEVICE's access only (a project id alone proves nothing); the editor sends the edit key with "status" to include its own site's pass.
  const ent = owner ? OWNER_ENT : cfg.enabled ? await entitlementsFor(dev) : OWNER_ENT;
  return reply({ ent, enabled: cfg.enabled, plans: cfg.enabled ? cfg.plans : [], payInfo: cfg.payInfo, features: FEATURES }, 200, dev.cookie);
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply({ error: 'origin' }, 403);
  const ip = clientIp(req);
  const dev = deviceOf(req);
  // only the print upload may be large; everything else is a few hundred bytes (the client adds ?a=print for it)
  const big = new URL(req.url).searchParams.get('a') === 'print';
  const parsed = await readJsonLimited(req, big ? 14_000_000 : 8_000);
  if (!parsed.ok) return reply({ error: parsed.status === 413 ? 'That file is too large.' : 'Bad request.' }, parsed.status || 400, dev.cookie);
  const b = (parsed.body || {}) as Record<string, any>;
  const action = typeof b.action === 'string' ? b.action : '';

  if (action === 'status') {   // like GET, plus the access of one website when its edit key is supplied
    const p = await provenProject(ip, b.project, dev); if (p.err) return p.err;
    const owner = await isOwner(req), cfg = await getConfig();
    const ent = owner ? OWNER_ENT : await entitlementsFor(dev, p.id);
    return reply({ ent, enabled: cfg.enabled, plans: cfg.enabled ? cfg.plans : [], payInfo: cfg.payInfo, features: FEATURES }, 200, dev.cookie);
  }

  if (action === 'redeem') {
    if (await overLimit(`prm-redeem:${ip}`, 8, 10 * 60_000)) return reply({ error: 'Too many tries. Please wait a few minutes.' }, 429, dev.cookie);
    const p = await provenProject(ip, b.project, dev); if (p.err) return p.err;
    const r = await redeem(b.code, dev, p.id);
    if (!r.ok) return reply({ error: r.error }, 400, dev.cookie);
    return reply({ ok: true, ent: await entitlementsFor(dev, p.id) }, 200, dev.cookie);
  }

  if (action === 'request') {
    if (await overLimit(`prm-req:${ip}`, 4, 60 * 60_000)) return reply({ error: 'Too many requests. Please try again later.' }, 429, dev.cookie);
    const name = oneLine(b.name, 60), contact = oneLine(b.contact, 80), txId = oneLine(b.txId, 40).replace(/\s+/g, '');
    if (name.length < 2) return reply({ error: 'Please enter your name.' }, 400, dev.cookie);
    if (contact.length < 5) return reply({ error: 'Please enter a phone number or email so we can reach you.' }, 400, dev.cookie);
    if (!/^[A-Za-z0-9._-]{6,40}$/.test(txId)) return reply({ error: 'Enter the transaction id from your payment message.' }, 400, dev.cookie);
    const p = await provenProject(ip, b.project, dev); if (p.err) return p.err;
    const r = await createRequest(dev, { plan: clean(b.plan, 24), name, contact, txId, project: p.id });
    if (!r.ok) return reply({ error: r.error }, 400, dev.cookie);
    return reply({ ok: true, id: r.id, message: 'Thanks! We will confirm your payment and unlock your pass on this device. This usually takes a short while.' }, 200, dev.cookie);
  }

  if (action === 'check') {   // may this device use a studio tool? (the tool itself runs in the browser)
    if (rateLimit(`prm-check:${ip}`, 120, 10 * 60_000)) return reply({ error: 'Slow down a little.' }, 429, dev.cookie);
    if (!isFeature(b.feature)) return reply({ error: 'Unknown feature.' }, 400, dev.cookie);
    const ent = (await isOwner(req)) ? OWNER_ENT : await entitlementsFor(dev);
    return reply({ ok: has(ent, b.feature), limits: ent.limits }, 200, dev.cookie);
  }

  if (action === 'print') {
    if (!big) return reply({ error: 'Bad request.' }, 400, dev.cookie);
    return printPdf(req, b, dev.cookie, ip, dev);
  }
  return reply({ error: 'Unknown action.' }, 400, dev.cookie);
}

let printing = 0;
async function printPdf(req: Request, b: Record<string, any>, cookie: string, ip: string, dev: ReturnType<typeof deviceOf>) {
  if (rateLimit(`prm-print:${ip}`, 20, 10 * 60_000)) return reply({ error: 'Too many print files just now. Please wait a few minutes.' }, 429, cookie);
  const ent = (await isOwner(req)) ? OWNER_ENT : await entitlementsFor(dev);
  if (!has(ent, 'print')) return reply({ error: 'Print-ready PDFs are part of Studio Pro. Open Premium to unlock them.', needs: 'print' }, 402, cookie);
  const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : NaN; };
  const trimW = num(b.trimWmm, 20, 1200), trimH = num(b.trimHmm, 20, 1200), bleed = num(b.bleedMm, 0, 10);
  if ([trimW, trimH, bleed].some(Number.isNaN)) return reply({ error: 'Check the paper size (20 to 1200 mm) and the bleed (0 to 10 mm).' }, 400, cookie);
  const m = typeof b.image === 'string' ? /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(b.image) : null;
  if (!m) return reply({ error: 'The picture could not be read. Please try again.' }, 400, cookie);
  const jpeg = new Uint8Array(Buffer.from(m[1], 'base64'));
  if (jpeg.length > 10_000_000) return reply({ error: 'That picture is too large.' }, 413, cookie);
  const sz = jpegSize(jpeg);
  if (!sz || sz.w < 200 || sz.h < 200 || sz.w > 12000 || sz.h > 12000 || sz.w * sz.h > 60_000_000) return reply({ error: 'The picture is not a usable JPEG.' }, 400, cookie);
  // the artwork must have the shape of trim + bleed, or the printed result would be stretched
  const artW = trimW + 2 * bleed, artH = trimH + 2 * bleed;
  if (Math.abs(sz.w / sz.h - artW / artH) / (artW / artH) > 0.03) return reply({ error: 'The picture does not match the paper shape. Please try again.' }, 400, cookie);
  if (printing >= 3) return reply({ error: 'The print service is busy. Please try again in a moment.' }, 503, cookie);
  printing++;
  try {
    const { pdf, info } = buildPrintPdf({ jpeg, pxW: sz.w, pxH: sz.h, trimWmm: trimW, trimHmm: trimH, bleedMm: bleed, marks: b.marks !== false, title: oneLine(b.title, 80) });
    return new NextResponse(Buffer.from(pdf), { status: 200, headers: { ...H, 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="print-ready.pdf"', 'X-Print-Dpi': String(info.dpi), ...(cookie ? { 'Set-Cookie': cookie } : {}) } });
  } finally { printing--; }
}
