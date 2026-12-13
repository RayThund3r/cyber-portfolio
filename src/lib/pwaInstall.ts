// src/lib/pwaInstall.ts — "install this site as an app". Chrome and Edge (Android and desktop) hand the page an install prompt that
// must be kept until the visitor asks for it; iPhone Safari has no prompt, so it gets a one-line instruction instead.
// Nothing here runs on the server.

interface InstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export type InstallState = 'prompt' | 'ios' | 'none';

let deferred: InstallPromptEvent | null = null;
let installed = false;
let started = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** True when the site is already running as an installed app (so no install button is needed). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try { if (window.matchMedia('(display-mode: standalone)').matches) return true; } catch { /* old browser */ }
  return (navigator as unknown as { standalone?: boolean }).standalone === true;
}

/** iPhone / iPad Safari (the only place the "Share -> Add to Home Screen" route is needed). */
export function isIosSafari(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|Line\//.test(ua);
}

/** Call once, as early as possible, so the browser's prompt is not missed. Safe to call again. */
export function initInstall(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPromptEvent; emit(); });
  window.addEventListener('appinstalled', () => { installed = true; deferred = null; emit(); });
}

export function installState(): InstallState {
  if (typeof window === 'undefined' || installed || isStandalone()) return 'none';
  if (deferred) return 'prompt';
  return isIosSafari() ? 'ios' : 'none';
}

export function subscribeInstall(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; }

/** Opens the browser's own install dialog. 'unavailable' when there is nothing to show (then use the iPhone instructions). */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const d = deferred;
  if (!d) return 'unavailable';
  deferred = null; // a prompt can only be used once
  emit();
  try { await d.prompt(); const c = await d.userChoice; if (c.outcome === 'accepted') installed = true; emit(); return c.outcome; } catch { emit(); return 'dismissed'; }
}
