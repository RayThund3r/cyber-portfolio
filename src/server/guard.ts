// src/server/guard.ts: guess counters that live in the store, so they are shared by every serverless instance and survive restarts.
// (util.ts rateLimit() is per instance: fine for politeness limits, not for stopping someone who guesses a phone number or a project key.)
import 'server-only';
import crypto from 'node:crypto';
import { readJson, update } from './store';
import { isLimited, rateLimit } from './util';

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
