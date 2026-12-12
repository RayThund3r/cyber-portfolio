// src/components/admin/SecurityReportsPanel.tsx — what browsers say a stricter content security policy would block (a tab of Admin → Health).
'use client';
import { api, useApi } from '@/lib/admin/client';
import { AButton, Card, Skel, useToast } from '@/components/admin/ui';

interface Csp { since: number; total: number; rows: Array<{ directive: string; blocked: string; page: string; n: number; last: number }> }

export default function SecurityReportsPanel() {
  const toast = useToast();
  const { data: csp, reload: reloadCsp } = useApi<Csp>('/api/admin/csp');
  const clearCsp = async () => { try { await api('/api/admin/csp', { method: 'DELETE' }); reloadCsp(); toast('Cleared'); } catch (e) { toast(e instanceof Error ? e.message : 'Could not clear', 'err'); } };

  return (
    <div className="space-y-4">
      <Card title="Content security reports" icon="shield" right={csp && csp.total > 0 ? <AButton small onClick={clearCsp}>Clear</AButton> : undefined}>
            {!csp ? <Skel h="h-16" /> : csp.rows.length === 0 ? (
              <p className="text-sm text-zinc-400">No reports yet. Browsers tell the site whenever a page loads something a stricter security policy would block (a script from another website, an unexpected frame, eval). Nothing is blocked today; this list shows what to allow or remove before the policy is switched on for real.</p>
            ) : (
              <>
                <p className="mb-2 text-xs text-zinc-400">{csp.total} report{csp.total === 1 ? '' : 's'} since {new Date(csp.since).toLocaleDateString()}. Nothing is blocked; these are things a stricter policy would stop.</p>
                <ul className="divide-y divide-zinc-800/70">{csp.rows.map((r) => (
                  <li key={`${r.directive}|${r.blocked}|${r.page}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-xs"><code className="font-mono text-zinc-200">{r.directive}</code><span className="break-all text-zinc-300">{r.blocked}</span><span className="text-zinc-500">on {r.page}</span><span className="ml-auto font-mono text-zinc-400">{r.n}x, last {new Date(r.last).toLocaleString()}</span></li>
                ))}</ul>
              </>
            )}
          </Card>

    </div>
  );
}
