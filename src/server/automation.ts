// src/server/automation.ts: the part of the automation that touches storage and sends messages.
import 'server-only';
import { readJson, update, listTickets, mutateTicket, type Ticket } from './store';
import { notifyOwner, SITE_URL, trackLink } from './mail';
import { notify } from '@/lib/admin/auth';
import {
  DEFAULT_AUTOMATION, EMPTY_STATE, buildDigest, digestDue, fillReply, normalizeAutomation, readyToComplete, staleTickets,
  type AutomationConfig, type AutomationState,
} from '@/lib/automation';

const CFG = 'automation-config';
const STATE = 'automation-state';

export async function getAutomation(): Promise<AutomationConfig> {
  const s = await readJson<{ v: unknown }>(CFG, { v: null });
  return s.v ? normalizeAutomation(s.v) : DEFAULT_AUTOMATION;
}
export async function saveAutomation(input: unknown): Promise<AutomationConfig> {
  const v = normalizeAutomation(input);
  await update<{ v: unknown }>(CFG, { v: null }, (d) => { d.v = v; });
  return v;
}
export async function getAutomationState(): Promise<AutomationState> {
  const s = await readJson<Partial<AutomationState>>(STATE, {});
  return { ...EMPTY_STATE, ...s, reminded: s.reminded || {}, log: s.log || [] };
}
const addLog = (st: AutomationState, text: string, now: number) => { st.log = [{ at: now, text }, ...st.log].slice(0, 20); };

/** Adds the friendly first reply to a brand-new request (visible on its tracking page). Returns the text, or '' when switched off. */
export async function autoReplyFor(ticketId: string, name: string): Promise<string> {
  try {
    const cfg = await getAutomation();
    if (!cfg.autoReply.enabled) return '';
    const msg = fillReply(cfg.autoReply.message, { name, id: ticketId });
    await mutateTicket(ticketId, (t: Ticket) => { t.history.push({ at: new Date().toISOString(), status: t.status, note: msg }); });
    return msg;
  } catch { return ''; }
}

export interface RunResult { ran: boolean; reason?: string; reminded: number; completed: number; digest: boolean }
let lastRunMem = 0;
/** One pass: nudges, auto-complete, summary. Safe to call twice (it remembers what it already did). */
export async function runAutomation(opts: { force?: boolean; now?: number } = {}): Promise<RunResult> {
  const now = opts.now ?? Date.now();
  const none: RunResult = { ran: false, reminded: 0, completed: 0, digest: false };
  if (!opts.force && now - lastRunMem < 5 * 60_000) return { ...none, reason: 'Ran a moment ago.' };
  lastRunMem = now;
  const cfg = await getAutomation();
  const st = await getAutomationState();
  if (!opts.force && st.lastRun && now - st.lastRun < 5 * 60_000) return { ...none, reason: 'Ran a moment ago.' }; // shared across instances
  const tickets = await listTickets();
  const res: RunResult = { ran: true, reminded: 0, completed: 0, digest: false };

  // 1. close tickets that have been "ready" for a few days
  for (const t of readyToComplete(tickets, cfg, now)) {
    let did = false;
    await mutateTicket(t.id, (x) => {
      if (x.status !== 'READY') return;
      x.status = 'COMPLETED'; did = true;
      x.history.push({ at: new Date(now).toISOString(), status: 'COMPLETED', note: 'Marked as completed automatically.' });
    });
    if (did) { res.completed++; t.status = 'COMPLETED'; }
  }
  if (res.completed) addLog(st, `Closed ${res.completed} ticket${res.completed === 1 ? '' : 's'} that had been ready for ${cfg.autoComplete.readyDays}+ days`, now);

  // 2. one combined nudge for everything that has been waiting too long
  const stale = staleTickets(tickets, cfg, now, st.reminded);
  if (stale.length) {
    const list = stale.slice(0, 15).map((t) => `${t.id} (${t.name}, ${Math.round((now - Date.parse(t.updatedAt)) / 3_600_000)}h)`).join('\n');
    const text = `${stale.length} request${stale.length === 1 ? ' is' : 's are'} waiting for you:\n${list}\n${SITE_URL}/admin?tab=tickets`;
    await Promise.all([
      notifyOwner(`${stale.length} request${stale.length === 1 ? '' : 's'} waiting for a reply`, `<p>${stale.length} open request${stale.length === 1 ? ' has' : 's have'} not been touched for ${cfg.reminders.afterHours}+ hours:</p><pre>${list.replace(/[<>&]/g, '')}</pre><p><a href="${SITE_URL}/admin?tab=tickets">Open your tickets</a></p>`),
      notify(text),
    ]);
    for (const t of stale) st.reminded[t.id] = now;
    res.reminded = stale.length;
    addLog(st, `Reminded you about ${stale.length} waiting request${stale.length === 1 ? '' : 's'}`, now);
  }
  // forget reminders for tickets that no longer exist or have been touched since
  const live = new Set(tickets.map((t) => t.id));
  for (const id of Object.keys(st.reminded)) if (!live.has(id)) delete st.reminded[id];

  // 3. daily or weekly summary
  if (digestDue(cfg, st.lastDigestAt, now)) {
    const d = buildDigest(tickets, cfg, now, SITE_URL);
    await Promise.all([notifyOwner(d.subject, d.html), notify(d.text)]);
    st.lastDigestAt = now; res.digest = true;
    addLog(st, `Sent the ${cfg.digest.mode} summary`, now);
  }

  st.lastRun = now;
  await update<AutomationState>(STATE, EMPTY_STATE, (d) => { Object.assign(d, st); });
  return res;
}
export { trackLink };
