// src/components/premium/usePremium.ts: what the visitor may use. Reads /api/premium (and, inside the builder, includes the open website's own pass).
'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Feature, FeatureDef, Limits, PlanDef } from '@/lib/premium/plans';

export interface Ent { features: Feature[]; plan: string; expires: number; owner: boolean; limits: Limits }
export interface PremiumData { ent: Ent; enabled: boolean; plans: PlanDef[]; payInfo: string; features: FeatureDef[] }
export interface ProjectRef { id: string; key: string }

export async function premiumPost<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const r = await fetch('/api/premium', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d?.error || 'Something went wrong. Please try again.'), { status: r.status });
  return d as T;
}

export function usePremium(project?: ProjectRef | null) {
  const [data, setData] = useState<PremiumData | null>(null);
  const [error, setError] = useState('');
  const pid = project?.id, pkey = project?.key;
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const n = ++seq.current;
    try {
      const d = pid && pkey ? await premiumPost<PremiumData>({ action: 'status', project: { id: pid, key: pkey } })
        : await fetch('/api/premium', { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('Could not load'); return r.json() as Promise<PremiumData>; });
      if (n === seq.current) { setData(d); setError(''); }
    } catch (e) { if (n === seq.current) setError(e instanceof Error ? e.message : 'Could not load'); }
  }, [pid, pkey]);
  useEffect(() => { void reload(); }, [reload]);
  const has = useCallback((f: Feature) => !!data && (data.ent.owner || data.ent.features.includes(f)), [data]);
  return { data, error, reload, has, limits: data?.ent.limits ?? null, loading: !data && !error };
}
