// src/app/api/builder/download/route.ts — returns the customer's website .zip, ONLY for a paid order.
import { guessBlocked, guessNoted } from '@/server/guard';
import { NextResponse } from 'next/server';
import { authProject, downloadFor, loadProject } from '@/server/projects';
import { deviceOf } from '@/server/aiAccess';
import { entitlementsFor, has } from '@/server/premium';
import { cleanDomain } from '@/lib/premium/seo';
import { findTicket } from '@/server/store';
import { ownsTicket } from '@/server/ticketView';
import { clean, clientIp, isLimited, rateLimit, readJsonLimited, sameOrigin } from '@/server/util';

export const runtime = 'nodejs';

const err = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Accepts EITHER { project, key } (from the builder) OR { ticket, contact } (from the tracking page). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return err('Request blocked.', 403);
  if (rateLimit(`b-dl:${clientIp(req)}`, 20, 60 * 60_000)) return err('Too many downloads. Try again later.', 429);
  const parsed = await readJsonLimited(req, 4096);
  if (!parsed.ok) return err(parsed.error, parsed.status);
  const b: any = parsed.body;
  const ip = clientIp(req);

  // guesses of a project key / a request's contact detail are limited per address AND per reference
  const ref = clean(b?.project ? b.project : b?.ticket, 20).toUpperCase();
  if ((await guessBlocked(`b-dlfail:${ip}`, 20, 10 * 60_000)) || (await guessBlocked(`b-guess:${ref}`, 10, 60 * 60_000))) return err('Too many wrong attempts. Please wait a few minutes and try again.', 429);

  let project = null;
  if (b?.project) {
    project = await authProject(clean(b.project, 12).toUpperCase(), clean(b.key, 64));
  } else if (b?.ticket) {
    const t = await findTicket(clean(b.ticket, 20));
    if (t && t.kind === 'template' && t.projectId && ownsTicket(t, clean(b.contact, 254))) project = await loadProject(t.projectId);
  }
  if (!project) { await guessNoted(`b-dlfail:${ip}`, 20, 10 * 60_000); await guessNoted(`b-guess:${ref}`, 10, 60 * 60_000); return err('We could not verify that order.', 404); }

  // Premium extras follow whoever proved they own this project (the device's own pass, or the pass tied to this site)
  const ent = await entitlementsFor(deviceOf(req), project.id);
  const extras = { seo: has(ent, 'seo'), deploy: has(ent, 'deploy'), domain: cleanDomain(b?.domain) };
  const out = await downloadFor(project, extras);
  if ('error' in out) return err(out.error, out.status);
  const fname = (project.order?.snapshot.brand.name || 'website').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'website';
  return new NextResponse(new Uint8Array(out), {
    headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${fname}-website.zip"`, 'Cache-Control': 'no-store', ...(extras.seo || extras.deploy ? { 'X-Premium-Extras': [extras.seo && 'seo', extras.deploy && 'deploy'].filter(Boolean).join(',') } : {}) },
  });
}
