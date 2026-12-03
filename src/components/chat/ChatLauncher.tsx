// src/components/chat/ChatLauncher.tsx
//
// The floating button that opens the chat: unread badge, a gentle pulse until the visitor has opened
// it once, and a single friendly nudge bubble per browser session (never while the chat is open,
// dismissible, and gone for good once they have talked to it).
'use client';

import { forwardRef, useEffect, useState } from 'react';
import { safeLocal, safeSession } from '@/lib/safeStorage';

const SEEN_KEY = 'sys_chat_seen';
const NUDGE_KEY = 'sys_chat_nudged';
const NUDGE_AFTER_MS = 22_000;
const NUDGE_FOR_MS = 14_000;

interface Props {
  unread: number;
  onOpen: () => void;
  /** True when the visitor has already had a conversation here, so a nudge would be noise. */
  hasHistory: boolean;
}

const ChatLauncher = forwardRef<HTMLButtonElement, Props>(function ChatLauncher({ unread, onOpen, hasHistory }, ref) {
  const [seen, setSeen] = useState(true); // pulse only until they have ever opened it (avoids a flash on SSR)
  const [nudge, setNudge] = useState(false);

  useEffect(() => {
    setSeen(safeLocal.get(SEEN_KEY) === '1');
  }, []);

  useEffect(() => {
    if (hasHistory || safeSession.get(NUDGE_KEY) || safeLocal.get(SEEN_KEY) === '1') return;
    let hide: number | undefined;
    const show = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      safeSession.set(NUDGE_KEY, '1');
      setNudge(true);
      hide = window.setTimeout(() => setNudge(false), NUDGE_FOR_MS);
    }, NUDGE_AFTER_MS);
    return () => {
      window.clearTimeout(show);
      if (hide) window.clearTimeout(hide);
    };
  }, [hasHistory]);

  const open = () => {
    safeLocal.set(SEEN_KEY, '1');
    setSeen(true);
    setNudge(false);
    onOpen();
  };

  return (
    <div className="fixed z-[60] flex flex-col items-end gap-2 max-sm:bottom-[calc(max(1rem,env(safe-area-inset-bottom))+var(--bar-h,0px))] max-sm:right-4 transition-[bottom] duration-500 sm:bottom-5 sm:right-5">
      {nudge && (
        <div role="status" className="animate-nudge-in relative max-w-[16rem] rounded-2xl rounded-br-md border border-accent/30 bg-zinc-900/95 py-3 pl-4 pr-9 font-sans text-xs leading-relaxed text-zinc-200 shadow-2xl backdrop-blur-xl">
          <button type="button" onClick={open} className="cursor-pointer text-left">
            Need a hand? Ask me anything — or tell me where to go and I’ll take you there.
          </button>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setNudge(false)}
            className="absolute right-1.5 top-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
          ><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        </div>
      )}
      <button
        ref={ref}
        type="button"
        onClick={open}
        aria-label={unread > 0 ? `Open chat assistant, ${unread} unread` : 'Open chat assistant'}
        className={`group relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-strong text-zinc-950 shadow-[0_8px_24px_-6px_rgba(var(--accent-rgb),0.7)] ring-1 ring-white/25 transition-all duration-300 hover:-translate-y-0.5 hover:scale-105 active:scale-95 max-sm:h-12 max-sm:w-12 ${
          seen ? '' : 'animate-ring'
        }`}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="transition-transform duration-300 group-hover:rotate-[-6deg]">
          <path d="M12 2.8c-5 0-9 3.5-9 7.9 0 2.4 1.2 4.500 3.100 5.900L5.200 21l4-2.100c.9.2 1.800.3 2.800.3 5 0 9-3.500 9-7.900S17 2.800 12 2.800Z" fill="currentColor" />
          <circle cx="8.600" cy="10.600" r="1.250" fill="rgb(var(--accent-rgb))" />
          <circle cx="15.400" cy="10.600" r="1.250" fill="rgb(var(--accent-rgb))" />
          <path d="M8.800 13.600c.8 1.200 1.900 1.800 3.200 1.800s2.400-.6 3.200-1.800" stroke="rgb(var(--accent-rgb))" strokeWidth="1.500" strokeLinecap="round" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 font-sans text-[11px] font-bold text-black shadow">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
    </div>
  );
});

export default ChatLauncher;
