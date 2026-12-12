// Admin page merges: every old address still lands on the right tab, every link/shortcut/palette/shell target in the code resolves to a real page and a real tab,
// nothing in the sidebar is a dead end, keyboard jump keys are unique, and the tabbed pages are wired correctly. Pure source checks (no browser needed).
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8'); const ex = (p) => fs.existsSync(path.join(root, p));
const PRO = 'src/app/admin/(pro)';
const walk = (d, out = []) => { for (const f of fs.readdirSync(path.join(root, d))) { const r = d + '/' + f; fs.statSync(path.join(root, r)).isDirectory() ? walk(r, out) : out.push(r); } return out; };

// 1. which pages exist, and which tabs each tabbed page has
const pages = {}; for (const d of fs.readdirSync(path.join(root, PRO))) { const f = `${PRO}/${d}/page.tsx`; if (ex(f)) pages['/admin/' + d] = f; }
pages['/admin'] = 'src/app/admin/page.tsx';
const tabsOf = {}; for (const [url, f] of Object.entries(pages)) { const s = rd(f); const m = s.match(/const TABS = \[([\s\S]*?)\n\];/); if (m) tabsOf[url] = [...m[1].matchAll(/id: '([a-z-]+)' as const/g)].map((x) => x[1]); }
const deskTabs = [...rd('src/app/admin/page.tsx').match(/const TAB_META[^=]*= \{([\s\S]*?)\n\};/)[1].matchAll(/^  ([a-z]+): \{ label/gm)].map((x) => x[1]);
ok('the tabbed pages found', JSON.stringify(Object.keys(tabsOf).sort()) === JSON.stringify(['/admin/ai', '/admin/analytics', '/admin/health', '/admin/security', '/admin/site']), Object.keys(tabsOf).join(','));
for (const [u, t] of Object.entries(tabsOf)) ok(`${u}: tab ids are unique and there are at least two`, t.length >= 2 && new Set(t).size === t.length, t.join(','));
ok('desk tabs known', deskTabs.length >= 12 && deskTabs.includes('overview') && !deskTabs.includes('insights'), deskTabs.join(','));

// 2. a target like /admin/ai?tab=providers is valid when the page exists and (if it names a tab) the tab exists
const valid = (t) => { const m = String(t).match(/^(\/admin(?:\/[a-z-]+)?)(?:\?tab=([a-z-]+))?$/); if (!m) return `not an admin address: ${t}`; const [, u, tab] = m; if (!pages[u]) return `no page ${u}`; if (tab) { const set = u === '/admin' ? deskTabs : tabsOf[u]; if (!set) return `${u} has no tabs`; if (!set.includes(tab)) return `${u} has no tab "${tab}"`; } return ''; };

// 3. old addresses: each must still exist as a redirect page that sends to a valid target
const OLD = { '/admin/ai-access': '/admin/ai?tab=access', '/admin/ai-providers': '/admin/ai?tab=providers', '/admin/launch': '/admin/health?tab=readiness', '/admin/events': '/admin/site?tab=events', '/admin/games': '/admin/site?tab=games', '/admin/overview': '/admin/analytics?tab=today', '/admin/lab': '/admin/analytics?tab=tools' };
for (const [old, to] of Object.entries(OLD)) {
  const f = pages[old]; ok(`old address ${old} still exists`, !!f);
  if (!f) continue; const s = rd(f); const m = s.match(/redirect\('([^']+)'\)/);
  ok(`${old} redirects to ${to}`, !!m && m[1] === to && /^import \{ redirect \} from 'next\/navigation'/m.test(s) && !/'use client'/.test(s) && valid(to) === '', valid(to));
}
ok('the Activity log desk address is forwarded (sync handler)', /t === 'insights'\) \{ window\.location\.replace\('\/admin\/security\?tab=activity'\)/.test(rd('src/app/admin/page.tsx')) && valid('/admin/security?tab=activity') === '');
ok('every merged page lost its own page-only component code (old pages are tiny redirects)', Object.keys(OLD).every((o) => rd(pages[o]).split('\n').length <= 4));

// 4. sidebar
const shell = rd('src/components/admin/AdminShell.tsx'); const navSrc = shell.slice(shell.indexOf('export const NAV_GROUPS'), shell.indexOf('export const NAV:'));
const nav = [...navSrc.matchAll(/\{ href: '([^']+)'(?:, tab: '([a-z]+)')?, label: '([^']+)', icon: '([a-z]+)'(?:, key: '([a-z])')?, hint: '([^']+)'/g)].map((m) => ({ href: m[1], tab: m[2], label: m[3], icon: m[4], key: m[5], hint: m[6] }));
ok('sidebar parsed', nav.length >= 18, String(nav.length));
for (const n of nav) { const e = valid(n.href); if (e) ok(`sidebar "${n.label}" -> ${n.href}`, false, e); }
ok('every sidebar link resolves to a real page/tab', nav.every((n) => valid(n.href) === ''));
ok('sidebar items with tab= match their href', nav.filter((n) => n.tab).every((n) => n.href === '/admin?tab=' + n.tab));
ok('labels are unique', new Set(nav.map((n) => n.label)).size === nav.length);
ok('jump keys are unique and one letter', (() => { const k = nav.filter((n) => n.key).map((n) => n.key); return new Set(k).size === k.length; })(), nav.filter((n) => n.key).map((n) => n.key).join(' '));
ok('no sidebar item still points at an old address', nav.every((n) => !OLD[n.href.split('?')[0]] && !/tab=insights/.test(n.href)));
ok('every page with tabs is reachable from the sidebar', Object.keys(tabsOf).every((u) => nav.some((n) => n.href === u)));
ok('the merged sections are no longer separate sidebar items', !nav.some((n) => /^(AI Access|AI Providers|Launch Pad|Pulse|Lab|Events|Games|Activity log|Banner & content)$/.test(n.label)), nav.map((n) => n.label).join(', '));
ok('the sidebar shrank from 29 items', nav.length === (navSrc.match(/\{ href:/g) || []).length && nav.length < 29 && nav.length >= 18, String(nav.length));

// 5. every admin address written anywhere in the app code resolves (links, redirects, palette, shell, launch checklist ...)
const files = walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith('src/app/api/') && !f.startsWith('src/components/admin/AdminShell.tsx'));
let bad = [], seen = 0;
for (const f of files) { const s = rd(f); for (const m of s.matchAll(/['"`](\/admin(?:\/[a-z-]+)?(?:\?tab=[a-z-]+)?)['"`]/g)) { const t = m[1]; if (/^\/admin\/(login|logout)$/.test(t)) continue; seen++; const e = valid(t); if (e) bad.push(`${f}: ${t} (${e})`); } }
ok(`all ${seen} admin addresses in the code resolve`, bad.length === 0, bad.slice(0, 5).join(' | '));
const sh = rd('src/lib/admin/shell.ts'); const pg = [...sh.match(/const PAGES[^=]*= \{([\s\S]*?)\};/)[1].matchAll(/([a-z]+): '([^']+)'/g)].map((m) => [m[1], m[2]]);
ok('shell "goto" names all resolve', pg.length >= 15 && pg.every(([, u]) => valid(u) === ''), pg.filter(([, u]) => valid(u)).join(';'));
ok('shell still knows the old names people type (overview, lab, launch, events, games)', ['overview', 'lab', 'launch', 'events', 'games', 'ai', 'providers'].every((k) => pg.some(([n]) => n === k)));

// 6. tabbed pages are wired to existing panels
for (const [u, f] of Object.entries(pages)) { if (!tabsOf[u]) continue; const s = rd(f); const imps = [...s.matchAll(/import (\w+) from '@\/components\/admin\/(\w+)'/g)]; ok(`${u}: every imported panel file exists and is a default export`, imps.every((m) => ex(`src/components/admin/${m[2]}.tsx`) && new RegExp(`export default function ${m[2]}\\(`).test(rd(`src/components/admin/${m[2]}.tsx`)) || m[2] === 'TabbedPage'), imps.map((m) => m[2]).join(',')); ok(`${u}: uses TabbedPage and is a client page`, /<TabbedPage tabs=\{TABS\}/.test(s) && /^'use client';/m.test(s)); }
ok('TabbedPage puts useSearchParams inside Suspense (needed for pre-rendering)', /<Suspense fallback=[\s\S]*<Inner /.test(rd('src/components/admin/TabbedPage.tsx')) && /useSearchParams/.test(rd('src/components/admin/useUrlTab.ts')) && !/useSearchParams/.test(rd('src/components/admin/TabbedPage.tsx')));
ok('page files export only a default (Next rejects other exports)', Object.values(pages).every((f) => { const s = rd(f); return (s.match(/^export /gm) || []).length === 1 && /^export default function/m.test(s); }));
ok('the panels that used to be pages no longer sit in a route file', !fs.readdirSync(path.join(root, 'src/components/admin')).some((f) => f === 'page.tsx'));
// 7. launch checklist + CloudAiCard point at the new places
ok('launch checklist sends "AI" to the right tab', /href: '\/admin\/ai\?tab=providers'/.test(rd('src/lib/admin/launch.ts')));
ok('CloudAiCard links to the free AI services tab', /\/admin\/ai\?tab=providers/.test(rd('src/components/admin/CloudAiCard.tsx')) && !/ai-providers/.test(rd('src/components/admin/CloudAiCard.tsx')));
// 8. the Activity panel no longer repeats Analytics / Chat Lab cards but keeps its unique ones
const ins = rd('src/components/admin/InsightsPanel.tsx'); ok('activity panel dropped the duplicated cards and links to where they live', !/Top pages|Page views ·|couldn't answer/.test(ins.replace(/Page views and top pages are in/, '').replace(/questions the chat could not answer/, '')) && /href="\/admin\/analytics"/.test(ins) && /href="\/admin\/chat"/.test(ins));
ok('activity panel kept actions, status, admin activity (lock-down buttons) and errors', ['Actions people took', 'Requests by status', 'Recent admin activity', 'Errors', 'Sign out everywhere'].every((t) => ins.includes(t)));
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
