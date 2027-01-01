// Palette contrast guard: reads the colours straight out of globals.css and checks the pairs the visual audit (Round 108) fixed, so a later
// palette edit cannot quietly push text back under the readable line. Pure maths, no browser. Run: node tests/visual.contrast.test.cjs
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'globals.css'), 'utf8');
let fails = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fails++; };
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (fg, bg, a) => fg.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
const block = (start) => { const i = css.indexOf(start); if (i < 0) throw new Error('missing ' + start); let d = 0, j = css.indexOf('{', i); const k = j; for (; j < css.length; j++) { if (css[j] === '{') d++; else if (css[j] === '}' && --d === 0) break; } return css.slice(k, j); };
const pick = (b, name) => { const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(b); if (!m) throw new Error('missing ' + name); return hex(m[1]); };
// dark page: the @theme overrides
const theme = block('@theme {'); const z500 = pick(theme, '--color-zinc-500'), z600 = pick(theme, '--color-zinc-600');
const darkSurfaces = [[9, 9, 11], [15, 15, 17], [17, 17, 21]]; // page, card, raised card (as measured on the real pages)
ok('dark: zinc-500 text is at least 4.5:1 on the page and both card surfaces', darkSurfaces.every((s) => cr(z500, s) >= 4.5), darkSurfaces.map((s) => cr(z500, s).toFixed(2)).join(' / '));
ok('dark: zinc-600 (hints, counters, icons) is at least 3.2:1, and still dimmer than zinc-500', darkSurfaces.every((s) => cr(z600, s) >= 3.2) && L(z600) < L(z500));
// light palette
const light = block(":root[data-mode='light'] {"); const lz500 = pick(light, '--color-zinc-500'), lz600 = pick(light, '--color-zinc-600'), lz400 = pick(light, '--color-zinc-400');
const lightSurfaces = [[238, 243, 248], [248, 250, 252], [255, 255, 255], [245, 248, 251]];
ok('light: zinc-400 and zinc-500 text are at least 4.5:1 on every light surface', lightSurfaces.every((s) => cr(lz400, s) >= 4.5 && cr(lz500, s) >= 4.5));
ok('light: zinc-600 is at least 4.5:1 on every light surface', lightSurfaces.every((s) => cr(lz600, s) >= 4.5), lightSurfaces.map((s) => cr(lz600, s).toFixed(2)).join(' / '));
// light accents: text in the accent colour, bare and on its own 15 percent tint (active chips, badges)
const accents = { cyan: /:root\[data-mode='light'\],\s*:root\[data-mode='light'\]\[data-theme='cyan'\] \{\s*--accent:\s*(#[0-9a-f]{6})/i, amber: /\[data-theme='amber'\] \{\s*--accent:\s*(#[0-9a-f]{6})/i, emerald: /\[data-theme='emerald'\] \{\s*--accent:\s*(#[0-9a-f]{6})/i };
for (const [name, re] of Object.entries(accents)) {
  const m = re.exec(css.slice(css.indexOf("Light mode"))); if (!m) { ok(`light accent ${name} found`, false); continue; }
  const a = hex(m[1]); const page = [238, 243, 248];
  ok(`light accent ${name} (${m[1]}): 4.5:1 on the page and on its own 15% tint`, cr(a, page) >= 4.5 && cr(a, mix(a, page, 0.15)) >= 4.5, `${cr(a, page).toFixed(2)} / ${cr(a, mix(a, page, 0.15)).toFixed(2)}`);
}
// the reading floor and the focus ring are still there
ok('the 11px reading floor rule is present', /\[class~='text-\[10px\]'\], \[class~='text-\[9px\]'\] \{ font-size: 11px; \}/.test(css));
ok('bordered fields get an accent ring on keyboard focus in every mode', /textarea:not\(\.bg-transparent\):focus-visible \{\s*box-shadow: 0 0 0 3px rgb\(var\(--accent-rgb\) \/ 0\.25\)/.test(css));
ok('reduced motion still stops animation loops', /prefers-reduced-motion: reduce\) \{\s*\*,\s*\*::before,\s*\*::after \{\s*animation-duration: 0\.01ms !important;\s*animation-iteration-count: 1 !important/.test(css));
// no solid accent button may pair bg-accent (dark teal in light mode) with black text. (hover:bg-accent is fine: light mode has its own rule for it)
const bad = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.tsx$/.test(f.name)) { const t = fs.readFileSync(p, 'utf8'); for (const m of t.matchAll(/(["'`])((?:(?!\1)[^\n])*)\1/g)) if (/(^|\s)bg-accent(?![-\/\w])/.test(m[2]) && /(^|\s)text-(black|zinc-950)(?![-\w])/.test(m[2]) && !/Game2048/.test(p)) bad.push(path.relative(path.join(__dirname, '..'), p) + ': ' + m[2].slice(0, 70)); } } };
walk(path.join(__dirname, '..', 'src'));
ok('no class list pairs bg-accent with black text (use bg-accent-strong)', bad.length === 0, bad.slice(0, 3).join(' | '));
// looping animations stay on the compositor: the two pulsing effects animate only transform and opacity
for (const name of ['ringPulse', 'cyberGlow']) {
  const i = css.indexOf('@keyframes ' + name); const b = i < 0 ? '' : block('@keyframes ' + name);
  const props = [...b.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]).filter((n) => n !== 'transform' && n !== 'opacity');
  ok(`@keyframes ${name} animates only transform and opacity`, i >= 0 && props.length === 0, props.join(','));
}
ok('the pulsing ring and glow have a resting state that reduced motion falls back to', /\.animate-ring::after[^}]*opacity: 0;/.test(css) && /\.animate-cyber-glow::after[^}]*opacity: 0\.33;/.test(css));
// every element that wears one of those pulses must be positioned (the effect is a child pseudo-element)
const unpos = []; (function walk2(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk2(p); else if (/\.tsx$/.test(f.name)) { const ls = fs.readFileSync(p, 'utf8').split('\n'); ls.forEach((l, k) => { if (/animate-(ring|cyber-glow)/.test(l) && !/\b(relative|absolute|fixed)\b/.test(ls.slice(Math.max(0, k - 2), k + 1).join(' '))) unpos.push(f.name); }); } } })(path.join(__dirname, '..', 'src'));
ok('every animate-ring / animate-cyber-glow element is positioned', unpos.length === 0, unpos.join(','));
process.exit(fails ? 1 : 0);
