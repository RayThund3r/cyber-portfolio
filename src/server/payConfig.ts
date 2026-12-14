// src/server/payConfig.ts: where the auto-pay setting (USSD dial codes + network charges) is stored. Edited in Admin > Settings.
import 'server-only';
import { readJson, update } from './store';
import { normalizePayConfig, type PayConfig } from '@/lib/pay/config';

const KEY = 'pay-config';
export async function getPayConfig(): Promise<PayConfig> { return normalizePayConfig((await readJson<{ v: unknown }>(KEY, { v: null })).v); }
export async function savePayConfig(input: unknown): Promise<PayConfig> {
  const v = normalizePayConfig(input);
  await update<{ v: unknown }>(KEY, { v: null }, (d) => { d.v = v; });
  return v;
}
