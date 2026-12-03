// src/lib/studioFiles.ts — "My designs": every studio design is kept in this browser (IndexedDB), photos included,
// so a person can keep as many as they like, reopen, rename, copy or delete them. Nothing is uploaded anywhere.
import type { Doc } from './designStudio/model';

export interface FileMeta { id: string; title: string; w: number; h: number; formatId: string; at: number; thumb: string }
export interface FileRec { id: string; doc: Doc; imgs: Record<string, string> }

const DB = 'sys_studio', META = 'meta', FILES = 'files';
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no storage'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(META, { keyPath: 'id' }); r.result.createObjectStore(FILES, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}
const done = <T,>(rq: IDBRequest<T>) => new Promise<T>((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
const tx = async (stores: string[], mode: IDBTransactionMode) => (await db()).transaction(stores, mode);

export const newFileId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function listFiles(): Promise<FileMeta[]> {
  try { const t = await tx([META], 'readonly'); const all = await done(t.objectStore(META).getAll() as IDBRequest<FileMeta[]>); return all.sort((a, b) => b.at - a.at); } catch { return []; }
}
export async function saveFile(meta: FileMeta, rec: FileRec): Promise<boolean> {
  try { const t = await tx([META, FILES], 'readwrite'); t.objectStore(META).put(meta); t.objectStore(FILES).put(rec); await new Promise<void>((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); return true; } catch { return false; }
}
export async function loadFile(id: string): Promise<FileRec | null> {
  try { const t = await tx([FILES], 'readonly'); return (await done(t.objectStore(FILES).get(id) as IDBRequest<FileRec | undefined>)) ?? null; } catch { return null; }
}
export async function deleteFile(id: string): Promise<void> {
  try { const t = await tx([META, FILES], 'readwrite'); t.objectStore(META).delete(id); t.objectStore(FILES).delete(id); await new Promise<void>((res) => { t.oncomplete = () => res(); t.onerror = () => res(); }); } catch { /* ignore */ }
}
export async function renameFile(id: string, title: string): Promise<void> {
  const rec = await loadFile(id); const metas = await listFiles(); const m = metas.find((x) => x.id === id); if (!rec || !m) return;
  const t = title.trim().slice(0, 60) || 'Untitled'; await saveFile({ ...m, title: t }, { ...rec, doc: { ...rec.doc, title: t } });
}
export async function duplicateFile(id: string): Promise<string | null> {
  const rec = await loadFile(id); const m = (await listFiles()).find((x) => x.id === id); if (!rec || !m) return null;
  const nid = newFileId(); const title = `${m.title} copy`.slice(0, 60);
  return (await saveFile({ ...m, id: nid, title, at: Date.now() }, { id: nid, doc: { ...rec.doc, title }, imgs: rec.imgs })) ? nid : null;
}
/** Anything the person imports is checked before it is kept. */
export function parseProject(text: string): Doc | null {
  try {
    const j = JSON.parse(text); if (!j || !Array.isArray(j.layers) || !(j.w >= 100 && j.w <= 4000) || !(j.h >= 100 && j.h <= 4000)) return null;
    return { ...j, layers: j.layers.slice(0, 300).filter((l: unknown) => l && typeof l === 'object'), title: String(j.title || 'Imported design').slice(0, 60) } as Doc;
  } catch { return null; }
}
export async function totalUsed(): Promise<number> { try { const e = await navigator.storage?.estimate?.(); return e?.usage ?? 0; } catch { return 0; } }

/** The one design older versions kept, moved into the new list the first time. */
export async function migrateLegacy(): Promise<void> {
  try {
    if (localStorage.getItem('studio_migrated') === '1') return;
    const j = JSON.parse(localStorage.getItem('studio_v1') || 'null'); localStorage.setItem('studio_migrated', '1');
    if (j && Array.isArray(j.layers) && j.w > 0) { const id = newFileId(); await saveFile({ id, title: j.title || 'My last design', w: j.w, h: j.h, formatId: j.formatId || 'post', at: Date.now(), thumb: '' }, { id, doc: j as Doc, imgs: {} }); }
  } catch { /* ignore */ }
}
