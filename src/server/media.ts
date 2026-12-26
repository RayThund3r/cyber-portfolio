// src/server/media.ts: the admin's picture library. Upload a picture once, then use it anywhere (a portfolio project, a banner) as /media/<id>.<ext>.
// Each picture sits under its own key so the index stays small; the public route only ever serves a picture that is in the index.
import 'server-only';
import crypto from 'crypto';
import { readJson, removeJson, update } from './store';

export interface MediaItem { id: string; name: string; mime: string; bytes: number; createdAt: string }
export const MEDIA_LIMITS = { item: 700 * 1024, items: 300, bytes: 80 * 1024 * 1024 };
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
export const mediaFile = (m: MediaItem) => `${m.id}.${EXT[m.mime]}`;
export const mediaUrl = (m: MediaItem) => `/media/${mediaFile(m)}`;
const INDEX = 'media-index';

/** Does the data really start like the picture type it claims? (a renamed file is refused) */
export function magicOk(mime: string, b: Buffer): boolean {
  if (mime === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (mime === 'image/png') return b.subarray(0, 4).toString('hex') === '89504e47';
  if (mime === 'image/gif') return b.subarray(0, 3).toString('latin1') === 'GIF';
  if (mime === 'image/webp') return b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP';
  return false;
}
/** A friendly, markup-free name (no extension, no control characters, 60 characters at most). */
export const cleanMediaName = (s: unknown) => String(s ?? '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\u0000-\u001f<>"'`\\/]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Picture';

const readIndex = async () => { const d = await readJson<{ items?: MediaItem[] }>(INDEX, { items: [] }); return Array.isArray(d.items) ? d.items : []; };

export async function listMedia() {
  const items = (await readIndex()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { items: items.map((m) => ({ ...m, url: mediaUrl(m) })), totalBytes: items.reduce((a, m) => a + m.bytes, 0), limits: { items: MEDIA_LIMITS.items, bytes: MEDIA_LIMITS.bytes, item: MEDIA_LIMITS.item } };
}

export async function addMedia(name: unknown, mime: unknown, base64: unknown): Promise<MediaItem | { error: string; status: number }> {
  if (typeof mime !== 'string' || !EXT[mime]) return { error: 'Only JPG, PNG, WebP or GIF pictures are allowed.', status: 400 };
  if (typeof base64 !== 'string' || base64.length > MEDIA_LIMITS.item * 1.4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return { error: 'That picture could not be read.', status: 400 };
  const buf = Buffer.from(base64, 'base64');
  if (buf.length > MEDIA_LIMITS.item) return { error: 'That picture is too large (700 KB at most after shrinking).', status: 413 };
  if (!magicOk(mime, buf)) return { error: 'That file is not a valid picture.', status: 400 };
  const id = crypto.randomBytes(8).toString('hex').slice(0, 10);
  const item: MediaItem = { id, name: cleanMediaName(name), mime, bytes: buf.length, createdAt: new Date().toISOString() };
  let full = false;
  await update<{ items: MediaItem[] }>(INDEX, { items: [] }, (d) => {
    if (!Array.isArray(d.items)) d.items = [];
    if (d.items.length >= MEDIA_LIMITS.items || d.items.reduce((a, m) => a + m.bytes, 0) + buf.length > MEDIA_LIMITS.bytes) { full = true; return; }
    d.items.push(item);
  });
  if (full) return { error: 'The library is full. Delete pictures you no longer use.', status: 409 };
  await update<{ data: string }>(`media-${id}`, { data: '' }, (d) => { d.data = base64; });
  return item;
}

export async function renameMedia(id: string, name: unknown) {
  if (!/^[a-f0-9]{10}$/.test(id)) return;
  await update<{ items: MediaItem[] }>(INDEX, { items: [] }, (d) => { const m = (d.items || []).find((x) => x.id === id); if (m) m.name = cleanMediaName(name); });
}

export async function deleteMedia(id: string) {
  if (!/^[a-f0-9]{10}$/.test(id)) return;
  await update<{ items: MediaItem[] }>(INDEX, { items: [] }, (d) => { d.items = (d.items || []).filter((x) => x.id !== id); });
  await removeJson(`media-${id}`);
}

/** For the public /media/<id>.<ext> route: only a picture that is in the index, and only with the extension it was saved as. */
export async function mediaBytes(file: string): Promise<{ mime: string; body: Buffer } | null> {
  const m = /^([a-f0-9]{10})\.(jpg|png|webp|gif)$/.exec(file);
  if (!m) return null;
  const item = (await readIndex()).find((x) => x.id === m[1]);
  if (!item || EXT[item.mime] !== m[2]) return null;
  const rec = await readJson<{ data: string }>(`media-${m[1]}`, { data: '' });
  return rec.data ? { mime: MIME[m[2]], body: Buffer.from(rec.data, 'base64') } : null;
}
