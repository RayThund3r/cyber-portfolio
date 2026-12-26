'use client';
// src/components/admin/AdminAppRegister.tsx: runs on every admin page. Registers the admin app's own worker (scope /admin), remembers the
// browser's install prompt for the "Install" button, and signs the owner out after the chosen time away (default 15 minutes in the installed app).
import { useEffect } from 'react';
import { lockMinutes, shouldLock } from '@/lib/pwa/adminApp';

export const LAST_KEY = 'admin.lastActive', LOCK_KEY = 'admin.lockMin';
const safe = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const standalone = () => { try { return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true; } catch { return false; } };

export default function AdminAppRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin', updateViaCache: 'none' }).catch(() => undefined);
    const onPrompt = (e: Event) => { e.preventDefault(); (window as unknown as { __adminInstall?: Event }).__adminInstall = e; window.dispatchEvent(new Event('admin-install-ready')); };
    window.addEventListener('beforeinstallprompt', onPrompt);

    let lastWrite = 0;
    const touch = () => { const n = Date.now(); if (n - lastWrite > 15_000) { lastWrite = n; safe.set(LAST_KEY, String(n)); } };
    const check = async () => {
      const mins = lockMinutes(safe.get(LOCK_KEY), standalone()), last = Number(safe.get(LAST_KEY));
      if (shouldLock(last, Date.now(), mins)) {
        safe.set(LAST_KEY, String(Date.now()));
        try { await fetch('/api/admin', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-admin': '1' }, body: JSON.stringify({ action: 'logout' }) }); } catch { /* offline: the 8-hour cookie limit still applies */ }
        location.reload();
      } else touch();
    };
    const onVis = () => { if (document.visibilityState === 'visible') void check(); else { lastWrite = 0; touch(); } };
    void check();
    const evs: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll'];
    evs.forEach((n) => window.addEventListener(n, touch, { passive: true }));
    document.addEventListener('visibilitychange', onVis);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); evs.forEach((n) => window.removeEventListener(n, touch)); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  return null;
}
