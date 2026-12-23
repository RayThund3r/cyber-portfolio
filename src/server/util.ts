// src/server/util.ts
import 'server-only';
import { stripEmoji } from '@/lib/icons';

/**
 * Safe string coercion for UNTRUSTED values. Only real primitives are converted; an object, array or function becomes ''.
 * (Plain `String(x)` THROWS for `{"toString": 1}`, so a request could crash any handler that coerced it, and turns objects into junk like "[object Object]".)
 */
export const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint' ? String(v) : '');
/** Invisible characters that can disguise text: bidi overrides/isolates/marks (an RLO flips how a name is displayed), zero-width space, word joiner, BOM. (ZWJ/ZWNJ are kept: some scripts need them.) */
export const INVISIBLE = /[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\u061c\ufeff]/g;

export const esc = (v: unknown): string =>
  str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const oneLine = (v: unknown, max: number): string =>
  str(v).replace(INVISIBLE, '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);

/** Visitor text: no NUL bytes and no emoji (the site shows icons, never emoji). */
export const clean = (v: unknown, max: number): string =>
  typeof v === 'string' ? stripEmoji(v.replace(/\u0000/g, '').replace(INVISIBLE, '')).trim().slice(0, max) : '';

/** Plain addresses only: no commas, semicolons, angle brackets or quotes, so one field can never mean "several recipients" or a display-name trick. */
export const EMAIL_RE = /^[A-Za-z0-9._%+'-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}$/;
export const PHONE_RE = /^[\d\s\-+()]{6,30}$/;

/**
 * The visitor's IP, for rate limits and the admin allow-list. Headers a visitor can forge are NOT trusted blindly:
 * platform headers (Cloudflare when TRUST_CLOUDFLARE=1, Vercel and Fly only on those platforms) come first; otherwise the entry of X-Forwarded-For added by OUR proxy
 * (counting TRUSTED_PROXY_HOPS from the right, default 1) is used, never the left-most value the visitor can set.
 */
export function clientIp(req: Request): string {
  const h = (n: string) => (req.headers.get(n) || '').trim();
  // Platform headers come first, but each one is trusted ONLY when we really run on that platform (or you said so): on any other host
  // a visitor can type these headers themselves, which would let them pick their own address and walk around every limit and lockout.
  if (process.env.TRUST_CLOUDFLARE === '1' && h('cf-connecting-ip')) return h('cf-connecting-ip').slice(0, 64);
  const direct = (process.env.VERCEL ? h('x-vercel-forwarded-for') : '') || (process.env.FLY_APP_NAME ? h('fly-client-ip') : '');
  if (direct) return direct.split(',')[0].trim().slice(0, 64);
  const raw = process.env.TRUSTED_PROXY_HOPS;
  const hops = raw === undefined || raw === '' ? 1 : Math.max(0, Math.min(10, parseInt(raw, 10) || 0));
  const xff = h('x-forwarded-for').split(',').map((x) => x.trim()).filter(Boolean);
  if (hops > 0 && xff.length) return xff[Math.max(0, xff.length - hops)].slice(0, 64);
  return (hops > 0 ? h('x-real-ip') : '').slice(0, 64) || 'unknown';
}

/** Reads a JSON request body without ever holding more than `maxBytes` in memory. */
export interface LimitedBody { ok: boolean; body: any; status: number; error: string }
export async function readJsonLimited(req: Request, maxBytes: number): Promise<LimitedBody> {
  const fail = (status: number, error: string): LimitedBody => ({ ok: false, body: null, status, error });
  const tooBig = fail(413, 'Request too large.');
  if (Number(req.headers.get('content-length') || 0) > maxBytes) return tooBig;
  const reader = req.body?.getReader();
  if (!reader) return fail(400, 'Invalid request.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { try { await reader.cancel(); } catch { /* already closed */ } return tooBig; }
    chunks.push(value);
  }
  try {
    // drop keys that would make String()/valueOf() throw on a hostile body (e.g. {"action":{"toString":1}})
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'), (k, v) => (k === 'toString' || k === 'valueOf' || k === 'toJSON' || k === '__proto__' ? undefined : v));
    return body && typeof body === 'object' && !Array.isArray(body) ? { ok: true, body, status: 200, error: '' } : fail(400, 'Invalid request.');
  } catch {
    return fail(400, 'Invalid request.');
  }
}

/** A link we are willing to store: an on-site /path (never //other-site or backslash tricks) or https://. */
export function safeLink(v: unknown, max = 600): string {
  const s = clean(v, max);
  if (/^\/(?![\/\\])[^\s\\]*$/.test(s) || /^https:\/\/[^\s"'<>\\]+$/i.test(s)) return s;
  return '';
}

/** Per-instance sliding-window limiter. Add host/WAF rate limits for real protection. */
const buckets = new Map<string, number[]>();
const MAX_BUCKETS = 10_000, MAX_HITS = 2_000;
export const __bucketCount = () => buckets.size;
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  if (hits.length > MAX_HITS) hits.splice(0, hits.length - MAX_HITS); // one key can never hold an unbounded list
  buckets.delete(key); buckets.set(key, hits); // re-insert: Map order = least recently used first
  if (buckets.size > MAX_BUCKETS) {
    // The map is bounded no matter how many different keys an attacker invents: drop expired ones first, then the least recently used.
    for (const [k, v] of buckets) if (buckets.size > MAX_BUCKETS * 0.8 && !v.some((t) => now - t < windowMs)) buckets.delete(k);
    for (const k of buckets.keys()) { if (buckets.size <= MAX_BUCKETS * 0.8) break; if (k !== key) buckets.delete(k); }
  }
  return hits.length > max;
}

/** True when `key` already hit its limit. Unlike rateLimit() this does not count a new attempt. */
export function isLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  return (buckets.get(key) || []).filter((t) => now - t < windowMs).length >= max;
}

/** Same-origin guard for browser-initiated mutations. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) {
    // No Origin: a script/curl client, or an old browser. A modern browser says "cross-site" via Sec-Fetch-Site, and that is refused.
    return (req.headers.get('sec-fetch-site') || 'same-origin') !== 'cross-site';
  }
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host'));
  } catch {
    return false;
  }
}

export function digits(s: string): string {
  return s.replace(/\D/g, '');
}

/** Compare two phone numbers by their last 9 digits (handles 0700…, +256700… and 256700…). */
export function samePhone(a: string, b: string): boolean {
  const x = digits(a).slice(-9);
  const y = digits(b).slice(-9);
  return x.length >= 7 && x === y;
}

/** Uganda-friendly wa.me number: 0700… → 256700… */
export function toWaNumber(phone: string): string {
  const d = digits(phone);
  if (d.startsWith('0') && d.length === 10) return '256' + d.slice(1);
  return d;
}

/** Stops the site being used to spam a third party: at most 3 automatic emails per recipient per day, and 150 per hour in total. True = may send. */
export function mailBudget(to: string): boolean {
  const a = String(to || '').trim().toLowerCase();
  if (!a) return false;
  const over1 = rateLimit(`mail-to:${a}`, 3, 24 * 3600_000), over2 = rateLimit('mail-auto:all', 150, 3600_000);
  return !over1 && !over2;
}
