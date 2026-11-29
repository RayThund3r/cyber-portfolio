// Automation: auto-reply text, stale reminders, auto-complete, payment shortcuts, summaries, and the runner.
const H = require('./server-setup.cjs');
const { ok } = H;
(async () => {
  const A = H.req('lib/automation');
  const d = A.DEFAULT_AUTOMATION;
  const H24 = 3_600_000, NOW = Date.parse('2026-11-28T12:00:00Z');
  const mk = (id, status, hoursAgo, extra = {}) => ({ id, kind: 'repair', name: 'Ann K', status, createdAt: new Date(NOW - hoursAgo * H24).toISOString(), updatedAt: new Date(NOW - hoursAgo * H24).toISOString(), payments: [], history: [], ...extra });

  const n = A.normalizeAutomation({ autoReply: { message: '<b>Hi</b> {name}' }, reminders: { afterHours: 9999 }, payments: { trustUpToUGX: -5 }, digest: { mode: 'hourly' } });
  ok('config: junk is clamped and tidied', n.autoReply.message === 'bHi/b {name}' && n.reminders.afterHours === 240 && n.payments.trustUpToUGX === 0 && n.digest.mode === 'weekly');
  ok('config: empty message falls back to the default', A.normalizeAutomation({ autoReply: { message: '  ' } }).autoReply.message === A.DEFAULT_REPLY);
  ok('reply: name and reference are filled in', A.fillReply('Hi {name}, ref {id}', { name: 'Ann Mbabazi', id: 'SYS-1' }) === 'Hi Ann, ref SYS-1');

  const ts = [mk('A', 'RECEIVED', 30), mk('B', 'RECEIVED', 3), mk('C', 'COMPLETED', 90), mk('D', 'IN_PROGRESS', 50), mk('E', 'CANCELLED', 99)];
  let s = A.staleTickets(ts, d, NOW, {});
  ok('stale: only open tickets older than the limit, oldest first', s.map((t) => t.id).join() === 'D,A');
  ok('stale: nagged in the last day is skipped', A.staleTickets(ts, d, NOW, { D: NOW - 2 * H24, A: NOW - 30 * H24 }).map((t) => t.id).join() === 'A');
  ok('stale: switched off returns nothing', A.staleTickets(ts, { ...d, reminders: { enabled: false, afterHours: 24 } }, NOW, {}).length === 0);

  const rd = [mk('R1', 'READY', 24 * 4), mk('R2', 'READY', 24 * 2), mk('R3', 'IN_PROGRESS', 24 * 9)];
  ok('complete: only READY tickets past the days limit', A.readyToComplete(rd, d, NOW).map((t) => t.id).join() === 'R1');
  ok('complete: off means none', A.readyToComplete(rd, { ...d, autoComplete: { enabled: false, readyDays: 3 } }, NOW).length === 0);

  ok('paid: waiting-for-deposit moves to in progress', A.advanceAfterPayment('AWAITING_DEPOSIT', d) === 'IN_PROGRESS' && A.advanceAfterPayment('QUOTED', d) === 'QUOTED');
  ok('paid: advance can be switched off', A.advanceAfterPayment('AWAITING_DEPOSIT', { ...d, payments: { advance: false, trustUpToUGX: 0 } }) === 'AWAITING_DEPOSIT');
  ok('trust: never by default', !A.trustPayment(d, 5000));
  const tr = { ...d, payments: { advance: true, trustUpToUGX: 20000 } };
  ok('trust: only up to the limit', A.trustPayment(tr, 20000) && !A.trustPayment(tr, 20001) && !A.trustPayment(tr, undefined));

  ok('digest: weekly waits about a week', !A.digestDue(d, NOW - 3 * 24 * H24, NOW) && A.digestDue(d, NOW - 7 * 24 * H24, NOW) && A.digestDue(d, 0, NOW));
  ok('digest: daily waits about a day, off never', A.digestDue({ ...d, digest: { mode: 'daily' } }, NOW - 21 * H24, NOW) && !A.digestDue({ ...d, digest: { mode: 'daily' } }, NOW - 5 * H24, NOW) && !A.digestDue({ ...d, digest: { mode: 'off' } }, 0, NOW));
  const dg = A.buildDigest([mk('A', 'RECEIVED', 30, { payments: [{ status: 'SUBMITTED' }] }), mk('B', 'RECEIVED', 3), mk('C', 'COMPLETED', 10, { history: [{ at: new Date(NOW - 10 * H24).toISOString(), status: 'COMPLETED' }] })], { ...d, digest: { mode: 'daily' } }, NOW, 'https://x.test');
  ok('digest: counts are right', dg.stats.created === 2 && dg.stats.completed === 1 && dg.stats.open === 2 && dg.stats.unchecked === 1 && dg.stats.stale === 1, JSON.stringify(dg.stats));
  ok('digest: text and html built', dg.text.includes('Daily summary') && dg.html.includes('https://x.test/admin?tab=tickets'));

  // runner against the real store
  const S = H.req('server/store'), AU = H.req('server/automation');
  const t1 = await S.createTicket({ kind: 'repair', name: 'Old One', email: '', phone: '0700', details: 'screen' });
  const t2 = await S.createTicket({ kind: 'repair', name: 'Ready One', email: '', phone: '0701', details: 'battery' });
  const old = new Date(NOW - 5 * 24 * H24).toISOString();
  await S.mutateTicket(t2.id, (x) => { x.status = 'READY'; });
  // age both tickets by rewriting their timestamps through the store file layer
  const fs = require('fs'), path = require('path');
  const files = []; (function walk(p) { for (const f of fs.readdirSync(p, { withFileTypes: true })) f.isDirectory() ? walk(path.join(p, f.name)) : files.push(path.join(p, f.name)); })(H.DATA);
  for (const f of files) { try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j && (j.id === t1.id || j.id === t2.id)) { j.updatedAt = old; fs.writeFileSync(f, JSON.stringify(j)); } } catch {} }
  const r1 = await AU.autoReplyFor(t1.id, 'Old One');
  ok('runner: auto-reply is added to the ticket history', r1.includes('Old') && (await S.findTicket(t1.id)).history.some((h) => h.note === r1));
  await AU.saveAutomation({ ...d, digest: { mode: 'daily' } });
  const res = await AU.runAutomation({ force: true, now: NOW + 5 * 24 * H24 });
  const after2 = await S.findTicket(t2.id);
  ok('runner: ready ticket closed automatically', res.completed >= 1 && after2.status === 'COMPLETED' && after2.history.some((h) => /automatically/.test(h.note || '')));
  ok('runner: stale reminder sent and summary sent', res.reminded >= 1 && res.digest === true);
  const res2 = await AU.runAutomation({ force: true, now: NOW + 5 * 24 * H24 + 60_000 });
  ok('runner: running again does not repeat anything', res2.reminded === 0 && res2.completed === 0 && res2.digest === false);
  const st = await AU.getAutomationState();
  ok('runner: log remembers what happened', st.log.length >= 2 && st.lastRun > 0);
  const off = await AU.saveAutomation({ ...d, autoReply: { enabled: false, message: 'x' } });
  ok('runner: auto-reply can be turned off', off.autoReply.enabled === false && (await AU.autoReplyFor(t1.id, 'Old One')) === '');
  console.log(process.exitCode ? 'SOMETHING FAILED' : 'automation ok');
})();
