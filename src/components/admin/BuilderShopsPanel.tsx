// src/components/admin/BuilderShopsPanel.tsx — every website-builder shop with its usage, a kill switch and a delete-data button (a tab of Admin → Health).
'use client';
import { api, useApi } from '@/lib/admin/client';
import { AButton, Badge, Card, Skel, useToast } from '@/components/admin/ui';

interface Shop { id: string; name: string; createdAt: string; disabled: boolean; v: 1 | 2; orders: number; bookings: number; enquiries: number; subs: number }

export default function BuilderShopsPanel() {
  const toast = useToast();
  const { data: shops, reload: reloadShops } = useApi<{ shops: Shop[] }>('/api/admin/shops');
  const shopAct = async (id: string, action: 'disable' | 'enable' | 'purge' | 'delete') => {
    let confirm: string | undefined;
    if (action === 'purge' || action === 'delete') { const t = window.prompt(`${action === 'delete' ? 'Delete this shop and ALL its records' : 'Delete ALL orders, bookings, enquiries and subscribers of this shop'}? This cannot be undone.\nType the shop id (${id}) to confirm:`); if (t === null) return; confirm = t.trim(); }
    try { await api('/api/admin/shops', { method: 'POST', body: { id, action, confirm } }); reloadShops(); toast('Done'); } catch (e) { toast(e instanceof Error ? e.message : 'Failed', 'err'); }
  };
  return (
    <div className="space-y-4">
      <Card title="Website-builder shops" icon="server">
            {!shops ? <Skel h="h-16" /> : shops.shops.length === 0 ? <p className="text-sm text-zinc-400">No downloaded shop has registered its cloud inbox yet.</p> : (
              <ul className="divide-y divide-zinc-800/70">{shops.shops.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-xs">
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="truncate text-sm text-zinc-100">{x.name || 'Unnamed shop'}</span>{x.disabled && <Badge tone="bad">switched off</Badge>}<Badge tone={x.v === 2 ? 'ok' : 'warn'}>{x.v === 2 ? 'stretched passcode' : 'older passcode'}</Badge></div>
                    <div className="mt-0.5 font-mono text-zinc-500">{x.id} · since {x.createdAt || '?'} · {x.orders} orders · {x.bookings} bookings · {x.enquiries} enquiries · {x.subs} subscribers</div></div>
                  <div className="flex flex-wrap gap-2">
                    <AButton small onClick={() => shopAct(x.id, x.disabled ? 'enable' : 'disable')}>{x.disabled ? 'Switch on' : 'Switch off'}</AButton>
                    <AButton small onClick={() => shopAct(x.id, 'purge')}>Delete records</AButton>
                    <AButton small onClick={() => shopAct(x.id, 'delete')}>Delete shop</AButton>
                  </div>
                </li>
              ))}</ul>
            )}
            <p className="mt-2 text-[11px] text-zinc-500">Switching a shop off makes its cloud inbox answer "disabled" (its site keeps working on the visitor's own device). Deleting asks you to type the shop id.</p>
          </Card>

    </div>
  );
}
