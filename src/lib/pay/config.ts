// src/lib/pay/config.ts: the whole auto-pay setting as one validated object (pure; the server only stores it).
import { DEFAULT_TARIFFS, NETS, normalizeTariffs, parseBands, type Tariffs } from './tariffs';
import { DEFAULT_TEMPLATES, PAIRS, normalizeTemplates, templateError, type UssdTemplates } from './ussd';

/** ask = the customer chooses (off by default); always = price always includes the cash-out charge; never = hide the option. */
export type CoverMode = 'ask' | 'always' | 'never';
export interface PayConfig { enabled: boolean; cover: CoverMode; tariffs: Tariffs; templates: UssdTemplates }

export const DEFAULT_PAY_CONFIG: PayConfig = { enabled: true, cover: 'ask', tariffs: DEFAULT_TARIFFS, templates: DEFAULT_TEMPLATES };

export function normalizePayConfig(raw: unknown): PayConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  return {
    enabled: r.enabled === false ? false : true,
    cover: r.cover === 'always' || r.cover === 'never' ? r.cover : 'ask',
    tariffs: normalizeTariffs(r.tariffs),
    templates: normalizeTemplates(r.templates),
  };
}

/** The first thing wrong with an admin submission, as plain text; '' when it is fine. (normalizePayConfig would silently repair; the admin should be told.) */
export function payConfigError(raw: unknown): string {
  const r = (raw && typeof raw === 'object' ? raw : null) as Record<string, any> | null;
  if (!r) return 'Nothing to save';
  if (r.cover !== undefined && !['ask', 'always', 'never'].includes(r.cover)) return 'Choose ask, always or never for the cash-out charge';
  const t = r.tariffs;
  if (t !== undefined) {
    if (!t || typeof t !== 'object') return 'Tariffs are missing';
    const tax = Number(t.taxPct);
    if (t.taxPct !== undefined && !(Number.isFinite(tax) && tax >= 0 && tax <= 10)) return 'The withdrawal tax must be between 0 and 10 percent';
    for (const n of NETS) for (const k of ['send', 'withdraw'] as const) {
      const v = t?.[n]?.[k];
      if (v === undefined) continue;
      const p = parseBands(v);
      if (p.error) return `${n === 'MTN' ? 'MTN' : 'Airtel'} ${k === 'send' ? 'send' : 'cash-out'}: ${p.error}`;
      if (!p.bands.length) return `${n === 'MTN' ? 'MTN' : 'Airtel'} ${k === 'send' ? 'send' : 'cash-out'}: add at least one band`;
    }
  }
  const m = r.templates;
  if (m !== undefined) {
    if (!m || typeof m !== 'object') return 'Dial codes are missing';
    for (const k of PAIRS) {
      if (m[k] === undefined) continue;
      const e = templateError(String(m[k]?.code ?? ''));
      if (e) return `Dial code ${k.replace('>', ' to ').replace('AIRTEL', 'Airtel')}: ${e}`;
    }
  }
  return '';
}
