// src/lib/automation.ts: the rules behind "automate the boring parts" (pure functions, no I/O, easy to test).
// Reply on new requests, nudge about stale tickets, advance / complete tickets, and build the daily or weekly summary.

export interface AutomationConfig {
  autoReply: { enabled: boolean; message: string };
  reminders: { enabled: boolean; afterHours: number };
  autoComplete: { enabled: boolean; readyDays: number };
  payments: { advance: boolean; trustUpToUGX: number };
  digest: { mode: 'off' | 'daily' | 'weekly' };
}
export const DEFAULT_REPLY = 'Thanks {name}, we received your request {id}. We usually reply within a few hours, between 8am and 7pm. You can follow progress right here on this page.';
export const DEFAULT_AUTOMATION: AutomationConfig = {
  autoReply: { enabled: true, message: DEFAULT_REPLY },
  reminders: { enabled: true, afterHours: 24 },
  autoComplete: { enabled: true, readyDays: 3 },
  payments: { advance: true, trustUpToUGX: 0 },
  digest: { mode: 'weekly' },
};
export interface AutomationState { lastRun: number; lastDigestAt: number; reminded: Record<string, number>; log: { at: number; text: string }[] }
export const EMPTY_STATE: AutomationState = { lastRun: 0, lastDigestAt: 0, reminded: {}, log: [] };

interface TicketLike {
  id: string; kind: string; name: string; status: string; createdAt: string; updatedAt: string;
  payments: { status: string }[]; history: { at: string; status: string }[];
}

const clampN = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const text = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);

export function normalizeAutomation(raw: unknown): AutomationConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const d = DEFAULT_AUTOMATION;
  const on = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
  const mode = r.digest?.mode;
  return {
    autoReply: { enabled: on(r.autoReply?.enabled, d.autoReply.enabled), message: text(r.autoReply?.message, 400) || DEFAULT_REPLY },
    reminders: { enabled: on(r.reminders?.enabled, d.reminders.enabled), afterHours: clampN(r.reminders?.afterHours, 2, 240, d.reminders.afterHours) },
    autoComplete: { enabled: on(r.autoComplete?.enabled, d.autoComplete.enabled), readyDays: clampN(r.autoComplete?.readyDays, 1, 60, d.autoComplete.readyDays) },
    payments: { advance: on(r.payments?.advance, d.payments.advance), trustUpToUGX: clampN(r.payments?.trustUpToUGX, 0, 500_000, 0) },
    digest: { mode: mode === 'off' || mode === 'daily' || mode === 'weekly' ? mode : d.digest.mode },
  };
}

export const fillReply = (msg: string, v: { name: string; id: string }) =>
  msg.replace(/\{name\}/g, (v.name || 'there').split(/\s+/)[0]).replace(/\{id\}/g, v.id);

const OPEN = (s: string) => s !== 'COMPLETED' && s !== 'CANCELLED';
const HOUR = 3_600_000, DAY = 24 * HOUR;

/** Open tickets nobody has touched for `afterHours`, that we have not already nagged about in the last day. */
export function staleTickets<T extends TicketLike>(tickets: T[], cfg: AutomationConfig, now: number, reminded: Record<string, number>): T[] {
  if (!cfg.reminders.enabled) return [];
  const limit = cfg.reminders.afterHours * HOUR;
  return tickets
    .filter((t) => OPEN(t.status) && now - Date.parse(t.updatedAt) >= limit && now - (reminded[t.id] || 0) >= DAY)
    .sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt));
}

/** Tickets that have been "ready" for long enough to be closed by themselves. */
export function readyToComplete<T extends TicketLike>(tickets: T[], cfg: AutomationConfig, now: number): T[] {
  if (!cfg.autoComplete.enabled) return [];
  return tickets.filter((t) => t.status === 'READY' && now - Date.parse(t.updatedAt) >= cfg.autoComplete.readyDays * DAY);
}

/** When a payment is confirmed (by you, or automatically) a ticket that was waiting for the deposit moves on. */
export function advanceAfterPayment(status: string, cfg: AutomationConfig): string {
  return cfg.payments.advance && status === 'AWAITING_DEPOSIT' ? 'IN_PROGRESS' : status;
}

/** Should a freshly submitted payment be accepted without you checking? Only below the limit you set (0 = never). */
export const trustPayment = (cfg: AutomationConfig, depositUGX: number | undefined) =>
  cfg.payments.trustUpToUGX > 0 && !!depositUGX && depositUGX > 0 && depositUGX <= cfg.payments.trustUpToUGX;

export const digestDue = (cfg: AutomationConfig, lastDigestAt: number, now: number) =>
  cfg.digest.mode === 'daily' ? now - lastDigestAt >= 20 * HOUR : cfg.digest.mode === 'weekly' ? now - lastDigestAt >= 6.5 * DAY : false;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const LABEL: Record<string, string> = { RECEIVED: 'Received', QUOTED: 'Quote sent', AWAITING_DEPOSIT: 'Awaiting deposit', IN_PROGRESS: 'In progress', READY: 'Ready', COMPLETED: 'Completed', CANCELLED: 'Cancelled' };

export interface Digest { subject: string; text: string; html: string; stats: { created: number; completed: number; open: number; unchecked: number; stale: number } }
export function buildDigest(tickets: TicketLike[], cfg: AutomationConfig, now: number, site: string): Digest {
  const days = cfg.digest.mode === 'daily' ? 1 : 7, since = now - days * DAY;
  const created = tickets.filter((t) => Date.parse(t.createdAt) >= since);
  const completed = tickets.filter((t) => t.history.some((h) => h.status === 'COMPLETED' && Date.parse(h.at) >= since));
  const open = tickets.filter((t) => OPEN(t.status));
  const unchecked = open.reduce((n, t) => n + t.payments.filter((p) => p.status === 'SUBMITTED').length, 0);
  const stale = open.filter((t) => now - Date.parse(t.updatedAt) >= cfg.reminders.afterHours * HOUR);
  const byStatus = Object.entries(open.reduce<Record<string, number>>((m, t) => ({ ...m, [t.status]: (m[t.status] || 0) + 1 }), {}));
  const kinds = Object.entries(created.reduce<Record<string, number>>((m, t) => ({ ...m, [t.kind]: (m[t.kind] || 0) + 1 }), {}));
  const label = days === 1 ? 'Daily summary' : 'Weekly summary';
  const lines = [
    `${created.length} new request${created.length === 1 ? '' : 's'} in the last ${days === 1 ? 'day' : '7 days'}${kinds.length ? ` (${kinds.map(([k, n]) => `${n} ${k}`).join(', ')})` : ''}`,
    `${completed.length} finished`,
    `${open.length} still open${byStatus.length ? `: ${byStatus.map(([s, n]) => `${n} ${LABEL[s] || s}`).join(', ')}` : ''}`,
    unchecked ? `${unchecked} payment${unchecked === 1 ? '' : 's'} waiting for you to check` : 'No payments waiting for a check',
    stale.length ? `${stale.length} untouched for ${cfg.reminders.afterHours}h or more: ${stale.slice(0, 6).map((t) => t.id).join(', ')}${stale.length > 6 ? '...' : ''}` : 'Nothing is being left waiting',
  ];
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px"><h2 style="margin:0 0 12px">${label}</h2><ul style="padding-left:18px;line-height:1.7">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><p><a href="${esc(site)}/admin?tab=tickets">Open your tickets</a></p></div>`;
  return { subject: `${label}: ${created.length} new, ${open.length} open`, text: `${label}\n${lines.map((l) => `- ${l}`).join('\n')}`, html, stats: { created: created.length, completed: completed.length, open: open.length, unchecked, stale: stale.length } };
}
