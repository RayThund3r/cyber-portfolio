// src/components/ui/PwaRegister.tsx — starts the offline helper (/sw.js) and catches the browser's install prompt. Renders nothing.
'use client';

import { useEffect } from 'react';
import { initInstall } from '@/lib/pwaInstall';

const STAMP = 'sys:offline-copy';
const DAY = 24 * 60 * 60 * 1000;

export default function PwaRegister() {
  useEffect(() => {
    initInstall();
    // Only on the real site (https) and never in development, where an old worker would get in the way of hot reload.
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let gone = false;
    const start = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then((reg) => {
        if (gone) return;
        // Ask for a fresh copy of the offline page (it shows your current phone numbers) at most once a day.
        try {
          const last = Number(localStorage.getItem(STAMP) || 0);
          if (reg.active && Date.now() - last > DAY) { reg.active.postMessage({ type: 'refresh-offline' }); localStorage.setItem(STAMP, String(Date.now())); }
        } catch { /* storage blocked: it will refresh with the next release instead */ }
      }).catch(() => undefined);
    };
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true });
    return () => { gone = true; window.removeEventListener('load', start); };
  }, []);
  return null;
}
