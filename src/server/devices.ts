// src/server/devices.ts — every device that has ever signed in to the admin panel (and every failed try), kept so the owner can see
// at a glance whether anything unfamiliar has been in. A device is grouped by browser + system + type, so the same laptop on a
// different network is one row with several places, not several rows.
import 'server-only';
import { readJson, update } from './store';
import { clientIp } from './util';

export interface DeviceRow {
  id: string; label: string; browser: string; os: string; kind: 'phone' | 'tablet' | 'computer' | 'unknown';
  firstAt: string; lastAt: string; signIns: number; failed: number; lastIp: string; places: string[]; ips: string[]; trusted: boolean;
}
const KEY = 'admin-devices'; const MAX = 60;

export function parseUa(ua: string): Pick<DeviceRow, 'browser' | 'os' | 'kind'> {
  const u = ua || '';
  const browser = /Edg\//.test(u) ? 'Edge' : /OPR\/|Opera/.test(u) ? 'Opera' : /Brave/.test(u) ? 'Brave' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox\//.test(u) ? 'Firefox' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : u ? 'Browser' : 'Unknown browser';
  const os = /Windows NT 1[01]/.test(u) ? 'Windows' : /Windows/.test(u) ? 'Windows' : /Android/.test(u) ? 'Android' : /iPhone|iPad|iOS/.test(u) ? 'iOS' : /Mac OS X|Macintosh/.test(u) ? 'macOS' : /CrOS/.test(u) ? 'ChromeOS' : /Linux/.test(u) ? 'Linux' : 'Unknown system';
  const kind = /iPad|Tablet/.test(u) || (/Android/.test(u) && !/Mobile/.test(u)) ? 'tablet' : /Mobile|iPhone|Android/.test(u) ? 'phone' : u ? 'computer' : 'unknown';
  return { browser, os, kind };
}
export const deviceId = (ua: string) => { const p = parseUa(ua); return `${p.browser}|${p.os}|${p.kind}`.toLowerCase().replace(/[^a-z0-9|]+/g, '-'); };
/** 41.210.143.77 -> 41.210.143.x ; IPv6 keeps the first 3 groups. Enough to recognise a network, not to identify a person. */
export const maskIp = (ip: string) => (ip.includes(':') ? ip.split(':').slice(0, 3).join(':') + ':x' : ip.split('.').slice(0, 3).join('.') + '.x');

export const listDevices = () => readJson<DeviceRow[]>(KEY, []);

export async function noteDevice(req: Request, ok: boolean): Promise<string> {
  const ua = (req.headers.get('user-agent') || '').slice(0, 300); const ip = clientIp(req);
  const h = req.headers; let city = h.get('x-vercel-ip-city') || ''; try { city = decodeURIComponent(city); } catch { /* raw */ }
  const place = [city.slice(0, 40), (h.get('x-vercel-ip-country') || '').slice(0, 2).toUpperCase()].filter(Boolean).join(', ');
  const id = deviceId(ua); const p = parseUa(ua); const now = new Date().toISOString();
  try {
    await update<DeviceRow[]>(KEY, [], (rows) => {
      let r = rows.find((x) => x.id === id);
      if (!r) { r = { id, label: `${p.browser} on ${p.os}`, ...p, firstAt: now, lastAt: now, signIns: 0, failed: 0, lastIp: '', places: [], ips: [], trusted: false }; rows.unshift(r); }
      r.lastAt = now; r.lastIp = maskIp(ip);
      if (ok) r.signIns++; else r.failed++;
      const mi = maskIp(ip); if (!r.ips.includes(mi)) { r.ips.unshift(mi); r.ips.length = Math.min(r.ips.length, 6); }
      if (place && !r.places.includes(place)) { r.places.unshift(place); r.places.length = Math.min(r.places.length, 6); }
      rows.sort((a, b) => b.lastAt.localeCompare(a.lastAt)); if (rows.length > MAX) rows.length = MAX;
    });
  } catch { /* never block a sign-in on bookkeeping */ }
  return id;
}
export async function forgetDevice(id: string) { await update<DeviceRow[]>(KEY, [], (rows) => { const i = rows.findIndex((r) => r.id === id); if (i >= 0) rows.splice(i, 1); }); }
export async function trustDevice(id: string, trusted: boolean) { await update<DeviceRow[]>(KEY, [], (rows) => { const r = rows.find((x) => x.id === id); if (r) r.trusted = trusted; }); }
