// src/components/admin/TabbedPage.tsx — one admin page made of several sections shown as tabs. Each section is an existing admin panel,
// unchanged; only the one on screen is mounted, so it loads (and refreshes) only when you open it.
'use client';
import { Suspense, type ReactNode } from 'react';
import { Skel, Tabs } from './ui';
import { useUrlTab } from './useUrlTab';

export interface TabDef<T extends string> { id: T; label: string; badge?: number; render: () => ReactNode }

function Inner<T extends string>({ tabs, def, padded }: { tabs: Array<TabDef<T>>; def: T; padded: boolean }) {
  const [tab, setTab] = useUrlTab(tabs.map((t) => t.id), def);
  const cur = tabs.find((t) => t.id === tab) || tabs[0];
  return (
    <div>
      <div className={padded ? 'px-4 pt-4 sm:px-6 sm:pt-6' : 'mb-4'}><Tabs value={cur.id} onChange={setTab} items={tabs.map((t) => ({ id: t.id, label: t.label, badge: t.badge }))} /></div>
      <div key={cur.id}>{cur.render()}</div>
    </div>
  );
}

/** `tabs` must be a stable list of sections; the first one is the default unless `def` says otherwise.
 *  `padded`: set it when the sections add their own page padding (p-4 sm:p-6), so the tab bar lines up with them. */
export default function TabbedPage<T extends string>({ tabs, def, padded = false }: { tabs: Array<TabDef<T>>; def?: T; padded?: boolean }) {
  return <Suspense fallback={<div className="space-y-4 p-4"><Skel h="h-10" /><Skel h="h-64" /></div>}><Inner tabs={tabs} def={def ?? tabs[0].id} padded={padded} /></Suspense>;
}
