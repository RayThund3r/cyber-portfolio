// src/components/builder/AIPanel.tsx — dedicated AI assistant: chat, file uploads (images, PDF, Word, PowerPoint, text), undo.
'use client';

import { useEffect, useRef, useState } from 'react';
import { applyOps, localAssistant } from '@/lib/builder/ops';
import { post, fileToPacked } from './lib';
import type { EditorApi } from './editorApi';

import { IconCart, IconCheck, IconCheckCircle, IconClose, IconCode, IconCopy, IconDesktop, IconEye, IconEyeOff, IconImage, IconLayers, IconLock, IconPalette, IconPaperclip, IconPencil, IconPhone, IconPlus, IconSettings, IconSparkle, IconTablet, IconTrash, IconWarn, IconBulb, IconFolder } from './icons';
interface Msg { id: number; role: 'user' | 'assistant'; text: string; chips?: string[]; applied?: string[]; notes?: string[]; undoable?: boolean; offline?: boolean }
interface Pending { name: string; mime: string; data: string; assetId?: string; thumb?: string }

const MAX_FILES = 6;
const MAX_BYTES = 10 * 1024 * 1024;
const EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const IDEAS: { label: string; hint: string; prompt: string }[] = [
  { label: 'Audit my site', hint: 'Find and fix the biggest problems', prompt: 'Audit my site and fix the biggest problems' },
  { label: 'Write my text', hint: 'Headlines, about, services', prompt: 'Write all the text for my business. Ask me nothing, use what the site already says and make it sound professional.' },
  { label: 'Get found on Google', hint: 'Better title and description', prompt: 'Write a better title and description so people find me on Google' },
  { label: 'Make it premium', hint: 'Cleaner, more modern look', prompt: 'Make the whole site look more premium and modern' },
  { label: 'Translate', hint: 'Whole site into Kiswahili', prompt: 'Translate the whole site into Kiswahili' },
  { label: 'Add pricing', hint: '3 plans in UGX', prompt: 'Add a pricing section with 3 plans in UGX' },
  { label: 'Punchier headlines', hint: 'Shorter and clearer', prompt: 'Rewrite my headlines to be shorter and punchier' },
  { label: 'Build from a file', hint: 'Attach a menu, PDF or price list', prompt: 'Build the whole website from the document I attached' },
];

export default function AIPanel({ api }: { api: EditorApi }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, role: 'assistant', text: 'Hi, I’m your website assistant. Tell me what you need in plain words. I can write your text, restyle sections, translate, or build the site from a menu, price list or photos you attach.' }]);
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<Pending[]>([]);
  const [busy, setBusy] = useState('');
  const [allowCode, setAllowCode] = useState(false);
  const [drag, setDrag] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const ac = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const idc = useRef(1);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const push = (m: Omit<Msg, 'id'>) => setMsgs((x) => [...x, { ...m, id: idc.current++ }]);

  const addFiles = async (list: FileList | File[]) => {
    const arr = Array.from(list);
    if (files.length + arr.length > MAX_FILES) { push({ role: 'assistant', text: `You can attach up to ${MAX_FILES} files at a time.` }); return; }
    setBusy('Reading your files…');
    const out: Pending[] = [];
    for (const f of arr) {
      try {
        const ext = f.name.split('.').pop()?.toLowerCase() || '';
        const mime = f.type || EXT_MIME[ext] || '';
        if (f.size > MAX_BYTES) throw new Error('over 10 MB');
        if (mime.startsWith('image/')) {
          if (!api.isProject) throw new Error('pictures can only be added inside a customer project');
          const up = await api.upload(f); // compressed + saved to the media library so the AI can place it on the site
          out.push({ name: f.name, mime: up.mime, data: up.data, assetId: up.id, thumb: up.dataUrl });
        } else if (EXT_MIME[ext] || mime === 'application/pdf' || mime.startsWith('text/')) {
          const p = await fileToPacked(f);
          out.push({ name: f.name, mime: EXT_MIME[ext] || mime, data: p.data });
        } else throw new Error('unsupported type');
      } catch (e: any) { push({ role: 'assistant', text: `I couldn’t use “${f.name}” (${e.message}).` }); }
    }
    setFiles((x) => [...x, ...out]);
    setBusy('');
  };

  const applyConfig = (next: any) => api.edit('ai', (c) => { Object.assign(c, JSON.parse(JSON.stringify(next))); });

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if ((!text && !files.length) || busy) return;
    const mine = files;
    const history = msgs.filter((m) => m.id !== 0).slice(-10).map((m) => ({ role: m.role, text: m.text }));
    push({ role: 'user', text: text || '(see attached files)', chips: mine.map((f) => f.name) });
    setInput(''); setFiles([]); setBusy('Thinking…');
    const ctl = new AbortController(); ac.current = ctl;
    const slow = setTimeout(() => setBusy('Working on a big job — this can take up to a minute…'), 6000);
    try {
      const d = await post('/api/builder/ai', { id: api.projectId, key: api.projectKey, prompt: text || 'Use the attached files to improve my website.', history, attachments: mine.map(({ name, mime, data, assetId }) => ({ name, mime, data, assetId })), config: api.cfg, allowCode }, ctl.signal);
      const changed = d.applied?.length > 0;
      if (changed) applyConfig(d.config);
      setLeft(typeof d.remaining === 'number' ? d.remaining : null);
      push({ role: 'assistant', text: d.message, applied: d.applied, notes: [...(d.notes || []), ...(d.skipped?.length ? [`Skipped ${d.skipped.length} change(s) that were not allowed or not valid.`] : [])], undoable: changed });
    } catch (e: any) {
      if (e.name === 'AbortError') push({ role: 'assistant', text: 'Stopped.' });
      else if (e.data?.code === 'no_ai') {
        // No AI key on the server → the built-in assistant still handles simple commands
        const r = localAssistant(text, api.cfg);
        const res = applyOps(api.cfg, r.ops, { allowCode: true });
        if (r.ops.length && res.applied.length) applyConfig(res.config);
        push({ role: 'assistant', text: r.message + (mine.length ? '\n\n(I can’t read uploaded files until the owner connects an AI key.)' : ''), applied: res.applied, undoable: res.applied.length > 0, offline: true });
      } else push({ role: 'assistant', text: e.message || 'Something went wrong. Please try again.' });
    } finally { clearTimeout(slow); setBusy(''); ac.current = null; }
  };

  const undoMsg = (id: number) => { api.undo(); setMsgs((x) => x.map((m) => (m.id === id ? { ...m, undoable: false, text: m.text + '\n\n↶ Undone.' } : m))); };
  const disabled = api.locked || !api.isProject;

  return (
    <div className="relative flex flex-col h-full min-h-0" onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}>
      {!api.isProject && <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded p-2 mb-2">The AI assistant works inside customer projects.</p>}
      <div className="flex-1 min-h-0 overflow-y-auto sb-slim space-y-3 pr-1" role="log" aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] whitespace-pre-wrap px-3.5 py-2.5 text-[13px] leading-relaxed ${m.role === 'user' ? 'rounded-2xl rounded-br-md bg-accent-strong text-black' : 'rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.04] text-zinc-100'}`}>
              {m.text}
              {m.chips && m.chips.length > 0 && <div className="flex flex-wrap gap-1 mt-1.5">{m.chips.map((c) => <span key={c} className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono inline-flex items-center gap-1"><IconPaperclip size={11} /> {c}</span>)}</div>}
              {m.applied && m.applied.length > 0 && <ul className="mt-2.5 space-y-1 rounded-xl bg-emerald-400/[0.07] p-2.5 text-[11px] text-emerald-300">{m.applied.map((a) => <li key={a} className="flex gap-1.5"><IconCheck size={12} className="mt-0.5 shrink-0" /><span>{a}</span></li>)}</ul>}
              {m.notes?.map((n) => <div key={n} className="mt-1 text-[11px] text-amber-300 flex items-center gap-1"><IconWarn size={12} /> {n}</div>)}
              {m.offline && <div className="mt-1 text-[10px] font-mono text-zinc-400">built-in assistant (AI not connected)</div>}
              {m.undoable && <button onClick={() => undoMsg(m.id)} className="mt-2 rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:border-accent/60 hover:text-white cursor-pointer">Undo this change</button>}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-zinc-400" role="status"><span className="flex gap-1" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent motion-reduce:animate-none" style={{ animationDelay: `${i * 160}ms` }} />)}</span><span className="flex-1">{busy}</span>{ac.current && <button className="cursor-pointer text-zinc-300 underline-offset-2 hover:underline" onClick={() => ac.current?.abort()}>Stop</button>}</div>}
        {msgs.length === 1 && !busy && <div className="pt-1"><div className="mb-2 text-[11px] font-medium text-zinc-500">Try one of these</div><div className="grid grid-cols-2 gap-2">{IDEAS.map((i) => <button key={i.label} disabled={disabled} onClick={() => send(i.prompt)} className="group rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-accent/50 hover:bg-accent/[0.06] disabled:opacity-40 cursor-pointer"><span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100"><IconSparkle size={12} className="text-accent" />{i.label}</span><span className="mt-1 block text-[11px] leading-snug text-zinc-500">{i.hint}</span></button>)}</div></div>}
        <div ref={end} />
      </div>

      {drag && <div className="absolute inset-2 z-20 rounded-xl border-2 border-dashed border-accent bg-accent/10 flex items-center justify-center text-sm text-accent pointer-events-none">Drop files for the AI to read</div>}

      <div className="mt-2 space-y-2.5 border-t border-white/10 pt-3">
        {files.length > 0 && <div className="flex flex-wrap gap-1.5">{files.map((f, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] py-0.5 pl-2 pr-1 text-[11px]">{f.thumb ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.thumb} alt="" className="w-4 h-4 rounded object-cover" /> : <IconFolder size={13} />}{f.name.slice(0, 22)}<button aria-label={`Remove ${f.name}`} className="px-1 text-zinc-400 hover:text-white cursor-pointer" onClick={() => setFiles((x) => x.filter((_, k) => k !== i))}><IconClose size={12} /></button></span>)}</div>}
        <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-zinc-400"><input type="checkbox" className="mt-0.5 accent-cyan-400" checked={allowCode} onChange={(e) => setAllowCode(e.target.checked)} /><span>Allow custom code (CSS, JS, HTML)<span className="block text-zinc-600">Off by default for safety</span></span></label>
        <div className="flex items-end gap-1.5 rounded-2xl border border-white/10 bg-zinc-950 p-1.5 transition focus-within:border-accent/70">
          <label className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-zinc-400 hover:bg-white/[0.06] hover:text-white ${disabled ? 'pointer-events-none opacity-40' : ''}`} title="Attach a picture, PDF, Word, PowerPoint or text file">
            <IconPaperclip size={17} /><input type="file" multiple className="hidden" accept="image/*,.pdf,.docx,.pptx,.txt,.md,.csv,.json" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
          </label>
          <textarea value={input} disabled={disabled} rows={2} placeholder="Ask for anything. Enter to send." aria-label="Message to the AI assistant"
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => { const fs = Array.from(e.clipboardData.files); if (fs.length) { e.preventDefault(); addFiles(fs); } }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            className="min-h-10 flex-1 resize-none bg-transparent px-1.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none disabled:opacity-50" />
          <button disabled={disabled || !!busy || (!input.trim() && !files.length)} onClick={() => send()} className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-accent-strong text-black transition hover:brightness-110 disabled:opacity-30" aria-label="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg></button>
        </div>
        {left !== null && <div className="text-[10px] font-mono text-zinc-500 text-right">{left} AI request{left === 1 ? '' : 's'} left today</div>}
      </div>
    </div>
  );
}
