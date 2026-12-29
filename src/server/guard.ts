// src/server/guard.ts: guess counters that live in the store, so they are shared by every serverless instance and survive restarts.
// (util.ts rateLimit() is per instance: fine for politeness limits, not for stopping someone who guesses a phone number or a project key.)
import 'server-only';
import crypto from 'node:crypto';
import { readJson, update } from './store';
import { isLimited, rateLimit } from './util';
import { getStore, storeConfigured, type Store } from '@/lib/admin/store';

const name = (key: string) => `rl-${crypto.createHash('sha256').update(key).digest('hex').slice(0, 24)}`;

/** True when `key` already has `max` noted failures inside the window. Counts nothing. */
export async function guessBlocked(key: string, max: number, windowMs: number): Promise<boolean> {
  if (isLimited(key, max, windowMs)) return true;
  try {
    const now = Date.now();
    const d = await readJson<{ t: number[] }>(name(key), { t: [] });
    return (d.t || []).filter((x) => now - x < windowMs).length >= max;
  } catch { return false; } // storage hiccup: the in-memory limit above still applies
}
/** Notes one failure for `key`. */
export async function guessNoted(key: string, max: number, windowMs: number): Promise<void> {
  rateLimit(key, max, windowMs);
  try {
    await update<{ t: number[] }>(name(key), { t: [] }, (d) => { const now = Date.now(); d.t = (d.t || []).filter((x) => now - x < windowMs).concat(now).slice(-60); });
  } catch { /* best effort */ }
}

/** Volume limit shared by every serverless instance (needs the Upstash store; without it only the per-instance limit applies).
 *  A fixed window counted with INCR: cheap (1 command, +1 the first time), and the key holds a hash, never the raw address.
 *  If the store hiccups the visitor is NOT blocked: the per-instance limit in overLimit() still applies. */
export async function sharedRateLimit(key: string, max: number, windowMs: number, store: Store | null = storeConfigured() ? getStore() : null): Promise<boolean> {
  if (!store) return false;
  try {
    const win = Math.floor(Date.now() / windowMs);
    const k = `sd:rl:${crypto.createHash('sha256').update(key).digest('hex').slice(0, 20)}:${win}`;
    const n = Number(await store.cmd<number>('INCR', k));
    if (n === 1) await store.cmd('EXPIRE', k, Math.ceil(windowMs / 1000) + 5);
    return n > max;
  } catch { return false; }
}
/** The sign-up, order, payment, review and AI-spend limits: per-instance first (free), then shared across instances. True = over the limit. */
export async function overLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  return rateLimit(key, max, windowMs) || (await sharedRateLimit(key, max, windowMs));
}
