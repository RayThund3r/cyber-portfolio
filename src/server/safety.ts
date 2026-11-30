// src/server/safety.ts — protection against harassment and doxxing: a sender block list, a threat log that keeps the evidence,
// and a "what does my public site reveal about me" audit. Blocked senders are NOT told they are blocked (they get a normal-looking
// success), so they cannot tell what changed and simply try another way.
import 'server-only';
import crypto from 'node:crypto';
import { readJson, update, writeJson } from '@/server/store';
import type { SiteSettings } from '@/lib/siteSettings';

export type BlockKind = 'email' | 'phone' | 'ip';
export interface Blocked { kind: BlockKind; value: string; note: string; at: string }
export interface ThreatEntry { at: string; ip: string; ua: string; name: string; email: string; phone: string; text: string; form: string; why: string }

const ipHash = (ip: string) => 'rl-' + crypto.createHash('sha256').update('blk:' + ip).digest('hex').slice(0, 24);
export function normBlock(kind: BlockKind, raw: string): string {
  const s = String(raw || '').trim();
  if (kind === 'email') return s.toLowerCase().slice(0, 120);
  if (kind === 'phone') return s.replace(/\D/g, '').slice(-9);
  return ipHash(s);
}

export const getBlocklist = (): Promise<Blocked[]> => readJson<Blocked[]>('blocklist', []).catch(() => []);
export async function addBlock(kind: BlockKind, raw: string, note = ''): Promise<boolean> {
  const value = normBlock(kind, raw);
  if (!value || (kind === 'phone' && value.length < 7) || (kind === 'email' && !/@/.test(value))) return false;
  await update<Blocked[]>('blocklist', [], (l) => { if (!l.some((b) => b.kind === kind && b.value === value)) { l.unshift({ kind, value, note: note.slice(0, 80), at: new Date().toISOString() }); l.length = Math.min(l.length, 300); } });
  return true;
}
export async function removeBlock(kind: BlockKind, value: string) { await update<Blocked[]>('blocklist', [], (l) => { const i = l.findIndex((b) => b.kind === kind && b.value === value); if (i >= 0) l.splice(i, 1); }); }
export async function isBlocked(who: { email?: string; phone?: string; ip?: string }): Promise<boolean> {
  const list = await getBlocklist();
  if (!list.length) return false;
  const has = (k: BlockKind, v: string) => !!v && list.some((b) => b.kind === k && b.value === v);
  return has('email', normBlock('email', who.email || '')) || has('phone', normBlock('phone', who.phone || '')) || has('ip', who.ip ? ipHash(who.ip) : '');
}

export const getThreats = (): Promise<ThreatEntry[]> => readJson<ThreatEntry[]>('threat-log', []).catch(() => []);
export async function clearThreats() { await writeJson('threat-log', []); }
/** Never throws. The full text and address are kept on purpose: they are evidence for the police or the host. */
export async function logThreat(e: Omit<ThreatEntry, 'at'>) {
  try { await update<ThreatEntry[]>('threat-log', [], (l) => { l.unshift({ at: new Date().toISOString(), ...e, text: e.text.slice(0, 2000) }); l.length = Math.min(l.length, 100); }); } catch { /* ignore */ }
}

/** Things on the PUBLIC site that help someone find you. Each has a plain-language fix. */
export interface Finding { level: 'high' | 'medium' | 'info'; title: string; fix: string }
export function privacyFindings(s: SiteSettings, env: { email: string; hasContactEnv: boolean }): Finding[] {
  const out: Finding[] = [];
  const addr = String(s.business?.address || '');
  if (s.business?.publicLocation) out.push({ level: 'info', title: 'A pinned public location is in use', fix: 'Visitors, the map and Google see only what you typed in "Location shown to the public", never your real address.' });
  else if (s.features?.exactAddress && /\b(plot|street|st\.|road|rd\.|avenue|house|apartment|flat|block|lane)\b|\d{2,}/i.test(addr)) out.push({ level: 'high', title: 'Your public address looks like an exact street address', fix: 'Admin > Settings > Business details: write only the area (for example "Ndejje, Kampala") and ask customers to message you for the exact spot. Receive devices at a pick-up point if you can.' });
  else if (!addr) out.push({ level: 'info', title: 'No address is set', fix: 'Good for privacy. Visitors only see the general area from the site defaults.' });
  if (/@(gmail|yahoo|outlook|hotmail|proton|icloud)\./i.test(env.email)) out.push({ level: 'medium', title: 'A personal-looking email address is public', fix: 'Create a separate business email (a free Zoho or Cloudflare alias that forwards to you) and set NEXT_PUBLIC_CONTACT_EMAIL and CONTACT_TO in Vercel. Then your personal inbox is never shown.' });
  if (!env.hasContactEnv) out.push({ level: 'medium', title: 'Contact details are the built-in defaults in the code', fix: 'They are inside the downloadable site code (and the GitHub repo). Make the GitHub repository PRIVATE and put your contact details in Vercel environment variables instead.' });
  if (s.features?.visitorLocation !== false) out.push({ level: 'info', title: 'Visitors see their own detected place', fix: 'This is only their own approximate place, shown on their own screen. It does not reveal yours. You can switch it off in Settings.' });
  if (s.business?.whatsapp) out.push({ level: 'info', title: 'A WhatsApp number is public', fix: 'Normal for a business. Use a number that is not your personal main line, and turn on WhatsApp "Silence unknown callers" and hide your profile photo/last seen from non-contacts.' });
  return out;
}
