// src/lib/builder/sha256.ts — SHA-256 + the owner-passcode hash (isomorphic, no Node/crypto.subtle needed).
// MUST stay byte-for-byte compatible with engine/core.js (tests/builder.pro.test.mjs checks parity).
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function utf8(str: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { const d = str.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } }
    if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

export const sha256 = (msg: string): string => sha256Bytes(utf8(msg));
export function sha256Bytes(bytes: number[]): string {
  const b = bytes.slice(), l = b.length;
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  b.push(0x80);
  while (b.length % 64 !== 56) b.push(0);
  const hi = Math.floor((l * 8) / 4294967296), lo = (l * 8) >>> 0;
  b.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
  const rr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const w = new Array<number>(64);
  for (let i = 0; i < b.length; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = ((b[i + j * 4] << 24) | (b[i + j * 4 + 1] << 16) | (b[i + j * 4 + 2] << 8) | b[i + j * 4 + 3]) | 0;
    for (let j = 16; j < 64; j++) {
      const s0 = rr(w[j - 15], 7) ^ rr(w[j - 15], 18) ^ (w[j - 15] >>> 3), s1 = rr(w[j - 2], 17) ^ rr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
    }
    let [a, bb, c, d, e, f, g, hh] = h;
    for (let j = 0; j < 64; j++) {
      const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K[j] + w[j]) | 0;
      const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c), t2 = (S0 + mj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
  }
  return h.map((x) => ('00000000' + (x >>> 0).toString(16)).slice(-8)).join('');
}

/** Same formula as the in-site admin login (engine/core.js hashPass). */
export const hashPass = (siteKey: string, pass: string) => sha256(`${siteKey}:owner:${pass}`);

/** Cloud inbox owner token / verifier — must match engine/core.js and server/cloud.ts exactly. */
export const cloudToken = (siteKey: string, pass: string) => sha256(`${siteKey}:cloud:${pass}`);
export const cloudVerifier = (token: string) => sha256(`v:${token}`);

/** Passcode quality check — must give the same answers as engine/core.js passWeak (tests/builder.pro.test.mjs checks parity). '' = fine. */
export function passwordWeakness(p: string, avoid: string[] = []): string {
  if (p.length < 10) return 'Use at least 10 characters.';
  if (/^\d+$/.test(p)) return 'Add letters — a passcode made only of digits is easy to guess.';
  if (new Set(p).size < 5) return 'Too repetitive — mix in different characters.';
  const classes = (/[a-z]/.test(p) ? 1 : 0) + (/[A-Z]/.test(p) ? 1 : 0) + (/\d/.test(p) ? 1 : 0) + (/[^A-Za-z0-9]/.test(p) ? 1 : 0);
  if (classes < 2 && p.length < 16) return 'Mix letters with numbers or symbols (or make it 16+ characters).';
  const l = p.toLowerCase();
  for (const c of ['password', 'passw0rd', 'qwerty', 'asdfgh', '123456', 'letmein', 'welcome', 'iloveyou', 'admin', 'abc123', 'monkey', 'dragon', 'football', '000000', '111111']) if (l.includes(c)) return 'That contains a very common password pattern — choose something less guessable.';
  for (const w of avoid.join(' ').toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length >= 4)) if (l.includes(w)) return "Don't use your business name or phone number in the passcode.";
  return '';
}

/** Live strength for the passcode meter (n 0 = empty … 4) — same answers as engine/core.js passScore (tests compare them). A passcode passwordWeakness refuses is never above 1. */
export function passwordStrength(p: string, avoid: string[] = []): { n: 0 | 1 | 2 | 3 | 4; label: string; tip: string } {
  if (!p) return { n: 0, label: '', tip: '' };
  const weak = passwordWeakness(p, avoid); if (weak) return { n: 1, label: 'Weak', tip: weak };
  const classes = (/[a-z]/.test(p) ? 1 : 0) + (/[A-Z]/.test(p) ? 1 : 0) + (/\d/.test(p) ? 1 : 0) + (/[^A-Za-z0-9]/.test(p) ? 1 : 0), spaced = /[\s-]\S+[\s-]\S+[\s-]/.test(p);
  let n: 2 | 3 | 4 = 2; if (p.length >= 14 && (classes >= 2 || spaced)) n = 3; if (p.length >= 18 && (classes >= 3 || spaced)) n = 4;
  return { n, label: ['', 'Weak', 'Okay', 'Good', 'Strong'][n], tip: n >= 4 ? 'Write it down somewhere safe — it cannot be recovered.' : n === 3 ? 'A few more characters make it strong.' : 'Longer is stronger — try three or four unrelated words.' };
}

const WORDS = "acorn airport almond amber anchor apple arrow aspen atlas badge baker balloon bamboo barley basil beach beacon berry birch blaze bloom boat brass bread breeze brick bridge bronze brook butter button cabin cactus camel candle canoe canyon carpet cedar chalk cherry cherub cinder clover cobalt comet copper coral cotton crane cricket crown dagger daisy delta denim desert dolphin donkey dune eagle ebony elbow elm ember emerald engine fable fabric falcon feather fern fiddle field flame flint forest fox frost galaxy garden garlic ginger glade globe grain grape gravel grove guitar hammer harbor hazel heron hickory hollow honey hunter igloo insect iris island ivory jacket jade jasmine jungle juniper kernel kettle kite kitten ladder lagoon lantern lemon lemonade lilac linen lizard lotus magnet mango maple marble meadow melon mint mirror mocha moss muffin napkin nectar noble north nutmeg oasis olive onyx orange orbit orchid otter oxide oyster paddle panda parrot pearl pebble pepper pillow pine pistol planet plum pocket pond poppy prairie pumpkin quartz quill quiver rabbit radish rain raven reef ribbon ridge river robin rocket rooster saddle saffron sage sailor salmon sand scarf shell silk silver sky slate sleeve sparrow spice spider sponge spruce star stone storm sugar summit sunset swan tango teapot thistle thunder tiger timber tomato topaz trumpet tulip tundra tunnel turtle umber unicorn valley vapor velvet vessel violet waffle walnut wave whistle willow window winter wolf wombat xylophone yarrow yogurt youth zebra zephyr zipper".split(' ');
/** A random, memorable passcode: five unrelated words and a two-digit number (about 46 bits, then PBKDF2-stretched). Uses the browser's secure random source; returns '' if there is none (never falls back to Math.random). */
export function suggestPasscode(): string {
  const c: Crypto | undefined = typeof globalThis !== 'undefined' ? (globalThis as { crypto?: Crypto }).crypto : undefined;
  if (!c || typeof c.getRandomValues !== 'function') return '';
  const below = (n: number) => { const lim = Math.floor(0x100000000 / n) * n; const b = new Uint32Array(1); do c.getRandomValues(b); while (b[0] >= lim); return b[0] % n; };   // rejection sampling: no modulo bias
  const out: string[] = []; for (let i = 0; i < 5; i++) out.push(WORDS[below(WORDS.length)]);
  return out.join('-') + '-' + String(10 + below(90));
}

/* ───────── PBKDF2-HMAC-SHA256 — deliberately slow; byte-for-byte the same as engine/core.js (tests compare both with Node's crypto.pbkdf2Sync) ───────── */
const K32 = new Int32Array(K.map((x) => x | 0));
const IV32 = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
function compress(h: Int32Array, w: Int32Array) {
  let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
  for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3), s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
  for (let i = 0; i < 64; i++) {
    const t1 = (hh + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K32[i] + w[i]) | 0;
    const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
}
const hexBytes = (hex: string) => { const o: number[] = []; for (let i = 0; i < hex.length; i += 2) o.push(parseInt(hex.slice(i, i + 2), 16)); return o; };
const stateHex = (st: Int32Array) => Array.from(st, (x) => ('00000000' + (x >>> 0).toString(16)).slice(-8)).join('');
export function pbkdf2(pass: string, salt: string, iterations: number): string {
  let key = utf8(pass);
  if (key.length > 64) key = hexBytes(sha256Bytes(key));
  const w = new Int32Array(64), is = new Int32Array(8), os = new Int32Array(8), ip = new Int32Array(8), op = new Int32Array(8), U = new Int32Array(8), T = new Int32Array(8);
  const pad = (x: number, dst: Int32Array) => { w.fill(0); for (let i = 0; i < 64; i++) { const kb = i < key.length ? key[i] : 0; w[i >> 2] |= ((kb ^ x) & 255) << (24 - (i & 3) * 8); } dst.set(IV32); compress(dst, w); };
  pad(0x36, ip); pad(0x5c, op);
  const msg = utf8(salt).concat([0, 0, 0, 1]); const total = (64 + msg.length) * 8; msg.push(0x80); while (msg.length % 64 !== 56) msg.push(0);
  msg.push(0, 0, 0, 0, (total >>> 24) & 255, (total >>> 16) & 255, (total >>> 8) & 255, total & 255); is.set(ip);
  for (let off = 0; off < msg.length; off += 64) { for (let i = 0; i < 16; i++) w[i] = (msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) | (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3]; compress(is, w); }
  const tail = () => { w[8] = 0x80000000 | 0; for (let i = 9; i < 15; i++) w[i] = 0; w[15] = 768; };
  for (let i = 0; i < 8; i++) w[i] = is[i]; tail(); os.set(op); compress(os, w);
  for (let i = 0; i < 8; i++) { U[i] = os[i]; T[i] = os[i]; }
  for (let n = 1; n < iterations; n++) {
    for (let i = 0; i < 8; i++) w[i] = U[i]; tail(); is.set(ip); compress(is, w);
    for (let i = 0; i < 8; i++) w[i] = is[i]; tail(); os.set(op); compress(os, w);
    for (let i = 0; i < 8; i++) { U[i] = os[i]; T[i] ^= os[i]; }
  }
  return stateHex(T);
}
/** Iterations written into every new site (the site records its own value, so this can be raised later without breaking old sites). */
export const PBKDF2_N = 200000;
export const stretch = (siteKey: string, pass: string, n: number = PBKDF2_N) => pbkdf2(pass, 'sitepass:' + siteKey, n);
export const loginHash = (k: string) => sha256('login:' + k);
export const cloudTokenFrom = (k: string) => sha256('cloud:' + k);
