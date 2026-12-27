// src/components/art/studio/HistoryList.tsx: every step you have taken, in plain words. Tap one to go back to it (Redo still works afterwards).
'use client';

import type { Doc } from '@/lib/designStudio/model';
import { historySteps } from '@/lib/designStudio/history';
import { Box, btn } from './studioUi';

export default function HistoryList({ past, now, future, jump }: { past: Doc[]; now: Doc; future: number; jump: (back: number) => void }) {
  const steps = historySteps(past, now, 30);
  return (
    <Box title="History" hint="Tap a step to go back to how the design looked then. You can still redo afterwards.">
      <ol className="max-h-56 space-y-1 overflow-auto pr-1" aria-label="History steps">
        {steps.map((s, i) => (
          <li key={`${i}-${s.back}`}><button type="button" aria-current={s.back === 0 ? 'step' : undefined} disabled={s.back === 0} onClick={() => jump(s.back)} className={`${btn} w-full !justify-start !px-3 ${s.back === 0 ? '!border-accent/60 !text-accent disabled:!opacity-100' : ''}`}>
            <span className="truncate">{s.label}</span>{s.back === 0 && <span className="ml-auto text-[11px] text-zinc-400">now</span>}</button></li>
        ))}
      </ol>
      {future > 0 && <p className="text-[11px] text-zinc-500">{future} step{future === 1 ? '' : 's'} ahead (use Redo).</p>}
    </Box>
  );
}
