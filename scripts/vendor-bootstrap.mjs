// Run once (needs internet):  node scripts/vendor-bootstrap.mjs
// 1) Downloads Bootstrap into public/vendor/bootstrap → downloaded customer sites are fully self-contained: they work offline and load NO third-party code.
// 2) Pins the files: computes their SHA-384 and writes src/lib/builder/sri.ts, so if you keep using the CDN, exports carry an `integrity` attribute
//    (the browser then refuses a tampered file). CHECK the printed hashes against the ones listed for this version on https://getbootstrap.com/docs/
//    (this script trusts the CDN on first download; the comparison is your independent check).
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const V = '5.3.3';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'); const dir = join(root, 'public', 'vendor', 'bootstrap');
await mkdir(dir, { recursive: true });
const sri = {};
for (const [key, file, minBytes, banner] of [['css', 'bootstrap.min.css', 100000, `Bootstrap  v${V}`], ['js', 'bootstrap.bundle.min.js', 50000, `Bootstrap v${V}`]]) {
  const url = `https://cdn.jsdelivr.net/npm/bootstrap@${V}/dist/${key === 'css' ? 'css' : 'js'}/${file}`;
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} → ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < minBytes || !buf.subarray(0, 400).toString('utf8').includes(banner)) throw new Error(`${file}: does not look like Bootstrap ${V} (${buf.length} bytes) — refusing to pin it`);
  await writeFile(join(dir, file), buf); sri[key] = 'sha384-' + createHash('sha384').update(buf).digest('base64');
  console.log('saved', file, `(${(buf.length / 1024).toFixed(0)} KB)`, sri[key]);
}
await writeFile(join(root, 'src', 'lib', 'builder', 'sri.ts'), `// Written by scripts/vendor-bootstrap.mjs for Bootstrap ${V}. Compare with https://getbootstrap.com/docs/ before trusting.\nexport const BS_SRI: { css: string; js: string } = ${JSON.stringify(sri)};\n`);
console.log(`Bootstrap ${V} is in public/vendor/bootstrap (exports will bundle it) and its integrity hashes are in src/lib/builder/sri.ts.\nCompare the two hashes above with the official ones for ${V} on getbootstrap.com.`);
