#!/usr/bin/env node
// Operator tool for the cloud inbox (run on the server, in the folder that holds your DATA_DIR / .data).
//   node scripts/cloud-admin.mjs list                 every shop with its usage
//   node scripts/cloud-admin.mjs disable <id>         switch a shop OFF (its sites keep working locally; the cloud answers 403)
//   node scripts/cloud-admin.mjs enable  <id>         switch it back on
//   node scripts/cloud-admin.mjs purge   <id> --yes   delete ALL of a shop's orders/bookings/enquiries/subscribers (keeps the registration)
//   node scripts/cloud-admin.mjs delete  <id> --yes   purge + remove the registration
// Changes take effect immediately (the server reads these files on every request). Data folder: $DATA_DIR or ./.data  (override: --data <dir>)
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
const args = process.argv.slice(2); const di = args.indexOf('--data'); const DATA = di >= 0 ? args.splice(di, 2)[1] : process.env.DATA_DIR || join(process.cwd(), '.data');
const yes = args.includes('--yes'); const [cmd, id] = args.filter((a) => a !== '--yes'); const SITES = join(DATA, 'cloud', 'sites'), FILES = join(DATA, 'cloud', 'data');
const ID_RE = /^[a-z0-9]{6,16}$/; const KINDS = ['order', 'booking', 'enquiry', 'sub'];
const readSite = (i) => JSON.parse(readFileSync(join(SITES, i + '.json'), 'utf8'));
const writeSite = (i, d) => { const f = join(SITES, i + '.json'), t = f + '.tmp' + process.pid; writeFileSync(t, JSON.stringify(d)); renameSync(t, f); };   // atomic, like the server
const count = (i, k) => { const d = join(FILES, i, k); return existsSync(d) ? readdirSync(d).filter((n) => n.endsWith('.json')).length : 0; };
const newest = (i) => { let m = 0; for (const k of KINDS) { const d = join(FILES, i, k); if (existsSync(d)) for (const n of readdirSync(d)) m = Math.max(m, statSync(join(d, n)).mtimeMs); } return m ? new Date(m).toISOString().slice(0, 16).replace('T', ' ') : '—'; };
const need = () => { if (!id || !ID_RE.test(id)) { console.error('Give a shop id (see: list)'); process.exit(2); } if (!existsSync(join(SITES, id + '.json'))) { console.error(`No shop "${id}" in ${DATA}`); process.exit(1); } };
if (!existsSync(SITES)) { console.error(`No cloud data found in ${DATA} (is this the right folder? use --data <dir>)`); process.exit(cmd === 'list' ? 0 : 1); }
if (cmd === 'list') {
  const rows = readdirSync(SITES).filter((n) => n.endsWith('.json')).map((n) => { const s = readSite(n.slice(0, -5)); return { id: s.id, name: (s.name || '').slice(0, 24), created: (s.createdAt || '').slice(0, 10), orders: count(s.id, 'order'), bookings: count(s.id, 'booking'), enquiries: count(s.id, 'enquiry'), subs: count(s.id, 'sub'), lastActivity: newest(s.id), status: s.disabled ? 'DISABLED' : 'active' }; });
  rows.length ? console.table(rows) : console.log('No shops registered yet.');
} else if (cmd === 'disable' || cmd === 'enable') { need(); const s = readSite(id); s.disabled = cmd === 'disable'; s.updatedAt = new Date().toISOString(); writeSite(id, s); console.log(`${id} (${s.name}) is now ${s.disabled ? 'DISABLED' : 'active'}`);
} else if (cmd === 'purge' || cmd === 'delete') {
  need(); const s = readSite(id); const n = KINDS.reduce((a, k) => a + count(id, k), 0);
  if (!yes) { console.error(`This permanently deletes ${n} records of "${s.name}"${cmd === 'delete' ? ' and its registration' : ''}. Re-run with --yes to confirm.`); process.exit(1); }
  rmSync(join(FILES, id), { recursive: true, force: true }); // the server keeps a .bak of the last good copy and would bring the shop back from it, so delete both
  if (cmd === 'delete') for (const ext of ['.json', '.json.bak']) rmSync(join(SITES, id + ext), { force: true });
  console.log(`${cmd === 'delete' ? 'deleted' : 'purged'} ${id}: ${n} records removed`);
} else { console.error('Usage: cloud-admin.mjs list | disable <id> | enable <id> | purge <id> --yes | delete <id> --yes   [--data <dir>]'); process.exit(2); }
