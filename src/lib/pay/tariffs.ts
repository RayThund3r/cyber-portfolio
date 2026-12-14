// src/lib/pay/tariffs.ts: mobile-money charges for Uganda, as data. Pure (no server imports) so the admin editor, the
// pay card and the tests all use the same maths.
//
// Two different charges matter to a customer paying us:
//  - SEND charge: taken from the customer's wallet by THEIR network when they send money. It depends on the payer's network.
//  - CASH-OUT charge: what the OWNER pays when withdrawing the money at an agent (agent fee + a 0.5% government tax).
//    It depends on the network of the number that received the money. "Cover my cash-out charge" adds it to the price.
//
// The figures are the networks' published tariffs, kept here only as DEFAULTS. They are approximate (networks change them);
// the admin can edit every band, and the UI always says "confirm on the network prompt".
export type Net = 'MTN' | 'AIRTEL';
export interface Band { from: number; to: number; fee: number }
export interface NetTariff { send: Band[]; withdraw: Band[] }
export interface Tariffs { MTN: NetTariff; AIRTEL: NetTariff; taxPct: number; checked: string }

export const MIN_AMOUNT = 500;
export const MAX_AMOUNT = 5_000_000;
export const NETS: Net[] = ['MTN', 'AIRTEL'];

const bands = (rows: [number, number, number][]): Band[] => rows.map(([from, to, fee]) => ({ from, to, fee }));

export const DEFAULT_TARIFFS: Tariffs = {
  MTN: {
    send: bands([[500, 2500, 100], [2501, 5000, 100], [5001, 15000, 500], [15001, 30000, 500], [30001, 45000, 500], [45001, 60000, 500],
      [60001, 125000, 1000], [125001, 250000, 1000], [250001, 500000, 1000], [500001, 1000000, 1500], [1000001, 5000000, 2000]]),
    withdraw: bands([[500, 2500, 330], [2501, 5000, 440], [5001, 15000, 700], [15001, 30000, 880], [30001, 45000, 1210], [45001, 60000, 1500],
      [60001, 125000, 1925], [125001, 250000, 3575], [250001, 500000, 7000], [500001, 1000000, 12500], [1000001, 2000000, 15000],
      [2000001, 4000000, 18000], [4000001, 5000000, 20000]]),
  },
  AIRTEL: {
    send: bands([[500, 2500, 100], [2501, 5000, 150], [5001, 15000, 330], [15001, 30000, 550], [30001, 45000, 800], [45001, 60000, 1000],
      [60001, 125000, 1200], [125001, 250000, 1500], [250001, 500000, 1700], [500001, 1000000, 1800], [1000001, 2000000, 1900], [2000001, 5000000, 2000]]),
    withdraw: bands([[500, 2500, 330], [2501, 5000, 440], [5001, 15000, 880], [15001, 30000, 1320], [30001, 45000, 1760], [45001, 60000, 2200],
      [60001, 125000, 3300], [125001, 250000, 4400], [250001, 500000, 7700], [500001, 1000000, 12100], [1000001, 2000000, 16500],
      [2000001, 4000000, 17600], [4000001, 5000000, 18000]]),
  },
  taxPct: 0.5,
  checked: '2026-06',
};

/** Fee for an amount. Outside the table the nearest band applies; a gap between two bands uses the HIGHER band (safe side). */
export function bandFee(table: Band[], amount: number): number {
  if (!table.length) return 0;
  for (const b of table) if (amount >= b.from && amount <= b.to) return b.fee;
  if (amount < table[0].from) return table[0].fee;
  if (amount > table[table.length - 1].to) return table[table.length - 1].fee;
  for (const b of table) if (amount < b.from) return b.fee;
  return table[table.length - 1].fee;
}

const bp = (taxPct: number) => Math.max(0, Math.round(taxPct * 100));
/** The cash-out tax, rounded UP to a whole shilling (integer maths, so no floating-point surprises). */
export function withdrawTax(amount: number, taxPct: number): number { return Math.floor((amount * bp(taxPct) + 9999) / 10000); }

export interface Charges {
  amount: number; inRange: boolean;
  sendFee: number;          // taken from the payer's wallet on top of the amount
  withdrawFee: number;      // agent fee the owner pays to cash out
  withdrawTax: number;      // government tax on the cash-out
  withdrawTotal: number;    // fee + tax
  ownerKeeps: number;       // amount left after cashing out the whole amount
  payerNeeds: number;       // amount + send fee
}
export function calcCharges(t: Tariffs, from: Net, to: Net, amount: number): Charges {
  const a = Math.max(0, Math.floor(Number(amount) || 0));
  const sendFee = bandFee(t[from].send, a);
  const wf = bandFee(t[to].withdraw, a);
  const wt = withdrawTax(a, t.taxPct);
  return { amount: a, inRange: a >= MIN_AMOUNT && a <= MAX_AMOUNT, sendFee, withdrawFee: wf, withdrawTax: wt, withdrawTotal: wf + wt, ownerKeeps: a - wf - wt, payerNeeds: a + sendFee };
}

/** What the owner keeps if the whole `amount` is cashed out at an agent. */
const keeps = (t: Tariffs, to: Net, a: number) => a - bandFee(t[to].withdraw, a) - withdrawTax(a, t.taxPct);

/**
 * The smallest amount to send so that, after the owner's cash-out charge, they still keep `price`.
 * Not as simple as price / 0.995: the fee jumps at band edges, so every band is tried and the smallest valid amount wins.
 * Returns null when the price is too big for one transfer (above MAX_AMOUNT).
 */
export function grossUp(t: Tariffs, to: Net, price: number): number | null {
  const p = Math.max(0, Math.floor(Number(price) || 0));
  if (p <= 0) return 0;
  const rate = bp(t.taxPct);
  const cands: number[] = [Math.max(p, MIN_AMOUNT)];
  for (const b of t[to].withdraw) {
    let a = Math.ceil(((p + b.fee) * 10000) / (10000 - rate));
    a = Math.max(a, b.from, p);
    for (let i = 0; i < 12 && a <= b.to && keeps(t, to, a) < p; i++) a++;
    if (a <= b.to) cands.push(a);
  }
  const ok = cands.filter((a) => a >= p && a <= MAX_AMOUNT && keeps(t, to, a) >= p);
  return ok.length ? Math.min(...ok) : null;
}

export interface Quote {
  price: number; cover: boolean;
  send: number | null;       // what the client actually sends (price, or the grossed-up amount)
  extra: number;             // send - price (the cash-out charge being covered)
  charges: Charges | null;
}
export function quote(t: Tariffs, from: Net, to: Net, price: number, cover: boolean): Quote {
  const p = Math.max(0, Math.floor(Number(price) || 0));
  const send = cover ? grossUp(t, to, p) : p;
  if (send === null) return { price: p, cover, send: null, extra: 0, charges: null };
  return { price: p, cover, send, extra: send - p, charges: calcCharges(t, from, to, send) };
}

// ---- validation of admin-edited tables -------------------------------------------------------------------------------
const int = (v: unknown, lo: number, hi: number): number | null => {
  const n = Number(String(v ?? '').replace(/[,\s_]/g, ''));
  return Number.isFinite(n) && Number.isInteger(n) && n >= lo && n <= hi ? n : null;
};
/** Parse "500-2500 330" lines (or [from,to,fee] objects). Returns bands or an error text. Never throws. */
export function parseBands(input: unknown): { bands: Band[]; error: string } {
  let rows: { from: unknown; to: unknown; fee: unknown }[] = [];
  if (typeof input === 'string') {
    for (const line of input.split(/\r?\n/)) {
      const s = line.trim(); if (!s) continue;
      const m = s.match(/^([\d,_ ]+?)\s*(?:-|to|–)\s*([\d,_ ]+?)\s*(?::|=|\s)\s*([\d,_]+)$/i);
      if (!m) return { bands: [], error: `Could not read "${s.slice(0, 40)}". Use: 500-2500 330` };
      rows.push({ from: m[1], to: m[2], fee: m[3] });
    }
  } else if (Array.isArray(input)) rows = input as typeof rows;
  else return { bands: [], error: 'Expected a list of bands' };
  if (rows.length > 30) return { bands: [], error: 'At most 30 bands per table' };
  const out: Band[] = [];
  for (const r of rows) {
    const from = int(r?.from, 0, 100_000_000), to = int(r?.to, 0, 100_000_000), fee = int(r?.fee, 0, 10_000_000);
    if (from === null || to === null || fee === null) return { bands: [], error: 'Every band needs whole numbers: from, to and fee' };
    if (to < from) return { bands: [], error: `Band ${from}-${to} ends before it starts` };
    out.push({ from, to, fee });
  }
  out.sort((a, b) => a.from - b.from);
  for (let i = 1; i < out.length; i++) if (out[i].from <= out[i - 1].to) return { bands: [], error: `Bands ${out[i - 1].from}-${out[i - 1].to} and ${out[i].from}-${out[i].to} overlap` };
  return { bands: out, error: '' };
}
export const bandsToText = (b: Band[]): string => b.map((x) => `${x.from}-${x.to} ${x.fee}`).join('\n');

/** Whole tariff object from untrusted input; any table that fails validation falls back to the default for that table. */
export function normalizeTariffs(raw: unknown): Tariffs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const table = (net: Net, kind: 'send' | 'withdraw'): Band[] => {
    const p = parseBands(r?.[net]?.[kind]);
    return p.error || !p.bands.length ? DEFAULT_TARIFFS[net][kind].map((x) => ({ ...x })) : p.bands;
  };
  const tax = Number(r.taxPct);
  const checked = String(r.checked ?? '').replace(/[^\d-]/g, '').slice(0, 7);
  return {
    MTN: { send: table('MTN', 'send'), withdraw: table('MTN', 'withdraw') },
    AIRTEL: { send: table('AIRTEL', 'send'), withdraw: table('AIRTEL', 'withdraw') },
    taxPct: Number.isFinite(tax) && tax >= 0 && tax <= 10 ? Math.round(tax * 100) / 100 : DEFAULT_TARIFFS.taxPct,
    checked: checked || DEFAULT_TARIFFS.checked,
  };
}
