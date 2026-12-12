#!/usr/bin/env node
// Backs up everything the server stores (projects, orders, tickets, cloud inbox…) into one dated .tgz.
//   node scripts/backup-data.mjs [--data <dir>] [--out <dir>] [--keep 14]
// Run it daily from cron, e.g.:   30 2 * * *  cd /path/to/app && node scripts/backup-data.mjs --out /backups
// Restore: stop the server, extract the .tgz into your DATA_DIR, start the server.   Keeps the newest N backups (default 14).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
const a = process.argv.slice(2); const opt = (n, d) => { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : d; };
const DATA = opt('data', process.env.DATA_DIR || join(process.cwd(), '.data')), OUT = opt('out', join(process.cwd(), 'backups')), KEEP = Math.max(1, Number(opt('keep', 14)) || 14);
if (!existsSync(DATA)) { console.error(`Data folder not found: ${DATA}`); process.exit(1); }
mkdirSync(OUT, { recursive: true }); const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19); const file = join(OUT, `data-backup-${stamp}.tgz`);
execFileSync('tar', ['czf', file, '--exclude=*.tmp*', '-C', DATA, '.'], { stdio: 'inherit' });
const old = readdirSync(OUT).filter((n) => /^data-backup-.*\.tgz$/.test(n)).map((n) => ({ n, t: statSync(join(OUT, n)).mtimeMs })).sort((x, y) => y.t - x.t).slice(KEEP); for (const o of old) rmSync(join(OUT, o.n));
console.log(`backup written: ${file} (${(statSync(file).size / 1024).toFixed(0)} KB)${old.length ? ` · removed ${old.length} old backup(s)` : ''}`);
