// src/lib/pwa/adminApp.ts: small pure helpers for the installed admin app (kept apart from the screens so they can be tested).

/** The key a browser wants for push (base64url) as bytes. */
export function keyBytes(b64url: string): Uint8Array {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const raw = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const s = typeof atob === 'function' ? atob(raw) : Buffer.from(raw, 'base64').toString('binary');
  const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out;
}

/** Minutes of being away after which the app signs itself out. 0 = never. Anything odd means the safe default. */
export const LOCK_CHOICES = [0, 5, 15, 60] as const;
export function lockMinutes(stored: unknown, standalone: boolean): number {
  const n = Number(stored);
  if (stored === null || stored === undefined || stored === '' || !Number.isFinite(n)) return standalone ? 15 : 0;   // installed app: lock by default
  return (LOCK_CHOICES as readonly number[]).includes(n) ? n : standalone ? 15 : 0;
}
/** Should the app sign out now? `last` is when the owner last touched it (ms). A missing or future time counts as "just now". */
export function shouldLock(last: number, now: number, minutes: number): boolean {
  if (!minutes || !Number.isFinite(last) || last <= 0 || last > now) return false;
  return now - last > minutes * 60_000;
}

export type Platform = 'ios' | 'android' | 'desktop';
export function platformOf(ua: string): Platform {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && /Mobile/i.test(ua))) return 'ios';
  return /Android/i.test(ua) ? 'android' : 'desktop';
}

/** Why this device cannot receive notifications yet, in plain words ('' = it can). */
export function pushBlocker(env: { hasSw: boolean; hasPush: boolean; hasNotification: boolean; platform: Platform; standalone: boolean; permission: string }): string {
  if (!env.hasSw || !env.hasPush || !env.hasNotification) {
    return env.platform === 'ios' && !env.standalone
      ? 'On iPhone and iPad, notifications only work after you add the Admin app to your Home Screen (Share, then Add to Home Screen), then open it from there.'
      : 'This browser cannot receive push notifications. Try Chrome, Edge, Firefox or Safari 16.4 or newer.';
  }
  if (env.permission === 'denied') return 'Notifications are blocked for this site. Allow them in your browser or phone settings, then come back.';
  return '';
}
