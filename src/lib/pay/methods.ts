// src/lib/pay/methods.ts: extra ways to pay besides mobile money (bank transfer, a MoMo merchant code, PayPal, cash...).
// The owner writes the details; customers see them next to the mobile-money numbers and pay the same manual way:
// they pay, then enter the receipt or reference number. Nothing here talks to a bank or a payment company.
import { safeLink } from '../safeText';

export type MethodKind = 'bank' | 'merchant' | 'paypal' | 'cash' | 'other';
export interface PayMethod { id: string; kind: MethodKind; label: string; details: string; link: string }
export const KINDS: MethodKind[] = ['bank', 'merchant', 'paypal', 'cash', 'other'];
export const MAX_METHODS = 6;
export const KIND_NAME: Record<MethodKind, string> = { bank: 'Bank transfer', merchant: 'Mobile-money merchant code', paypal: 'PayPal or card link', cash: 'Cash', other: 'Other' };
/** Starting text for the admin "add" buttons, so the owner sees what to write. */
export const KIND_STARTER: Record<MethodKind, { label: string; details: string }> = {
  bank: { label: 'Bank transfer', details: 'Bank: \nAccount name: \nAccount number: \nBranch: ' },
  merchant: { label: 'MoMo Pay (merchant code)', details: 'Merchant code: \nName shown: ' },
  paypal: { label: 'PayPal', details: 'Pay the amount in USD at the rate shown, then send the receipt number.' },
  cash: { label: 'Cash', details: 'Pay at the shop or when we meet. Tell us on WhatsApp when you have paid.' },
  other: { label: '', details: '' },
};
export const KIND_ICON: Record<MethodKind, string> = { bank: 'building', merchant: 'credit-card', paypal: 'globe', cash: 'dollar', other: 'store' };

const text = (v: unknown, max: number) => String(v ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f<>]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/** Clean a list from untrusted input: at most 6, each needs a name and some details or a link; links must be https. Never throws. */
export function normalizeMethods(raw: unknown): PayMethod[] {
  if (!Array.isArray(raw)) return [];
  const out: PayMethod[] = [];
  for (const r of raw) {
    if (out.length >= MAX_METHODS) break;
    const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    const kind = KINDS.includes(o.kind as MethodKind) ? (o.kind as MethodKind) : 'other';
    const label = text(o.label, 40).replace(/\n/g, ' ').trim();
    const details = text(o.details, 400);
    const l = safeLink(o.link, 300); const link = /^https:\/\//i.test(l) ? l : '';
    if (!label || (!details && !link)) continue;
    out.push({ id: 'm' + (out.length + 1), kind, label, details, link });
  }
  return out;
}
/** The first problem in an admin submission, in plain words ('' when fine); normalizeMethods alone would quietly drop it. */
export function methodsError(raw: unknown): string {
  if (raw === undefined) return '';
  if (!Array.isArray(raw)) return 'The list of payment methods is not valid';
  if (raw.length > MAX_METHODS) return `At most ${MAX_METHODS} extra payment methods`;
  for (let i = 0; i < raw.length; i++) {
    const o = (raw[i] && typeof raw[i] === 'object' ? raw[i] : {}) as Record<string, unknown>;
    const name = text(o.label, 40) || `Method ${i + 1}`;
    if (!text(o.label, 40)) return `Method ${i + 1} needs a name`;
    const hasLink = String(o.link ?? '').trim() !== '';
    if (hasLink) { const l = safeLink(o.link, 300); if (!/^https:\/\//i.test(l)) return `${name}: the link must start with https://`; }
    if (!text(o.details, 400) && !hasLink) return `${name}: add the details customers need, or a link`;
  }
  return '';
}
