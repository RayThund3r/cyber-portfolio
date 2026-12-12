// src/components/builder/FieldForm.tsx — renders ANY schema fields as a friendly, no-code form.
'use client';

import { iconHtml, PICKABLE_ICONS } from '@/lib/icons';
import { useState } from 'react';
import type { Field } from '@/lib/builder/schema';
import Icon from '@/components/ui/IconAny';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useSortable } from './useSortable';
import { cloudTokenFrom, cloudVerifier, loginHash, passwordStrength, passwordWeakness, suggestPasscode, stretch } from '@/lib/builder/sha256';

import { IconCart, IconCheck, IconCheckCircle, IconClose, IconCode, IconCopy, IconDesktop, IconEye, IconEyeOff, IconImage, IconLayers, IconLock, IconPalette, IconPaperclip, IconPencil, IconPhone, IconPlus, IconSettings, IconSparkle, IconTablet, IconTrash, IconWarn, IconBulb, IconFolder, IconArrowUp, IconArrowDown, IconExternal } from './icons';
export interface FormCtx {
  sections: { id: string; label: string }[];          // for "link to a section" pickers
  assets: Record<string, string>;                      // asset id → data URL (preview)
  upload: ((file: File) => Promise<string>) | null;    // returns asset id; null = URLs only
  disabled: boolean;
  /** Pro sites: the site key that salts the owner-passcode hash. */
  siteKey?: string;
  /** Pro sites: words the owner passcode must not contain (business name, phone…). */
  avoid?: string[];
}

const inp = 'w-full bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-accent disabled:opacity-50';
const small = 'px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] text-zinc-300 hover:border-accent/50 hover:text-white disabled:opacity-30 cursor-pointer';


export const resolveImg = (v: string, assets: Record<string, string>) => (v?.startsWith('asset:') ? assets[v.slice(6)] || '' : v || '');

export function FieldForm({ fields, value, onChange, ctx, tag }: {
  fields: Field[]; value: Record<string, any>; onChange: (v: Record<string, any>, tag: string) => void; ctx: FormCtx; tag: string;
}) {
  return (
    <div className="space-y-3">
      {fields.filter((f) => !f.hidden).map((f) => (
        <FieldRow key={f.key} f={f} v={value[f.key]} ctx={ctx} tag={`${tag}.${f.key}`} set={(nv, t) => onChange({ ...value, [f.key]: nv }, t)} setMany={(patch, t) => onChange({ ...value, ...patch }, t)} />
      ))}
    </div>
  );
}

function Label({ f, children }: { f: Field; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-zinc-300 mb-1.5">{f.label}</span>
      {children}
      {f.help && <span className="block text-[11px] text-zinc-500 mt-1">{f.help}</span>}
    </label>
  );
}

function FieldRow({ f, v, set, setMany, ctx, tag }: { f: Field; v: any; set: (v: any, tag: string) => void; setMany: (patch: Record<string, any>, tag: string) => void; ctx: FormCtx; tag: string }) {
  const dis = ctx.disabled;
  switch (f.type) {
    case 'text':
      return <Label f={f}><input className={inp} disabled={dis} value={v ?? ''} maxLength={f.max} placeholder={f.placeholder} onChange={(e) => set(e.target.value, tag)} /></Label>;
    case 'textarea':
      return <Label f={f}><textarea className={inp} rows={3} disabled={dis} value={v ?? ''} maxLength={f.max} placeholder={f.placeholder} onChange={(e) => set(e.target.value, tag)} /></Label>;
    case 'number':
      return <Label f={f}><input type="number" inputMode="decimal" className={inp} disabled={dis} min={f.min} max={f.max} value={v ?? ''} onChange={(e) => set(e.target.value === '' ? '' : Number(e.target.value), tag)} /></Label>;
    case 'passcode':
      return <PasscodeField f={f} v={v} setMany={(patch) => setMany(patch, tag)} ctx={ctx} />;
    case 'code':
      return <Label f={f}><textarea className={`${inp} font-mono text-xs leading-5`} rows={8} spellCheck={false} wrap="off" disabled={dis} value={v ?? ''} maxLength={f.max} onChange={(e) => set(e.target.value, tag)} /></Label>;
    case 'select':
      return <Label f={f}><select className={inp} disabled={dis} value={v ?? f.def} onChange={(e) => set(e.target.value, tag)}>{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Label>;
    case 'toggle':
      return (
        <label className="flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
          <input type="checkbox" disabled={dis} checked={!!v} onChange={(e) => set(e.target.checked, tag)} className="w-4 h-4 accent-accent" />
          {f.label}
        </label>
      );
    case 'color':
      return (
        <Label f={f}>
          <span className="flex items-center gap-2">
            <input type="color" disabled={dis} value={v || '#000000'} onChange={(e) => set(e.target.value, tag)} className="w-10 h-9 rounded border border-zinc-700 bg-transparent cursor-pointer" />
            <code className="text-xs text-zinc-400">{v}</code>
          </span>
        </Label>
      );
    case 'emoji': {
      const cur = iconHtml(String(v ?? '')) ? String(v) : '';
      return (
        <Label f={f}>
          <span className="flex flex-wrap gap-1" role="group" aria-label={f.label}>
            {PICKABLE_ICONS.map((n) => (
              <button
                type="button"
                key={n}
                disabled={dis}
                aria-label={n.replace(/-/g, ' ')}
                aria-pressed={cur === n}
                title={n.replace(/-/g, ' ')}
                onClick={() => set(n, tag)}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${cur === n ? 'bg-accent/20 text-accent' : 'text-zinc-300 hover:bg-zinc-800'}`}
                dangerouslySetInnerHTML={{ __html: iconHtml(n, '18px') }}
              />
            ))}
          </span>
        </Label>
      );
    }
    case 'url':
      return (
        <Label f={f}>
          <input className={inp} disabled={dis} value={v ?? ''} placeholder="https://…  or  #  or  mailto:you@mail.com" onChange={(e) => set(e.target.value, tag)} />
          <select aria-label="Link to a section" className={`${inp} mt-1.5 text-xs`} disabled={dis} value="" onChange={(e) => e.target.value && set(e.target.value, tag)}>
            <option value="">↳ or link to a section of this site…</option>
            <option value="#">Top of the page</option>
            {ctx.sections.map((s) => <option key={s.id} value={`#sec-${s.id}`}>{s.label}</option>)}
          </select>
        </Label>
      );
    case 'image':
      return <ImageField f={f} v={v} set={(nv) => set(nv, tag)} ctx={ctx} />;
    case 'list':
      return <ListField f={f} items={Array.isArray(v) ? v : []} set={(nv, t) => set(nv, t)} ctx={ctx} tag={tag} />;
  }
}

function ImageField({ f, v, set, ctx }: { f: Field; v: string; set: (v: string) => void; ctx: FormCtx }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const src = resolveImg(v, ctx.assets);
  const pick = async (file?: File) => {
    if (!file || !ctx.upload) return;
    setBusy(true); setErr(null);
    try { set(`asset:${await ctx.upload(file)}`); } catch (e: any) { setErr(e.message || 'Upload failed'); } finally { setBusy(false); }
  };
  const dd = useSiteSettings().features.dragDrop;
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={dd ? (e) => { if (ctx.upload && !ctx.disabled && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } } : undefined}
      onDragLeave={dd ? () => setOver(false) : undefined}
      onDrop={dd ? (e) => { e.preventDefault(); setOver(false); if (!ctx.disabled) pick(e.dataTransfer.files?.[0]); } : undefined}
      className={over ? 'rounded-lg bg-accent/10 outline outline-2 outline-dashed outline-accent outline-offset-4' : undefined}
    >
      <span className="block text-xs font-medium text-zinc-300 mb-1.5">{f.label}{dd && ctx.upload && !ctx.disabled && <span className="text-zinc-600"> · or drop a picture here</span>}</span>
      <div className="flex gap-3 items-start">
        <div className="w-20 h-16 rounded border border-zinc-800 bg-zinc-900 overflow-hidden flex-none flex items-center justify-center text-zinc-600 text-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : 'none'}
        </div>
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="flex flex-wrap gap-1.5">
            {ctx.upload && (
              <label className={`${small} ${ctx.disabled || busy ? 'opacity-40 pointer-events-none' : ''}`}>
                {busy ? 'Uploading…' : 'Upload picture'}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            )}
            {v && <button type="button" disabled={ctx.disabled} className={small} onClick={() => set('')}>Remove</button>}
          </div>
          <input className={`${inp} text-xs`} disabled={ctx.disabled} placeholder="…or paste a picture link (https://…)" value={v?.startsWith('asset:') ? '' : v ?? ''} onChange={(e) => set(e.target.value.trim())} />
          {err && <p role="alert" className="text-[11px] text-red-400">{err}</p>}
          {!ctx.upload && <p className="text-[11px] text-zinc-500">Templates use picture links.</p>}
        </div>
      </div>
    </div>
  );
}

function ListField({ f, items, set, ctx, tag }: { f: Field; items: Record<string, any>[]; set: (v: any, tag: string) => void; ctx: FormCtx; tag: string }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const max = f.max ?? 12;
  const blank = () => Object.fromEntries(f.fields!.map((x) => [x.key, x.type === 'list' ? [] : x.def ?? (x.type === 'toggle' ? false : '')]));
  const titleOf = (it: Record<string, any>, i: number) => String(it[f.titleKey || f.fields![0].key] || '').slice(0, 40) || `${f.itemLabel || 'Item'} ${i + 1}`;
  const dd = useSiteSettings().features.dragDrop; // OPTIONAL (Admin → SETTINGS): drag handle on top of the arrow buttons
  const sort = useSortable({
    count: items.length, disabled: ctx.disabled || !dd,
    onReorder: (from, to) => { const n = [...items]; const [m] = n.splice(from, 1); n.splice(to, 0, m); set(n, `${tag}.move`); setOpenIdx(to); },
  });
  const move = (i: number, d: number) => { const n = [...items]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; set(n, `${tag}.move`); setOpenIdx(j); };

  return (
    <div className="rounded-lg border border-zinc-800 p-3 bg-zinc-900/30">
      <div className="text-xs font-medium text-zinc-300 mb-2">{f.label} <span className="text-zinc-600">({items.length}/{max})</span></div>
      {dd && <span className="sr-only" role="status">{sort.status}</span>}
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} {...(dd ? sort.itemProps(i) : {})} className="rounded border border-zinc-800 bg-zinc-950">
            <div className="flex items-center gap-1 px-2 py-1.5">
              {dd && items.length > 1 && <button {...sort.handleProps(i)} aria-label="Drag to reorder" className="flex h-8 w-6 flex-none items-center justify-center rounded text-zinc-500 hover:text-accent"><Icon name="grip" size={16} /></button>}
              <button type="button" className="flex-1 text-left text-xs text-zinc-200 truncate cursor-pointer" onClick={() => setOpenIdx(openIdx === i ? null : i)} aria-expanded={openIdx === i}>
                {openIdx === i ? '▾' : '▸'} {titleOf(it, i)}
              </button>
              <button type="button" aria-label="Move up" disabled={ctx.disabled || i === 0} className={small} onClick={() => move(i, -1)}><IconArrowUp size={14} /></button>
              <button type="button" aria-label="Move down" disabled={ctx.disabled || i === items.length - 1} className={small} onClick={() => move(i, 1)}><IconArrowDown size={14} /></button>
              <button type="button" aria-label="Remove" disabled={ctx.disabled} className={small} onClick={() => { set(items.filter((_, k) => k !== i), `${tag}.del`); setOpenIdx(null); }}><IconTrash size={14} /></button>
            </div>
            {openIdx === i && (
              <div className="p-3 border-t border-zinc-800">
                <FieldForm fields={f.fields!} value={it} ctx={ctx} tag={`${tag}.${i}`} onChange={(nv, t) => set(items.map((x, k) => (k === i ? nv : x)), t)} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <button type="button" disabled={ctx.disabled || items.length >= max} className={`${small} mt-2`} onClick={() => { set([...items, blank()], `${tag}.add`); setOpenIdx(items.length); }}>
        + Add {f.itemLabel?.toLowerCase() || 'item'}
      </button>
    </div>
  );
}

/** Only a stretched (PBKDF2) hash of the passcode is ever stored (the plain text never leaves this component). */
const METER: Record<number, string> = { 1: 'bg-red-500', 2: 'bg-amber-400', 3: 'bg-emerald-400', 4: 'bg-emerald-500' };
function PasscodeField({ f, v, setMany, ctx }: { f: Field; v: string; setMany: (patch: Record<string, string>) => void; ctx: FormCtx }) {
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const st = passwordStrength(val, ctx.avoid);
  const save = () => {
    const weak = passwordWeakness(val, ctx.avoid); if (weak) { setErr(weak); return; }
    if (!ctx.siteKey) { setErr('Not ready yet — try again in a moment.'); return; }
    // ONE deliberately slow computation (PBKDF2, ~0.2 s) gives the public login verifier and the cloud key. The passcode itself is never stored.
    setBusy(true); setErr('');
    setTimeout(() => {
      const k = stretch(ctx.siteKey!, val);
      setMany({ [f.key]: loginHash(k), ...(f.companion ? { [f.companion]: cloudVerifier(cloudTokenFrom(k)) } : {}), ...(f.scheme ? { [f.scheme]: '2' } : {}) });
      setVal(''); setBusy(false);
    }, 30);
  };
  const clear = () => setMany({ [f.key]: '', ...(f.companion ? { [f.companion]: '' } : {}), ...(f.scheme ? { [f.scheme]: '' } : {}) });
  return (
    <div>
      <span className="block text-xs font-medium text-zinc-300 mb-1.5">{f.label}</span>
      <p className={`text-xs mb-2 ${v ? 'text-emerald-300' : 'text-zinc-400'}`}>{v ? 'Your own passcode is set (stored scrambled — nobody can read it back).' : 'No passcode set yet — we will generate a strong one and put it in your download (ADMIN-PASSCODE.txt).'}</p>
      <div className="flex gap-2">
        <span className="relative flex-1">
          <input type={show ? 'text' : 'password'} autoComplete="new-password" className={`${inp} pr-11`} disabled={ctx.disabled} value={val} placeholder="Choose a strong passcode (10+ characters)" aria-describedby={`${f.key}-meter`} onChange={(e) => { setVal(e.target.value); setErr(''); setCopied(false); }} />
          <button type="button" aria-label={show ? 'Hide passcode' : 'Show passcode'} aria-pressed={show} onClick={() => setShow((x) => !x)} className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:text-white">{show ? <IconEyeOff size={16} /> : <IconEye size={16} />}</button>
        </span>
        <button type="button" disabled={ctx.disabled || !val || busy} className={small} onClick={save}>{busy ? 'Protecting…' : 'Set'}</button>
        {v && <button type="button" disabled={ctx.disabled} className={small} onClick={clear}>Remove</button>}
      </div>
      <div id={`${f.key}-meter`} className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400" aria-live="polite">
        <span className="flex gap-1" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} className={`h-1.5 w-6 rounded-full ${i <= st.n ? METER[st.n] : 'bg-white/10'}`} />)}</span>
        {st.n > 0 && <span><b className="text-zinc-200">{st.label}:</b> {st.tip}</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={ctx.disabled} className={small} onClick={() => { const s2 = suggestPasscode(); if (!s2) { setErr('This browser cannot make a random passcode — type your own.'); return; } setVal(s2); setShow(true); setErr(''); setCopied(false); }}>Suggest a passcode</button>
        {val && <button type="button" className={small} onClick={() => { navigator.clipboard?.writeText(val).then(() => setCopied(true), () => setErr('Could not copy — select it and copy it yourself.')); }}>{copied ? 'Copied' : 'Copy'}</button>}
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">We never store the passcode itself, so we cannot recover it. Save it in a password manager or write it down.</p>
      {err && <p role="alert" className="text-[11px] text-red-400 mt-1">{err}</p>}
    </div>
  );
}
