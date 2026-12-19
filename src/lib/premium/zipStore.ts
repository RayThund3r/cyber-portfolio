// src/lib/premium/zipStore.ts: a tiny "store only" (no compression) zip writer that runs in the browser, used for the studio's social pack.
// Pictures are already compressed, so storing them costs nothing. Path tricks in names ("../x", leading slashes, backslashes) are neutralised.

let TABLE: Uint32Array | null = null;
export function crc32(d: Uint8Array): number {
  if (!TABLE) { TABLE = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TABLE[n] = c >>> 0; } }
  let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = TABLE[(c ^ d[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A safe file name: letters, digits, dot, dash, underscore. Never empty, never starts with a dot-dot. */
export function zipName(s: unknown): string {
  const t = String(s ?? '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[^A-Za-z0-9._ -]+/g, ' ').trim().replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^[.-]+/, '').slice(0, 60);
  return t || 'file';
}
const safePath = (p: string) => p.split(/[\\/]+/).filter((x) => x && x !== '.' && x !== '..').map(zipName).join('/') || 'file';

export function makeZipStore(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  if (files.length > 255) throw new Error('Too many files for one zip.');
  const enc = new TextEncoder(); const now = new Date();
  const dosT = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosD = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const seen = new Set<string>(); const local: Uint8Array[] = []; const central: Uint8Array[] = []; let off = 0;
  for (const f of files) {
    let name = safePath(f.name); if (seen.has(name)) { const dot = name.lastIndexOf('.'); let i = 2; const mk = (k: number) => (dot > 0 ? name.slice(0, dot) + '-' + k + name.slice(dot) : name + '-' + k); while (seen.has(mk(i))) i++; name = mk(i); } seen.add(name);
    const nb = enc.encode(name), crc = crc32(f.data), size = f.data.length;
    const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, dosT, true); lh.setUint16(12, dosD, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dosT, true); ch.setUint16(14, dosD, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, off, true);
    local.push(new Uint8Array(lh.buffer), nb, f.data); central.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + size;
  }
  const cdSize = central.reduce((a, u) => a + u.length, 0);
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, seen.size, true); end.setUint16(10, seen.size, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  const parts = [...local, ...central, new Uint8Array(end.buffer)]; const out = new Uint8Array(parts.reduce((a, u) => a + u.length, 0)); let p = 0; for (const u of parts) { out.set(u, p); p += u.length; }
  return out;
}
