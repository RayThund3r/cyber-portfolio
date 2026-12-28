// src/server/netGuard.ts: keeps this server from being pointed at internal addresses (SSRF).
// The AI settings let the owner type a web address that the server then calls. That address must be a real public
// website, never localhost, a home/office network, a cloud metadata address or an IP literal in disguise.
// Two layers: a quick text check (hostLooksPrivate, also used when the address is saved) and a DNS check just
// before each call (assertPublicHost), because a public-looking name can still resolve to a private address.
import { lookup } from 'node:dns/promises';

type Resolver = (host: string) => Promise<{ address: string }[]>;
let resolver: Resolver = (h) => lookup(h, { all: true, verbatim: true });
/** Tests only: swap the DNS lookup. Call with no argument to restore the real one. */
export const setResolver = (f?: Resolver) => { resolver = f || ((h) => lookup(h, { all: true, verbatim: true })); };

/** True when an IPv4 or IPv6 literal is not a normal public internet address. Unknown or odd input counts as private (fail closed). */
export function isPrivateIp(raw: string): boolean {
  let ip = String(raw || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  const zone = ip.indexOf('%'); if (zone >= 0) ip = ip.slice(0, zone);
  if (!ip) return true;
  // IPv4-mapped / compatible IPv6 (::ffff:1.2.3.4 or ::ffff:7f00:1): judge the embedded IPv4 address
  const mapped = /^(?:0{0,4}:){0,5}(?:ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/.exec(ip.replace(/^::(ffff:)?/, '::$1'));
  const hex = /^::(?:ffff:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(ip);
  if (hex) { const a = parseInt(hex[1], 16), b = parseInt(hex[2], 16); return isPrivateIp(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`); }
  if (mapped && ip.includes(':')) return isPrivateIp(mapped[1]);
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if ([a, b, Number(v4[3]), Number(v4[4])].some((n) => n > 255)) return true;
    return a === 0 || a === 10 || a === 127 || a >= 224                 // this network, private, loopback, multicast/reserved
      || (a === 100 && b >= 64 && b <= 127)                             // carrier-grade NAT
      || (a === 169 && b === 254)                                       // link-local (cloud metadata lives here)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)  // private
      || (a === 192 && b === 0 && Number(v4[3]) === 0) || (a === 198 && (b === 18 || b === 19)); // special-use
  }
  if (!ip.includes(':')) return true;                                   // neither v4 nor v6: refuse
  if (ip === '::' || ip === '::1') return true;
  return /^f[cd]/.test(ip) || /^fe[89ab]/.test(ip) || /^ff/.test(ip) || /^(2001:0?db8|2001:0?0?0?0:|64:ff9b)/.test(ip);
}

const PRIVATE_SUFFIX = /\.(localhost|local|internal|lan|home|home\.arpa|corp|intranet|localdomain|private|test|invalid|example)$/i;
/** Text-only check of a hostname (no network). True = refuse it. */
export function hostLooksPrivate(hostname: string): boolean {
  const h = String(hostname || '').trim().toLowerCase().replace(/\.$/, '');
  if (!h || h.length > 253) return true;
  if (h.startsWith('[') || h.includes(':')) return true;                // IPv6 literal: never a normal API address
  if (/^[\d.]+$/.test(h) || /^0x[0-9a-f]+$/i.test(h) || /^\d+$/.test(h)) return true; // any numeric host (1.2.3.4, 2130706433, 0x7f000001)
  if (!h.includes('.')) return true;                                    // dot-less names ("intranet", "db") only exist on private networks
  if (h === 'localhost' || PRIVATE_SUFFIX.test(h)) return true;
  return false;
}

/** Looks the name up and refuses it if ANY answer is a private address. Throws an Error with status 400 so callers can show it. */
export async function assertPublicHost(hostname: string): Promise<void> {
  const bad = (m: string) => Object.assign(new Error(m), { status: 400 });
  if (hostLooksPrivate(hostname)) throw bad('That address points inside a private network, so it was refused.');
  let answers: { address: string }[];
  try { answers = await resolver(hostname); }
  catch { throw bad('That address could not be found.'); }
  if (!answers.length || answers.some((a) => isPrivateIp(a.address))) throw bad('That address points inside a private network, so it was refused.');
}

/** Same as assertPublicHost for a full URL string. Also enforces https and no embedded login. */
export async function assertPublicUrl(url: string): Promise<URL> {
  let u: URL;
  try { u = new URL(url); } catch { throw Object.assign(new Error('That is not a web address.'), { status: 400 }); }
  if (u.protocol !== 'https:' || u.username || u.password) throw Object.assign(new Error('Use a public https:// address.'), { status: 400 });
  await assertPublicHost(u.hostname);
  return u;
}
