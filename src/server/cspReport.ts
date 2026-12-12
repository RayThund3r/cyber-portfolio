// src/server/cspReport.ts — collects Content-Security-Policy violation reports from browsers (Report-Only mode) into a tiny summary
// the owner can read in Admin → Health. Only the directive, the blocked HOST (never a path or query string) and the page PATH are kept,
// so a report can never carry a visitor's data. Bounded: a few hundred distinct rows, rate-limited, extension noise dropped.
import { readJson, putJson, update } from './store';
import { rateLimit } from './util';

export interface CspRow { directive: string; blocked: string; page: string; n: number; last: number }
export interface CspData { since: number; total: number; rows: Record<string, CspRow> }
const NAME = 'security/csp', MAX_ROWS = 150;
const fresh = (): CspData => ({ since: Date.now(), total: 0, rows: {} });

const NOISE = /^(chrome-extension|moz-extension|safari-extension|safari-web-extension|webkit-masked-url|ms-browser-extension|about|chrome):/i;
const clip = (s: unknown, n: number) => String(s ?? '').replace(/[^\x21-\x7e]/g, '').slice(0, n);

/** Turns a blocked URI into something that is safe to store: 'inline', 'eval', 'data', 'blob', or just the host. '' when it is browser-extension noise. */
export function blockedHost(v: unknown): string {
  const s = String(v ?? '').trim(); if (!s || s === 'inline') return 'inline'; if (NOISE.test(s)) return '';
  if (s === 'eval' || s === 'wasm-eval') return s; if (/^(data|blob|filesystem):/i.test(s)) return s.split(':')[0].toLowerCase();
  try { const u = new URL(s); return clip(u.host || u.protocol, 80) || 'unknown'; } catch { return 'unknown'; }
}
const pagePath = (v: unknown) => { try { return clip(new URL(String(v ?? ''), 'http://x').pathname, 80) || '/'; } catch { return '/'; } };
const dirName = (v: unknown) => (clip(String(v ?? '').split(/\s/)[0], 30).toLowerCase().replace(/[^a-z-]/g, '') || 'unknown');

/** Understands both report formats browsers send: legacy `{ "csp-report": {…} }` and the Reports API array. Returns at most 10 rows. */
export function parseReports(raw: unknown): Array<{ directive: string; blocked: string; page: string }> {
  const list: unknown[] = Array.isArray(raw) ? raw : [raw]; const out: Array<{ directive: string; blocked: string; page: string }> = [];
  for (const it of list.slice(0, 10)) {
    const o = it as Record<string, unknown> | null; if (!o || typeof o !== 'object') continue;
    const legacy = o['csp-report'] as Record<string, unknown> | undefined;
    if ('csp-report' in o && (!legacy || typeof legacy !== 'object')) continue;
    if (!legacy && o.type !== 'csp-violation') continue;
    const b = (legacy || (o.body as Record<string, unknown> | undefined)) || {};
    const blocked = blockedHost(b['blocked-uri'] ?? b.blockedURL ?? b.blockedURI); if (!blocked) continue;
    out.push({ directive: dirName(b['effective-directive'] ?? b.effectiveDirective ?? b['violated-directive'] ?? b.violatedDirective), blocked, page: pagePath(b['document-uri'] ?? b.documentURL ?? b.documentURI) });
  }
  return out;
}

export async function recordCsp(req: Request, ip: string): Promise<void> {
  if (rateLimit(`csp:${ip}`, 40, 60_000) || rateLimit('csp:all', 400, 3_600_000)) return;
  const len = Number(req.headers.get('content-length') || 0); if (len > 8_192) return;
  let text = ''; try { text = (await req.text()).slice(0, 8_192); } catch { return; }
  let json: unknown; try { json = JSON.parse(text); } catch { return; }
  const reps = parseReports(json); if (!reps.length) return;
  await update<CspData>(NAME, fresh(), (d) => {
    for (const r of reps) {
      const k = `${r.directive}|${r.blocked}|${r.page}`; const row = d.rows[k] || (d.rows[k] = { ...r, n: 0, last: 0 }); row.n++; row.last = Date.now(); d.total++;
    }
    const keys = Object.keys(d.rows); if (keys.length > MAX_ROWS) for (const k of keys.sort((a, b) => d.rows[a].last - d.rows[b].last).slice(0, keys.length - MAX_ROWS)) delete d.rows[k];
  });
}

export async function cspSummary(): Promise<{ since: number; total: number; rows: CspRow[] }> {
  const d = await readJson<CspData>(NAME, fresh());
  return { since: d.since, total: d.total, rows: Object.values(d.rows).sort((a, b) => b.n - a.n).slice(0, 40) };
}
export const clearCsp = () => putJson(NAME, fresh());
