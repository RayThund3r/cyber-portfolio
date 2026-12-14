// src/lib/pay/ussd.ts: build the USSD "send money" string that a phone dials, so the customer lands on the PIN screen.
// SAFETY: a dial string can do anything (change a PIN, buy airtime, move money), so nothing here ever dials free text.
// Templates are digits, * and the placeholders {to} {amount} {ref} only; values are digit-checked before they go in.
import type { Net } from './tariffs';
import { MIN_AMOUNT, MAX_AMOUNT } from './tariffs';

export type PairKey = 'MTN>MTN' | 'MTN>AIRTEL' | 'AIRTEL>MTN' | 'AIRTEL>AIRTEL';
export interface UssdTemplate { code: string; verified: boolean }
export type UssdTemplates = Record<PairKey, UssdTemplate>;
export const PAIRS: PairKey[] = ['MTN>MTN', 'MTN>AIRTEL', 'AIRTEL>MTN', 'AIRTEL>AIRTEL'];
export const pairKey = (from: Net, to: Net): PairKey => `${from}>${to}` as PairKey;

// Menu entry points: MTN *165#, Airtel *185# (send-money is option 1, then 1 = same network, 2 = other network).
// These exact strings are NOT confirmed by the networks, so every default is marked unverified until the owner test-dials it.
export const DEFAULT_TEMPLATES: UssdTemplates = {
  'MTN>MTN': { code: '*165*1*1*{to}*{amount}#', verified: false },
  'MTN>AIRTEL': { code: '*165*1*2*{to}*{amount}#', verified: false },
  'AIRTEL>AIRTEL': { code: '*185*1*1*{to}*{amount}#', verified: false },
  'AIRTEL>MTN': { code: '*185*1*2*{to}*{amount}#', verified: false },
};
/** The menu a customer opens by hand when the shortcut does not work. */
export const MENU_CODE: Record<Net, string> = { MTN: '*165#', AIRTEL: '*185#' };

const TEMPLATE_RE = /^\*[0-9*]*(?:\{(?:to|amount|ref)\}[0-9*]*)*#$/;
/** A template is safe when it only holds digits, *, the three placeholders, and ends with #. It must also carry {to} and {amount}. */
export function templateError(code: string): string {
  const c = String(code ?? '').trim();
  if (!c) return '';
  if (c.length > 60) return 'Too long';
  if (!TEMPLATE_RE.test(c)) return 'Use only digits, *, #, {to}, {amount} and {ref}, starting with * and ending with #';
  if (!c.includes('{to}') || !c.includes('{amount}')) return 'It must contain {to} and {amount}';
  return '';
}
export function normalizeTemplates(raw: unknown): UssdTemplates {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const out = {} as UssdTemplates;
  for (const k of PAIRS) {
    const code = String(r?.[k]?.code ?? '').trim();
    const given = r?.[k] !== undefined;
    // An empty string is a deliberate "turn this pair off"; a bad string falls back to the default.
    if (given && code === '') out[k] = { code: '', verified: false };
    else if (given && !templateError(code)) out[k] = { code, verified: r[k].verified === true };
    else out[k] = { ...DEFAULT_TEMPLATES[k] };
  }
  return out;
}

/** Local Ugandan mobile number, 10 digits starting 0 (accepts +256 / 256 / spaces / dashes). Null when it is not one. */
export function localNumber(input: unknown): string | null {
  let d = String(input ?? '').replace(/\D/g, '');
  if (d.startsWith('256') && d.length === 12) d = '0' + d.slice(3);
  else if (d.length === 9 && d[0] === '7') d = '0' + d;
  return /^0[17]\d{8}$/.test(d) ? d : null;
}
export function validAmount(n: unknown): number | null {
  const a = Number(n);
  return Number.isInteger(a) && a >= MIN_AMOUNT && a <= MAX_AMOUNT ? a : null;
}
/** The dial string, or null when anything is missing or unsafe. Never throws. */
export function buildUssd(template: string, v: { to: unknown; amount: unknown; ref?: unknown }): string | null {
  if (!template || templateError(template)) return null;
  const to = localNumber(v.to), amount = validAmount(v.amount);
  if (!to || amount === null) return null;
  const refDigits = String(v.ref ?? '').replace(/\D/g, '').slice(0, 12);
  if (template.includes('{ref}') && !refDigits) return null;
  const out = template.replace(/\{to\}/g, to).replace(/\{amount\}/g, String(amount)).replace(/\{ref\}/g, refDigits);
  return /^\*[0-9*]+#$/.test(out) ? out : null;
}
/** tel: link; "#" must be percent-encoded or the phone drops everything after it. */
export const telHref = (code: string): string => 'tel:' + code.replace(/#/g, '%23');
/** Show the code with the number spaced for reading (display only, never dialled). */
export const prettyCode = (code: string): string => code;
