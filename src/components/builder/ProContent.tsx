// src/components/builder/ProContent.tsx — edits a Pro (shop / booking / quote) site: one collapsible group per part of the site,
// rendered from the same schema (PRO_GROUPS) that drives validation, the generator and the AI.
'use client';

import { useState, type ReactElement } from 'react';
import { PRO_GROUPS } from '@/lib/builder/pro';
import { FieldForm } from './FieldForm';
import type { EditorApi } from './editorApi';
import { IconBulb, IconCaretDown, IconCaretRight, IconCart, IconClock, IconHome, IconImage, IconLayers, IconLock, IconMessage, IconPalette, IconPencil, IconPhoneCall, IconSearch, IconSettings, IconSparkle, IconTag } from './icons';

const GROUP_ICON: Record<string, (p: { size?: number }) => ReactElement> = {
  setup: IconLayers, business: IconHome, look: IconPalette, hero: IconImage, about: IconPencil, services: IconTag, catalog: IconCart, booking: IconClock,
  gallery: IconImage, reviews: IconMessage, faq: IconBulb, contact: IconPhoneCall, features: IconSettings, owner: IconLock, seo: IconSearch,
};

const SECTION_OF: Record<string, string> = { hero: 'home', about: 'about', services: 'services', catalog: 'catalog', gallery: 'gallery', reviews: 'testimonials', faq: 'faq', contact: 'contact' };

export default function ProContent({ api, goSection }: { api: EditorApi; goSection: (sec: string) => void }) {
  const pro = api.cfg.pro!;
  const mode = pro.setup.mode as string;
  const [open, setOpen] = useState<string | null>('setup');

  const relevant = (id: string) => (id === 'catalog' ? mode === 'shop' : id === 'booking' ? mode === 'book' || mode === 'quote' : true);
  const toggle = (id: string) => {
    const next = open === id ? null : id;
    setOpen(next);
    if (next) { const sec = id === 'booking' ? (mode === 'quote' ? 'quote' : 'book') : SECTION_OF[id]; if (sec) goSection(sec); }
  };

  return (
    <div className="space-y-2">
      <p className="px-0.5 pb-1 text-xs leading-relaxed text-zinc-500">Open a group to edit it. The preview jumps to that part of your site, and everything saves automatically.</p>
      {PRO_GROUPS.filter((g) => relevant(g.id)).map((g) => {
        const isOpen = open === g.id;
        return (
          <section key={g.id} className={`rounded-2xl border transition-colors ${isOpen ? 'border-accent/40 bg-accent/[0.03]' : 'border-white/10 bg-white/[0.025] hover:border-white/20'}`}>
            <button className="w-full flex items-center gap-2 px-3 py-2.5 text-left cursor-pointer" aria-expanded={isOpen} onClick={() => toggle(g.id)}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">{(() => { const I = GROUP_ICON[g.id] || IconSparkle; return <I size={16} />; })()}</span><span className="flex-1 text-sm font-semibold">{g.title}</span><span className="text-zinc-500 text-xs">{isOpen ? <IconCaretDown /> : <IconCaretRight />}</span>
            </button>
            {isOpen && (
              <div className="space-y-4 border-t border-white/10 px-3.5 pb-4 pt-3">
                {g.help && <p className="text-xs leading-relaxed text-zinc-500">{g.help}</p>}
                <FieldForm fields={g.fields} value={pro[g.id]} ctx={api.ctx} tag={`pro.${g.id}`} onChange={(nv, tag) => api.edit(tag, (c) => { if (c.pro) c.pro[g.id] = nv; })} />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
