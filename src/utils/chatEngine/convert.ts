// Currency conversion with the built-in approximate rates (offline, deterministic). Always flagged as an estimate.
import { FALLBACK_RATES } from '@/lib/builder/pricing';

const ALIAS: Record<string, string> = {
  usd: 'USD', dollar: 'USD', dollars: 'USD', '$': 'USD', bucks: 'USD',
  ugx: 'UGX', shilling: 'UGX', shillings: 'UGX', ush: 'UGX', ugandan: 'UGX', 'ugandan shillings': 'UGX',
  kes: 'KES', 'kenyan shillings': 'KES', ksh: 'KES', tzs: 'TZS', 'tanzanian shillings': 'TZS', rwf: 'RWF', ngn: 'NGN', naira: 'NGN',
  zar: 'ZAR', rand: 'ZAR', eur: 'EUR', euro: 'EUR', euros: 'EUR', gbp: 'GBP', pound: 'GBP', pounds: 'GBP',
};
const CUR = '(usd|dollars?|bucks|\\$|ugx|ugandan shillings|shillings?|ush|kes|kenyan shillings|ksh|tzs|tanzanian shillings|rwf|ngn|naira|zar|rand|eur|euros?|gbp|pounds?)';
const RE = new RegExp(`(?:convert\\s+)?(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k)?\\s*${CUR}\\s+(?:to|in|into)\\s+${CUR}\\b`);

export function tryConvert(raw: string): { reply: string } | null {
  const q = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  const m = q.match(RE);
  if (!m) return null;
  let n = parseFloat(m[1].replace(/,/g, ''));
  if (!isFinite(n)) return null;
  if (m[2]) n *= 1000;
  const from = ALIAS[m[3]], to = ALIAS[m[4]];
  const r = FALLBACK_RATES.rates;
  if (!from || !to || !r[from] || !r[to]) return null;
  const out = (n / r[from]) * r[to];
  const f = (x: number) => (x >= 100 || Number.isInteger(x) ? Math.round(x).toLocaleString('en-US') : x.toFixed(2));
  return { reply: `About **${f(n)} ${from} = ${f(out)} ${to}**. That uses built-in approximate rates (1 USD is roughly ${r.UGX.toLocaleString('en-US')} UGX), so treat it as an estimate and check a live rate before paying.` };
}
