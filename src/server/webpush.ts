// src/server/webpush.ts: Web Push to the OWNER's installed admin app, with no extra package (VAPID + RFC 8291 aes128gcm using Node crypto).
// Only a signed-in admin can register a device. Endpoints are checked against the real push services so nobody can turn this into a
// request-forwarding hole (SSRF). Notifications carry no customer details unless the owner switches that on.
import 'server-only';
import crypto from 'crypto';
import { readJson, update } from './store';

export const b64u = (b: Buffer | Uint8Array) => Buffer.from(b).toString('base64url');
export const unb64u = (s: string) => Buffer.from(s, 'base64url');

/** Push services a browser can hand us. Anything else is refused (SSRF guard). */
const PUSH_HOSTS: RegExp[] = [
  /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/,
  /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/,
  /^([a-z0-9-]+\.)*notify\.windows\.com$/,
  /^([a-z0-9-]+\.)*push\.apple\.com$/,
];
export function validEndpoint(raw: unknown): URL | null {
  if (typeof raw !== 'string' || raw.length > 600) return null;
  let u: URL; try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return null;
  return PUSH_HOSTS.some((re) => re.test(u.hostname)) ? u : null;
}

/* ───────────── keys ───────────── */
export interface Vapid { publicKey: string; privateKey: string }   // both base64url: 65-byte uncompressed point, 32-byte scalar
let cached: Vapid | null = null;
export function pairMatches(pub: string, priv: string): boolean {
  try { const e = crypto.createECDH('prime256v1'); e.setPrivateKey(unb64u(priv)); return e.getPublicKey().equals(unb64u(pub)); } catch { return false; }
}
export async function vapid(): Promise<Vapid> {
  if (cached) return cached;
  const ep = (process.env.VAPID_PUBLIC_KEY || '').trim(), es = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (ep && es && unb64u(ep).length === 65 && unb64u(es).length === 32 && pairMatches(ep, es)) return (cached = { publicKey: ep, privateKey: es });   // a mismatched pair would make every push fail silently: ignore it
  const saved = await readJson<Partial<Vapid>>('push-vapid', {});
  if (saved.publicKey && saved.privateKey) return (cached = saved as Vapid);
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' }) as { d: string; x: string; y: string };
  const fresh: Vapid = { publicKey: b64u(Buffer.concat([Buffer.from([4]), unb64u(jwk.x), unb64u(jwk.y)])), privateKey: jwk.d };
  let winner = fresh;
  await update<Partial<Vapid>>('push-vapid', {}, (d) => { if (d.publicKey && d.privateKey) winner = d as Vapid; else { d.publicKey = fresh.publicKey; d.privateKey = fresh.privateKey; } });
  return (cached = winner);
}
const privKey = (v: Vapid) => crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: v.privateKey, x: b64u(unb64u(v.publicKey).subarray(1, 33)), y: b64u(unb64u(v.publicKey).subarray(33, 65)) } });

/** The ES256 token that proves to the push service that this server is the one the device subscribed to. */
export function vapidJwt(audience: string, subject: string, v: Vapid, now = Date.now()): string {
  const head = b64u(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), claims = b64u(Buffer.from(JSON.stringify({ aud: audience, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${claims}`), { key: privKey(v), dsaEncoding: 'ieee-p1363' });
  return `${head}.${claims}.${b64u(sig)}`;
}

/* ───────────── RFC 8291 payload encryption (aes128gcm, one record) ───────────── */
const hkdf = (salt: Buffer, ikm: Buffer, info: Buffer, len: number) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));
export function encryptPayload(sub: { p256dh: string; auth: string }, plaintext: Buffer, test?: { salt?: Buffer; ephemeral?: crypto.ECDH }): Buffer {
  const ua = unb64u(sub.p256dh), authSecret = unb64u(sub.auth);
  if (ua.length !== 65 || ua[0] !== 4 || authSecret.length !== 16) throw new Error('bad subscription keys');
  const eph = test?.ephemeral || crypto.createECDH('prime256v1'); if (!test?.ephemeral) eph.generateKeys();
  const asPub = eph.getPublicKey(), shared = eph.computeSecret(ua);
  const salt = test?.salt || crypto.randomBytes(16);
  const prk = hkdf(authSecret, shared, Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]), 32);
  const cek = hkdf(salt, prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hkdf(salt, prk, Buffer.from('Content-Encoding: nonce\0'), 12);
  if (plaintext.length > 3993) throw new Error('payload too large');   // 4096 record − 16 tag − 1 delimiter − header room
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([c.update(Buffer.concat([plaintext, Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, body]);
}

/* ───────────── devices ───────────── */
export interface PushDevice { id: string; endpoint: string; p256dh: string; auth: string; label: string; addedAt: string; lastOk?: string }
export interface PushPrefs { details: boolean; tickets: boolean; money: boolean; reviews: boolean }   // what may wake the phone; details = show names/amounts on the lock screen
const DEFAULT_PREFS: PushPrefs = { details: false, tickets: true, money: true, reviews: true };
export const MAX_DEVICES = 8;
interface Book { devices: PushDevice[]; prefs: PushPrefs }
const BOOK = 'push-book';
const readBook = async (): Promise<Book> => { const d = await readJson<Partial<Book>>(BOOK, {}); return { devices: Array.isArray(d.devices) ? d.devices : [], prefs: { ...DEFAULT_PREFS, ...(d.prefs || {}) } }; };
const cleanLabel = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f<>"'`\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'This device';

export async function pushStatus() {
  const b = await readBook(), v = await vapid();
  return { publicKey: v.publicKey, prefs: b.prefs, devices: b.devices.map((d) => ({ id: d.id, label: d.label, addedAt: d.addedAt, lastOk: d.lastOk || '', host: new URL(d.endpoint).hostname })) };
}
export async function addDevice(input: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown }; label?: unknown }): Promise<{ id: string } | { error: string; status: number }> {
  const u = validEndpoint(input.endpoint); if (!u) return { error: 'That device is not using a supported push service.', status: 400 };
  const p256dh = String(input.keys?.p256dh || ''), auth = String(input.keys?.auth || '');
  try { if (unb64u(p256dh).length !== 65 || unb64u(p256dh)[0] !== 4 || unb64u(auth).length !== 16) throw 0; } catch { return { error: 'The device keys are not valid.', status: 400 }; }
  const id = crypto.randomBytes(5).toString('hex'); let full = false;
  await update<Book>(BOOK, { devices: [], prefs: DEFAULT_PREFS }, (d) => {
    if (!Array.isArray(d.devices)) d.devices = [];
    d.devices = d.devices.filter((x) => x.endpoint !== u.toString());   // re-subscribing the same device replaces it
    if (d.devices.length >= MAX_DEVICES) { full = true; return; }
    d.devices.push({ id, endpoint: u.toString(), p256dh, auth, label: cleanLabel(input.label), addedAt: new Date().toISOString() });
  });
  return full ? { error: `You can connect up to ${MAX_DEVICES} devices. Remove one first.`, status: 409 } : { id };
}
export async function removeDevice(id: string) { await update<Book>(BOOK, { devices: [], prefs: DEFAULT_PREFS }, (d) => { d.devices = (d.devices || []).filter((x) => x.id !== id); }); }
export async function savePrefs(p: Partial<PushPrefs>) {
  await update<Book>(BOOK, { devices: [], prefs: DEFAULT_PREFS }, (d) => { const cur = { ...DEFAULT_PREFS, ...(d.prefs || {}) }; for (const k of Object.keys(DEFAULT_PREFS) as (keyof PushPrefs)[]) if (typeof p[k] === 'boolean') cur[k] = p[k] as boolean; d.prefs = cur; });
}

/* ───────────── sending ───────────── */
export interface PushMessage { title: string; body?: string; url?: string; tag?: string; kind?: 'tickets' | 'money' | 'reviews' | 'security' | 'test' }
const SUBJECT = () => { const e = process.env.CONTACT_TO || process.env.CONTACT_TO_EMAIL || ''; return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? `mailto:${e}` : (process.env.NEXT_PUBLIC_SITE_URL || 'https://example.com'); };

async function sendOne(d: PushDevice, payload: Buffer, v: Vapid, urgent: boolean): Promise<number> {
  const u = validEndpoint(d.endpoint); if (!u) return 410;
  const res = await fetch(u, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: urgent ? 'high' : 'normal', Authorization: `vapid t=${vapidJwt(u.origin, SUBJECT(), v)}, k=${v.publicKey}` },
    body: new Uint8Array(payload),
  });
  return res.status;
}

/** Best effort: never throws, never blocks the request that caused it. Returns how many devices were reached. */
export async function pushOwner(m: PushMessage): Promise<number> {
  try {
    const b = await readBook(); if (!b.devices.length) return 0;
    if (m.kind === 'tickets' && !b.prefs.tickets) return 0; if (m.kind === 'money' && !b.prefs.money) return 0; if (m.kind === 'reviews' && !b.prefs.reviews) return 0;
    const v = await vapid();
    const url = typeof m.url === 'string' && /^\/admin(\/|\?|$)/.test(m.url) ? m.url : '/admin';
    const body = JSON.stringify({ t: String(m.title).slice(0, 80), b: b.prefs.details || m.kind === 'test' ? String(m.body || '').slice(0, 160) : '', u: url, g: String(m.tag || m.kind || 'admin').slice(0, 30) });
    const dead: string[] = []; let reached = 0; const now = new Date().toISOString(); const okIds: string[] = [];
    await Promise.all(b.devices.map(async (d) => {
      try { const s = await sendOne(d, encryptPayload(d, Buffer.from(body)), v, m.kind === 'security' || m.kind === 'test'); if (s >= 200 && s < 300) { reached++; okIds.push(d.id); } else if (s === 404 || s === 410) dead.push(d.id); } catch { /* one bad device never stops the others */ }
    }));
    if (dead.length || okIds.length) await update<Book>(BOOK, { devices: [], prefs: DEFAULT_PREFS }, (d) => { d.devices = (d.devices || []).filter((x) => !dead.includes(x.id)).map((x) => (okIds.includes(x.id) ? { ...x, lastOk: now } : x)); });
    return reached;
  } catch { return 0; }
}
