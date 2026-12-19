// src/server/premium.ts: Premium passes for the website builder and the art studio.
//
//  * A PASS unlocks a set of FEATURES (see lib/premium/plans) for a number of days. The clock starts the first time it is redeemed.
//  * A pass works on up to N devices (a signed cookie, see aiAccess.deviceOf) and up to N websites (proved with the site's edit key).
//  * Payment is MANUAL on purpose, like /api/pay: the customer pays by mobile money, files the transaction id, the owner approves it in /admin/premium.
//  * Plans are copied into each pass when it is made, so changing a plan later never changes passes that were already sold.
//  * When Premium is switched off in the admin, every feature is open (a launch offer).
import 'server-only';
import crypto from 'node:crypto';
import { readJson, update } from './store';
import type { Device } from './aiAccess';
import { FEATURE_IDS, defaultConfig, isFeature, limitsFor, normalizeCode, sanitizeConfig, type Feature, type Limits, type PlanDef, type PremiumConfig } from '@/lib/premium/plans';

const CFG = 'premium-config', DB = 'premium-passes';
const DAY = 86_400_000;
export const PID_OK = /^PRJ-[A-Z0-9]{6}$/;

export interface PPass { code: string; plan: string; label: string; features: Feature[]; days: number; expires: number; created: number; note: string; revoked: boolean; devices: string[]; projects: string[] }
export interface PRequest { id: string; plan: string; name: string; contact: string; txId: string; at: number; status: 'pending' | 'approved' | 'rejected'; device: string; project?: string; code?: string }
export interface PDb { passes: Record<string, PPass>; byDevice: Record<string, string>; byProject: Record<string, string>; requests: PRequest[] }
const emptyDb = (): PDb => ({ passes: {}, byDevice: {}, byProject: {}, requests: [] });

function defaultPayInfo(): string {
  const mtn = process.env.MOMO_MTN_NUMBER, air = process.env.MOMO_AIRTEL_NUMBER, nm = process.env.MOMO_ACCOUNT_NAME;
  const lines = [mtn && `MTN MoMo: ${mtn}${process.env.MOMO_MTN_NAME || nm ? ` (${process.env.MOMO_MTN_NAME || nm})` : ''}`, air && `Airtel Money: ${air}${process.env.MOMO_AIRTEL_NAME || nm ? ` (${process.env.MOMO_AIRTEL_NAME || nm})` : ''}`].filter(Boolean);
  return lines.length ? `Send the amount to:\n${lines.join('\n')}` : '';
}

export async function getConfig(): Promise<PremiumConfig> {
  const stored = await readJson<unknown>(CFG, null);
  return stored ? sanitizeConfig(stored, defaultPayInfo()) : defaultConfig(defaultPayInfo());
}
export const saveConfig = (c: unknown) => update<unknown>(CFG, null, () => sanitizeConfig(c, defaultPayInfo())).then(() => getConfig());

export async function getDb(): Promise<PDb> {
  const d = await readJson<Partial<PDb>>(DB, {});
  return { passes: d.passes && typeof d.passes === 'object' ? d.passes : {}, byDevice: d.byDevice || {}, byProject: d.byProject || {}, requests: Array.isArray(d.requests) ? d.requests : [] };
}
const mutate = (fn: (d: PDb) => void) => update<PDb>(DB, emptyDb(), (d) => { d.passes ||= {}; d.byDevice ||= {}; d.byProject ||= {}; d.requests ||= []; fn(d); });

/* ------------------------------------------------------------------ entitlements ------------------------------------------------------------------ */
export interface Ent { features: Feature[]; plan: string; expires: number; owner: boolean; limits: Limits }
export const NO_ENT: Ent = { features: [], plan: 'free', expires: 0, owner: false, limits: limitsFor([]) };
export const OWNER_ENT: Ent = { features: [...FEATURE_IDS], plan: 'Owner', expires: 0, owner: true, limits: limitsFor(FEATURE_IDS) };

const alive = (p: PPass | undefined, now: number): p is PPass => !!p && !p.revoked && (!p.expires || p.expires > now);

export function entFrom(db: PDb, device: string, project: string | undefined, now = Date.now()): Ent {
  const passes = [db.passes[db.byDevice[device]], project ? db.passes[db.byProject[project]] : undefined].filter((p): p is PPass => alive(p, now));
  if (!passes.length) return NO_ENT;
  const features = [...new Set(passes.flatMap((p) => p.features.filter(isFeature)))];
  return { features, plan: passes.map((p) => p.label).join(' + '), expires: Math.max(...passes.map((p) => p.expires || 0)), owner: false, limits: limitsFor(features) };
}

/** What this request may use. `project` (a project id the caller has ALREADY proven they can edit) adds that site's own pass. */
export async function entitlementsFor(dev: Device, project?: string): Promise<Ent> {
  const cfg = await getConfig();
  if (!cfg.enabled) return OWNER_ENT;   // premium switched off: everything is open (the owner chose that, e.g. during a launch offer)
  return entFrom(await getDb(), dev.id, project);
}
export const has = (e: Ent, f: Feature) => e.owner || e.features.includes(f);
/** What one website's own pass allows (used where no visitor device is involved, e.g. the owner's zip). */
export async function projectEnt(project: string): Promise<Ent> {
  const cfg = await getConfig();
  return cfg.enabled ? entFrom(await getDb(), '', project) : OWNER_ENT;
}

/* ------------------------------------------------------------------ passes ------------------------------------------------------------------ */
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode(): string { const s = Array.from(crypto.randomBytes(12), (x) => CHARS[x % CHARS.length]).join(''); return `PRM-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`; }

const plainText = (v: unknown, max: number) => String(v ?? '').replace(/[<>]/g, ' ').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** A new, not yet redeemed pass. From a plan (features, days and label are copied), or custom (features and days given). */
export function makePass(plan: PlanDef | null, o: { features?: unknown; days?: unknown; label?: unknown; note?: unknown }): PPass {
  const features: Feature[] = plan ? [...plan.features] : [...new Set(Array.isArray(o.features) ? o.features.filter(isFeature) : [])];
  const dayN = Math.floor(Number(o.days));
  const days = plan ? plan.days : Number.isFinite(dayN) ? Math.min(3650, Math.max(1, dayN)) : 30;
  return { code: newCode(), plan: plan ? plan.id : 'custom', label: plan ? plan.name : plainText(o.label, 40) || 'Gift', features, days, expires: 0, created: Date.now(), note: plainText(o.note, 120), revoked: false, devices: [], projects: [] };
}
export const addPasses = (ps: PPass[]) => mutate((d) => { for (const p of ps) if (p.features.length) d.passes[p.code] = p; });

export type Redeem = { ok: true; pass: PPass } | { ok: false; error: string };

export async function redeem(codeIn: unknown, dev: Device, project?: string): Promise<Redeem> {
  const code = normalizeCode(codeIn);
  const cfg = await getConfig();
  let out: Redeem = { ok: false, error: 'That code was not recognised. Check it and try again.' };
  if (!code) return out;
  await mutate((d) => {
    const p = d.passes[code];
    if (!p) return;
    const now = Date.now();
    if (p.revoked) { out = { ok: false, error: 'This pass has been cancelled. Please contact the studio.' }; return; }
    if (p.expires && p.expires < now) { out = { ok: false, error: 'This pass has expired.' }; return; }
    p.devices ||= []; p.projects ||= [];
    if (!p.devices.includes(dev.id)) {
      if (p.devices.length >= cfg.maxDevicesPerPass) { out = { ok: false, error: 'This pass is already used on the maximum number of devices.' }; return; }
      p.devices.push(dev.id);
    }
    if (project && !p.projects.includes(project)) {
      if (p.projects.length >= cfg.maxProjectsPerPass) { out = { ok: false, error: 'This pass is already tied to the maximum number of websites.' }; return; }
      p.projects.push(project);
    }
    if (!p.expires) p.expires = now + p.days * DAY;
    d.byDevice[dev.id] = p.code;
    if (project) d.byProject[project] = p.code;
    out = { ok: true, pass: p };
  });
  return out;
}

/* ------------------------------------------------------------------ requests (manual payment) ------------------------------------------------------------------ */
export async function createRequest(dev: Device, r: { plan: string; name: string; contact: string; txId: string; project?: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const cfg = await getConfig();
  const plan = cfg.plans.find((p) => p.id === r.plan);
  if (!plan) return { ok: false, error: 'Unknown plan.' };
  const id = crypto.randomBytes(5).toString('hex');
  let err = '';
  await mutate((d) => {
    const tx = r.txId.toLowerCase();
    if (d.requests.some((q) => q.txId.toLowerCase() === tx)) { err = 'That transaction id was already submitted.'; return; }
    if (d.requests.filter((q) => q.device === dev.id && q.status === 'pending').length >= 3) { err = 'You already have pending requests. Please wait for approval.'; return; }
    // a flood of fake requests must never push a real, unapproved payment out of the list: pending ones are capped and kept, resolved ones are dropped first
    if (d.requests.filter((q) => q.status === 'pending').length >= 150) { err = 'We are receiving a lot of requests. Please try again later.'; return; }
    d.requests.unshift({ id, plan: plan.id, name: plainText(r.name, 60), contact: plainText(r.contact, 80), txId: r.txId, at: Date.now(), status: 'pending', device: dev.id, ...(r.project ? { project: r.project } : {}) });
    if (d.requests.length > 300) { const pend = d.requests.filter((q) => q.status === 'pending'); const done = d.requests.filter((q) => q.status !== 'pending').slice(0, Math.max(0, 300 - pend.length)); d.requests = [...pend, ...done].sort((a, b) => b.at - a.at); }
  });
  return err ? { ok: false, error: err } : { ok: true, id };
}

/** Approve: make a pass from the plan (snapshot) and attach it to the requesting device, and to the site it was bought for. */
export async function approveRequest(id: string): Promise<{ code: string; contact: string } | null> {
  const cfg = await getConfig();
  let res: { code: string; contact: string } | null = null;
  await mutate((d) => {
    const q = d.requests.find((x) => x.id === id);
    if (!q || q.status !== 'pending') return;
    const plan = cfg.plans.find((p) => p.id === q.plan);
    if (!plan) return;
    const pass = makePass(plan, { note: `Paid · ${q.name} · tx ${q.txId}` });
    pass.devices = [q.device]; pass.expires = Date.now() + pass.days * DAY;
    if (q.project) { pass.projects = [q.project]; d.byProject[q.project] = pass.code; }
    d.passes[pass.code] = pass; d.byDevice[q.device] = pass.code;
    q.status = 'approved'; q.code = pass.code;
    res = { code: pass.code, contact: q.contact };
  });
  return res;
}
export const rejectRequest = (id: string) => mutate((d) => { const q = d.requests.find((x) => x.id === id); if (q && q.status === 'pending') q.status = 'rejected'; });
export const revokePass = (code: string) => mutate((d) => { const p = d.passes[normalizeCode(code)]; if (p) p.revoked = true; });
export const extendPass = (code: string, days: number) => mutate((d) => { const p = d.passes[normalizeCode(code)]; if (!p) return; p.revoked = false; const base = Math.max(Date.now(), p.expires || 0); p.expires = base + Math.max(1, Math.min(3650, Math.floor(Number(days) || 30))) * DAY; });
export const deletePass = (code: string) => mutate((d) => {
  const c = normalizeCode(code); delete d.passes[c];
  for (const k of Object.keys(d.byDevice)) if (d.byDevice[k] === c) delete d.byDevice[k];
  for (const k of Object.keys(d.byProject)) if (d.byProject[k] === c) delete d.byProject[k];
});
/** Owner tool: tie an existing pass to a website (e.g. a site sold together with a Builder Pro pass). */
export async function attachToProject(code: string, project: string): Promise<boolean> {
  let ok = false;
  await mutate((d) => { const p = d.passes[normalizeCode(code)]; if (!p || p.revoked) return; p.projects ||= []; if (!p.projects.includes(project)) p.projects.push(project); d.byProject[project] = p.code; if (!p.expires) p.expires = Date.now() + p.days * DAY; ok = true; });   // tying a pass to a site starts its clock: it works for that site from now, and never forever
  return ok;
}

export interface PremiumStats { passes: number; active: number; pending: number; byPlan: Record<string, number> }
export function stats(db: PDb, now = Date.now()): PremiumStats {
  const ps = Object.values(db.passes); const byPlan: Record<string, number> = {};
  for (const p of ps) if (alive(p, now) && p.expires) byPlan[p.label] = (byPlan[p.label] || 0) + 1;
  return { passes: ps.length, active: ps.filter((p) => alive(p, now) && p.expires).length, pending: db.requests.filter((q) => q.status === 'pending').length, byPlan };
}
