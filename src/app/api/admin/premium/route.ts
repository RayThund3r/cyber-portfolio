// src/app/api/admin/premium/route.ts: owner-only. Switch Premium on or off, edit plans, make passes (or custom gifts), approve payments, extend, cancel, tie a pass to a website.
import { admin, fail } from '@/lib/admin/api';
import { PID_OK, addPasses, approveRequest, attachToProject, deletePass, extendPass, getConfig, getDb, makePass, rejectRequest, revokePass, saveConfig, stats } from '@/server/premium';
import { FEATURES } from '@/lib/premium/plans';
import { loadProject } from '@/server/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = admin(async () => {
  const [config, db] = await Promise.all([getConfig(), getDb()]);
  const passes = Object.values(db.passes).sort((a, b) => b.created - a.created).slice(0, 300);
  return { config, passes, requests: [...db.requests].sort((a, b) => b.at - a.at).slice(0, 100), stats: stats(db), features: FEATURES };
});

export const POST = admin(async ({ body }) => {
  const action = String(body.action || '');
  if (action === 'saveConfig') return { config: await saveConfig(body.config) };

  if (action === 'createPass') {
    const cfg = await getConfig();
    const plan = cfg.plans.find((p) => p.id === body.plan) || null;
    const count = Math.max(1, Math.min(50, Math.floor(Number(body.count) || 1)));
    if (!plan && !(Array.isArray(body.features) && body.features.length)) fail(400, 'Pick a plan, or tick at least one feature for a custom pass.');
    const made = Array.from({ length: count }, () => makePass(plan, { features: body.features, days: Number(body.days) || undefined, label: plan ? undefined : String(body.label || 'Gift'), note: String(body.note || '') }));
    if (made.some((p) => !p.features.length)) fail(400, 'None of those features exist.');
    await addPasses(made);
    return { codes: made.map((p) => p.code) };
  }
  if (action === 'approve') {
    const r = await approveRequest(String(body.id));
    if (!r) fail(404, 'That request is not pending any more, or its plan was removed.');
    return r;
  }
  if (action === 'reject') { await rejectRequest(String(body.id)); return { ok: true }; }
  if (action === 'revoke') { await revokePass(String(body.code)); return { ok: true }; }
  if (action === 'extend') { await extendPass(String(body.code), Number(body.days) || 30); return { ok: true }; }
  if (action === 'delete') { await deletePass(String(body.code)); return { ok: true }; }
  if (action === 'attach') {
    const pid = String(body.project || '').trim().toUpperCase();
    if (!PID_OK.test(pid)) fail(400, 'A website id looks like PRJ-ABC123.');
    if (!(await loadProject(pid))) fail(404, 'No website has that id.');
    if (!(await attachToProject(String(body.code), pid))) fail(404, 'That pass was not found, or it was cancelled.');
    return { ok: true };
  }
  return fail(400, 'Unknown action.');
}, true);
