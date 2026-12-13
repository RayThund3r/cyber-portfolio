// Every environment variable the code reads must be explained in .env.example, so nobody has to dig through the source to find out how to switch something on.
// Variables the hosting platform sets by itself are listed here instead.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PLATFORM = new Set(['NODE_ENV', 'NEXT_RUNTIME', 'NEXT_PHASE', 'CI', 'PORT', 'VERCEL', 'VERCEL_ENV', 'VERCEL_URL', 'VERCEL_REGION', 'VERCEL_DEPLOYMENT_ID', 'VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_GIT_COMMIT_SHA', 'VERCEL_GIT_COMMIT_REF', 'VERCEL_GIT_COMMIT_MESSAGE']);
const walk = (d, out = []) => { for (const f of fs.readdirSync(path.join(root, d))) { if (f === 'node_modules' || f.startsWith('.build')) continue; const r = d + '/' + f; fs.statSync(path.join(root, r)).isDirectory() ? walk(r, out) : /\.(ts|tsx|js|mjs|cjs)$/.test(f) && !/\.generated\.ts$/.test(f) && out.push(r); } return out; };
const used = new Set(); for (const d of ['src', 'scripts', 'engine']) if (fs.existsSync(path.join(root, d))) for (const f of walk(d)) for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) used.add(m[1]);
for (const m of fs.readFileSync(path.join(root, 'next.config.ts'), 'utf8').matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) used.add(m[1]);
const doc = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
const missing = [...used].filter((v) => !PLATFORM.has(v) && !new RegExp('\\b' + v + '\\b').test(doc)).sort();
ok(`all ${used.size} variables the code reads are explained in .env.example`, missing.length === 0, missing.join(', '));
// the file itself: every KEY= line is either a real assignment with a name or a commented example; nothing is set to a real-looking secret
const lines = doc.split('\n'); const keyLines = lines.filter((l) => /^#? ?[A-Z][A-Z0-9_]+=/.test(l));
ok('.env.example has no real-looking secrets', !keyLines.some((l) => /=(sk-[A-Za-z0-9]{10,}|re_[A-Za-z0-9]{12,}|AIza[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|\d{8,12}:[A-Za-z0-9_-]{30,})/.test(l)));
ok('no variable is listed twice as an active (uncommented) line', (() => { const k = lines.filter((l) => /^[A-Z][A-Z0-9_]+=/.test(l)).map((l) => l.split('=')[0]); return new Set(k).size === k.length; })());
ok('the storage block is there (Upstash / KV)', /UPSTASH_REDIS_REST_URL/.test(doc) && /KV_REST_API_TOKEN/.test(doc));
ok('the alert channels are there', ['ADMIN_NTFY_TOPIC', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'CALLMEBOT_PHONE', 'CALLMEBOT_KEY', 'ADMIN_WEBHOOK_URL'].every((v) => new RegExp(v).test(doc)));
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
