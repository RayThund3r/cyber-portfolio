// src/components/chat/TourDock.tsx
//
// A small control that stays on screen while a guided tour is running and the chat window is closed (on phones the chat covers the
// page, so it tucks itself away at each stop). Next / Previous / End work without reopening the chat.
'use client';

import Icon from '@/components/ui/Icon';

interface Props { n: number; of: number; title: string; onSend: (t: string) => void; onOpen: () => void }

export default function TourDock({ n, of, title, onSend, onOpen }: Props) {
  const b = 'inline-flex h-10 min-w-10 cursor-pointer items-center justify-center rounded-full px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  return (
    <div role="group" aria-label="Guided tour controls" className="fixed bottom-4 left-1/2 z-[60] flex max-w-[calc(100vw-6.5rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-accent/40 bg-zinc-950/95 p-1 pl-3 shadow-2xl shadow-black/60 backdrop-blur sm:bottom-6">
      <button type="button" onClick={onOpen} className="min-w-0 cursor-pointer truncate text-left text-xs text-zinc-300" aria-label="Open the chat">
        <span className="font-mono text-accent">{n}/{of}</span> <span className="hidden sm:inline">{title}</span>
      </button>
      <button type="button" disabled={n <= 1} onClick={() => onSend('Previous stop')} className={`${b} border border-white/10 text-zinc-200 hover:border-accent/60 disabled:cursor-not-allowed disabled:opacity-40`} aria-label="Previous stop">Back</button>
      <button type="button" onClick={() => onSend(n >= of ? 'End tour' : 'Next stop')} className={`${b} bg-accent-strong text-black hover:brightness-110`} aria-label={n >= of ? 'Finish the tour' : 'Next stop'}>{n >= of ? 'Finish' : 'Next'}</button>
      <button type="button" onClick={() => onSend('End tour')} className={`${b} text-zinc-400 hover:text-white`} aria-label="End the tour"><Icon name="close" size={14} /></button>
    </div>
  );
}
