// src/components/ui/InstallButton.tsx — "INSTALL_APP" in the footer. Shown only when the browser can install the site (or on iPhone,
// where it explains how). Hidden once the site is already installed.
'use client';

import { useState, useSyncExternalStore } from 'react';
import Icon from '@/components/ui/Icon';
import { installState, promptInstall, subscribeInstall, type InstallState } from '@/lib/pwaInstall';

export default function InstallButton() {
  const state = useSyncExternalStore<InstallState>(subscribeInstall, installState, () => 'none');
  const [hint, setHint] = useState(false);
  if (state === 'none') return null;
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="hit py-1 transition-colors hover:text-accent"
        aria-expanded={state === 'ios' ? hint : undefined}
        onClick={() => { if (state === 'prompt') void promptInstall(); else setHint((v) => !v); }}
      >
        <Icon name="download" size={12} className="mr-1 align-[-1px]" />INSTALL_APP
      </button>
      {state === 'ios' && hint && (
        <span role="status" className="absolute bottom-full right-0 z-10 mb-2 w-56 rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-left text-[11px] normal-case leading-snug text-zinc-300 shadow-lg">
          Tap the Share button in Safari, then choose Add to Home Screen.
        </span>
      )}
    </span>
  );
}
