/* Site engine — CORE (pure logic, no DOM). Conservative ES2017 so old Android browsers work.
   Everything here is unit-tested in Node (tests/engine.core.test.mjs). */
var Core = (function () {
  'use strict';

  /* ---------- SHA-256 (pure JS: crypto.subtle does not exist on plain-http hosting) ---------- */
  var K256 = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function utf8(str) {
    var out = [], i, c;
    str = String(str);
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { var d = str.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } }
      if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd; // lone surrogate → U+FFFD, exactly like TextEncoder / Node
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function sha256(str) { return sha256b(utf8(str)); }
  function sha256b(bytes) {
    var b = bytes.slice(), l = b.length, h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], i, j, w = new Array(64);
    b.push(0x80);
    while (b.length % 64 !== 56) b.push(0);
    var hi = Math.floor((l * 8) / 4294967296), lo = (l * 8) >>> 0;
    b.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (i = 0; i < b.length; i += 64) {
      for (j = 0; j < 16; j++) w[j] = ((b[i + j * 4] << 24) | (b[i + j * 4 + 1] << 16) | (b[i + j * 4 + 2] << 8) | b[i + j * 4 + 3]) | 0;
      for (j = 16; j < 64; j++) {
        var s0 = rr(w[j - 15], 7) ^ rr(w[j - 15], 18) ^ (w[j - 15] >>> 3), s1 = rr(w[j - 2], 17) ^ rr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      var a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (j = 0; j < 64; j++) {
        var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K256[j] + w[j]) | 0;
        var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c), t2 = (S0 + mj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var hex = '';
    for (i = 0; i < 8; i++) hex += ('00000000' + (h[i] >>> 0).toString(16)).slice(-8);
    return hex;
  }
  /* ---------- PBKDF2-HMAC-SHA256: deliberately SLOW (makes guessing a passcode from the public login hash very expensive) ----------
     Optimised (typed arrays, precomputed HMAC midstates: 2 compressions per iteration) and checked bit-for-bit against Node's crypto.pbkdf2Sync. */
  var K32 = new Int32Array(K256.map(function (x) { return x | 0; })), IV32 = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  function compress(h, w) {
    var i, s0, s1, t1, t2, x, y, a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (i = 16; i < 64; i++) { x = w[i - 15]; y = w[i - 2]; s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3); s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    for (i = 0; i < 64; i++) {
      t1 = (hh + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K32[i] + w[i]) | 0;
      t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
  }
  function hexBytes(hex) { var o = []; for (var i = 0; i < hex.length; i += 2) o.push(parseInt(hex.substr(i, 2), 16)); return o; }
  function stateHex(st) { var o = '', i; for (i = 0; i < 8; i++) o += ('00000000' + (st[i] >>> 0).toString(16)).slice(-8); return o; }
  /** PBKDF2-HMAC-SHA256, one 32-byte block; returns 64 hex chars. password/salt are strings (UTF-8). Same as crypto.pbkdf2Sync(pass, salt, iterations, 32, 'sha256'). */
  function pbkdf2(pass, salt, iterations) {
    var key = utf8(pass), i, w = new Int32Array(64), is = new Int32Array(8), os = new Int32Array(8), ip = new Int32Array(8), op = new Int32Array(8), U = new Int32Array(8), T = new Int32Array(8);
    if (key.length > 64) key = hexBytes(sha256b(key));
    for (i = 0; i < 64; i++) { var kb = i < key.length ? key[i] : 0, sh = 24 - (i & 3) * 8; w[i >> 2] = (i & 3) ? w[i >> 2] | (((kb ^ 0x36) & 255) << sh) : ((kb ^ 0x36) & 255) << sh; }
    ip.set(IV32); compress(ip, w);
    for (i = 0; i < 64; i++) { var kc = i < key.length ? key[i] : 0, sc = 24 - (i & 3) * 8; w[i >> 2] = (i & 3) ? w[i >> 2] | (((kc ^ 0x5c) & 255) << sc) : ((kc ^ 0x5c) & 255) << sc; }
    op.set(IV32); compress(op, w);
    // U1 = HMAC(pass, salt || 00000001): inner hash continues from the ipad midstate over a message of arbitrary length
    var msg = utf8(salt).concat([0, 0, 0, 1]), total = (64 + msg.length) * 8; msg.push(0x80); while (msg.length % 64 !== 56) msg.push(0);
    msg.push(0, 0, 0, 0, (total >>> 24) & 255, (total >>> 16) & 255, (total >>> 8) & 255, total & 255); is.set(ip);
    for (var off = 0; off < msg.length; off += 64) { for (i = 0; i < 16; i++) w[i] = (msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) | (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3]; compress(is, w); }
    for (i = 0; i < 8; i++) w[i] = is[i]; w[8] = 0x80000000 | 0; for (i = 9; i < 15; i++) w[i] = 0; w[15] = 768; os.set(op); compress(os, w);
    for (i = 0; i < 8; i++) { U[i] = os[i]; T[i] = os[i]; }
    for (var n = 1; n < iterations; n++) {
      for (i = 0; i < 8; i++) w[i] = U[i]; w[8] = 0x80000000 | 0; for (i = 9; i < 15; i++) w[i] = 0; w[15] = 768; is.set(ip); compress(is, w);
      for (i = 0; i < 8; i++) w[i] = is[i]; w[8] = 0x80000000 | 0; for (i = 9; i < 15; i++) w[i] = 0; w[15] = 768; os.set(op); compress(os, w);
      for (i = 0; i < 8; i++) { U[i] = os[i]; T[i] ^= os[i]; }
    }
    return stateHex(T);
  }
  var PBKDF2_N = 200000;   // iterations written into every new site; the site records its own value (adm.n), so it can be raised later without breaking old sites
  /** Owner passcode → master key. Salted per site. Everything else (public login hash, cloud token) is derived from this ONE slow computation. */
  function stretch(siteKey, pass, n) { return pbkdf2(String(pass), 'sitepass:' + siteKey, n || PBKDF2_N); }
  /** The public login verifier (goes into site-data.json) and the cloud token — derived with different tags so neither reveals the other. */
  function loginHash(k) { return sha256('login:' + k); }
  function cloudTokenFrom(k) { return sha256('cloud:' + k); }

  /** Passcode hash. Same formula is used by the builder (to store only a hash) and by the in-site admin (to check). */
  function hashPass(siteKey, pass) { return sha256(siteKey + ':owner:' + pass); }
  /** Cloud inbox: the owner's proof of identity. token = sha256(siteKey:cloud:passcode) lives in browser memory only;
      the server stores verifier = sha256("v:" + token) — a hash of a hash. (Different salt from hashPass, so the public login hash can't be replayed.) */
  function cloudToken(siteKey, pass) { return sha256(siteKey + ':cloud:' + pass); }
  function cloudVerifier(token) { return sha256('v:' + token); }
  /* ---------- helpers that replace ES2015+ functions older phones lack (Android 4.4 / iOS 8 era WebViews): native when present, a small fallback otherwise ---------- */
  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s != null) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; } return t; }
  function closest(el, sel) {
    if (el && typeof el.closest === 'function') return el.closest(sel);
    var m = function (n) { var f = n.matches || n.webkitMatchesSelector || n.msMatchesSelector || n.mozMatchesSelector; return f ? f.call(n, sel) : false; };
    while (el && el.nodeType === 1) { if (m(el)) return el; el = el.parentNode; } return null;
  }
  function raf(fn) { return typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16); }

  /** Live strength for the passcode meter: n 0 (empty) … 4, a short label and ONE plain tip. Never more lenient than passWeak (a refused passcode is at most n=1). */
  function passScore(p, avoid) {
    p = String(p == null ? '' : p); if (!p) return { n: 0, label: '', tip: '' };
    var weak = passWeak(p, avoid); if (weak) return { n: 1, label: 'Weak', tip: weak };
    var classes = (/[a-z]/.test(p) ? 1 : 0) + (/[A-Z]/.test(p) ? 1 : 0) + (/\d/.test(p) ? 1 : 0) + (/[^A-Za-z0-9]/.test(p) ? 1 : 0), spaced = /[\s-]\S+[\s-]\S+[\s-]/.test(p);
    var n = 2; if (p.length >= 14 && (classes >= 2 || spaced)) n = 3; if (p.length >= 18 && (classes >= 3 || spaced)) n = 4;
    return { n: n, label: ['', 'Weak', 'Okay', 'Good', 'Strong'][n], tip: n >= 4 ? 'Write it down somewhere safe — it cannot be recovered.' : n === 3 ? 'A few more characters make it strong.' : 'Longer is stronger — try three or four unrelated words.' };
  }
  /** Passcode quality check. Returns '' when fine, otherwise a plain-language reason. `avoid` = words that must not appear (business name, phone…). */
  function passWeak(p, avoid) {
    p = String(p == null ? '' : p);
    if (p.length < 10) return 'Use at least 10 characters.';
    if (/^\d+$/.test(p)) return 'Add letters — a passcode made only of digits is easy to guess.';
    var distinct = {}, i; for (i = 0; i < p.length; i++) distinct[p.charAt(i)] = 1;
    if (Object.keys(distinct).length < 5) return 'Too repetitive — mix in different characters.';
    var classes = (/[a-z]/.test(p) ? 1 : 0) + (/[A-Z]/.test(p) ? 1 : 0) + (/\d/.test(p) ? 1 : 0) + (/[^A-Za-z0-9]/.test(p) ? 1 : 0);
    if (classes < 2 && p.length < 16) return 'Mix letters with numbers or symbols (or make it 16+ characters).';
    var l = p.toLowerCase(), common = ['password', 'passw0rd', 'qwerty', 'asdfgh', '123456', 'letmein', 'welcome', 'iloveyou', 'admin', 'abc123', 'monkey', 'dragon', 'football', '000000', '111111'];
    for (i = 0; i < common.length; i++) if (l.indexOf(common[i]) >= 0) return 'That contains a very common password pattern — choose something less guessable.';
    var words = (Array.isArray(avoid) ? avoid : []).join(' ').toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4; });
    for (i = 0; i < words.length; i++) if (l.indexOf(words[i]) >= 0) return "Don't use your business name or phone number in the passcode.";
    return '';
  }
  function safeEq(a, b) { a = String(a); b = String(b); var r = a.length ^ b.length, i; for (i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return r === 0; }

  /* ---------- text / numbers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function money(n, cur) { n = Math.round(num(n)); var neg = n < 0; n = Math.abs(n); return (neg ? '−' : '') + (cur || 'UGX') + ' ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'site'; }

  /** Allow only safe URLs. images=true additionally allows small inline pictures. */
  function url(u, images) {
    u = typeof u === 'string' ? u.trim() : '';   // (String(x) would THROW on an object like {"toString":1})
    if (!u) return '';
    // Refuse outright: backslashes (browsers read them as "/": "/\evil.com" is really "//evil.com"), control characters, and invisible / bidirectional
    // characters (a link that LOOKS like another one). Then let the platform's own URL parser — the algorithm browsers use — have the last word.
    if (/[\\\u0000-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/.test(u)) return '';
    if (u.slice(0, 2) === '//') return ''; // protocol-relative URLs would leave the site
  var HAS_URL = (function () { try { return new URL('/x', 'https://base.invalid/').origin === 'https://base.invalid'; } catch (e) { return false; } })();
    /* the URL parser is the last word where the browser has one; where it doesn't (old WebViews) the strict patterns above/below are what protect */
    var parsed = function (x) { if (!HAS_URL) return { origin: 'https://base.invalid', protocol: /^http:/i.test(x) ? 'http:' : 'https:' }; try { return new URL(x, 'https://base.invalid/'); } catch (e) { return null; } }, r;
    if (/^(#|\/(?!\/)|\.\/|[a-z0-9_\-./]+$)/i.test(u) && !/^[a-z][a-z0-9+.\-]*:/i.test(u)) { r = parsed(u); return r && r.origin === 'https://base.invalid' && !/[\s"'<>`]/.test(u) ? u : ''; }
    if (/^https?:\/\/[^\s"'<>`]+$/i.test(u)) { r = parsed(u); return r && (r.protocol === 'http:' || r.protocol === 'https:') ? u : ''; }
    if (/^(mailto|tel):[^\s"'<>`]+$/i.test(u)) return u;
    if (images && /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(u) && u.length < 1500000) return u;
    return '';
  }

  /* ---------- phone / WhatsApp ---------- */
  function normPhone(p, cc) {
    p = String(p || '').replace(/[^\d]/g, ''); cc = cc || '256';
    if (!p) return '';
    if (p.indexOf('00') === 0) p = p.slice(2);
    else if (p.charAt(0) === '0') p = cc + p.slice(1);
    return p;
  }
  function phoneOk(p) { var d = normPhone(p); return d.length >= 9 && d.length <= 15; }
  function waUrl(num, msg) { return 'https://wa.me/' + normPhone(num) + '?text=' + encodeURIComponent(String(msg || '').slice(0, 1800)); }

  /* ---------- promo codes: "WELCOME10=10%" or "SAVE5000=5000" (one per line) ---------- */
  function parsePromos(text) {
    var out = {};
    String(text || '').split(/\r?\n/).forEach(function (l) {
      var i = l.lastIndexOf('='); if (i < 1) return;
      var code = l.slice(0, i).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, ''), v = l.slice(i + 1).trim();
      if (!code) return;
      var m = /^(\d+(?:\.\d+)?)\s*(%?)$/.exec(v); if (!m) return;
      var n = parseFloat(m[1]); if (!(n > 0)) return;
      out[code] = m[2] ? { t: 'pct', v: Math.min(100, n) } : { t: 'amt', v: n };
    });
    return out;
  }
  function applyPromo(code, promos, subtotal) {
    code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    var p = promos && Object.prototype.hasOwnProperty.call(promos, code) ? promos[code] : null;
    if (!p || !(subtotal > 0)) return { code: '', discount: 0 };
    var d = p.t === 'pct' ? Math.round((subtotal * p.v) / 100) : Math.round(p.v);
    return { code: code, discount: clamp(d, 0, subtotal) };
  }

  /** "Weddings=500000" lines → { Weddings: 500000 } */
  function parseKV(text) {
    var out = {};
    String(text || '').split(/\r?\n/).forEach(function (l) {
      var i = l.lastIndexOf('='); if (i < 1) return;
      var k = l.slice(0, i).trim(), v = parseInt(l.slice(i + 1).replace(/[^\d]/g, ''), 10);
      if (k && !BADK[k] && v >= 0) out[k] = v;
    });
    return out;
  }
  var BADK = { __proto__: 1, constructor: 1, prototype: 1 };

  /* ---------- cart ---------- */
  function stockOf(p) { var s = Number(p && p.stock); return isFinite(s) && s >= 0 ? s : 9999; }
  function cartRows(cart, products) {
    var map = {}, rows = [];
    (Array.isArray(products) ? products : []).forEach(function (p) { if (p && typeof p === 'object') map[p.id] = p; });
    (Array.isArray(cart) ? cart : []).forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var p = map[c && c.id]; if (!p) return;
      var st = stockOf(p); if (st <= 0) return;
      var q = clamp(Math.floor(num(c.q, 1)), 1, Math.min(st, 99));
      for (var i = 0; i < rows.length; i++) if (rows[i].p.id === p.id) { rows[i].q = clamp(rows[i].q + q, 1, Math.min(st, 99)); return; }
      rows.push({ p: p, q: q });
    });
    return rows;
  }
  function cartTotals(rows, discount, fee) {
    var sub = 0; rows = Array.isArray(rows) ? rows : []; rows.forEach(function (r) { sub += Math.max(0, num(r.p.price)) * r.q; });
    discount = clamp(Math.round(num(discount)), 0, sub); fee = Math.max(0, Math.round(num(fee)));
    return { sub: sub, disc: discount, fee: fee, total: Math.max(0, sub - discount + fee) };
  }
  function cartAdd(cart, id, q) {
    cart = Array.isArray(cart) ? cart.filter(function (c) { return c && typeof c === 'object'; }) : []; q = Math.floor(num(q, 1));
    for (var i = 0; i < cart.length; i++) if (cart[i].id === id) { cart[i] = { id: id, q: cart[i].q + q }; return cart; }
    cart.push({ id: id, q: q }); return cart;
  }

  /* ---------- product list: search / category / sort / favourites ---------- */
  function filterProducts(list, o) {
    o = o || {}; var q = String(o.q || '').toLowerCase().trim(), out = (Array.isArray(list) ? list : []).filter(function (p) {
      if (!p || typeof p !== 'object') return false;
      if (o.cat && o.cat !== 'All' && p.category !== o.cat) return false;
      if (Array.isArray(o.favs) && o.favs.indexOf(p.id) < 0) return false;
      return !q || (String(p.name) + ' ' + String(p.category) + ' ' + String(p.description)).toLowerCase().indexOf(q) >= 0;
    });
    if (o.sort === 'low') out = out.slice().sort(function (a, b) { return num(a.price) - num(b.price); });
    else if (o.sort === 'high') out = out.slice().sort(function (a, b) { return num(b.price) - num(a.price); });
    else if (o.sort === 'name') out = out.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    return out;
  }
  function categories(list) { var seen = {}, out = ['All']; (Array.isArray(list) ? list : []).forEach(function (p) { if (!p || typeof p !== 'object') return; var c = String(p.category || '').trim(); if (c && !seen[c]) { seen[c] = 1; out.push(c); } }); return out; }

  /* ---------- booking: slots + days ---------- */
  function parseSlots(text) {
    var seen = {}, out = [];
    String(text || '').split(/[,\n;]+/).forEach(function (t) {
      var m = /^\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*$/i.exec(t); if (!m) return;
      var h = parseInt(m[1], 10), mi = m[2] ? parseInt(m[2], 10) : 0, ap = m[3] && m[3].toLowerCase();
      if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
      if (h > 23 || mi > 59) return;
      var k = ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2); if (!seen[k]) { seen[k] = 1; out.push(k); }
    });
    return out.sort();
  }
  function dateKey(d) { d = d instanceof Date && !isNaN(d.getTime()) ? d : new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /** Open days within `ahead` calendar days from `from`, skipping closed weekdays (0=Sun…6=Sat). */
  function nextDays(from, ahead, closed) {
    var out = [], i, d; from = from instanceof Date && !isNaN(from.getTime()) ? from : new Date(); closed = Array.isArray(closed) ? closed : []; ahead = clamp(Math.floor(num(ahead, 14)), 1, 120);
    for (i = 0; i < ahead; i++) { d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i); if (closed.indexOf(d.getDay()) < 0) out.push({ key: dateKey(d), date: d }); }
    return out;
  }
  function slotPast(key, time, now) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key), t = /^(\d{2}):(\d{2})$/.exec(time); if (!p || !t) return true;
    return new Date(+p[1], +p[2] - 1, +p[3], +t[1], +t[2]).getTime() <= now.getTime();
  }

  /* ---------- ids / refs ---------- */
  var A36 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function ref(prefix, now, rnd, used) {
    rnd = rnd || Math.random; used = used || {}; var r, n = 0;
    do { r = prefix + '-' + (Math.floor(now / 1000) % 1679616).toString(36).toUpperCase() + A36.charAt(Math.floor(rnd() * 32)) + A36.charAt(Math.floor(rnd() * 32)); n++; } while (used[r] && n < 50);
    return r;
  }

  /* ---------- CSV (with spreadsheet formula-injection guard) ---------- */
  function csv(rows, cols) {
    function cell(v) { v = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    rows = Array.isArray(rows) ? rows : []; cols = Array.isArray(cols) ? cols : [];
    var out = [cols.map(function (c) { return cell(c.h); }).join(',')];
    rows.forEach(function (r) { out.push(cols.map(function (c) { return cell(typeof c.v === 'function' ? c.v(r) : (r == null ? '' : r[c.v])); }).join(',')); });
    return out.join('\r\n');
  }

  /* ---------- data merge (published site-data.json  ←  owner's local edits) ---------- */
  var BAD = { __proto__: 1, constructor: 1, prototype: 1 };
  function merge(base, patch) {
    if (patch == null || typeof patch !== 'object' || Array.isArray(patch)) return patch === undefined ? base : patch;
    var out = {}, k;
    if (base && typeof base === 'object' && !Array.isArray(base)) for (k in base) if (!BAD[k] && Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
    for (k in patch) if (!BAD[k] && Object.prototype.hasOwnProperty.call(patch, k)) out[k] = (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k]) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) ? merge(out[k], patch[k]) : patch[k];
    return out;
  }

  /* ---------- analytics (last 60 days, per device) ---------- */
  function bumpVisit(v, key) {
    v = v && typeof v === 'object' ? v : {}; v[key] = (v[key] || 0) + 1;
    var ks = Object.keys(v).sort(); while (ks.length > 60) delete v[ks.shift()];
    return v;
  }

  return { sha256: sha256, assign: assign, closest: closest, raf: raf, hashPass: hashPass, pbkdf2: pbkdf2, stretch: stretch, loginHash: loginHash, cloudTokenFrom: cloudTokenFrom, PBKDF2_N: PBKDF2_N, passWeak: passWeak, passScore: passScore, cloudToken: cloudToken, cloudVerifier: cloudVerifier, safeEq: safeEq, esc: esc, num: num, clamp: clamp, money: money, slug: slug, url: url, normPhone: normPhone, phoneOk: phoneOk, waUrl: waUrl,
    parsePromos: parsePromos, parseKV: parseKV, applyPromo: applyPromo, cartRows: cartRows, cartTotals: cartTotals, cartAdd: cartAdd, stockOf: stockOf, filterProducts: filterProducts, categories: categories,
    parseSlots: parseSlots, dateKey: dateKey, nextDays: nextDays, slotPast: slotPast, ref: ref, csv: csv, merge: merge, bumpVisit: bumpVisit };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Core;
