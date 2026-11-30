// src/server/imageClean.ts — removes hidden metadata from stored pictures. Phone photos carry the GPS position where they were
// taken, the phone model and sometimes the owner's name. Pixels are not touched. On any doubt the original bytes are returned.
import 'server-only';

function stripJpeg(b: Buffer): Buffer {
  if (b[0] !== 0xff || b[1] !== 0xd8) return b;
  const parts: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  while (i + 3 < b.length) {
    if (b[i] !== 0xff) return b;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xda || m === 0xd9) { parts.push(b.subarray(i)); return Buffer.concat(parts); }   // image data starts: keep the rest
    if (m >= 0xd0 && m <= 0xd7) { parts.push(b.subarray(i, i + 2)); i += 2; continue; }
    const len = b.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > b.length) return b;
    if (!(m === 0xe1 || m === 0xed || m === 0xfe)) parts.push(b.subarray(i, i + 2 + len)); // drop EXIF/XMP (E1), Photoshop (ED), comments (FE)
    i += 2 + len;
  }
  return b;
}

const PNG_DROP = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
function stripPng(b: Buffer): Buffer {
  if (b.length < 12 || b.readUInt32BE(0) !== 0x89504e47) return b;
  const parts: Buffer[] = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const len = b.readUInt32BE(i), type = b.subarray(i + 4, i + 8).toString('latin1'), end = i + 12 + len;
    if (end > b.length) return b;
    if (!PNG_DROP.has(type)) parts.push(b.subarray(i, end));
    i = end;
    if (type === 'IEND') return Buffer.concat(parts);
  }
  return b;
}

export function stripImageMeta(type: string, b64: string): string {
  try {
    const buf = Buffer.from(b64, 'base64');
    const out = type === 'image/jpeg' ? stripJpeg(buf) : type === 'image/png' ? stripPng(buf) : buf;
    return out === buf ? b64 : out.toString('base64');
  } catch { return b64; }
}
