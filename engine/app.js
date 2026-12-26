/* Site engine — APP (rendering + interactions). One delegated listener per event type; no patch layers.
   Data flow:  embedded #site-data  →  optional site-data.json (published by the owner)  →  owner's local edits (if newer). */
(function () {
  'use strict';
  var $ = function (s, e) { return (e || document).querySelector(s); };
  var $$ = function (s, e) { return Array.prototype.slice.call((e || document).querySelectorAll(s)); };
  var esc = Core.esc, num = Core.num;
  // small line icons for the generated site (no emoji, no icon font)
  var ICP = { arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', check: '<path d="M20 6 9 17l-5-5"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>', moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4.5v15l12-7.500z"/>', heart: '<path d="M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/>', cart: '<circle cx="9" cy="20" r="1.400"/><circle cx="18" cy="20" r="1.400"/><path d="M3 4h2.500l2.200 11h10.500l2-8H6.500"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', bag: '<path d="M6 8h12l1 12H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', calendar: '<rect x="3.500" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.500 10h17"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900 7 7M17 17l2.100 2.100M4.900 19.100 7 17M17 7l2.100-2.100"/>', lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/>', download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', print: '<path d="M7 9V3h10v6M7 17H4v-6h16v6h-3M7 14h10v7H7z"/>', warn: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.1"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' };
  var IC = function (n, fill) { return '<svg class="ic" viewBox="0 0 24 24" width="18" height="18" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICP[n] || '') + '</svg>'; };


  var BASE;
  try { BASE = JSON.parse($('#site-data').textContent); } catch (e) { BASE = null; }
  if (!BASE) { document.body.textContent = 'This site could not load its data. Please refresh.'; return; }

  /* ---------- storage (never throws; falls back to memory when blocked) ---------- */
  var KEY = String(BASE.key || 'site'), NS = 'se_' + KEY + '_', mem = {};
  var ls = {
    // A saved value of the wrong shape (damaged or tampered browser storage) is treated as missing, so the site can never be crashed by what is stored on a device.
    g: function (k, d) { var v; try { var raw = localStorage.getItem(NS + k); if (raw == null) return d; v = JSON.parse(raw); } catch (e) { if (!mem.hasOwnProperty(k)) return d; v = mem[k]; }
      if (Array.isArray(d)) return Array.isArray(v) ? v : d;
      if (d && typeof d === 'object') return v && typeof v === 'object' && !Array.isArray(v) ? v : d;
      if (typeof d === 'boolean') return typeof v === 'boolean' ? v : d;
      return v; },
    s: function (k, v) { mem[k] = v; try { localStorage.setItem(NS + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  var isObj = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); };
  var objs = function (a) { return Array.isArray(a) ? a.filter(isObj) : []; };
  var S = function (v) { return v == null ? '' : String(v).slice(0, 2000); };
  var N0 = function (v) { var n = Number(v); return isFinite(n) ? n : 0; };
  function normOrder(o) { o.ref = S(o.ref); o.name = S(o.name); o.phone = S(o.phone); o.st = S(o.st) || 'Pending'; o.total = Math.max(0, N0(o.total)); o.at = N0(o.at); o.addr = S(o.addr); o.note = S(o.note); o.pay = S(o.pay); o.dl = S(o.dl); o.code = S(o.code); o.items = objs(o.items).map(function (i) { return { id: S(i.id), n: S(i.n), p: Math.max(0, N0(i.p)), q: Math.max(1, Math.floor(N0(i.q)) || 1) }; }); return o; }
  function normBooking(b) { b.ref = S(b.ref); b.name = S(b.name); b.phone = S(b.phone); b.svc = S(b.svc); b.date = S(b.date); b.time = S(b.time); b.note = S(b.note); b.st = S(b.st) || 'Pending'; b.dep = Math.max(0, N0(b.dep)); b.at = N0(b.at); return b; }
  function normEnq(q) { q.ref = S(q.ref); q.name = S(q.name); q.contact = S(q.contact); q.msg = S(q.msg); q.kind = S(q.kind); q.st = S(q.st) || 'New'; q.at = N0(q.at); return q; }
  function normSub(x) { x.email = S(x.email); x.at = N0(x.at); return x; }
  var DB = ls.g('db', null); DB = isObj(DB) ? DB : {};
  DB.orders = objs(DB.orders).map(normOrder); DB.bookings = objs(DB.bookings).map(normBooking); DB.enquiries = objs(DB.enquiries).map(normEnq); DB.subs = objs(DB.subs).map(normSub);
  if (!isObj(DB.visits)) DB.visits = {};
  var OWN = ls.g('own', null), CART = ls.g('cart', []), FAV = ls.g('fav', []), LG = ls.g('lg', 'en'), TH = ls.g('th', null);
  CART = (Array.isArray(CART) ? CART : []).filter(function (c) { return isObj(c) && typeof c.id === 'string' && isFinite(c.q) && c.q > 0; }).map(function (c) { return { id: c.id, q: Math.min(99, Math.floor(c.q)) }; });
  FAV = (Array.isArray(FAV) ? FAV : []).filter(function (x) { return typeof x === 'string'; });
  var readQ = function () { return objs(ls.g('q', [])).filter(function (it) { return isObj(it.o); }); };   // the unsent-copies queue
  if (OWN && !isObj(OWN)) OWN = null; LG = LG === 'sw' ? 'sw' : 'en'; TH = TH === 'dark' || TH === 'light' ? TH : null;
  // Warn once, and never inside a preview: previews (the gallery, the editor, "View") run in a sandboxed frame on purpose, where the
  // browser blocks storage; that is expected there, so data just stays in memory and the visitor is not told their storage is "full".
  var warnedStore = false;
  var saveDB = function () { if (!ls.s('db', DB) && !BASE.preview && !warnedStore) { warnedStore = true; toast(t('Storage is full or blocked — export a backup soon.')); } };

  /* ---------- effective content ---------- */
  var SITE, PRODUCTS = [], PROMOS = {}, DEP = {};
  function arr(v) { return Array.isArray(v) ? v : []; }
  function compute() {
    var s = BASE;
    if (OWN && OWN.patch && num(OWN.at) > num(BASE.updatedAt)) s = Core.merge(BASE, OWN.patch);
    s.b = s.b || {}; s.hero = s.hero || { slides: [] }; s.f = s.f || {}; s.cat = s.cat || { products: [], pay: {} }; s.cat.pay = s.cat.pay || {}; s.bk = s.bk || {};
    s.sec = arr(s.sec);
    PRODUCTS = arr(s.cat.products).filter(function (p) { return p && p.name; }).map(function (p, i) { p.id = String(p.id || 'p' + i); p.price = Math.max(0, num(p.price)); return p; });
    PROMOS = Core.parsePromos(s.cat.promos); DEP = Core.parseKV(s.bk.deposit);
    SITE = s;
  }
  compute();
  var cur = function () { return SITE.cur || 'UGX'; }, M = function (n) { return Core.money(n, cur()); };
  var imgOf = function (p) { var a = arr(p.images).map(function (u) { return Core.url(u, true); }).filter(Boolean); return a; };
  var MODE = function () { return SITE.mode || 'none'; };
  var on = function (k) { return SITE.f[k] !== false; };

  /* ---------- cloud inbox (optional): orders / bookings / enquiries are sent to the platform so the owner sees them on ANY device ---------- */
  var TOKEN = '', CL = null, CLERR = '', SLOTS = {};      // TOKEN (owner proof) lives in memory only — never stored
  // The owner's token travels to this address, so it must be HTTPS (plain http only for local development).
  function cloudOk(u) { return /^https:\/\//i.test(u) || /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(u); }
  function cloud() { var c = SITE.cloud; return c && c.u && c.id && cloudOk(String(c.u)) && window.fetch && !BASE.preview ? c : null; }   // never talks to the network in editor previews
  function cpost(action, extra, ms) {
    var c = cloud(); if (!c) return Promise.resolve({ ok: false, status: 0 });
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 10000);
    return fetch(String(c.u).replace(/\/$/, '') + '/api/site', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Core.assign({ id: c.id, action: action }, extra)), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(tm); return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d || {} }; }, function () { return { ok: r.ok, status: r.status, data: {} }; }); }, function () { clearTimeout(tm); return { ok: false, status: 0 }; });
  }
  function fetchSlots(date) {
    var c = cloud(); if (!c || !date) return; var s = SLOTS[date]; if (s && Date.now() - s.t < 20000) return;
    SLOTS[date] = { t: Date.now(), taken: s ? s.taken : {} };
    fetch(String(c.u).replace(/\/$/, '') + '/api/site?id=' + encodeURIComponent(c.id) + '&date=' + encodeURIComponent(date)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !Array.isArray(d.taken)) return; var m = {}; d.taken.forEach(function (x) { m[x] = 1; }); SLOTS[date] = { t: Date.now(), taken: m };
      if (BK.day === date) { var el = $('#slots'); if (el) el.innerHTML = slotsHTML(); }
    }).catch(function () { /* offline: local knowledge only */ });
  }
  function src(k) {      // what the admin shows: cloud records (every device) + anything still only on this device
    if (!CL) return DB[k];
    if (k === 'subs') { var s2 = CL.subs.slice(); DB.subs.forEach(function (e) { if (s2.indexOf(e) < 0) s2.push(e); }); return s2; }
    var seen = {}, out = CL[k].slice(); out.forEach(function (r) { seen[r.ref] = 1; });
    DB[k].forEach(function (r) { if (!seen[r.ref]) out.push(r); });
    return out.sort(function (a, b) { return num(b.at) - num(a.at); });
  }
  function cloudRefresh() {
    if (!cloud() || !TOKEN) return;
    cpost('owner.list', { token: TOKEN }).then(function (r) {
      if (r.ok && r.data && Array.isArray(r.data.orders)) { CL = { orders: r.data.orders, bookings: r.data.bookings || [], enquiries: r.data.enquiries || [], subs: r.data.subs || [] }; CLERR = ''; }
      else { CL = null; CLERR = r.status === 401 ? 'auth' : r.status === 429 ? 'locked' : 'offline'; }
      adminRefreshView();
    });
  }
  var KIND = { orders: 'order', bookings: 'booking', enquiries: 'enquiry' }, PEND = [];
  /** Delete with a 7-second Undo: the record disappears at once, the real delete (and the server call) happens when the window closes or the page is left. */
  function softDel(list, ref) {
    var rec = (DB[list].filter(function (r) { return r.ref === ref; })[0]) || (CL && CL[list].filter(function (r) { return r.ref === ref; })[0]); if (!rec) return;
    var inDB = DB[list].indexOf(rec) >= 0, inCL = !!(CL && CL[list].indexOf(rec) >= 0);
    DB[list] = DB[list].filter(function (r) { return r.ref !== ref; }); if (CL) CL[list] = CL[list].filter(function (r) { return r.ref !== ref; }); saveDB();
    var p = { list: list, ref: ref, rec: rec, inDB: inDB, inCL: inCL, done: false };
    p.commit = function () { if (p.done) return; p.done = true; clearTimeout(p.t); PEND = PEND.filter(function (x) { return x !== p; }); delRecord(list, ref); };
    p.t = setTimeout(p.commit, 7000); PEND.push(p); return p;
  }
  function undoDel() {
    var p = PEND.pop(); if (!p || p.done) return; p.done = true; clearTimeout(p.t);
    if (p.inDB) DB[p.list].push(p.rec); if (p.inCL && CL) CL[p.list].push(p.rec); saveDB(); toast('Restored'); if (AT === 'enq') renderAdmin();
  }
  window.addEventListener('pagehide', function () { PEND.slice().forEach(function (p) { p.commit(); }); });
  var KIND = { orders: 'order', bookings: 'booking', enquiries: 'enquiry' };
  function delRecord(list, ref) {
    DB[list] = DB[list].filter(function (r) { return r.ref !== ref; }); if (CL) CL[list] = CL[list].filter(function (r) { return r.ref !== ref; }); saveDB();
    ls.s('q', readQ().filter(function (it) { return it.o.ref !== ref; }));    // never let a deleted record come back through the retry queue
    if (CL && TOKEN) cpost('owner.delete', { token: TOKEN, kind: KIND[list], ref: ref }).then(function (r) { if (!r.ok && r.status !== 404) { toast('Could not delete it on the server — check your connection.'); cloudRefresh(); } });
  }
  function setStatus(list, ref, st) {
    [DB[list], CL && CL[list]].forEach(function (a) { (a || []).forEach(function (r) { if (r.ref === ref) r.st = st; }); }); saveDB();
    if (CL && TOKEN) cpost('owner.update', { token: TOKEN, kind: KIND[list], ref: ref, status: st }).then(function (r) {
      if (r.status === 409) toast('That time is already booked by someone else — the booking stays cancelled.');
      else if (!r.ok && r.status !== 404) toast('Could not sync that change — check your connection.');
      if (r.status === 409 || (!r.ok && r.status !== 404)) cloudRefresh();
    });
  }
  function cloudBannerInner() {
    var m = CL ? ['check', 'Live: orders, bookings and messages from every device appear here.'] : CLERR === 'auth' ? ['warn', 'Cloud sign-in failed — this passcode does not match the one registered for the cloud inbox. Showing this device only.'] : CLERR === 'locked' ? ['clock', 'Too many failed attempts — the cloud inbox is locked for a few minutes. Showing this device only.'] : TOKEN && !CLERR ? ['⋯', 'Connecting to the cloud inbox…'] : ['warn', 'Cloud inbox unreachable — showing this device only.'];
    return IC(m[0]) + ' ' + esc(m[1]) + ' <button class="btn ghost sm" data-act="crefresh" style="margin-left:8px">↻ Refresh</button>';
  }
  function cloudBanner() { return cloud() ? '<div class="note" id="cb" style="margin-bottom:14px">' + cloudBannerInner() + '</div>' : ''; }
  function adminRefreshView() {   // data tabs re-render with the new data; form tabs (settings, products, security) only update the banner so nothing the owner is typing is lost
    if (!authed || location.hash !== '#admin' || SHEET) return;
    var LT = { ord: 'orders', bk: 'bookings', enq: 'enquiries' }[AT]; if (LT && $('#alist')) { var cb0 = $('#cb'); if (cb0) cb0.innerHTML = cloudBannerInner(); alistRefresh(LT); } else if (['dash', 'ord', 'bk', 'enq'].indexOf(AT) >= 0) renderAdmin(); else { var cb = $('#cb'); if (cb) cb.innerHTML = cloudBannerInner(); }
  }

  /* ---------- translations (UI chrome only; your own text stays as you wrote it) ---------- */
  var SW = { 'Please wait a moment and try again.': 'Tafadhali subiri kidogo kisha ujaribu tena.', 'Next': 'Endelea', 'Home': 'Mwanzo', 'About': 'Kuhusu', 'Services': 'Huduma', 'Shop': 'Duka', 'Gallery': 'Picha', 'Reviews': 'Maoni', 'FAQ': 'Maswali', 'Book': 'Weka nafasi', 'Get a quote': 'Omba bei', 'Contact': 'Mawasiliano',
    'Add': 'Weka', 'Add to cart': 'Weka kikapuni', 'Your order': 'Oda yako', 'Cart is empty': 'Kikapu ni tupu', 'Search…': 'Tafuta…', 'All': 'Zote', 'Sold out': 'Imeisha', 'Subtotal': 'Jumla ndogo', 'Discount': 'Punguzo',
    'Delivery': 'Usafirishaji', 'Total': 'Jumla', 'Promo code': 'Nambari ya punguzo', 'Apply': 'Tumia', 'Your name': 'Jina lako', 'Phone / WhatsApp': 'Simu / WhatsApp', 'Pickup': 'Chukua mwenyewe', 'Deliver to me': 'Niletewe',
    'Address': 'Anwani', 'Payment': 'Malipo', 'Note (optional)': 'Maelezo (si lazima)', 'Place order': 'Weka oda', 'Order placed': 'Oda imewekwa', 'Send on WhatsApp': 'Tuma kwa WhatsApp', 'Track order': 'Fuatilia oda',
    'Close': 'Funga', 'That time was just taken — please choose another.': 'Muda huo umechukuliwa — tafadhali chagua mwingine.', 'Please check your details.': 'Tafadhali angalia taarifa zako.', 'Message': 'Ujumbe', 'Send message': 'Tuma ujumbe', 'Thank you! We will reply soon.': 'Asante! Tutakujibu hivi karibuni.', 'Choose a day': 'Chagua siku', 'Choose a time': 'Chagua saa', 'Confirm booking': 'Thibitisha',
    'Send request': 'Tuma ombi', 'Subscribe': 'Jiunge', 'Your email': 'Barua pepe yako', 'Favourites': 'Vipendwa', 'Sort': 'Panga', 'Price: low → high': 'Bei: ndogo → kubwa', 'Price: high → low': 'Bei: kubwa → ndogo', 'Name A–Z': 'Jina A–Z',
    'Pay on pickup / delivery': 'Lipa unapochukua / unapopokea', 'Reference': 'Kumbukumbu', 'Status': 'Hali', 'Cash': 'Pesa taslimu', 'Back to top': 'Juu', 'Pending': 'Inasubiri', 'Paid': 'Imelipwa', 'Ready': 'Tayari', 'Delivered': 'Imefikishwa', 'Cancelled': 'Imeghairiwa', 'Confirmed': 'Imethibitishwa' };
  var t = function (s) { return LG === 'sw' && SW[s] ? SW[s] : s; };

  /* ---------- theme ---------- */
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function setTheme(v) { var r = document.documentElement; if (v === 'light' || v === 'dark') r.setAttribute('data-theme', v); else r.removeAttribute('data-theme'); }
  setTheme(TH || (SITE.theme === 'light' || SITE.theme === 'dark' ? SITE.theme : null));
  var isDark = function () { var d = document.documentElement.getAttribute('data-theme'); return d ? d === 'dark' : !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); };

  /* ---------- tiny UI helpers ---------- */
  var toastT;
  function toast(m, undo) { var e = $('.toast') || document.body.appendChild(Core.assign(document.createElement('div'), { className: 'toast' })); e.setAttribute('role', 'status'); e.classList.toggle('adm', !!$('.tb')); if (undo) { e.innerHTML = esc(m) + ' <button type="button" class="tundo" data-act="undo">Undo</button>'; } else e.textContent = m; Core.raf(function () { e.classList.add('on'); }); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('on'); }, undo ? 7000 : 3200); }
  var SHEET = null, lastFocus = null;
  /* ---------- spam guard: a hidden field real people never see + a "too fast to be human" check; bots that fill every field or submit instantly are dropped silently ---------- */
  var HP_AT = Date.now();
  function injectHp(root) {
    $$('.fm', root || document).forEach(function (f) {
      if (f.querySelector('.hpx')) return;
      var d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden';
      d.innerHTML = '<label>Leave this empty<input class="hpx" name="hp_x1" tabindex="-1" autocomplete="off"></label>'; f.appendChild(d);
    });
  }
  function isBot() { return $$('.hpx').some(function (i) { return !!i.value; }) || Date.now() - HP_AT < 1200; }

  function openSheet(html, wide) {
    closeSheet(true); lastFocus = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="sh' + (wide ? ' wide' : '') + '"><i class="grab"></i><button class="x" data-act="close" aria-label="' + esc(t('Close')) + '">' + IC('x') + '</button><div id="shb">' + html + '</div></div>';
    document.body.appendChild(ov); document.body.style.overflow = 'hidden'; SHEET = ov; inertApp(); HP_AT = Date.now(); injectHp(ov);
    Core.raf(function () { ov.classList.add('open'); var f = $('input,select,textarea,button:not(.x)', ov); if (f && f.focus) try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } });
  }
  function inertApp() { if (app) { if (SHEET || LB) app.setAttribute('aria-hidden', 'true'); else app.removeAttribute('aria-hidden'); } }   // screen readers ignore the page behind an open dialog
  function trapTab(ev) {   // keyboard users can't tab out of an open dialog into the page behind it
    var box = LB ? LB.el : SHEET; if (!box) return;
    var f = $$('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])', box);
    if (!f.length) { ev.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1], cur = document.activeElement;
    if (!box.contains(cur)) { ev.preventDefault(); first.focus(); }
    else if (ev.shiftKey && cur === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && cur === last) { ev.preventDefault(); first.focus(); }
  }
  function setSheet(html) { var b = $('#shb'); if (b) b.innerHTML = html; }
  function closeSheet(now) { var ov = SHEET; if (!ov) return; SHEET = null; document.body.style.overflow = ''; inertApp(); ov.style.pointerEvents = 'none'; ov.classList.remove('open'); var rm = function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }; if (now || reduced) rm(); else setTimeout(rm, 450); try { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  function confirmDlg(msg, yes, label) { openSheet('<h3>' + esc(msg) + '</h3><div class="act" style="margin-top:18px"><button class="btn red" data-act="yes">' + esc(label || 'Yes') + '</button><button class="btn ghost" data-act="close">' + esc(t('Close')) + '</button></div>'); CONFIRM = yes; }
  var CONFIRM = null;
  var val = function (id) { var e = document.getElementById(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; };
  var wa = function (msg) { return SITE.b.wa ? Core.waUrl(SITE.b.wa, msg) : ''; };

  /* ---------- delivery of orders / bookings / enquiries: cloud inbox + optional email endpoint, offline-safe ---------- */
  var flushing = false;
  var CKIND = { order: 'order', booking: 'booking', enquiry: 'enquiry', subscriber: 'sub' };
  function emailEp() { return Core.url(SITE.ep) && /^https:/i.test(SITE.ep) ? SITE.ep : ''; }
  function deliver(kind, obj, cloudDone) {
    var needC = !!cloud() && !cloudDone, needE = !!emailEp();
    if (!needC && !needE) return;
    var q = readQ(); q.push({ k: kind, o: obj, n: 0, c: needC ? 0 : 1, e: needE ? 0 : 1 }); ls.s('q', q.slice(-100)); flush();
  }
  function adoptRef(kind, oldRef, newRef) {   // the server may (very rarely) assign a different reference
    if (!newRef || newRef === oldRef) return; var list = { order: 'orders', booking: 'bookings', enquiry: 'enquiries' }[kind];
    if (list) { DB[list].forEach(function (r) { if (r.ref === oldRef) r.ref = newRef; }); saveDB(); }
  }
  function cloudSend(it) {
    return cpost('submit', { kind: CKIND[it.k] || it.k, data: it.o }).then(function (r) {
      if (r.ok) { adoptRef(it.k, it.o && it.o.ref, r.data && r.data.ref); return 'ok'; }
      if (r.status === 409 && it.k === 'booking') { DB.bookings.forEach(function (b) { if (b.ref === it.o.ref) b.st = 'Conflict'; }); saveDB(); return 'ok'; } // someone else took the slot while we were offline
      if (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 408) return 'ok'; // our data is invalid / site unknown: retrying can't help
      return 'retry';
    });
  }
  function endpointSend(it) {
    var body = JSON.stringify(Core.assign({ kind: it.k, site: SITE.b.name }, it.o));
    var to = new Promise(function (r) { setTimeout(function () { r(false); }, 12000); });
    return Promise.race([fetch(SITE.ep, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: body }).then(function (r) { return r.ok; }, function () { return false; }), to]);
  }
  function flush() {
    if (flushing || !window.fetch) return; var q = readQ(); if (!q.length) return; flushing = true;
    var it = q[0], jobs = [];
    if (!it.c) { if (cloud()) jobs.push(cloudSend(it).then(function (r) { if (r === 'ok') it.c = 1; })); else it.c = 1; }
    if (!it.e) { if (emailEp()) jobs.push(endpointSend(it).then(function (ok) { if (ok) it.e = 1; })); else it.e = 1; }
    Promise.all(jobs).then(function () {
      var cur2 = readQ(), done = it.c && it.e;
      if (done) cur2.shift(); else { it.n++; if (it.n >= 8) cur2.shift(); else cur2[0] = it; }
      ls.s('q', cur2); flushing = false; if (done && cur2.length) flush();
    });
  }

  /* ---------- views ---------- */
  var LABEL = { about: 'About', services: 'Services', catalog: 'Shop', gallery: 'Gallery', testimonials: 'Reviews', faq: 'FAQ', book: 'Book', quote: 'Get a quote', contact: 'Contact' };
  function secIds() {
    var m = MODE(), out = [];
    SITE.sec.forEach(function (id) {
      if (id === 'hero') return;
      if (id === 'catalog' && m !== 'shop') return;
      if (id === 'book' && m !== 'book') return;
      if (id === 'quote' && m !== 'quote') return;
      out.push(id);
    });
    return out;
  }
  var rv = function (i) { return ' class="rv" style="--d:' + Math.min(i || 0, 6) * 0.07 + 's"'; };
  var head = function (eyebrow, title, intro) { return '<div class="hd rv">' + (eyebrow ? '<span class="eyebrow">' + esc(eyebrow) + '</span>' : '') + '<h2>' + esc(title) + '</h2>' + (intro ? '<p>' + esc(intro) + '</p>' : '') + '</div>'; };
  var pic = function (u) { u = Core.url(u, true); return u ? '<img src="' + esc(u) + '" alt="" loading="lazy" decoding="async" data-hide="1">' : ''; };
  // a picture that fails to load is hidden (done here, not with an inline onerror, so a strict Content-Security-Policy can forbid inline handlers)
  document.addEventListener('error', function (e) { var el = e.target; if (el && el.tagName === 'IMG' && el.getAttribute('data-hide')) el.style.display = 'none'; }, true);

  /* ---------- separate pages (optional): the same sections, grouped into Home / Services / Gallery / Book / Contact and routed with #/name ---------- */
  var PAGE = 'home';
  function pagesOn() { return SITE.pg === 1 && pageList().length > 1; }
  function pageList() {
    var ids = secIds(), m = MODE();
    var G = [['home', 'Home', ['about', 'testimonials']], ['services', m === 'shop' && ids.indexOf('catalog') > -1 && ids.indexOf('services') < 0 ? 'Shop' : 'Services', ['services', 'catalog']], ['gallery', 'Gallery', ['gallery']], ['book', m === 'quote' ? 'Get a quote' : 'Book', ['book', 'quote']], ['contact', 'Contact', ['faq', 'contact']]];
    return G.map(function (g) { return { id: g[0], t: g[1], s: ids.filter(function (x) { return g[2].indexOf(x) > -1; }) }; }).filter(function (g) { return g.id === 'home' || g.s.length; });
  }
  function pageOf(sec) { var L = pageList(), r = 'home'; L.forEach(function (g) { if (g.s.indexOf(sec) > -1) r = g.id; }); return r; }
  function hashPage() {
    var h = String(location.hash || '').replace(/^#/, ''), m = /^\/([a-z]+)$/.exec(h), L = pageList();
    if (m) return L.some(function (g) { return g.id === m[1]; }) ? m[1] : 'home';
    return h && h !== 'home' ? pageOf(h) : 'home';
  }
  function pageHref(id) { return id === 'home' ? '#/home' : '#/' + id; }
  function pageTitle() { var g = pageList().filter(function (x) { return x.id === PAGE; })[0]; return (g && g.id !== 'home' ? g.t + ' · ' : '') + (SITE.seoTitle || SITE.b.name); }
  function vNext() {
    var L = pageList(), i = 0; L.forEach(function (g, k) { if (g.id === PAGE) i = k; });
    var n = L[i + 1]; if (!n) return '';
    return '<section class="pgn"><div class="w"><a class="btn" href="' + pageHref(n.id) + '">' + esc(t('Next')) + ': ' + esc(t(n.t)) + ' ' + IC('arrow') + '</a></div></section>';
  }

  function vNav() {
    var b = SITE.b, links = pagesOn() ? pageList().map(function (g) { return '<a href="' + pageHref(g.id) + '"' + (g.id === PAGE ? ' aria-current="page"' : '') + '>' + esc(t(g.t)) + '</a>'; }).join('') : secIds().map(function (id) { return '<a href="#' + id + '">' + esc(t(LABEL[id] || id)) + '</a>'; }).join('');
    var logo = Core.url(isDark() && b.logoDark ? b.logoDark : b.logo, true);
    var mark = logo ? '<img src="' + esc(logo) + '" alt="' + esc(b.name) + '">' : '<span class="mono">' + esc((b.mono || b.name || 'S').slice(0, 2).toUpperCase()) + '</span>';
    var cta = MODE() === 'book' ? ['#book', 'Book'] : MODE() === 'quote' ? ['#quote', 'Get a quote'] : MODE() === 'shop' ? ['#catalog', 'Shop'] : ['#contact', 'Contact'];
    return (b.announce ? '<div class="ann">' + esc(b.announce) + '</div>' : '') +
      '<header class="nav"><div class="w nv"><a class="logo" href="#home" aria-label="' + esc(b.name) + '">' + mark + (logo ? '' : '<span class="t">' + esc(b.name) + '</span>') + '</a><nav class="nl" aria-label="Main">' + links + '</nav>' +
      '<div class="na">' + (on('lang') ? '<button class="ib" data-act="lang" aria-label="Language" title="English / Kiswahili">' + (LG === 'sw' ? 'SW' : 'EN') + '</button>' : '') +
      (on('theme') ? '<button class="ib" data-act="theme" aria-label="Theme">' + (isDark() ? IC('sun') : IC('moon')) + '</button>' : '') +
      '<a class="btn sm" href="' + cta[0] + '">' + esc(t(cta[1])) + '</a><button class="ib" id="mb" data-act="menu" aria-label="Menu" aria-expanded="false">' + IC('menu') + '</button></div></div>' +
      '<div class="menu" id="menu"><div class="mrow">' + (on('lang') ? '<button class="ib" data-act="lang" aria-label="Language">' + (LG === 'sw' ? 'SW' : 'EN') + '</button>' : '') + (on('theme') ? '<button class="ib" data-act="theme" aria-label="Theme">' + (isDark() ? IC('sun') : IC('moon')) + '</button>' : '') + '</div>' + links + '<a href="' + cta[0] + '">' + esc(t(cta[1])) + ' →</a></div></header>';
  }

  function vHero() {
    var h = SITE.hero, b = SITE.b, sl = arr(h.slides).filter(function (s) { return s && (s.t || s.u); });
    if (!sl.length) sl = [{ t: b.name, s: b.tag, c: '' }];
    var many = sl.length > 1, cta = MODE() === 'book' ? '#book' : MODE() === 'quote' ? '#quote' : MODE() === 'shop' ? '#catalog' : '#contact';
    var slides = sl.map(function (s, i) {
      var link = Core.url(s.link) || cta;
      return '<div class="slide' + (i ? '' : ' on') + '"><div class="bg">' + pic(s.u) + '</div><div class="cap"><div class="w"><span class="eyebrow">' + esc(b.name) + '</span><h1>' + esc(s.t) + '</h1><p>' + esc(s.s || '') + '</p>' + (s.cta ? '<a class="btn" href="' + esc(link) + '">' + esc(s.cta) + '</a>' : '') + '</div></div></div>';
    }).join('');
    return '<section id="home" style="padding:0"><div class="sl" data-fx="' + esc(h.fx || 'fade') + '" style="--slt:' + Math.max(2, num(h.sec, 5.5)) + 's">' + slides +
      (many ? '<button class="ar l" data-act="prev" aria-label="Previous">‹</button><button class="ar r" data-act="next" aria-label="Next">›</button><div class="ctl"><div class="dots">' + sl.map(function (_, i) { return '<i data-act="dot" data-i="' + i + '"' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</div><button id="pp" data-act="pause" aria-label="Pause">' + IC('pause') + '</button></div><div class="prog"><i></i></div>' : '') + '</div></section>';
  }

  function vAbout() {
    var a = SITE.about || {}, b = SITE.b;
    var stats = arr(a.stats).filter(function (s) { return s && s.v; }).map(function (s) { return '<div><b>' + esc(s.v) + '</b><span>' + esc(s.l || '') + '</span></div>'; }).join('');
    return '<section id="about"><div class="w ab"><div' + rv() + '>' + (a.eyebrow ? '<span class="eyebrow">' + esc(a.eyebrow) + '</span>' : '') + '<h2 style="font-size:clamp(28px,4.4vw,44px);margin:8px 0 14px">' + esc(a.title || b.name) + '</h2>' +
      String(b.about || '').split(/\n{2,}/).map(function (p) { return '<p style="color:var(--mut)">' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('') + (stats ? '<div class="st">' + stats + '</div>' : '') + '</div>' +
      (Core.url(a.img, true) ? '<div class="pic rv" style="--d:.1s">' + pic(a.img) + '</div>' : '') + '</div></section>';
  }

  function vServices() {
    var sv = SITE.sv || {}, items = arr(sv.items).filter(function (s) { return s && s.t; });
    return '<section id="services"><div class="w">' + head(sv.eyebrow, sv.title || 'Services', sv.intro) + '<div class="sv">' + items.map(function (s, i) {
      return '<div' + rv(i) + '><em>' + ('0' + (i + 1)).slice(-2) + '</em><h3>' + esc(s.t) + '</h3><p>' + esc(s.d || '') + '</p>' + (s.p ? '<span class="pr">' + esc(s.p) + '</span>' : '') + '</div>'; }).join('') + '</div></div></section>';
  }

  /* catalog */
  var FILT = { q: '', cat: 'All', sort: '', fav: false };
  function card(p, i) {
    var im = imgOf(p), sold = Core.stockOf(p) <= 0, fav = FAV.indexOf(p.id) >= 0;
    return '<article class="pc rv" style="--d:' + (i % 8) * 0.04 + 's" data-act="open" data-id="' + esc(p.id) + '"><div class="ph">' + (im[0] ? '<img src="' + esc(im[0]) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async">' : '') +
      (sold ? '<span class="tag">' + esc(t('Sold out')) + '</span>' : '') + (on('fav') ? '<button class="heart" data-act="fav" data-id="' + esc(p.id) + '" aria-label="Favourite" aria-pressed="' + fav + '">' + (fav ? IC('heart', 1) : IC('heart')) + '</button>' : '') + '</div>' +
      '<div class="pi"><small>' + esc(p.category || '') + '</small><h3>' + esc(p.name) + '</h3><span class="pr">' + esc(M(p.price)) + '</span><button class="btn sm"' + (sold ? ' disabled' : '') + ' data-act="add" data-id="' + esc(p.id) + '">' + esc(t('Add')) + '</button></div></article>';
  }
  function gridHTML() {
    var list = Core.filterProducts(PRODUCTS, { q: FILT.q, cat: FILT.cat, sort: FILT.sort, favs: FILT.fav ? FAV : null });
    return list.length ? list.map(card).join('') : '<p class="empty">' + esc(FILT.fav ? t('Favourites') + ': 0' : '—') + '</p>';
  }
  function vCatalog() {
    var c = SITE.cat, cats = Core.categories(PRODUCTS);
    return '<section id="catalog"><div class="w">' + head(c.eyebrow, c.title || 'Shop', c.intro) + '<div class="tools"><input class="srch" id="q" data-in="q" type="search" placeholder="' + esc(t('Search…')) + '" aria-label="' + esc(t('Search…')) + '" value="' + esc(FILT.q) + '">' +
      '<select class="sel" id="sort" data-ch="sort" aria-label="' + esc(t('Sort')) + '"><option value="">' + esc(t('Sort')) + '</option><option value="low"' + (FILT.sort === 'low' ? ' selected' : '') + '>' + esc(t('Price: low → high')) + '</option><option value="high"' + (FILT.sort === 'high' ? ' selected' : '') + '>' + esc(t('Price: high → low')) + '</option><option value="name"' + (FILT.sort === 'name' ? ' selected' : '') + '>' + esc(t('Name A–Z')) + '</option></select>' +
      (on('fav') ? '<button class="chip' + (FILT.fav ? ' on' : '') + '" data-act="favonly">' + IC('heart',1) + ' ' + esc(t('Favourites')) + '</button>' : '') + '</div>' +
      '<div class="chips" id="chips">' + cats.map(function (k) { return '<button class="chip' + (k === FILT.cat ? ' on' : '') + '" data-act="cat" data-v="' + esc(k) + '">' + esc(k === 'All' ? t('All') : k) + '</button>'; }).join('') + '</div><div class="grid" id="grid">' + gridHTML() + '</div></div></section>';
  }

  function vGallery() {
    var g = SITE.gal || {}, items = arr(g.items).filter(function (x) { return x && Core.url(x.u, true); });
    return '<section id="gallery"><div class="w">' + head(g.eyebrow, g.title || 'Gallery', g.intro) + '<div class="mas">' + items.map(function (x, i) { return '<figure' + rv(i % 4) + ' data-act="lb" data-i="' + i + '"><img src="' + esc(Core.url(x.u, true)) + '" alt="' + esc(x.c || '') + '" loading="lazy" decoding="async">' + (x.c ? '<figcaption>' + esc(x.c) + '</figcaption>' : '') + '</figure>'; }).join('') + '</div></div></section>';
  }
  function vTesti() {
    var s = SITE.ts || {}, items = arr(s.items).filter(function (x) { return x && x.q; });
    return '<section id="testimonials"><div class="w">' + head(s.eyebrow, s.title || 'Reviews') + '<div class="tm">' + items.map(function (x, i) { return '<blockquote' + rv(i) + '><p>“' + esc(x.q) + '”</p><cite>— ' + esc(x.n || '') + '</cite></blockquote>'; }).join('') + '</div></div></section>';
  }
  function vFaq() {
    var f = SITE.faq || {}, items = arr(f.items).filter(function (x) { return x && x.q; });
    return '<section id="faq"><div class="w" style="max-width:820px">' + head(f.eyebrow, f.title || 'FAQ') + '<div class="rv">' + items.map(function (x) { return '<details><summary>' + esc(x.q) + '</summary><p>' + esc(x.a || '') + '</p></details>'; }).join('') + '</div></div></section>';
  }

  /* booking + quote */
  var BK = { day: '', time: '', svc: '' }, BOOKING = false;   // BOOKING = a request is in flight (blocks double-submits from any input method)
  function svcNames() { var n = arr((SITE.sv || {}).items).map(function (s) { return s && s.t; }).filter(Boolean); return n.length ? n : [SITE.b.name]; }
  function takenSet() { var m = {}; DB.bookings.forEach(function (b) { if (b.st !== 'Cancelled' && b.st !== 'Conflict') m[b.date + ' ' + b.time] = 1; }); var cs = SLOTS[BK.day]; if (cs) for (var k in cs.taken) m[BK.day + ' ' + k] = 1; return m; }
  function daysHTML() {
    var k = SITE.bk, days = Core.nextDays(new Date(), k.ahead || 14, arr(k.closed).map(Number));
    var slots0 = Core.parseSlots(k.slots), now0 = new Date(), live = days.filter(function (d) { return slots0.some(function (x) { return !Core.slotPast(d.key, x, now0); }); });
    if (live.length) days = live;     // a day with nothing left to book (e.g. today, after closing time) is not offered at all
    if (!BK.day || !days.some(function (d) { return d.key === BK.day; })) BK.day = days[0] ? days[0].key : '';
    var wk = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return '<div class="dstrip" role="group" aria-label="' + esc(t('Choose a day')) + '">' + days.map(function (d) { return '<button type="button" class="' + (d.key === BK.day ? 'on' : '') + '" data-act="day" data-v="' + d.key + '"><small>' + wk[d.date.getDay()] + '</small><b>' + d.date.getDate() + '</b></button>'; }).join('') + '</div>';
  }
  function slotsHTML() {
    var slots = Core.parseSlots(SITE.bk.slots), taken = takenSet(), now = new Date();
    if (BK.time && (taken[BK.day + ' ' + BK.time] || Core.slotPast(BK.day, BK.time, now))) BK.time = '';
    return '<div class="slots" role="group" aria-label="' + esc(t('Choose a time')) + '">' + slots.map(function (s) {
      var bad = taken[BK.day + ' ' + s] || Core.slotPast(BK.day, s, now); return '<button type="button" class="' + (s === BK.time ? 'on' : '') + '" data-act="slot" data-v="' + s + '"' + (bad ? ' disabled' : '') + '>' + s + '</button>'; }).join('') + '</div>';
  }
  function vBook() {
    var k = SITE.bk, names = svcNames();
    return '<section id="book"><div class="w ct"><div>' + head(k.eyebrow, k.title || 'Book', k.intro) + '<div class="note">' + esc(SITE.b.hours || '') + '</div></div><div class="fm rv" id="bkf">' +
      '<label>' + esc(t('Services')) + '<select id="bk_s">' + names.map(function (n) { return '<option' + (n === BK.svc ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(t('Choose a day')) + '</label><div id="days">' + daysHTML() + '</div><label>' + esc(t('Choose a time')) + '</label><div id="slots">' + slotsHTML() + '</div>' +
      '<label>' + esc(t('Your name')) + '<input id="bk_n" autocomplete="name"></label><label>' + esc(t('Phone / WhatsApp')) + '<input id="bk_p" type="tel" autocomplete="tel"></label><label>' + esc(t('Note (optional)')) + '<textarea id="bk_m" rows="2"></textarea></label>' +
      '<button class="btn full" data-act="book">' + esc(t('Confirm booking')) + '</button></div></div></section>';
  }
  function vQuote() {
    var k = SITE.bk, names = svcNames();
    return '<section id="quote"><div class="w ct"><div>' + head(k.eyebrow, k.title || 'Get a quote', k.intro) + '<div class="note">' + esc(SITE.b.hours || '') + '</div></div><div class="fm rv">' +
      '<label>' + esc(t('Services')) + '<select id="qt_s">' + names.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(t('Your name')) + '<input id="qt_n" autocomplete="name"></label><label>' + esc(t('Phone / WhatsApp')) + '<input id="qt_p" type="tel" autocomplete="tel"></label><label>' + esc(t('Message')) + '<textarea id="qt_m" rows="4"></textarea></label>' +
      '<button class="btn full" data-act="quote">' + esc(t('Send request')) + '</button></div></div></section>';
  }
  function vContact() {
    var c = SITE.ct || {}, b = SITE.b, li = function (k, v, h) { return v ? '<li><b>' + esc(t(k)) + '</b>' + (h ? '<a href="' + esc(h) + '">' + esc(v) + '</a>' : esc(v)) + '</li>' : ''; };
    return '<section id="contact"><div class="w ct"><div>' + head(c.eyebrow, c.title || 'Contact', c.intro) + '<ul>' + li('Phone', b.phone, 'tel:' + String(b.phone || '').replace(/[^\d+]/g, '')) + li('Email', b.email, 'mailto:' + b.email) + li('Address', b.addr) + li('Hours', b.hours) +
      (b.ig ? li('Instagram', b.ig, Core.url(b.ig.indexOf('http') === 0 ? b.ig : 'https://instagram.com/' + b.ig.replace(/^@/, ''))) : '') + '</ul></div><div class="fm rv"><label>' + esc(t('Your name')) + '<input id="ct_n" autocomplete="name"></label><label>' + esc(t('Phone / WhatsApp')) + '<input id="ct_p" autocomplete="tel"></label><label>' + esc(t('Message')) + '<textarea id="ct_m" rows="4"></textarea></label><button class="btn full" data-act="contact">' + esc(t('Send message')) + '</button></div></div></section>';
  }
  function vFooter() {
    var b = SITE.b;
    return '<footer><div class="w"><div><div class="logo" style="margin-bottom:8px"><b style="font-family:var(--hf);color:var(--tx);font-size:18px">' + esc(b.name) + '</b></div><div>' + esc(b.tag || '') + '</div><div style="margin-top:10px">© ' + new Date().getFullYear() + ' ' + esc(b.name) + '</div>' +
      (MODE() === 'shop' && on('track') ? '<div style="margin-top:6px"><a href="#" data-act="track">' + esc(t('Track order')) + '</a></div>' : '') + (on('admin') && BASE.adm && BASE.adm.h ? '<div style="margin-top:6px"><a href="#admin">Owner login</a></div>' : '') + '</div>' +
      (on('news') ? '<div><b style="color:var(--tx)">' + esc(t('Subscribe')) + '</b><div class="nlf"><input id="nl" type="email" placeholder="' + esc(t('Your email')) + '" aria-label="' + esc(t('Your email')) + '"><button class="btn sm" data-act="news">' + esc(t('Subscribe')) + '</button></div></div>' : '') + '</div></footer>';
  }
  var V = { about: vAbout, services: vServices, catalog: vCatalog, gallery: vGallery, testimonials: vTesti, faq: vFaq, book: vBook, quote: vQuote, contact: vContact };

  function cartCount() { return Core.cartRows(CART, PRODUCTS).reduce(function (a, r) { return a + r.q; }, 0); }
  function fabs() {
    var n = cartCount();
    return (MODE() === 'shop' ? '<button class="fab cart" data-act="cart" aria-label="' + esc(t('Your order')) + '">' + IC('cart') + '' + (n ? '<b id="cartn">' + n + '</b>' : '<b id="cartn" style="display:none">0</b>') + '</button>' : '') +
      (SITE.b.wa ? '<a class="fab wa" href="' + esc(wa('Hello ' + SITE.b.name + ', ')) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + IC('chat') + '</a>' : '') + '<button class="topb" data-act="top" aria-label="' + esc(t('Back to top')) + '">↑</button>';
  }

  var app = $('#app');
  function render() {
    document.documentElement.lang = LG === 'sw' ? 'sw' : (BASE.lang || 'en');
    document.body.className = (document.body.className || '').replace(/\b(f|lo)-\w+/g, '').trim() + ' lo-' + (/^(split|editorial|center)$/.test(SITE.lo) ? SITE.lo : 'classic') + ' ' + ['wa', 'top'].filter(function (k) { return !on(k); }).map(function (k) { return 'f-no' + k; }).join(' ');
    var y = window.pageYOffset;
    if (pagesOn()) {
      var cur = pageList().filter(function (g) { return g.id === PAGE; })[0] || pageList()[0];
      app.innerHTML = vNav() + '<main data-page="' + esc(cur.id) + '">' + (cur.id === 'home' ? vHero() : '') + cur.s.map(function (id) { return V[id] ? V[id]() : ''; }).join('') + vNext() + '</main>' + vFooter() + fabs();
      after(); return;
    }
    app.innerHTML = vNav() + '<main>' + vHero() + secIds().map(function (id) { return V[id] ? V[id]() : ''; }).join('') + '</main>' + vFooter() + fabs();
    after(); if (y) window.scrollTo(0, y);
  }

  /* ---------- slider ---------- */
  var SL = { i: 0, n: 0, t: null, paused: false };
  function slGo(i) {
    var sl = $('.sl'); if (!sl || !SL.n) return; SL.i = (i + SL.n) % SL.n;
    $$('.slide', sl).forEach(function (s, k) { s.classList.toggle('on', k === SL.i); }); $$('.dots i', sl).forEach(function (d, k) { d.classList.toggle('on', k === SL.i); });
    var p = $('.prog i', sl); if (p) { p.classList.remove('go'); void p.offsetWidth; if (!SL.paused && !reduced && on('auto')) p.classList.add('go'); }
  }
  function slAuto() {
    clearInterval(SL.t); var h = SITE.hero || {}; if (SL.n < 2 || SL.paused || reduced || h.auto === false) return;
    SL.t = setInterval(function () { if (!document.hidden) slGo(SL.i + 1); }, Math.max(2, num(h.sec, 5.5)) * 1000);
  }
  function slInit() {
    var sl = $('.sl'); SL.n = sl ? $$('.slide', sl).length : 0; SL.i = 0; if (!sl) return; slGo(0); slAuto();
    var x0 = null; sl.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    sl.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 45) { slGo(SL.i + (dx < 0 ? 1 : -1)); slAuto(); } }, { passive: true });
  }

  /* ---------- reveal on scroll ---------- */
  var io;
  function reveal() {
    var els = $$('.rv:not(.in)'); if (io) io.disconnect();
    if (!('IntersectionObserver' in window) || reduced) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach(function (e) { io.observe(e); });
  }
  function after() { HP_AT = Date.now(); injectHp(); slInit(); reveal(); onScroll(); if ($('#slots')) fetchSlots(BK.day); }
  function onScroll() { var n = $('.nav'), b = $('.topb'); if (n) n.classList.toggle('sc', window.pageYOffset > 12); if (b) b.classList.toggle('on', window.pageYOffset > 700); }

  /* ---------- lightbox ---------- */
  var LB = null;
  function lbOpen(list, i) {
    if (!list || !list.length) return; // nothing to show (e.g. a product with no pictures)
    lbClose(); LB = { list: list, i: Core.clamp(Math.floor(num(i)), 0, list.length - 1), el: document.createElement('div') }; LB.el.className = 'lb'; LB.el.setAttribute('role', 'dialog'); LB.el.setAttribute('aria-modal', 'true');
    document.body.appendChild(LB.el); document.body.style.overflow = 'hidden'; inertApp(); lbShow(); var cb0 = $('button', LB.el); if (cb0 && cb0.focus) try { cb0.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    var x0 = null; LB.el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    LB.el.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) lbMove(dx < 0 ? 1 : -1); }, { passive: true });
  }
  function lbShow() { if (!LB) return; var it = LB.list[LB.i]; if (!it) return lbClose(); LB.el.innerHTML = '<button class="x" data-act="lbx" aria-label="' + esc(t('Close')) + '">' + IC('x') + '</button>' + (LB.list.length > 1 ? '<button class="ar l" data-act="lbp" aria-label="Previous">‹</button><button class="ar r" data-act="lbn" aria-label="Next">›</button>' : '') + '<img src="' + esc(it.u) + '" alt="' + esc(it.c || '') + '"><div class="lbc">' + esc(it.c || '') + (LB.list.length > 1 ? ' · ' + (LB.i + 1) + '/' + LB.list.length : '') + '</div>'; }
  function lbMove(d) { if (LB) { LB.i = (LB.i + d + LB.list.length) % LB.list.length; lbShow(); } }
  function lbClose() { if (!LB) return; if (LB.el.parentNode) LB.el.parentNode.removeChild(LB.el); LB = null; if (!SHEET) document.body.style.overflow = ''; inertApp(); }

  /* ---------- product sheet, cart, checkout ---------- */
  var CK = { name: '', phone: '', dl: 'pickup', addr: '', pay: '', note: '', promo: '', code: '' };
  var findP = function (id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; };
  function openProduct(id, k) {
    var p = findP(id); if (!p) return; var im = imgOf(p), sold = Core.stockOf(p) <= 0, fav = FAV.indexOf(p.id) >= 0, rel = PRODUCTS.filter(function (x) { return x.id !== p.id && x.category === p.category; }).slice(0, 3); k = k || 0;
    openSheet('<div class="ph" data-act="plb" data-id="' + esc(p.id) + '" data-i="' + k + '">' + (im[k] ? '<img src="' + esc(im[k]) + '" alt="' + esc(p.name) + '">' : '') + '</div>' +
      (im.length > 1 ? '<div class="thumbs">' + im.map(function (u, i) { return '<button class="' + (i === k ? 'on' : '') + '" data-act="thumb" data-id="' + esc(p.id) + '" data-i="' + i + '" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>'; }).join('') + '</div>' : '') +
      '<small style="color:var(--mut);text-transform:uppercase;letter-spacing:.08em">' + esc(p.category || '') + '</small><h3>' + esc(p.name) + '</h3><div class="pr" style="font-size:22px;margin:6px 0">' + esc(M(p.price)) + '</div><p>' + esc(p.description || '').replace(/\n/g, '<br>') + '</p>' +
      '<div class="act" style="margin-top:14px"><button class="btn" data-act="add" data-id="' + esc(p.id) + '"' + (sold ? ' disabled' : '') + '>' + esc(sold ? t('Sold out') : t('Add to cart')) + '</button>' + (on('fav') ? '<button class="btn ghost" data-act="fav" data-id="' + esc(p.id) + '" data-keep="1">' + (fav ? IC('heart', 1) : IC('heart')) + '</button>' : '') +
      (SITE.b.wa ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(wa('Hello, I am interested in: ' + p.name + ' (' + M(p.price) + ')')) + '">' + IC('chat') + '</a>' : '') + '</div>' +
      (rel.length ? '<h4 style="margin:22px 0 8px">More like this</h4>' + rel.map(function (r) { return '<div class="rw" data-act="open" data-id="' + esc(r.id) + '" style="cursor:pointer"><div class="th">' + (imgOf(r)[0] ? '<img src="' + esc(imgOf(r)[0]) + '" alt="">' : '') + '</div><div><b>' + esc(r.name) + '</b><br><small>' + esc(M(r.price)) + '</small></div></div>'; }).join('') : ''), true);
  }
  function addToCart(id, q) {
    var p = findP(id); if (!p) return; if (Core.stockOf(p) <= 0) return toast(t('Sold out'));
    CART = Core.cartAdd(CART, id, q || 1); CART = Core.cartRows(CART, PRODUCTS).map(function (r) { return { id: r.p.id, q: r.q }; }); ls.s('cart', CART);
    var n = $('#cartn'); if (n) { n.style.display = ''; n.textContent = cartCount(); } toast(p.name + ' added');
  }
  function payOptions() { var p = SITE.cat.pay, o = []; if (p.mtn) o.push(['mtn', 'MTN Mobile Money']); if (p.airtel) o.push(['airtel', 'Airtel Money']); if (p.bank) o.push(['bank', 'Bank transfer']); if (p.link) o.push(['link', 'Pay online']); if (p.cash !== false) o.push(['cash', t('Cash')]); return o; }
  function readCK() {
    if (!$('#ck_name')) return;
    CK.name = val('ck_name'); CK.phone = val('ck_phone'); CK.dl = val('ck_dl') || 'pickup'; CK.addr = val('ck_addr'); CK.pay = val('ck_pay'); CK.note = val('ck_note'); CK.promo = val('ck_promo');
  }
  function totals() {
    var rows = Core.cartRows(CART, PRODUCTS), sub = Core.cartTotals(rows, 0, 0).sub, pr = Core.applyPromo(CK.code, PROMOS, sub);
    return { rows: rows, t: Core.cartTotals(rows, pr.discount, CK.dl === 'delivery' ? num(SITE.cat.fee) : 0), code: pr.code };
  }
  function cartHTML() {
    var T = totals(), rows = T.rows, opts = payOptions(); if (!CK.pay || !opts.some(function (o) { return o[0] === CK.pay; })) CK.pay = opts[0] ? opts[0][0] : '';
    if (!rows.length) return '<h3>' + esc(t('Your order')) + '</h3><p>' + esc(t('Cart is empty')) + '</p>';
    return '<h3>' + esc(t('Your order')) + '</h3>' + rows.map(function (r) {
      return '<div class="rw"><div class="th">' + (imgOf(r.p)[0] ? '<img src="' + esc(imgOf(r.p)[0]) + '" alt="">' : '') + '</div><div><b>' + esc(r.p.name) + '</b><br><small>' + esc(M(r.p.price)) + '</small></div><div class="qty"><button data-act="dec" data-id="' + esc(r.p.id) + '" aria-label="−">−</button><b>' + r.q + '</b><button data-act="inc" data-id="' + esc(r.p.id) + '" aria-label="+">+</button></div></div>'; }).join('') +
      '<div class="fm" style="margin-top:14px"><div class="act"><input id="ck_promo" placeholder="' + esc(t('Promo code')) + '" value="' + esc(CK.promo) + '" style="flex:1"><button class="btn ghost sm" data-act="promo">' + esc(t('Apply')) + '</button></div>' +
      '<label>' + esc(t('Your name')) + '<input id="ck_name" autocomplete="name" value="' + esc(CK.name) + '"></label><label>' + esc(t('Phone / WhatsApp')) + '<input id="ck_phone" type="tel" autocomplete="tel" value="' + esc(CK.phone) + '"></label>' +
      '<label>' + esc(t('Delivery')) + '<select id="ck_dl" data-ch="ckdl"><option value="pickup"' + (CK.dl === 'pickup' ? ' selected' : '') + '>' + esc(t('Pickup')) + '</option><option value="delivery"' + (CK.dl === 'delivery' ? ' selected' : '') + '>' + esc(t('Deliver to me')) + (num(SITE.cat.fee) ? ' (+' + esc(M(SITE.cat.fee)) + ')' : '') + '</option></select></label>' +
      (CK.dl === 'delivery' ? '<label>' + esc(t('Address')) + '<textarea id="ck_addr" rows="2">' + esc(CK.addr) + '</textarea></label>' : '') +
      '<label>' + esc(t('Payment')) + '<select id="ck_pay">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === CK.pay ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label><label>' + esc(t('Note (optional)')) + '<textarea id="ck_note" rows="2">' + esc(CK.note) + '</textarea></label></div>' +
      '<div class="tot"><div><span>' + esc(t('Subtotal')) + '</span><b>' + esc(M(T.t.sub)) + '</b></div>' + (T.t.disc ? '<div><span>' + esc(t('Discount')) + ' (' + esc(T.code) + ')</span><b>−' + esc(M(T.t.disc)) + '</b></div>' : '') + (T.t.fee ? '<div><span>' + esc(t('Delivery')) + '</span><b>' + esc(M(T.t.fee)) + '</b></div>' : '') + '<div class="g"><span>' + esc(t('Total')) + '</span><b>' + esc(M(T.t.total)) + '</b></div></div><button class="btn full" data-act="place">' + esc(t('Place order')) + '</button>';
  }
  function openCart() { openSheet(cartHTML()); }
  function reCart() { readCK(); if (SHEET) setSheet(cartHTML()); }

  function payText(method, total, ref) {
    var p = SITE.cat.pay, tot = '<b>' + esc(M(total)) + '</b>', r = '<b>' + esc(ref) + '</b>';
    if (method === 'mtn') return 'Send ' + tot + ' to MTN MoMo <b>' + esc(p.mtn) + '</b>' + (p.mtnn ? ' (' + esc(p.mtnn) + ')' : '') + '. Use reference ' + r + '.';
    if (method === 'airtel') return 'Send ' + tot + ' to Airtel Money <b>' + esc(p.airtel) + '</b>' + (p.airteln ? ' (' + esc(p.airteln) + ')' : '') + '. Use reference ' + r + '.';
    if (method === 'bank') return 'Transfer ' + tot + ' to: ' + esc(p.bank) + '. Use reference ' + r + '.';
    if (method === 'link') return 'Pay ' + tot + ' online: <a href="' + esc(Core.url(p.link)) + '" target="_blank" rel="noopener" style="color:var(--ac);text-decoration:underline">open payment page</a>. Reference ' + r + '.';
    return esc(t('Pay on pickup / delivery')) + ': ' + tot + '. ' + esc(t('Reference')) + ' ' + r;
  }
  function orderMsg(o) {
    return '*' + SITE.b.name + ' — order ' + o.ref + '*\n' + o.name + ' · ' + o.phone + '\n' + o.items.map(function (i) { return '• ' + i.q + ' × ' + i.n + ' — ' + M(i.p * i.q); }).join('\n') + (o.disc ? '\nDiscount: −' + M(o.disc) : '') + (o.fee ? '\nDelivery: ' + M(o.fee) : '') + '\n*Total: ' + M(o.total) + '*\n' + (o.dl === 'delivery' ? 'Deliver to: ' + o.addr : 'Pickup') + '\nPayment: ' + o.pay + (o.note ? '\nNote: ' + o.note : '');
  }
  function placeOrder() {
    if (isBot()) return toast(t('Please wait a moment and try again.'));
    readCK(); var T = totals(); if (!T.rows.length) return toast(t('Cart is empty'));
    if (CK.name.length < 2) return toast(t('Your name')); if (!Core.phoneOk(CK.phone)) return toast(t('Phone / WhatsApp')); if (CK.dl === 'delivery' && CK.addr.length < 4) return toast(t('Address'));
    var used = {}; DB.orders.forEach(function (o) { used[o.ref] = 1; });
    var o = { ref: Core.ref('ORD', Date.now(), Math.random, used), at: Date.now(), name: CK.name, phone: Core.normPhone(CK.phone), dl: CK.dl, addr: CK.dl === 'delivery' ? CK.addr : '', pay: CK.pay, note: CK.note, code: T.code,
      items: T.rows.map(function (r) { return { id: r.p.id, n: r.p.name, p: r.p.price, q: r.q }; }), sub: T.t.sub, disc: T.t.disc, fee: T.t.fee, total: T.t.total, st: 'Pending' };
    DB.orders.unshift(o); DB.orders = DB.orders.slice(0, 500); saveDB(); deliver('order', o);
    CART = []; ls.s('cart', CART); CK.promo = ''; CK.code = ''; var n = $('#cartn'); if (n) n.style.display = 'none';
    var link = wa(orderMsg(o));
    openSheet('<h3>' + esc(t('Order placed')) + '</h3><p>' + esc(t('Reference')) + ': <b>' + esc(o.ref) + '</b></p><div class="note">' + payText(o.pay, o.total, o.ref) + '</div>' +
      '<div class="act" style="margin-top:14px">' + (link ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(link) + '">' + IC('chat') + ' ' + esc(t('Send on WhatsApp')) + '</a>' : '') + (on('track') ? '<button class="btn ghost" data-act="track" data-ref="' + esc(o.ref) + '">' + esc(t('Track order')) + '</button>' : '') + '<button class="btn ghost" data-act="close">' + esc(t('Close')) + '</button></div>');
  }
  function openTrack(ref) {
    openSheet('<h3>' + esc(t('Track order')) + '</h3><div class="fm"><label>' + esc(t('Reference')) + '<input id="tr_r" value="' + esc(ref || '') + '"></label><label>' + esc(t('Phone / WhatsApp')) + '<input id="tr_p" type="tel"></label><button class="btn" data-act="trackgo">' + esc(t('Track order')) + '</button></div><div id="tr_o"></div>');
  }
  function trackGo() {
    var r = val('tr_r').toUpperCase(), ph = val('tr_p'), p = Core.normPhone(ph), out = $('#tr_o'); if (!out) return;
    var local = DB.orders.filter(function (x) { return x.ref === r && Core.normPhone(x.phone) === p; })[0];
    var show = function (o) { var el = $('#tr_o'); if (el) el.innerHTML = o ? '<div class="note"><b>' + esc(t(o.st)) + '</b><br>' + o.items.map(function (i) { return esc(i.q + ' × ' + i.n); }).join('<br>') + '<br>' + esc(M(o.total)) + '</div>' : '<div class="note">—</div>'; };
    if (!cloud() || !r) return show(local);
    cpost('track', { ref: r, phone: ph }, 8000).then(function (res) { show(res.ok && res.data && res.data.st ? { st: res.data.st, items: res.data.items || [], total: res.data.total } : local); });
  }

  /* ---------- booking / quote / contact / newsletter ---------- */
  function doBook() {
    if (isBot()) return toast(t('Please wait a moment and try again.'));
    var n = val('bk_n'), p = val('bk_p'), s = val('bk_s'); if (n.length < 2) return toast(t('Your name')); if (!Core.phoneOk(p)) return toast(t('Phone / WhatsApp')); if (!BK.day || !BK.time) return toast(t('Choose a time'));
    var used = {}; DB.bookings.forEach(function (b) { used[b.ref] = 1; });
    var b = { ref: Core.ref('BKG', Date.now(), Math.random, used), at: Date.now(), name: n, phone: Core.normPhone(p), svc: s, date: BK.day, time: BK.time, note: val('bk_m'), st: 'Pending', dep: DEP[s] || 0 };
    if (!cloud()) return finishBook(b, false);
    if (BOOKING) return; BOOKING = true;
    var btn = $('[data-act=book]'); if (btn) btn.setAttribute('disabled', '');   // visual feedback while we ask the server
    cpost('submit', { kind: 'booking', data: b }).then(function (r) {
      BOOKING = false; if (btn) btn.removeAttribute('disabled');
      if (r.ok) { if (r.data && r.data.ref) b.ref = r.data.ref; finishBook(b, true); }
      else if (r.status === 409) { toast(t('That time was just taken — please choose another.')); BK.time = ''; delete SLOTS[BK.day]; fetchSlots(BK.day); var el = $('#slots'); if (el) el.innerHTML = slotsHTML(); }
      else if (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 408) toast(t('Please check your details.'));
      else finishBook(b, false);    // offline / server busy: keep it on this device and send it as soon as we can
    });
  }
  function finishBook(b, delivered) {
    DB.bookings.unshift(b); DB.bookings = DB.bookings.slice(0, 500); saveDB(); deliver('booking', b, delivered); BK.time = ''; var sl = $('#slots'); if (sl) sl.innerHTML = slotsHTML();
    var msg = '*' + SITE.b.name + ' — booking ' + b.ref + '*\n' + b.name + ' · ' + b.phone + '\n' + b.svc + '\n' + b.date + ' ' + b.time + (b.note ? '\n' + b.note : ''), link = wa(msg), p2 = SITE.cat.pay || {};
    openSheet('<h3>' + esc(t('Confirm booking')) + '</h3><p>' + esc(b.svc) + '<br><b>' + esc(b.date + ' · ' + b.time) + '</b><br>' + esc(t('Reference')) + ': <b>' + esc(b.ref) + '</b></p>' +
      (b.dep ? '<div class="note">Deposit: <b>' + esc(M(b.dep)) + '</b>' + (p2.mtn ? ' — MTN <b>' + esc(p2.mtn) + '</b>' : '') + (p2.airtel ? ' — Airtel <b>' + esc(p2.airtel) + '</b>' : '') + '</div>' : '') +
      '<div class="act" style="margin-top:14px">' + (link ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(link) + '">' + IC('chat') + ' ' + esc(t('Send on WhatsApp')) + '</a>' : '') + '<button class="btn ghost" data-act="close">' + esc(t('Close')) + '</button></div>');
  }
  function doEnquiry(kind, n, p, m, extra) {
    if (isBot()) return toast(t('Please wait a moment and try again.'));
    if (n.length < 2) return toast(t('Your name')); if (!Core.phoneOk(p) && !/@/.test(p)) return toast(t('Phone / WhatsApp')); if (m.length < 3) return toast(t('Message'));
    var used = {}; DB.enquiries.forEach(function (e) { used[e.ref] = 1; });
    var e = { ref: Core.ref('ENQ', Date.now(), Math.random, used), at: Date.now(), kind: kind, name: n, contact: p, msg: m, svc: extra || '', st: 'New' };
    DB.enquiries.unshift(e); DB.enquiries = DB.enquiries.slice(0, 300); saveDB(); deliver('enquiry', e);
    var link = wa('*' + SITE.b.name + ' — ' + kind + '*\n' + n + ' · ' + p + (extra ? '\n' + extra : '') + '\n' + m);
    openSheet('<h3>' + IC('check') + '</h3><p>' + esc(t('Thank you! We will reply soon.')) + '</p><div class="act">' + (link ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(link) + '">' + IC('chat') + ' ' + esc(t('Send on WhatsApp')) + '</a>' : '') + '<button class="btn ghost" data-act="close">' + esc(t('Close')) + '</button></div>');
  }

  /* ---------- owner admin (convenience, not security: everything is stored on this device) ---------- */
  var authed = false, AT = 'dash', EDIT = null;
  function lock() { var l = ls.g('lk', null); return isObj(l) ? { n: N0(l.n), t: N0(l.t), k: Math.max(0, Math.min(LOCKS.length, Math.floor(N0(l.k)))) } : { n: 0, t: 0, k: 0 }; }
  var LOGGING = false;
  // Which scheme protects this site's owner passcode? v2 = PBKDF2-stretched (new); anything else = the legacy single SHA-256.
  function admScheme() { var o = OWN && OWN.patch && OWN.patch.adm && OWN.patch.adm.h && num(OWN.at) > num(BASE.updatedAt) ? OWN.patch.adm : null; return o || BASE.adm || {}; }
  function derive(pass, scheme) {   // → { hash: public login verifier, token: cloud token } — the slow part happens once, here
    if (scheme.v === 2) { var n = Core.clamp(num(scheme.n, Core.PBKDF2_N), 1000, 5000000), k = Core.stretch(KEY, pass, n); return { hash: Core.loginHash(k), token: Core.cloudTokenFrom(k), v: 2, n: n }; }
    return { hash: Core.hashPass(KEY, pass), token: Core.cloudToken(KEY, pass), v: 1 };
  }
  var LOCKS = [30, 120, 600, 1800];   // seconds of pause after each run of 5 wrong passcodes — it gets longer if the guessing continues
  function pwField(id, ph, cur) { return '<span class="pwrap"><input id="' + id + '" type="password" autocomplete="' + (cur ? 'current-password' : 'new-password') + '" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '"><button type="button" class="peek" data-act="peek" data-for="' + id + '" aria-label="Show passcode" aria-pressed="false">' + IC('eye') + '</button></span>'; }
  function meter(p) { var s = Core.passScore(p, [SITE.b.name, SITE.b.phone, SITE.b.wa]); return '<span class="pm" data-n="' + s.n + '"><i></i><i></i><i></i><i></i></span><b>' + esc(s.label) + '</b> ' + esc(s.tip); }
  function lgMsg(m) { var e = $('#lgmsg'); if (e) e.textContent = m || ''; if (m) { var b = $('[data-act=login]'); if (b) b.textContent = 'Sign in'; } }
  function doLogin() {
    var l = lock(), now = Date.now(), typed = val('pw'); if (l.t > now) return lgMsg('Too many wrong attempts. Try again in ' + (l.t - now > 90000 ? Math.ceil((l.t - now) / 60000) + ' minutes' : Math.ceil((l.t - now) / 1000) + ' seconds') + '.');
    if (!typed) return lgMsg('Type your passcode first.'); lgMsg('');
    var sch = admScheme();
    var fail = function (btn) { l.n++; var left = 5 - l.n; if (l.n >= 5) { l.k = Math.min((l.k || 0) + 1, LOCKS.length); l.t = Date.now() + LOCKS[l.k - 1] * 1000; l.n = 0; left = 0; } ls.s('lk', l); var b = $('[data-act=login]'); if (b) b.textContent = 'Sign in'; lgMsg(left > 0 ? 'Wrong passcode. ' + left + (left === 1 ? ' try' : ' tries') + ' left before a pause.' : 'Wrong passcode. Locked for ' + (LOCKS[l.k - 1] >= 120 ? LOCKS[l.k - 1] / 60 + ' minutes' : LOCKS[l.k - 1] + ' seconds') + ' to protect the shop.'); };
    var succeed = function (data, D) {
      ls.s('lk', { n: 0, t: 0, k: 0 }); authed = true; idleTouch(); TOKEN = cloud() ? D.token : ''; CLERR = '';
      CL = data ? { orders: data.orders, bookings: data.bookings || [], enquiries: data.enquiries || [], subs: data.subs || [] } : null;
      renderAdmin(); if (TOKEN && !data) cloudRefresh();
    };
    var localMatch = function () { var Dl = derive(typed, sch); return !!sch.h && Core.safeEq(Dl.hash, sch.h) ? Dl : null; };   // the passcode saved with this site (also the OFFLINE fallback)
    if (!cloud()) { var D0 = localMatch(); return D0 ? succeed(null, D0) : fail(); }
    // Cloud inbox configured → the CLOUD decides whether the passcode is current (so a passcode changed on another device works everywhere,
    // and an old one stops working everywhere). The server also says WHICH scheme this shop uses — this device's copy of the site may predate
    // an upgrade — so we ask first, derive ONCE (the slow part), then sign in.
    if (LOGGING) return; LOGGING = true;
    cpost('scheme', {}, 6000).then(function (sr) {
      var scheme = sr.ok && sr.data && (sr.data.v === 1 || sr.data.v === 2) ? { v: sr.data.v, n: sr.data.n } : sch, D = derive(typed, scheme);
      return cpost('owner.list', { token: D.token }, 9000).then(function (r) { return { r: r, D: D }; });
    }).then(function (x) {
      LOGGING = false; var r = x.r;
      if (r.ok && r.data && Array.isArray(r.data.orders)) succeed(r.data, x.D);
      else if (r.status === 401) fail();
      else if (r.status === 429) toast('Too many failed attempts on this shop — please try again later (this can take up to an hour).');
      else { var Dl = localMatch(); if (Dl) succeed(null, Dl); else fail(); }      // server unreachable / site not registered: fall back to the passcode saved with this site
    });
  }
  var AT_TABS = [['dash', 'chart', 'Dashboard'], ['prod', 'bag', 'Products'], ['ord', 'receipt', 'Orders'], ['bk', 'calendar', 'Bookings'], ['enq', 'mail', 'Enquiries'], ['set', 'gear', 'Settings'], ['sec', 'lock', 'Backup']];
  function tabs(cls) { return AT_TABS.filter(function (x) { return !(x[0] === 'prod' && MODE() !== 'shop') && !(x[0] === 'ord' && MODE() !== 'shop') && !(x[0] === 'bk' && MODE() !== 'book'); }).map(function (x) { return '<button class="' + (AT === x[0] ? 'on' : '') + '" data-act="at" data-v="' + x[0] + '">' + IC(x[1]) + ' <span>' + x[2] + '</span></button>'; }).join(''); }
  var inp = function (id, label, v, type, ph) { return '<label>' + esc(label) + '<input id="' + id + '"' + (type ? ' type="' + type + '"' : '') + ' value="' + esc(v == null ? '' : v) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></label>'; };
  var area = function (id, label, v, rows) { return '<label>' + esc(label) + '<textarea id="' + id + '" rows="' + (rows || 3) + '">' + esc(v == null ? '' : v) + '</textarea></label>'; };
  var dt = function (ms) { var d = new Date(ms); return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
  var sel = function (id, opts, v, act, dataId) { return '<select id="' + id + '" aria-label="' + (act === 'ostat' ? 'Order status' : act === 'bstat' ? 'Booking status' : 'Choose') + '"' + (act ? ' data-ch="' + act + '" data-id="' + esc(dataId) + '"' : '') + '>' + opts.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'; };
  function aDash() {
    var O = src('orders'), B2 = src('bookings'), E = src('enquiries'), S = src('subs');
    var live = O.filter(function (o) { return o.st !== 'Cancelled'; }), rev = live.reduce(function (a, o) { return a + o.total; }, 0), days = [], v = DB.visits || {}, i, d, mx = 1;
    for (i = 6; i >= 0; i--) { d = new Date(); d.setDate(d.getDate() - i); var k = Core.dateKey(d); days.push([k.slice(5), v[k] || 0]); mx = Math.max(mx, v[k] || 0); }
    var nudge = admScheme().v === 2 ? '' : '<div class="note" style="margin-bottom:14px">' + IC('lock') + ' Your passcode uses the older protection. <button class="btn ghost" data-act="tosec">Upgrade it</button></div>'; return '<h2>Dashboard</h2>' + nudge + '<div class="kp"><div><b>' + O.length + '</b><span>Orders' + (CL ? '' : ' (this device)') + '</span></div><div><b>' + esc(M(rev)) + '</b><span>Revenue</span></div><div><b>' + B2.filter(function (b) { return b.st === 'Pending'; }).length + '</b><span>Pending bookings</span></div><div><b>' + E.filter(function (e) { return e.st === 'New'; }).length + '</b><span>New enquiries</span></div><div><b>' + S.length + '</b><span>Subscribers</span></div></div>' +
      '<div class="cd"><b>Visits — last 7 days (this device)</b><div class="bars">' + days.map(function (x) { return '<i title="' + x[0] + ': ' + x[1] + '" style="height:' + Math.max(3, Math.round((x[1] / mx) * 100)) + '%"></i>'; }).join('') + '</div></div>' +
      (cloud() ? '' : '<div class="note" style="margin-top:14px">ℹ Orders, bookings and enquiries are stored on the device they were made on and sent to you by WhatsApp' + (SITE.ep ? ' and to your email endpoint' : '') + '. Use <b>Settings → Publish</b> to share your product and price changes with every visitor.</div>');
  }
  function aProd() {
    return '<h2>Products</h2><div class="act" style="margin-bottom:14px"><button class="btn" data-act="pnew">+ New product</button></div>' + (PRODUCTS.length ? PRODUCTS.map(function (p) {
      return '<div class="rw"><div class="th">' + (imgOf(p)[0] ? '<img src="' + esc(imgOf(p)[0]) + '" alt="">' : '') + '</div><div><b>' + esc(p.name) + '</b><br><small>' + esc(p.category || '') + ' · ' + esc(M(p.price)) + ' · stock ' + esc(p.stock == null ? '∞' : p.stock) + '</small></div><button class="btn ghost sm" data-act="pedit" data-id="' + esc(p.id) + '" aria-label="Edit ' + esc(p.name) + '">Edit</button><button class="btn ghost sm" data-act="pdel" data-id="' + esc(p.id) + '" aria-label="Delete ' + esc(p.name) + '">' + IC('trash') + '</button></div>'; }).join('') : '<p class="empty">No products yet.</p>');
  }
  function pForm(p) {
    p = p || { id: '', name: '', category: '', price: '', stock: 10, description: '', images: [] };
    return '<h3>' + (p.id ? 'Edit product' : 'New product') + '</h3><div class="fm">' + inp('pf_n', 'Name', p.name) + inp('pf_c', 'Category', p.category) + '<div class="two">' + inp('pf_p', 'Price (' + cur() + ')', p.price, 'number') + inp('pf_s', 'Stock (0 = sold out)', p.stock, 'number') + '</div>' + area('pf_d', 'Description', p.description) +
      area('pf_i', 'Picture links (one per line)', arr(p.images).join('\n'), 3) + '<label>Or upload pictures<input id="pf_f" type="file" accept="image/*" multiple data-ch="pimg"></label><input type="hidden" id="pf_id" value="' + esc(p.id) + '"><button class="btn full" data-act="psave">Save</button></div>';
  }
  var PAYL = { mtn: 'MTN MoMo', airtel: 'Airtel Money', bank: 'Bank transfer', link: 'Paid online', cash: 'Cash' };
  /* ---------- owner admin: search + status filter on orders, bookings and enquiries ---------- */
  var AF = { orders: { q: '', st: '' }, bookings: { q: '', st: '' }, enquiries: { q: '', st: '' } };
  var STS = { orders: ['Pending', 'Paid', 'Ready', 'Delivered', 'Cancelled'], bookings: ['Pending', 'Confirmed', 'Done', 'Cancelled', 'Conflict'], enquiries: ['New', 'Done'] };
  var AEMPTY = { orders: 'No orders on this device yet.', bookings: 'No bookings on this device yet.', enquiries: 'No enquiries yet.' }, ACARD = { orders: ordCard, bookings: bkCard, enquiries: enqCard };
  function ahay(list, r) { return (list === 'orders' ? [r.ref, r.name, r.phone, r.addr, r.note, r.code, (r.items || []).map(function (i) { return i.n; }).join(' ')] : list === 'bookings' ? [r.ref, r.name, r.phone, r.svc, r.date, r.time, r.note] : [r.ref, r.name, r.contact, r.kind, r.svc, r.msg]).join(' ').toLowerCase(); }
  function afilter(list) { var f = AF[list], q = f.q.trim().toLowerCase(); return src(list).filter(function (r) { return (!f.st || r.st === f.st) && (!q || ahay(list, r).indexOf(q) >= 0); }); }
  function acount(list) { var n = afilter(list).length, all = src(list).length; return n === all ? all + (all === 1 ? ' record' : ' records') : n + ' of ' + all + ' shown'; }
  function alist(list) { var rows = afilter(list); if (!rows.length) return '<p class="empty">' + esc(src(list).length ? 'Nothing matches. Clear the search or the filter.' : AEMPTY[list]) + '</p>'; return rows.map(ACARD[list]).join(''); }
  function achips(list) { var all = src(list), f = AF[list]; return '<button class="chip' + (f.st ? '' : ' on') + '" data-act="astf" data-l="' + list + '" data-v="" aria-pressed="' + (f.st ? 'false' : 'true') + '">All <small>' + all.length + '</small></button>' + STS[list].map(function (st) { var n = all.filter(function (r) { return r.st === st; }).length; return n || f.st === st ? '<button class="chip' + (f.st === st ? ' on' : '') + '" data-act="astf" data-l="' + list + '" data-v="' + st + '" aria-pressed="' + (f.st === st ? 'true' : 'false') + '">' + esc(st) + ' <small>' + n + '</small></button>' : ''; }).join(''); }
  function atools(list) { var f = AF[list]; return '<div class="atools"><input type="search" class="aq" data-in="aq" data-l="' + list + '" value="' + esc(f.q) + '" placeholder="Search name, phone, reference…" aria-label="Search ' + list + '" autocomplete="off"><div class="chips" id="achips" role="group" aria-label="Filter by status">' + achips(list) + '</div><div class="act" style="justify-content:space-between;margin-bottom:12px"><small id="acount" class="hint" role="status">' + esc(acount(list)) + '</small><button class="btn ghost sm" id="acsv" data-act="csv" data-v="' + list + '">' + IC('download') + ' ' + csvLabel(list) + '</button></div></div>'; }
  function csvLabel(list) { var f = AF[list]; return 'CSV' + (f.q || f.st ? ' (shown)' : ''); }
  function alistRefresh(list) { var a = $('#alist'); if (a) a.innerHTML = alist(list); var c = $('#acount'); if (c) c.textContent = acount(list); var h = $('#achips'); if (h) h.innerHTML = achips(list); var b = $('#acsv'); if (b) b.innerHTML = IC('download') + ' ' + csvLabel(list); }
  function aOrd() { return '<h2>Orders</h2>' + atools('orders') + '<div id="alist">' + alist('orders') + '</div>'; }
  function ordCard(o) { return '<div class="cd" style="margin-bottom:10px"><div class="act" style="justify-content:space-between"><b>' + esc(o.ref) + '</b><small>' + dt(o.at) + '</small></div><div>' + esc(o.name) + ' · ' + esc(o.phone) + '</div><div style="color:var(--mut);font-size:14px">' + o.items.map(function (i) { return esc(i.q + '× ' + i.n); }).join(', ') + '</div><div style="font-size:13px;margin-top:4px">' + (o.dl === 'delivery' ? '<b>Deliver to:</b> ' + esc(o.addr) : 'Pickup') + ' · ' + esc(PAYL[o.pay] || o.pay || '—') + (o.code ? ' · Promo ' + esc(o.code) : '') + '</div>' + (o.note ? '<div style="font-size:13px;margin-top:2px">Note: ' + esc(o.note) + '</div>' : '') + '<div class="act" style="margin-top:8px"><b>' + esc(M(o.total)) + '</b>' + sel('', ['Pending', 'Paid', 'Ready', 'Delivered', 'Cancelled'], o.st, 'ostat', o.ref) + '<button class="btn ghost sm" data-act="rcpt" data-id="' + esc(o.ref) + '">Receipt</button><button class="btn ghost sm" data-act="odel" data-id="' + esc(o.ref) + '" aria-label="Delete order ' + esc(o.ref) + '">' + IC('trash') + '</button><a class="btn wa sm" target="_blank" rel="noopener" aria-label="Message ' + esc(o.name) + ' on WhatsApp" href="' + esc(Core.waUrl(o.phone, 'Hello ' + o.name + ', about your order ' + o.ref + ' (' + o.st + ')')) + '">' + IC('chat') + '</a></div></div>'; }
  function aBk() { return '<h2>Bookings</h2>' + atools('bookings') + '<div id="alist">' + alist('bookings') + '</div>'; }
  function bkCard(b) { return '<div class="cd" style="margin-bottom:10px"><div class="act" style="justify-content:space-between"><b>' + esc(b.ref) + '</b><small>' + esc(b.date + ' ' + b.time) + '</small></div><div>' + esc(b.name) + ' · ' + esc(b.phone) + ' · ' + esc(b.svc) + '</div>' + (b.note ? '<div style="font-size:13px;margin-top:2px">Note: ' + esc(b.note) + '</div>' : '') + '<div class="act" style="margin-top:8px">' + (b.dep ? '<small>Deposit ' + esc(M(b.dep)) + '</small>' : '') + sel('', ['Pending', 'Confirmed', 'Done', 'Cancelled', 'Conflict'], b.st, 'bstat', b.ref) + '<a class="btn wa sm" target="_blank" rel="noopener" aria-label="Message ' + esc(b.name) + ' on WhatsApp" href="' + esc(Core.waUrl(b.phone, 'Hello ' + b.name + ', your booking ' + b.ref + ' for ' + b.date + ' ' + b.time + ' is ' + b.st)) + '">' + IC('chat') + '</a><button class="btn ghost sm" data-act="bdel" data-id="' + esc(b.ref) + '" aria-label="Delete booking ' + esc(b.ref) + '">' + IC('trash') + '</button></div></div>'; }
  function aEnq() { return '<h2>Enquiries</h2>' + atools('enquiries') + '<div id="alist">' + alist('enquiries') + '</div>'; }
  function enqCard(e) { return '<div class="cd" style="margin-bottom:10px"><div class="act" style="justify-content:space-between"><b>' + esc(e.name) + '</b><small>' + dt(e.at) + ' · ' + esc(e.kind) + '</small></div><div>' + esc(e.contact) + (e.svc ? ' · ' + esc(e.svc) : '') + '</div><p style="margin:6px 0">' + esc(e.msg) + '</p><div class="act"><button class="btn ghost sm" data-act="edone" data-id="' + esc(e.ref) + '">' + (e.st === 'New' ? 'Mark done' : 'Done') + '</button><button class="btn ghost sm" data-act="edel" data-id="' + esc(e.ref) + '" aria-label="Delete enquiry from ' + esc(e.name) + '">' + IC('trash') + '</button></div></div>'; }
  function aSet() {
    var b = SITE.b, c = SITE.cat, p = c.pay || {}, k = SITE.bk || {}, days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], closed = arr(k.closed).map(Number);
    return '<h2>Settings</h2><div class="fm cd"><h3>Business</h3>' + inp('s_name', 'Business name', b.name) + inp('s_tag', 'Tagline', b.tag) + '<div class="two">' + inp('s_phone', 'Phone', b.phone) + inp('s_wa', 'WhatsApp number', b.wa) + '</div>' + inp('s_email', 'Email', b.email) + inp('s_addr', 'Address', b.addr) + inp('s_hours', 'Opening hours', b.hours) + inp('s_ann', 'Announcement bar (optional)', b.announce) + '</div>' +
      (MODE() === 'shop' ? '<div class="fm cd" style="margin-top:14px"><h3>Payments & delivery</h3><div class="two">' + inp('s_mtn', 'MTN MoMo number', p.mtn) + inp('s_mtnn', 'MTN account name', p.mtnn) + inp('s_air', 'Airtel Money number', p.airtel) + inp('s_airn', 'Airtel account name', p.airteln) + '</div>' + inp('s_bank', 'Bank details', p.bank) + inp('s_link', 'Online payment link (optional)', p.link) + inp('s_fee', 'Delivery fee (' + cur() + ')', c.fee, 'number') + area('s_promo', 'Promo codes (one per line, e.g. WELCOME10=10% or SAVE5000=5000)', c.promos, 3) + '</div>' : '') +
      (MODE() === 'book' ? '<div class="fm cd" style="margin-top:14px"><h3>Booking</h3>' + inp('s_slots', 'Time slots (comma separated)', k.slots) + inp('s_ahead', 'Days open for booking', k.ahead, 'number') + '<div class="act">' + days.map(function (d, i) { return '<label class="chk" style="display:flex;gap:6px;align-items:center"><input type="checkbox" class="s_cl" value="' + i + '"' + (closed.indexOf(i) >= 0 ? ' checked' : '') + '>' + d + ' closed</label>'; }).join('') + '</div>' + area('s_dep', 'Deposits (one per line: Service=Amount)', k.deposit, 3) + '</div>' : '') +
      '<div class="act" style="margin-top:14px"><button class="btn" data-act="sset">Save changes</button><button class="btn ghost" data-act="publish">' + IC('upload') + ' Publish (download site-data.json)</button></div><div class="note">Your changes are saved on this device. To show them to <b>all visitors</b>, click Publish and upload the downloaded <code>site-data.json</code> next to your <code>index.html</code>.</div>';
  }
  function aSec() {
    return '<h2>Backup & security</h2><div class="fm cd"><h3>Change owner passcode</h3><p class="hint">' + (admScheme().v === 2 ? 'Your passcode has the stronger protection.' : 'This site still uses the older passcode protection. Changing the passcode upgrades it.') + '</p><label>New passcode (10+ characters)' + pwField('pw1', 'New passcode', false) + '</label><p id="pm" class="hint">' + meter('') + '</p><label>Type it again' + pwField('pw2', 'Same passcode again', false) + '</label><button class="btn" data-act="pw">Change passcode</button></div><div class="act cd" style="margin-top:14px"><button class="btn ghost" data-act="bkx">' + IC('download') + ' Export backup</button><label class="btn ghost" style="cursor:pointer">' + IC('upload') + ' Import backup<input type="file" accept="application/json,.json" data-ch="bki" style="display:none"></label><button class="btn red" data-act="reset">Reset everything on this device</button></div>';
  }
  function renderAdmin() {
    document.documentElement.removeAttribute('data-menu'); document.title = 'Owner admin — ' + SITE.b.name;
    if (!authed) { app.innerHTML = '<div class="lgn"><div class="cd"><h2>' + esc(SITE.b.name) + '</h2><p style="color:var(--mut)">Owner login</p>' + pwField('pw', 'Passcode', true) + '<p id="capw" class="hint" role="status" hidden>Caps Lock is on.</p><p id="lgmsg" class="hint bad" role="alert"></p><button class="btn" data-act="login">Sign in</button><a href="#home" style="color:var(--mut)">← Back to site</a></div></div>'; var l0 = lock(); if (l0.t > Date.now()) lgMsg('Locked. Try again in ' + Math.ceil((l0.t - Date.now()) / 1000) + ' seconds.'); return; }
    var body = { dash: aDash, prod: aProd, ord: aOrd, bk: aBk, enq: aEnq, set: aSet, sec: aSec }[AT] || aDash;
    app.innerHTML = '<div class="ad"><aside class="sb"><b style="font-family:var(--hf);padding:8px 14px 14px;font-size:18px">' + esc(SITE.b.name) + '</b>' + tabs() + '<a href="#home" style="margin-top:auto;padding:11px 14px;color:var(--mut)">← View site</a><button data-act="logout">Sign out</button></aside><main class="am">' + cloudBanner() + body() + '</main><nav class="tb">' + tabs() + '<button data-act="logout"><span>Out</span></button></nav></div>';
  }
  function route() {
    closeSheet(true); lbClose();
    if (location.hash === '#admin' && on('admin')) { if (!(BASE.adm && BASE.adm.h)) { toast('Owner admin is not set up.'); location.hash = ''; return; } renderAdmin(); window.scrollTo(0, 0); }
    else if (pagesOn()) {
      var want = hashPage(), sec = String(location.hash || '').replace(/^#/, ''), had = !!$('main[data-page]');
      if (had && want === PAGE && sec && !/^\//.test(sec)) { var el0 = document.getElementById(sec); if (el0 && el0.scrollIntoView) el0.scrollIntoView(); return; }   // same page: just scroll to the section
      var go = function () { PAGE = want; document.title = pageTitle(); render(); window.scrollTo(0, 0); var el = sec && !/^\//.test(sec) && sec !== 'home' ? document.getElementById(sec) : null; if (el && el.scrollIntoView) el.scrollIntoView(); };
      if (had && !reduced && document.startViewTransition) { try { document.startViewTransition(go); } catch (e) { go(); } } else go();   // pages cross-fade where the browser supports it
    }
    else { document.title = SITE.seoTitle || SITE.b.name; render(); } // owner stays signed in while this page is open (sign out ends it)
  }
  /* owner admin: signs itself out after 10 idle minutes, so a phone left unlocked on a desk does not leave the shop open */
  var IDLE = null;
  function idleTouch() {
    if (!authed) return; clearTimeout(IDLE);
    IDLE = setTimeout(function () { if (!authed) return; authed = false; TOKEN = ''; CL = null; CLERR = ''; closeSheet(true); if (location.hash === '#admin') renderAdmin(); toast('Signed out after 10 idle minutes.'); }, 10 * 60 * 1000);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, idleTouch, { passive: true }); });
  function patchOwn(fn) { OWN = OWN && OWN.patch ? OWN : { patch: {} }; fn(OWN.patch); OWN.at = Date.now(); if (!ls.s('own', OWN)) toast('Could not save — storage is full.'); compute(); }
  function saveSettings() {
    patchOwn(function (p) {
      p.b = Core.assign({}, p.b || SITE.b, { name: val('s_name') || SITE.b.name, tag: val('s_tag'), phone: val('s_phone'), wa: val('s_wa'), email: val('s_email'), addr: val('s_addr'), hours: val('s_hours'), announce: val('s_ann') });
      if (MODE() === 'shop') p.cat = Core.assign({}, p.cat || SITE.cat, { fee: num(val('s_fee')), promos: $('#s_promo').value, pay: { mtn: val('s_mtn'), mtnn: val('s_mtnn'), airtel: val('s_air'), airteln: val('s_airn'), bank: val('s_bank'), link: val('s_link'), cash: SITE.cat.pay.cash !== false } });
      if (MODE() === 'book') p.bk = Core.assign({}, p.bk || SITE.bk, { slots: val('s_slots'), ahead: Core.clamp(num(val('s_ahead'), 14), 1, 120), closed: $$('.s_cl').filter(function (c) { return c.checked; }).map(function (c) { return +c.value; }), deposit: $('#s_dep').value });
    });
    toast('Saved'); renderAdmin();
  }
  function saveProduct() {
    var name = val('pf_n'); if (!name) return toast('Name is required'); var id = val('pf_id') || 'p' + Date.now().toString(36), imgs = $('#pf_i').value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var np = { id: id, name: name.slice(0, 80), category: val('pf_c').slice(0, 40), price: Math.max(0, num(val('pf_p'))), stock: Math.max(0, Math.floor(num(val('pf_s'), 10))), description: $('#pf_d').value.slice(0, 2000), images: imgs.slice(0, 6) };
    var list = PRODUCTS.map(function (p) { return p.id === id ? np : p; }); if (!PRODUCTS.some(function (p) { return p.id === id; })) list.push(np);
    patchOwn(function (p) { p.cat = Core.assign({}, p.cat || SITE.cat, { products: list }); }); closeSheet(); toast('Saved'); renderAdmin();
  }
  function resize(file, max) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onerror = rej; r.onload = function () { var im = new Image(); im.onerror = rej; im.onload = function () { var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.76)); }; im.src = r.result; }; r.readAsDataURL(file); });
  }
  var CSVS = { orders: [DB, 'orders', [{ h: 'Ref', v: 'ref' }, { h: 'Date', v: function (o) { return new Date(o.at).toISOString(); } }, { h: 'Name', v: 'name' }, { h: 'Phone', v: 'phone' }, { h: 'Items', v: function (o) { return o.items.map(function (i) { return i.q + 'x ' + i.n; }).join('; '); } }, { h: 'Total', v: 'total' }, { h: 'Payment', v: 'pay' }, { h: 'Status', v: 'st' }] ],
    bookings: [DB, 'bookings', [{ h: 'Ref', v: 'ref' }, { h: 'Name', v: 'name' }, { h: 'Phone', v: 'phone' }, { h: 'Service', v: 'svc' }, { h: 'Date', v: 'date' }, { h: 'Time', v: 'time' }, { h: 'Deposit', v: 'dep' }, { h: 'Status', v: 'st' }] ],
    enquiries: [DB, 'enquiries', [{ h: 'Ref', v: 'ref' }, { h: 'Type', v: 'kind' }, { h: 'Name', v: 'name' }, { h: 'Contact', v: 'contact' }, { h: 'Message', v: 'msg' }, { h: 'Status', v: 'st' }] ] };
  function download(name, text, type) { try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 500); } catch (e) { toast('Download failed'); } }
  function receipt(ref) {
    var o = DB.orders.filter(function (x) { return x.ref === ref; })[0]; if (!o) return;
    openSheet('<h3>' + esc(SITE.b.name) + '</h3><p>' + esc(t('Reference')) + ' <b>' + esc(o.ref) + '</b> · ' + dt(o.at) + '<br>' + esc(o.name) + ' · ' + esc(o.phone) + '<br>' + (o.dl === 'delivery' ? 'Deliver to: ' + esc(o.addr) : 'Pickup') + ' · ' + esc(PAYL[o.pay] || o.pay || '') + '</p>' + o.items.map(function (i) { return '<div class="rw"><div><b>' + esc(i.n) + '</b><br><small>' + i.q + ' × ' + esc(M(i.p)) + '</small></div><b>' + esc(M(i.p * i.q)) + '</b></div>'; }).join('') + '<div class="tot">' + (o.disc ? '<div><span>Discount</span><b>−' + esc(M(o.disc)) + '</b></div>' : '') + (o.fee ? '<div><span>Delivery</span><b>' + esc(M(o.fee)) + '</b></div>' : '') + '<div class="g"><span>Total</span><b>' + esc(M(o.total)) + '</b></div></div><button class="btn" data-act="print">' + IC('print') + ' Print</button>');
  }

  /* ---------- the ONE click handler ---------- */
  var ACT = {
    close: function () { closeSheet(); }, yes: function () { var f = CONFIRM; CONFIRM = null; closeSheet(); if (f) f(); }, top: function () { window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); },
    menu: function (a) { var m = $('#menu'); if (!m) return; var o = m.classList.toggle('open'); a.setAttribute('aria-expanded', String(o)); },
    theme: function () { var d = !isDark(); TH = d ? 'dark' : 'light'; ls.s('th', TH); setTheme(TH); render(); }, lang: function () { LG = LG === 'sw' ? 'en' : 'sw'; ls.s('lg', LG); render(); },
    prev: function () { slGo(SL.i - 1); slAuto(); }, next: function () { slGo(SL.i + 1); slAuto(); }, dot: function (a) { slGo(+a.dataset.i); slAuto(); },
    pause: function (a) { SL.paused = !SL.paused; a.innerHTML = SL.paused ? IC('play') : IC('pause'); slGo(SL.i); slAuto(); },
    cat: function (a) { FILT.cat = a.dataset.v; $$('#chips .chip').forEach(function (c) { c.classList.toggle('on', c.dataset.v === FILT.cat); }); redraw(); },
    favonly: function (a) { FILT.fav = !FILT.fav; a.classList.toggle('on', FILT.fav); redraw(); },
    open: function (a) { openProduct(a.dataset.id); }, thumb: function (a) { openProduct(a.dataset.id, +a.dataset.i); },
    plb: function (a) { var p = findP(a.dataset.id); if (p) lbOpen(imgOf(p).map(function (u) { return { u: u, c: p.name }; }), +a.dataset.i || 0); },
    fav: function (a, ev) { ev.stopPropagation(); var id = a.dataset.id, i = FAV.indexOf(id); if (i >= 0) FAV.splice(i, 1); else FAV.push(id); ls.s('fav', FAV); if (a.dataset.keep) a.innerHTML = i >= 0 ? IC('heart') : IC('heart', 1); else { a.innerHTML = i >= 0 ? IC('heart') : IC('heart', 1); a.setAttribute('aria-pressed', String(i < 0)); if (FILT.fav) redraw(); } },
    add: function (a, ev) { ev.stopPropagation(); addToCart(a.dataset.id, 1); }, cart: function () { openCart(); },
    inc: function (a) { addToCart(a.dataset.id, 1); reCart(); }, dec: function (a) { var i; for (i = 0; i < CART.length; i++) if (CART[i].id === a.dataset.id) { CART[i].q--; if (CART[i].q < 1) CART.splice(i, 1); break; } ls.s('cart', CART); var n = $('#cartn'); if (n) { n.textContent = cartCount(); n.style.display = cartCount() ? '' : 'none'; } reCart(); },
    promo: function () { readCK(); var sub = Core.cartTotals(Core.cartRows(CART, PRODUCTS), 0, 0).sub, r = Core.applyPromo(CK.promo, PROMOS, sub); CK.code = r.code; toast(r.code ? r.code + ' applied' : 'Invalid code'); reCart(); },
    place: placeOrder, track: function (a) { openTrack(a && a.dataset.ref); }, trackgo: trackGo,
    lb: function (a) { var items = arr((SITE.gal || {}).items).filter(function (x) { return x && Core.url(x.u, true); }).map(function (x) { return { u: Core.url(x.u, true), c: x.c }; }); lbOpen(items, +a.dataset.i || 0); }, lbx: lbClose, lbp: function () { lbMove(-1); }, lbn: function () { lbMove(1); },
    day: function (a) { BK.day = a.dataset.v; BK.time = ''; var d = $('#days'), s = $('#slots'); if (d) d.innerHTML = daysHTML(); if (s) s.innerHTML = slotsHTML(); fetchSlots(BK.day); }, slot: function (a) { BK.time = a.dataset.v; var s = $('#slots'); if (s) s.innerHTML = slotsHTML(); },
    book: doBook, quote: function () { doEnquiry('Quote', val('qt_n'), val('qt_p'), val('qt_m'), val('qt_s')); }, contact: function () { doEnquiry('Message', val('ct_n'), val('ct_p'), val('ct_m')); },
    news: function () { if (isBot()) return toast(t('Please wait a moment and try again.')); var e = val('nl'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return toast(t('Your email')); if (DB.subs.indexOf(e) < 0) { DB.subs.push(e); saveDB(); deliver('subscriber', { email: e }); } toast('Saved'); },
    astf: function (a) { AF[a.dataset.l].st = a.dataset.v; alistRefresh(a.dataset.l); },
    tosec: function () { AT = 'sec'; renderAdmin(); },
    peek: function (a) { var i = document.getElementById(a.dataset['for']); if (!i) return; var show = i.getAttribute('type') === 'password'; i.setAttribute('type', show ? 'text' : 'password'); a.innerHTML = IC(show ? 'eyeoff' : 'eye'); a.setAttribute('aria-pressed', show ? 'true' : 'false'); a.setAttribute('aria-label', show ? 'Hide passcode' : 'Show passcode'); i.focus(); },
    login: function (a) { if (admScheme().v === 2 && a && a.textContent) { a.textContent = 'Checking…'; setTimeout(doLogin, 30); } else doLogin(); }, logout: function () { authed = false; TOKEN = ''; CL = null; CLERR = ''; location.hash = '#home'; }, at: function (a) { AT = a.dataset.v; renderAdmin(); if (CL || TOKEN) cloudRefresh(); },
    pnew: function () { openSheet(pForm(), true); }, pedit: function (a) { openSheet(pForm(findP(a.dataset.id)), true); }, psave: saveProduct,
    pdel: function (a) { var id = a.dataset.id; confirmDlg('Delete this product?', function () { patchOwn(function (p) { p.cat = Core.assign({}, p.cat || SITE.cat, { products: PRODUCTS.filter(function (x) { return x.id !== id; }) }); }); renderAdmin(); }, 'Delete'); },
    sset: saveSettings, csv: function (a) { var c = CSVS[a.dataset.v]; download(a.dataset.v + (AF[c[1]] && (AF[c[1]].q || AF[c[1]].st) ? '-filtered' : '') + '.csv', '\ufeff' + Core.csv(AF[c[1]] ? afilter(c[1]) : src(c[1]), c[2]), 'text/csv'); }, rcpt: function (a) { receipt(a.dataset.id); }, print: function () { window.print(); },
    edone: function (a) { setStatus('enquiries', a.dataset.id, 'Done'); renderAdmin(); }, edel: function (a) { softDel('enquiries', a.dataset.id); renderAdmin(); toast('Enquiry deleted.', true); }, undo: function () { undoDel(); },
    odel: function (a) { var ref = a.dataset.id; confirmDlg('Delete this order permanently?', function () { delRecord('orders', ref); renderAdmin(); toast('Deleted'); }, 'Delete'); },
    bdel: function (a) { var ref = a.dataset.id; confirmDlg('Delete this booking permanently? Its time slot becomes free.', function () { delRecord('bookings', ref); renderAdmin(); toast('Deleted'); }, 'Delete'); }, crefresh: function () { CLERR = ''; if (TOKEN) { var cb = $('#cb'); if (cb) cb.innerHTML = cloudBannerInner(); cloudRefresh(); } },
    publish: function () { var d = Core.merge(BASE, OWN && OWN.patch ? OWN.patch : {}); d.updatedAt = Date.now(); delete d.preview; download('site-data.json', JSON.stringify(d, null, 1)); toast('Upload site-data.json to your hosting'); },
    pw: function () {
      var p = val('pw1'), weak = Core.passWeak(p, [SITE.b.name, SITE.b.phone, SITE.b.wa]); if (weak) return toast(weak); if (p !== val('pw2')) return toast('The two passcodes do not match.');
      var d2 = derive(p, { v: 2, n: Core.PBKDF2_N });   // a changed passcode is always stored with the stretched scheme (this upgrades older sites)
      var apply = function () { patchOwn(function (x) { x.adm = { h: d2.hash, v: 2, n: d2.n }; }); toast('Passcode changed'); };
      if (!cloud()) return apply();
      if (!TOKEN) return toast('Sign in again to change the passcode.');
      var nt = d2.token;   // the cloud inbox must learn the new passcode too, or the owner would be locked out of it
      cpost('owner.rotate', { token: TOKEN, verifier: Core.cloudVerifier(nt), scheme: { v: 2, n: d2.n } }).then(function (r) { if (r.ok) { TOKEN = nt; apply(); cloudRefresh(); } else toast('Could not change the passcode on the server — nothing was changed.'); });
    },
    bkx: function () { download(KEY + '-backup.json', JSON.stringify({ db: DB, own: OWN })); },
    reset: function () { confirmDlg('Erase orders, bookings, enquiries and your local edits on this device?', function () { DB = { orders: [], bookings: [], enquiries: [], subs: [], visits: {} }; OWN = null; saveDB(); ls.s('own', null); compute(); renderAdmin(); toast('Reset'); }, 'Erase'); }
  };
  document.addEventListener('click', function (ev) {
    var a = Core.closest(ev.target, '[data-act]'); if (!a) { if (SHEET && ev.target === SHEET) closeSheet(); var m = $('#menu'); if (m && m.classList.contains('open') && !(ev.target.closest && ev.target.closest('.nav'))) m.classList.remove('open'); return; }
    var f = ACT[a.dataset.act]; if (!f) return; if (a.tagName === 'A' && a.getAttribute('href') === '#') ev.preventDefault();
    try { f(a, ev); } catch (e) { if (window.console) console.error(e); toast('Something went wrong — please try again.'); }
    var m2 = $('#menu'); if (m2 && a.dataset.act !== 'menu') m2.classList.remove('open');
  });
  document.addEventListener('click', function (ev) { var a = Core.closest(ev.target, '#menu a, .nl a'); if (a) { var m = $('#menu'); if (m) m.classList.remove('open'); } });
  function redraw() { var g = $('#grid'); if (g) { g.innerHTML = gridHTML(); reveal(); } }
  document.addEventListener('input', function (ev) { var e = ev.target; if (e && e.dataset && e.dataset.in === 'aq' && AF[e.dataset.l]) { AF[e.dataset.l].q = e.value; alistRefresh(e.dataset.l); } if (e && e.id === 'pw1') { var m = $('#pm'); if (m) m.innerHTML = meter(e.value); } });
  document.addEventListener('keydown', function (ev) { var e = ev.target; if (e && /^pw[12]?$/.test(e.id || '') && ev.getModifierState) { var c = $('#capw'); if (c) { if (ev.getModifierState('CapsLock')) c.removeAttribute('hidden'); else c.setAttribute('hidden', ''); } } });
  var qT; document.addEventListener('input', function (ev) { var e = ev.target; if (e && e.dataset && e.dataset.in === 'q') { clearTimeout(qT); qT = setTimeout(function () { FILT.q = e.value; redraw(); }, 140); } });
  document.addEventListener('change', function (ev) {
    var e = ev.target, k = e && e.dataset && e.dataset.ch; if (!k) return;
    if (k === 'sort') { FILT.sort = e.value; redraw(); } else if (k === 'ckdl') reCart();
    else if (k === 'ostat') { setStatus('orders', e.dataset.id, e.value); toast('Saved'); }
    else if (k === 'bstat') { setStatus('bookings', e.dataset.id, e.value); toast('Saved'); }
    else if (k === 'pimg') { var files = Array.prototype.slice.call(e.files || []).slice(0, 6); Promise.all(files.map(function (f) { return resize(f, 900); })).then(function (urls) { var ta = $('#pf_i'); if (ta) ta.value = (ta.value ? ta.value + '\n' : '') + urls.join('\n'); toast(urls.length + ' added'); }, function () { toast('Could not read that picture'); }); }
    else if (k === 'bki') { var f2 = e.files && e.files[0]; if (!f2) return; var r = new FileReader(); r.onload = function () { try { var d = JSON.parse(r.result); if (d.db && Array.isArray(d.db.orders)) { DB = d.db; ['bookings', 'enquiries', 'subs'].forEach(function (x) { if (!Array.isArray(DB[x])) DB[x] = []; }); saveDB(); } if (d.own && d.own.patch) { OWN = d.own; ls.s('own', OWN); compute(); } toast('Backup restored'); renderAdmin(); } catch (x) { toast('That file is not a valid backup'); } }; r.readAsText(f2); }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Tab' && (SHEET || LB)) trapTab(ev); else if (ev.key === 'Escape') { if (LB) lbClose(); else closeSheet(); } else if (LB && ev.key === 'ArrowLeft') lbMove(-1); else if (LB && ev.key === 'ArrowRight') lbMove(1); else if (ev.key === 'Enter' && ev.target && ev.target.id === 'pw') doLogin(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('hashchange', route);
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { flush(); if (authed && TOKEN && !SHEET) cloudRefresh(); } });

  /* ---------- boot ---------- */
  var today = Core.dateKey(new Date()); if (!ls.g('v_' + today, false)) { ls.s('v_' + today, true); DB.visits = Core.bumpVisit(DB.visits, today); saveDB(); }
  route(); flush();
  if (window.fetch && /^https?:/.test(location.protocol) && !BASE.preview) {
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
    fetch('site-data.json', { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      clearTimeout(tm); if (!d || typeof d !== 'object' || d.key !== KEY || !(num(d.updatedAt) > num(BASE.updatedAt))) return;
      BASE = d; compute(); if (location.hash !== '#admin') render(); else if (authed) renderAdmin();
    }).catch(function () { clearTimeout(tm); });
  }
  window.__site = { Core: Core, get: function () { return { DB: DB, SITE: SITE, CART: CART }; } };
})();
