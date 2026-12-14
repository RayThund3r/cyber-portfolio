// Installable app + offline page: the service worker text, the offline page, the install helper, and that everything is wired in.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
const B = path.join(__dirname, '.build-server');
const { swSource } = require(path.join(B, 'lib/pwa/swSource.js'));
const { offlineHtml, telHref } = require(path.join(B, 'lib/pwa/offlinePage.js'));
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// ---- service worker text
const sw = swSource('abc123');
ok('the worker is valid JavaScript', (() => { try { new Function(sw); return true; } catch { return false; } })());
ok('the cache name carries the release, so each deploy replaces the old copy', /sys-offline-abc123/.test(sw) && swSource('xyz') !== sw);
ok('an unsafe version string cannot break out of the script', !/[`'"\\]/.test(swSource("1';alert(1)//").match(/sys-offline-([^']*)'/)[1]) && !swSource("1';alert(1)//").includes('alert(1)'));
ok('an empty version still gives a working file', /sys-offline-dev/.test(swSource('')));
ok('it only handles top-level GET page loads', /req\.method !== 'GET' \|\| req\.mode !== 'navigate' \|\| req\.destination !== 'document'\) return/.test(sw));
ok('it never stores pages, scripts, pictures or API answers (only the offline page is ever put in the cache)', (sw.match(/cache\.put|\.put\(|addAll|cache\.add/g) || []).length === 0 && (sw.match(/\.add\(/g) || []).length === 1);
ok('it falls back to the browser error page if the offline copy is missing', /r \|\| Response\.error\(\)/.test(sw));
ok('installing cannot fail because the offline page was unreachable', /fresh\(\)\.catch\(\(\) => undefined\)\.then\(\(\) => self\.skipWaiting\(\)\)/.test(sw));
ok('old caches of earlier releases are removed, other sites\' caches are not touched', /indexOf\('sys-offline-'\) === 0 && k !== CACHE/.test(sw));

// ---- offline page
const full = offlineHtml({ name: 'Ray Tech', phone: '256752225156', whatsapp: '+256752225156', email: 'ray@example.com', hours: 'Mon-Sat 8-7' });
ok('shows call, WhatsApp, email and hours', ['tel:+256752225156', 'https://wa.me/256752225156', 'mailto:ray@example.com', 'Mon-Sat 8-7', '+256752225156'].every((t) => full.includes(t)));
ok('is one self-contained page: no external scripts, styles, images or fonts', !/<script[^>]+src=|<link[^>]+(stylesheet|preload)|<img|@import|url\(http/i.test(full));
ok('has a retry button and reloads by itself when the connection returns', /id="retry"/.test(full) && /addEventListener\('online'/.test(full));
ok('it keeps retrying (with growing pauses, then stops) when the browser says online but the network is not ready yet', /\[2,4,8,15,30,60\]/.test(full) && /n<6/.test(full) && /navigator\.onLine&&n<6/.test(full));
ok('the offline page script is still valid JavaScript', (() => { try { new Function(full.match(/<script>([\s\S]*?)<\/script>/)[1]); return true; } catch { return false; } })());
ok('is not indexed by search engines', /<meta name="robots" content="noindex">/.test(full));
const evil = offlineHtml({ name: '<script>x</script>', phone: '"><img src=x onerror=alert(1)>', whatsapp: '1', email: '"><b>', hours: '<i>' });
const evilBody = evil.split('<body>')[1].replace(/<script>\n\(function[\s\S]*?<\/script>/, '');
ok('owner text is escaped (no injected markup, in the page or the title)', ['&lt;script&gt;x&lt;/script&gt;', '&quot;&gt;&lt;b&gt;', '&lt;i&gt;'].every((t) => evil.includes(t)) && !/<script>x|<img src=x|onerror=alert|"><b>|<b>"/.test(evil) && !/mailto:"/.test(evil) && (evilBody.match(/<script/g) || []).length === 0);
const bare = offlineHtml({});
ok('with no contact details it still renders (no empty list)', /You are not connected/.test(bare) && !/<ul>/.test(bare));
ok('does not show the street address (the owner can hide it)', !/address|Find us/i.test(offlineHtml({ name: 'x', phone: '0700000000' }).replace(/<style>[\s\S]*?<\/style>/, '')));
ok('phone numbers: international, local and junk', telHref('256752225156') === 'tel:+256752225156' && telHref('+256 752 225 156') === 'tel:+256752225156' && telHref('0752225156') === 'tel:0752225156' && telHref('12') === '' && telHref('') === '');
ok('with only a WhatsApp number the Call row uses it', /tel:\+256700111222/.test(offlineHtml({ whatsapp: '+256700111222' })));
ok('the page is small (loads instantly on a weak connection)', Buffer.byteLength(full) < 6000, String(Buffer.byteLength(full)));

// ---- manifest + routes + wiring (static)
const man = rd('src/app/manifest.ts');
const ICON_SIZES = [...rd('src/app/pwa-icon/route.tsx').match(/const SIZES = \[([^\]]+)\]/)[1].split(',').map((x) => Number(x.trim()))];
const mIcons = [...man.matchAll(/src: '\/pwa-icon\?s=(\d+)(&m=1)?', sizes: '(\d+)x\3', type: 'image\/png', purpose: '(any|maskable)'/g)];
ok('the manifest lists 192 and 512 icons plus a maskable one, all sizes the icon route can draw', mIcons.length === 3 && mIcons.every((m) => ICON_SIZES.includes(Number(m[1])) && m[1] === m[3]) && mIcons.some((m) => m[4] === 'maskable') && [192, 512].every((s) => mIcons.some((m) => Number(m[1]) === s && m[4] === 'any')));
ok('the manifest has an id, scope, start page, standalone display and shortcuts that exist', /id: '\/'/.test(man) && /scope: '\/'/.test(man) && /start_url: '\/'/.test(man) && /display: 'standalone'/.test(man) && [...man.matchAll(/url: '(\/[a-z]+)'/g)].every((m) => fs.existsSync(path.join(root, 'src/app' + m[1] + '/page.tsx'))) && /shortcuts/.test(man));
ok('the manifest is cast (a newer field must never break the build)', /as MetadataRoute\.Manifest/.test(man));
ok('routes exist: /sw.js, /offline, /pwa-icon', ['src/app/sw.js/route.ts', 'src/app/offline/route.ts', 'src/app/pwa-icon/route.tsx'].every((f) => fs.existsSync(path.join(root, f))));
const swRoute = rd('src/app/sw.js/route.ts');
ok('/sw.js is sent as JavaScript, always re-checked, allowed to cover the whole site', /application\/javascript/.test(swRoute) && /max-age=0, must-revalidate/.test(swRoute) && /Service-Worker-Allowed': '\/'/.test(swRoute));
ok('/offline is never cached by the browser and never indexed', /no-cache/.test(rd('src/app/offline/route.ts')) && /noindex/.test(rd('src/app/offline/route.ts')));
ok('/offline falls back when storage is unavailable', /catch \{[^}]*built-in/.test(rd('src/app/offline/route.ts')));
ok('robots.txt keeps the helper routes out of search', /'\/offline', '\/pwa-icon'/.test(rd('src/app/robots.ts')));
ok('the app registers the worker only in production, on https/localhost scope "/"', /NODE_ENV !== 'production'/.test(rd('src/components/ui/PwaRegister.tsx')) && /register\('\/sw\.js', \{ scope: '\/'/.test(rd('src/components/ui/PwaRegister.tsx')));
ok('the layout mounts the registration and the iPhone icon', /<PwaRegister \/>/.test(rd('src/app/layout.tsx')) && /apple: \[\{ url: "\/pwa-icon\?s=180"/.test(rd('src/app/layout.tsx')));
ok('the footer has the install button', /<InstallButton \/>/.test(rd('src/components/layout/SiteFooter.tsx')));
ok('the first iPhone icon size is one the route draws', ICON_SIZES.includes(180));
ok('the CSP allows what the worker needs (same-origin worker + manifest)', /worker-src 'self'/.test(rd('next.config.ts')) && /manifest-src 'self'/.test(rd('next.config.ts')));

// ---- install helper (logic with a fake window)
const src = rd('src/lib/pwaInstall.ts');
const js = require('typescript').transpileModule(src, { compilerOptions: { module: 1, target: 7 } }).outputText;
function load(ua, { standalone = false, touch = 0 } = {}) {
  const listeners = {}; const g = { addEventListener: (n, f) => { (listeners[n] ||= []).push(f); }, matchMedia: () => ({ matches: standalone }) };
  const nav = { userAgent: ua, maxTouchPoints: touch };
  const m = { exports: {} }; new Function('module', 'exports', 'window', 'navigator', js)(m, m.exports, g, nav);
  return { api: m.exports, fire: (n, e) => (listeners[n] || []).forEach((f) => f(e)) };
}
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
(async () => {
  let t = load(ANDROID); t.api.initInstall();
  ok('Android Chrome before the browser offers the prompt: no button', t.api.installState() === 'none');
  let prevented = false, prompted = 0; const ev = { preventDefault: () => { prevented = true; }, prompt: async () => { prompted++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) };
  t.fire('beforeinstallprompt', ev);
  ok('the prompt is kept (and the browser banner suppressed) so our button can use it', prevented && t.api.installState() === 'prompt');
  const r = await t.api.promptInstall();
  ok('pressing the button opens the browser dialog once, then the button goes away', r === 'accepted' && prompted === 1 && t.api.installState() === 'none');
  ok('a second press does nothing', (await t.api.promptInstall()) === 'unavailable' && prompted === 1);
  t = load(ANDROID); t.api.initInstall(); t.fire('beforeinstallprompt', ev); t.fire('appinstalled');
  ok('after the app is installed the button is gone', t.api.installState() === 'none');
  t = load(ANDROID, { standalone: true }); t.api.initInstall(); t.fire('beforeinstallprompt', ev);
  ok('inside the installed app there is no button', t.api.installState() === 'none');
  t = load(IOS); t.api.initInstall(); ok('iPhone Safari gets the how-to hint', t.api.installState() === 'ios');
  t = load(CHROME_IOS); t.api.initInstall(); ok('Chrome on iPhone cannot add to home screen, so no hint', t.api.installState() === 'none');
  t = load(IOS, { standalone: true }); t.api.initInstall(); ok('iPhone Safari already installed: no hint', t.api.installState() === 'none');
  t = load('Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/120.0'); t.api.initInstall(); ok('desktop Firefox: nothing to show', t.api.installState() === 'none');
  t = load('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', { touch: 5 }); t.api.initInstall(); ok('iPad (reports as Mac) is recognised', t.api.installState() === 'ios');
  t = load('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', { touch: 0 }); t.api.initInstall(); ok('a real Mac is not treated as an iPad', t.api.installState() === 'none');
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
