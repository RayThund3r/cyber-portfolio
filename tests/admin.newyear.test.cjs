// The owner's new-year checkup (window, ticks) and the date-aware AI model retirement notes.
const path = require('path'); const S = path.join(__dirname, '.build-server/');
const NY = require(S + 'lib/admin/newYear.js'); const M = require(S + 'server/llmModels.js');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const at = (y, m, d) => new Date(y, m - 1, d, 12);
ok('window opens 15 December', !NY.newYearWindow(at(2026, 12, 14)).show && NY.newYearWindow(at(2026, 12, 15)).show);
ok('window covers all of January and closes 1 February', NY.newYearWindow(at(2027, 1, 1)).show && NY.newYearWindow(at(2027, 1, 31)).show && !NY.newYearWindow(at(2027, 2, 1)).show);
ok('summer and spring never show it', [3, 6, 9, 11].every((m) => !NY.newYearWindow(at(2026, m, 15)).show));
ok('the year is the one being prepared for', NY.newYearWindow(at(2026, 12, 28)).year === 2027 && NY.newYearWindow(at(2027, 1, 10)).year === 2027);
ok('storage key is per year', NY.storeKey(2027) === 'sys_ny_2027' && NY.storeKey(2028) !== NY.storeKey(2027));
ok('items have unique ids, text, and real admin addresses', new Set(NY.NY_ITEMS.map((i) => i.id)).size === NY.NY_ITEMS.length && NY.NY_ITEMS.every((i) => i.title && i.detail.length > 20 && /^\/admin(\/[a-z-]+)?(\?tab=[a-z-]+)?$/.test(i.href)), NY.NY_ITEMS.map((i) => i.href).filter((h) => !/^\/admin(\/[a-z-]+)?(\?tab=[a-z-]+)?$/.test(h)).join());
const tabs = ['overview', 'tickets', 'calendar', 'customers', 'content', 'settings', 'studio', 'templates', 'sites', 'portfolio', 'art', 'repairs', 'automation', 'data'];
const fs = require('fs'); const shell = fs.readFileSync(path.join(__dirname, '../src/components/admin/AdminShell.tsx'), 'utf8');
ok('every link goes to a page that exists in the admin menu', NY.NY_ITEMS.every((i) => shell.includes(`href: '${i.href.split('?')[0] === '/admin' ? i.href : i.href.split('?')[0]}`) || shell.includes(`'${i.href}'`) || shell.includes(i.href.split('?')[0] + "'")), NY.NY_ITEMS.filter((i) => !(shell.includes(i.href) || shell.includes(i.href.split('?')[0] + "'"))).map((i) => i.href).join());
ok('desk tab links use real tab names', NY.NY_ITEMS.filter((i) => i.href.startsWith('/admin?tab=')).every((i) => tabs.includes(i.href.split('=')[1])));
ok('parseDone ignores junk and unknown ids', NY.parseDone('["backup","nope",1]').join() === 'backup' && NY.parseDone('nonsense').length === 0 && NY.parseDone(null).length === 0 && NY.parseDone('{"a":1}').length === 0);
ok('parseDone keeps list order and no duplicates', NY.parseDone('["fees","backup","backup"]').join() === 'backup,fees');
// model notes
const R = M.retiringNote;
ok('before the shutdown day it says "shuts down"', R('gemini-2.5-flash', at(2026, 11, 30)) === 'Google shuts this model down on 1 Dec 2026');
ok('from the shutdown day on it says it HAS shut down', /shut this model down on 1 Dec 2026\. Pick a newer one\./.test(R('gemini-2.5-flash', at(2026, 12, 1))) && /Groq shut this model down on 16 Aug 2026/.test(R('llama-3.1-8b-instant', at(2026, 12, 28))));
ok('today (the real clock) never talks about a past date in the future tense', !/shuts this model down on (\d+ \w+ 2026)/.test(R('llama-3.3-70b-versatile') || ''));
ok('models without a note, and fixed-text notes, behave as before', R('gpt-9') === undefined && R('qwen/qwen3-32b') === 'Groq has shut this model down' && /retired or is retiring/.test(R('gemini-1.5-pro')));
process.exit(fail ? 1 : 0);
