#!/usr/bin/env node
// scripts/cleanup-legacy.mjs: removes the three stale test files that an old zip merge left in tests/legacy.
// (A zip merge can add and replace files but never delete them, and these were type-checked by the Vercel build.)
// Run from the project root:  node scripts/cleanup-legacy.mjs        (add --dry to only list what it would remove)
// It deletes ONLY these exact file names, and the folder itself only if that leaves it empty. Nothing else is touched.
import { existsSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'tests', 'legacy');
const FILES = ['hard.test.ts', 'r8.test.ts', 'regress.test.ts'];
const dry = process.argv.includes('--dry');

if (!existsSync(dir)) { console.log('tests/legacy does not exist here. Nothing to clean up.'); process.exit(0); }
let removed = 0;
for (const f of FILES) {
  const p = join(dir, f);
  if (!existsSync(p)) continue;
  console.log((dry ? 'would remove ' : 'removing ') + join('tests', 'legacy', f));
  if (!dry) unlinkSync(p);
  removed++;
}
if (!dry && existsSync(dir) && readdirSync(dir).length === 0) { rmdirSync(dir); console.log('removed the empty tests/legacy folder'); }
const left = (existsSync(dir) ? readdirSync(dir) : []).filter((f) => !(dry && FILES.includes(f)));
if (left.length) console.log('left alone (not on the list): ' + left.join(', '));
console.log(removed ? (dry ? `${removed} file(s) would be removed.` : `${removed} file(s) removed.`) : 'None of the three stale files are present. Nothing to do.');
