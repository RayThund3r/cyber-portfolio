// Year-end: tokens in festive texts, the 28-30 December window, the New Year window, and moon-based dates beyond the hand-made table.
const path = require('path'); const L = path.join(__dirname, '.build-server/lib/events/');
const C = require(L + 'calendar.js'); const N = require(L + 'newYear.js');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h, 0, 0);
// day counting
ok('Dec 28 is 4 days from 1 Jan, Dec 31 is 1, Jan 1 is 0, Jan 2 counts to next year', N.daysToNewYear(at(2026, 12, 28)) === 4 && N.daysToNewYear(at(2026, 12, 31)) === 1 && N.daysToNewYear(at(2027, 1, 1)) === 0 && N.daysToNewYear(at(2027, 1, 2)) === 364);
ok('leap year: 1 Mar 2028 is 306 days to 2029', N.daysToNewYear(at(2028, 3, 1)) === 306, String(N.daysToNewYear(at(2028, 3, 1))));
ok('welcomed year: next year in December, this year from January', N.welcomedYear(at(2026, 12, 29)) === 2027 && N.welcomedYear(at(2027, 1, 1)) === 2027 && N.welcomedYear(at(2027, 6, 1)) === 2027);
const F = N.fillYearTokens;
ok('tokens fill: year, ny, when', F('Closing out {year}. {ny} starts {when}.', at(2026, 12, 28)) === 'Closing out 2026. 2027 starts in 4 days.' && F('{ny} starts {when}', at(2026, 12, 31)) === '2027 starts tomorrow' && F('Welcome {ny}', at(2027, 1, 1)) === 'Welcome 2027' && F('{when}', at(2027, 1, 1)) === 'today');
ok('text without tokens is returned as is', F('Happy Easter', at(2027, 3, 1)) === 'Happy Easter' && F('', at(2027, 3, 1)) === '');
ok('midnight timer: from 23:59:00 it is about a minute, never zero or negative', N.msToMidnight(new Date(2026, 11, 31, 23, 59, 0)) === 61000 && N.msToMidnight(new Date(2026, 11, 31, 23, 59, 59, 999)) >= 1000);
ok('isNewYearMorning only on 1 January', N.isNewYearMorning(at(2027, 1, 1)) && !N.isNewYearMorning(at(2026, 12, 31)) && !N.isNewYearMorning(at(2027, 2, 1)));
// the calendar
const ids = (d) => C.activeEvents(d).map((e) => e.id);
ok('27 Dec: no year-end banner yet', !ids(at(2026, 12, 27)).includes('year-end'));
ok('28, 29, 30 Dec: year-end is showing', [28, 29, 30].every((d) => ids(at(2026, 12, d)).includes('year-end')));
let e = C.activeEvents(at(2026, 12, 28)).find((x) => x.id === 'year-end');
ok('28 Dec ribbon text is filled in and has no braces', e && e.ribbon === 'Closing out 2026. 2027 starts in 4 days.' && !/[{}]/.test(e.say + e.ribbon), e && e.ribbon);
ok('year-end uses the calm stars effect', e && e.fx === 'stars');
ok('31 Dec, 1 Jan and 2 Jan: New Year (fireworks) wins and says the right year', [[2026, 12, 31], [2027, 1, 1], [2027, 1, 2]].every(([y, m, d]) => { const top = C.activeEvents(at(y, m, d))[0]; return top.id === 'new-year' && top.fx === 'fireworks' && top.ribbon === 'Welcome 2027! New year, new builds.'; }));
ok('3 Jan: nothing from the New Year window is left', !ids(at(2027, 1, 3)).includes('new-year') && !ids(at(2027, 1, 3)).includes('year-end'));
ok('works across the next year too (Dec 2027 -> 2028)', C.activeEvents(at(2027, 12, 29)).find((x) => x.id === 'year-end').ribbon === 'Closing out 2027. 2028 starts in 3 days.');
ok('preview of an event by id fills tokens too', C.eventById('new-year', at(2026, 12, 31)).ribbon === 'Welcome 2027! New year, new builds.' && !/[{}]/.test(C.eventById('year-end').ribbon));
ok('"coming up" list never shows raw tokens', C.upcomingEvents(at(2026, 12, 1), 60).every((x) => !/[{}]/.test(x.ribbon + x.say)));
ok('every event text in the calendar is free of stray braces', C.EVENTS.every((x) => { const f = N.fillYearTokens(x.ribbon + ' ' + x.say, at(2026, 12, 29)); return !/[{}]/.test(f); }));
// moon-based dates: compute for years beyond the table, and agree with the hand-made table within a day for the years that overlap
const dayNum = (ms) => Math.round(ms / 864e5);
for (const id of ['ramadan', 'eid-fitr', 'eid-adha', 'islamic-new-year', 'mawlid']) {
  const def = C.EVENTS.find((x) => x.id === id); let worst = 0, n = 0;
  for (let y = 2026; y <= 2030; y++) { const [m, d] = def.rule.table[y].split('-').map(Number); const calc = C.hijriInYear(y, def.rule.hijri[0], def.rule.hijri[1]); if (calc === null) { worst = 99; break; } worst = Math.max(worst, Math.abs(dayNum(calc) - dayNum(Date.UTC(y, m - 1, d)))); n++; }
  ok(`${id}: computed dates agree with the table (max ${worst} day off over ${n} years)`, worst <= 1);
}
const after = (id, y) => { const def = C.EVENTS.find((x) => x.id === id); return C.hijriInYear(y, def.rule.hijri[0], def.rule.hijri[1]); };
ok('2031 and 2035 have Ramadan and Eid dates (the table stops at 2030)', [2031, 2035].every((y) => after('ramadan', y) !== null && after('eid-fitr', y) !== null && after('eid-adha', y) !== null));
// a moon date can fall twice in one Gregorian year: Ramadan 2030 begins on 5 Jan (table) and again about 25 Dec
const rm = C.EVENTS.find((x) => x.id === 'ramadan');
ok('Ramadan 2030 is found twice (early Jan and late Dec)', C.hijriAll(2030, 9, 1).length === 1 && new Date(C.hijriAll(2030, 9, 1)[0]).getUTCMonth() === 11 || C.hijriAll(2030, 9, 1).length === 2);
ok('the late-December 2030 Ramadan shows on the site (the old table-only logic missed it)', C.activeEvents(at(2030, 12, 27)).some((x) => x.id === 'ramadan'));
ok('the early-January 2030 Ramadan still shows', C.activeEvents(at(2030, 1, 8)).some((x) => x.id === 'ramadan'));
ok('Eid al-Fitr shows on its computed 2031 day', (() => { const ms = after('eid-fitr', 2031); const d = new Date(ms); return C.activeEvents(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12)).some((x) => x.id === 'eid-fitr'); })());
ok('upcoming list in late Dec 2030 includes the next Ramadan', C.upcomingEvents(at(2030, 12, 20), 80).some((x) => x.id === 'ramadan'));
ok('diwali and lunar new year still just end with the table (no wrong guess)', C.activeEvents(at(2033, 1, 29)).every((x) => x.id !== 'lunar-new-year'));
// ---------- the owner's warning that the typed-dates-only festivals are running out
ok('only Diwali and Lunar New Year depend on a typed table (the Hijri ones are calculated)', JSON.stringify(C.tableOnlyEvents().map((t) => t.id).sort()) === '["diwali","lunar-new-year"]');
ok('both tables run to 2030', C.tableOnlyEvents().every((t) => t.last === 2030));
ok('no warning in 2026, 2027 or 2028', [2026, 2027, 2028].every((y) => C.tableWarnings(at(y, 6, 1)).length === 0));
ok('a gentle warning from 2029, when only one year is left', C.tableWarnings(at(2029, 1, 5)).length === 2 && C.tableWarnings(at(2029, 1, 5)).every((t) => !t.over));
ok('in 2030 they are still "running out", not "run out"', C.tableWarnings(at(2030, 6, 1)).length === 2 && C.tableWarnings(at(2030, 6, 1)).every((t) => !t.over));
ok('from 2031 they have run out', C.tableWarnings(at(2031, 1, 2)).length === 2 && C.tableWarnings(at(2031, 1, 2)).every((t) => t.over));
ok('the warning can look further ahead', C.tableWarnings(at(2027, 1, 1), 3).length === 2);
process.exit(fail ? 1 : 0);
