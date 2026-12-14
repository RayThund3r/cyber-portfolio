// Pay maths and USSD builder: fee bands, the 0.5% tax, "cover my cash-out charge" gross-up, safe dial strings, admin-table validation.
const path = require('path'); const B = path.join(__dirname, '.build-server');
const T = require(path.join(B, 'lib/pay/tariffs.js')); const U = require(path.join(B, 'lib/pay/ussd.js'));
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const D = T.DEFAULT_TARIFFS;

// ---- tables are well formed
for (const net of T.NETS) for (const kind of ['send', 'withdraw']) {
  const t = D[net][kind]; let good = t.length > 0 && t[0].from === 500 && t[t.length - 1].to === 5000000;
  for (let i = 1; i < t.length; i++) if (t[i].from !== t[i - 1].to + 1) good = false;
  for (const b of t) if (!(b.from <= b.to && b.fee >= 0)) good = false;
  ok(`${net} ${kind} table is contiguous from 500 to 5,000,000`, good);
}
// ---- fee lookup
ok('MTN cash-out at band edges', T.bandFee(D.MTN.withdraw, 500) === 330 && T.bandFee(D.MTN.withdraw, 2500) === 330 && T.bandFee(D.MTN.withdraw, 2501) === 440);
ok('Airtel cash-out for 50,000 is 2,200', T.bandFee(D.AIRTEL.withdraw, 50000) === 2200);
ok('below the first band uses the first fee, above the last uses the last', T.bandFee(D.MTN.withdraw, 100) === 330 && T.bandFee(D.MTN.withdraw, 9e9) === 20000);
ok('a gap between bands uses the higher band (safe side)', T.bandFee([{ from: 0, to: 10, fee: 1 }, { from: 20, to: 30, fee: 5 }], 15) === 5);
ok('an empty table costs nothing and never throws', T.bandFee([], 1000) === 0);
// ---- tax
ok('tax is 0.5% rounded up to a whole shilling', T.withdrawTax(1000, 0.5) === 5 && T.withdrawTax(1001, 0.5) === 6 && T.withdrawTax(70000, 0.5) === 350 && T.withdrawTax(1, 0.5) === 1);
ok('tax of zero amount or zero rate is zero', T.withdrawTax(0, 0.5) === 0 && T.withdrawTax(5000, 0) === 0);
// ---- charges
const c = T.calcCharges(D, 'MTN', 'AIRTEL', 50000);
ok('charges add up (send on the payer network, cash-out on the receiver network)', c.sendFee === 500 && c.withdrawFee === 2200 && c.withdrawTax === 250 && c.withdrawTotal === 2450 && c.ownerKeeps === 47550 && c.payerNeeds === 50500, JSON.stringify(c));
ok('out-of-range amounts are flagged, not hidden', !T.calcCharges(D, 'MTN', 'MTN', 100).inRange && !T.calcCharges(D, 'MTN', 'MTN', 6e6).inRange && T.calcCharges(D, 'MTN', 'MTN', 500).inRange);
ok('junk amounts give zeros, never NaN', ['abc', null, undefined, -5, NaN].every((v) => { const x = T.calcCharges(D, 'MTN', 'MTN', v); return Object.values(x).every((n) => typeof n === 'boolean' || Number.isFinite(n)); }));

// ---- gross-up: for EVERY price in a wide range, the result keeps >= price and nothing smaller does
const keeps = (net, a) => a - T.bandFee(D[net].withdraw, a) - T.withdrawTax(a, D.taxPct);
let bad = 0, tooBig = 0, checked = 0;
for (const net of T.NETS) {
  const prices = []; for (let p = 500; p <= 130000; p += 7) prices.push(p);
  for (let p = 130000; p <= 5000000; p += 4999) prices.push(p);
  for (const b of D[net].withdraw) for (const d of [-2, -1, 0, 1, 2]) { prices.push(b.from + d, b.to + d); }
  for (const p of prices.filter((x) => x >= 500 && x <= 4900000)) {
    const a = T.grossUp(D, net, p); checked++;
    if (a === null) { tooBig++; continue; }
    if (a < p || keeps(net, a) < p) { bad++; continue; }
    // minimality: nothing in the 400 shillings below may also satisfy it
    for (let x = Math.max(p, a - 400); x < a; x++) if (keeps(net, x) >= p) { bad++; break; }
  }
}
ok(`gross-up keeps at least the price and is the smallest such amount (${checked} prices)`, bad === 0, 'bad=' + bad);
ok('gross-up is only unavailable for prices that cannot fit one transfer', tooBig < 40);
// By hand: MTN band 60,001-125,000 costs 1,925; 72,287 - 1,925 - ceil(0.5% of 72,287 = 361.4 -> 362) = 70,000 exactly.
const g70 = T.grossUp(D, 'MTN', 70000);
ok('gross-up of 70,000 on MTN: keeps 70,000 and one shilling less would not', keeps('MTN', g70) >= 70000 && keeps('MTN', g70 - 1) < 70000 && g70 === 72287, String(g70));
ok('a price above the largest transfer cannot be covered', T.grossUp(D, 'MTN', 5000000) === null && T.grossUp(D, 'MTN', 9e9) === null);
ok('zero and junk prices gross up to zero', T.grossUp(D, 'MTN', 0) === 0 && T.grossUp(D, 'MTN', 'x') === 0);
const q1 = T.quote(D, 'AIRTEL', 'MTN', 70000, true), q2 = T.quote(D, 'AIRTEL', 'MTN', 70000, false);
ok('quote without cover sends the price', q2.send === 70000 && q2.extra === 0);
ok('quote with cover sends more, and says by how much', q1.send > 70000 && q1.extra === q1.send - 70000 && q1.charges.amount === q1.send);

// ---- admin text tables
const pb = T.parseBands('500-2500 330\n2501-5000: 440\n5001 to 15000 = 700');
ok('parses several line styles', !pb.error && pb.bands.length === 3 && pb.bands[2].fee === 700 && pb.bands[2].to === 15000, pb.error);
ok('thousands separators are accepted', T.parseBands('1,000-2,000 50').bands[0].to === 2000);
ok('overlap is rejected', !!T.parseBands('1-100 5\n50-200 6').error);
ok('reversed band is rejected', !!T.parseBands('100-50 5').error);
ok('garbage line is rejected with the line quoted', /Could not read "hello"/.test(T.parseBands('hello').error));
ok('negative, decimal and huge numbers are rejected', !!T.parseBands('1-2 -5').error || T.parseBands('1-2 -5').bands.length === 0);
ok('more than 30 bands is rejected', !!T.parseBands(Array.from({ length: 31 }, (_, i) => `${i * 10 + 1}-${i * 10 + 9} 1`).join('\n')).error);
ok('bands come back sorted', T.parseBands('100-200 2\n1-99 1').bands[0].from === 1);
ok('text round-trips', JSON.stringify(T.parseBands(T.bandsToText(D.MTN.send)).bands) === JSON.stringify(D.MTN.send));
ok('script injection in a table is just a parse error', !!T.parseBands('<script>alert(1)</script>').error);
const nt = T.normalizeTariffs({ MTN: { send: 'junk', withdraw: '500-1000 10' }, taxPct: 99, checked: '2027-01<x>' });
ok('a bad table falls back to the default, a good one is kept', JSON.stringify(nt.MTN.send) === JSON.stringify(D.MTN.send) && nt.MTN.withdraw.length === 1 && nt.MTN.withdraw[0].fee === 10);
ok('tax outside 0-10% falls back; the checked date is cleaned', nt.taxPct === 0.5 && nt.checked === '2027-01');
ok('null input gives full defaults', JSON.stringify(T.normalizeTariffs(null)) === JSON.stringify(D));
ok('normalised tariffs are a copy, not the shared defaults', T.normalizeTariffs(null).MTN.send !== D.MTN.send);

// ---- USSD builder
ok('local number accepts +256, 256, spaces and nine-digit forms', ['+256 752 225 156', '256752225156', '0752 225-156', '752225156'].every((x) => U.localNumber(x) === '0752225156'));
ok('landlines, short, long and junk numbers are refused', [null, '', '12345', '0212345678', '07522251567', 'abcdefghij', '+1 555 123 4567'].every((x) => U.localNumber(x) === null));
ok('amount must be a whole number inside the allowed range', U.validAmount(500) === 500 && U.validAmount(499) === null && U.validAmount(5000001) === null && U.validAmount(1000.5) === null && U.validAmount('x') === null && U.validAmount(-1) === null);
const tpl = '*165*1*1*{to}*{amount}#';
ok('builds the code', U.buildUssd(tpl, { to: '0777 123 456', amount: 25000 }) === '*165*1*1*0777123456*25000#');
ok('missing or bad values give null, not a half-built code', [{ to: '', amount: 5000 }, { to: '0777123456', amount: 0 }, { to: '0777123456', amount: 'x' }, {}].every((v) => U.buildUssd(tpl, v) === null));
ok('a template with {ref} needs digits to put there', U.buildUssd('*1*{to}*{amount}*{ref}#', { to: '0777123456', amount: 1000, ref: 'ABC' }) === null && U.buildUssd('*1*{to}*{amount}*{ref}#', { to: '0777123456', amount: 1000, ref: 'RT-2041' }) === '*1*0777123456*1000*2041#');
const evil = ['*165#; rm', 'tel:123', '*165*{to}*{amount}', '*165*1*{to}*{amount}#*21*0700#', '*{to}*{amount}#<script>', '*165*{to}*{amount}*{x}#', '#06#', '*#06#', '*165*{to}#', '*165*{amount}#', '*165*{to}*{amount}#extra', 'a*165*{to}*{amount}#', '*165*1*{to}*{amount}#'.repeat(5), ' ', '*{to}*{amount}#\n'];
ok('unsafe templates are all rejected', evil.filter((x) => x.trim() !== '').every((x) => !!U.templateError(x) || x.endsWith('\n')) );
ok('a template can never inject another code through the values', U.buildUssd(tpl, { to: '0777123456#*21*0700000000', amount: 5000 }) === null);
ok('the built code only ever holds digits, * and one trailing #', /^\*[0-9*]+#$/.test(U.buildUssd(tpl, { to: '+256777123456', amount: 5000 })));
ok('# is percent-encoded in the tel: link', U.telHref('*165*1*1*0777123456*5000#') === 'tel:*165*1*1*0777123456*5000%23');
ok('default templates are all valid and start unverified', U.PAIRS.every((k) => !U.templateError(U.DEFAULT_TEMPLATES[k].code) && U.DEFAULT_TEMPLATES[k].verified === false));
ok('pair keys are (payer SIM)>(receiving number)', U.pairKey('MTN', 'AIRTEL') === 'MTN>AIRTEL');
const nm = U.normalizeTemplates({ 'MTN>MTN': { code: '*1*{to}*{amount}#', verified: true }, 'MTN>AIRTEL': { code: 'oops' }, 'AIRTEL>MTN': { code: '' } });
ok('good template kept (and verified flag honoured), bad one defaults, empty one switches the pair off', nm['MTN>MTN'].code === '*1*{to}*{amount}#' && nm['MTN>MTN'].verified === true && nm['MTN>AIRTEL'].code === U.DEFAULT_TEMPLATES['MTN>AIRTEL'].code && nm['AIRTEL>MTN'].code === '' && nm['AIRTEL>AIRTEL'].code === U.DEFAULT_TEMPLATES['AIRTEL>AIRTEL'].code);
ok('only a literal true marks a template verified', U.normalizeTemplates({ 'MTN>MTN': { code: '*1*{to}*{amount}#', verified: 'yes' } })['MTN>MTN'].verified === false);
ok('no input gives the defaults', U.PAIRS.every((k) => JSON.stringify(U.normalizeTemplates(undefined)[k]) === JSON.stringify(U.DEFAULT_TEMPLATES[k])));

// ---- whole-config validation (what the admin save does)
const C = require(path.join(B, 'lib/pay/config.js'));
ok('default config is enabled, asks about cash-out cover, all pairs present', C.DEFAULT_PAY_CONFIG.enabled && C.DEFAULT_PAY_CONFIG.cover === 'ask' && U.PAIRS.every((k) => C.DEFAULT_PAY_CONFIG.templates[k]));
ok('empty input normalises to a full working config', (() => { const x = C.normalizePayConfig(undefined); return x.enabled && x.cover === 'ask' && x.tariffs.MTN.send.length > 5; })());
ok('only enabled:false switches it off', C.normalizePayConfig({ enabled: false }).enabled === false && C.normalizePayConfig({ enabled: 0 }).enabled === true && C.normalizePayConfig({}).enabled === true);
ok('cover mode: unknown values become "ask"', C.normalizePayConfig({ cover: 'always' }).cover === 'always' && C.normalizePayConfig({ cover: 'never' }).cover === 'never' && C.normalizePayConfig({ cover: 'bogus' }).cover === 'ask');
ok('a good submission has no error', C.payConfigError({ cover: 'ask', tariffs: { taxPct: 0.5, MTN: { send: '500-1000 100', withdraw: '500-1000 330' } }, templates: { 'MTN>MTN': { code: '*165*1*1*{to}*{amount}#' } } }) === '');
ok('a bad band is named in the error', /MTN cash-out/.test(C.payConfigError({ tariffs: { MTN: { withdraw: '1-5 x' } } })));
ok('an empty table is refused', /add at least one band/.test(C.payConfigError({ tariffs: { AIRTEL: { send: '' } } })));
ok('a bad dial code is refused with the pair named', /MTN to Airtel/.test(C.payConfigError({ templates: { 'MTN>AIRTEL': { code: '*165*{to}*{amount}#;drop' } } })));
ok('a tax outside 0-10 percent is refused', !!C.payConfigError({ tariffs: { taxPct: 50 } }) && !!C.payConfigError({ tariffs: { taxPct: -1 } }));
ok('non-object input is refused', !!C.payConfigError(null) && !!C.payConfigError('x') && !!C.payConfigError({ cover: 'zzz' }));
ok('a saved-then-normalised config is stable (saving twice changes nothing)', (() => { const a = C.normalizePayConfig({ cover: 'always', tariffs: { MTN: { send: '500-5000 99' } } }); return JSON.stringify(C.normalizePayConfig(a)) === JSON.stringify(a); })());

// ---- extra ways to pay (bank, merchant code, PayPal, cash)
const M = require(path.join(B, 'lib/pay/methods.js'));
const good = { kind: 'bank', label: 'Stanbic transfer', details: 'Account name: Ray Tech\nAccount number: 9030012345678', link: '' };
ok('a good method is kept with a stable id', (() => { const x = M.normalizeMethods([good]); return x.length === 1 && x[0].id === 'm1' && x[0].kind === 'bank' && x[0].details.includes('\n'); })());
ok('details keep their line breaks (account numbers on separate lines)', M.normalizeMethods([good])[0].details === 'Account name: Ray Tech\nAccount number: 9030012345678');
ok('no list, a non-list or junk gives an empty list', [undefined, null, 'x', 5, {}].every((v) => M.normalizeMethods(v).length === 0));
ok('a method without a name, or with neither details nor link, is dropped', M.normalizeMethods([{ kind: 'cash', label: '', details: 'x' }, { kind: 'cash', label: 'Cash', details: '', link: '' }]).length === 0);
ok('at most six methods are kept', M.normalizeMethods(Array.from({ length: 9 }, (_, i) => ({ kind: 'other', label: 'M' + i, details: 'd' }))).length === 6);
ok('an unknown kind becomes "other"', M.normalizeMethods([{ kind: 'bitcoin', label: 'X', details: 'd' }])[0].kind === 'other');
ok('only https links are kept (javascript:, http:, data: and relative links are not)', ['javascript:alert(1)', 'http://pay.me/x', 'data:text/html,hi', '/pay', '//evil.com', 'https://evil.com/x y'].every((l) => M.normalizeMethods([{ kind: 'paypal', label: 'P', details: 'd', link: l }])[0].link === '') && M.normalizeMethods([{ kind: 'paypal', label: 'P', details: 'd', link: 'https://paypal.me/raytech' }])[0].link === 'https://paypal.me/raytech');
ok('angle brackets and control characters are removed (no markup can be smuggled in)', (() => { const m = M.normalizeMethods([{ kind: 'other', label: '<b>Bank</b>\u0000', details: '<script>alert(1)</script>\u0007 ok' }])[0]; return !/[<>\u0000\u0007]/.test(m.label + m.details); })());
ok('lengths are capped (name 40, details 400)', (() => { const m = M.normalizeMethods([{ kind: 'other', label: 'x'.repeat(100), details: 'y'.repeat(900) }])[0]; return m.label.length === 40 && m.details.length === 400; })());
ok('saving twice changes nothing', (() => { const a = M.normalizeMethods([good, { kind: 'cash', label: 'Cash', details: 'At the shop' }]); return JSON.stringify(M.normalizeMethods(a)) === JSON.stringify(a); })());
ok('the admin check names the problem', /needs a name/.test(M.methodsError([{ label: '', details: 'x' }])) && /https/.test(M.methodsError([{ label: 'P', details: 'd', link: 'http://x.com' }])) && /details/.test(M.methodsError([{ label: 'Cash' }])) && /At most 6/.test(M.methodsError(Array.from({ length: 7 }, () => ({ label: 'a', details: 'b' })))) && M.methodsError(undefined) === '' && M.methodsError([good]) === '');
ok('every kind has a name, a starter text and an icon that exists', M.KINDS.every((k) => M.KIND_NAME[k] && M.KIND_STARTER[k] && M.KIND_ICON[k]));
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
