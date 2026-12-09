// src/lib/games/starfield.ts — pure logic for Star Strike: rocks fly at you in 3D and you shoot them by aiming at their position on screen.
import { Rng } from './rng';

export const W = 320, H = 420, F = 260;
export interface Rock { x: number; y: number; z: number; r: number; hp: number; spin: number; gold?: boolean }
export interface Boom { x: number; y: number; r: number; ttl: number; gold: boolean }
export interface StarState { rocks: Rock[]; score: number; hull: number; over: boolean; kills: number; cool: number; spawnT: number; t: number; flash: Array<{ x: number; y: number; ttl: number }>; booms: Boom[]; combo: number; lastKill: number }
export type StarEvent = 'kill' | 'hit' | 'heal' | 'damage' | 'over';

export const newStar = (): StarState => ({ rocks: [], score: 0, hull: 3, over: false, kills: 0, cool: 0, spawnT: 0.6, t: 0, flash: [], booms: [], combo: 0, lastKill: -9 });
export const project = (r: { x: number; y: number; z: number }) => ({ sx: W / 2 + (r.x / r.z) * F, sy: H / 2 + (r.y / r.z) * F, sr: 0 });
export const rockSpeed = (s: StarState) => Math.min(22, 8 + s.kills * 0.25);

export function step(s: StarState, dt: number, rng: Rng): StarEvent[] {
  const ev: StarEvent[] = [];
  if (s.over) return ev;
  s.t += dt; s.cool = Math.max(0, s.cool - dt);
  s.spawnT -= dt;
  if (s.spawnT <= 0) {
    s.spawnT = Math.max(0.35, 1.2 - s.kills * 0.025) * (0.7 + rng() * 0.6);
    const z = 60, tx = 30 + rng() * (W - 60), ty = 40 + rng() * (H - 120), r = 1 + rng() * 1.4;
    const gold = s.kills > 4 && rng() < 0.07;
    s.rocks.push({ x: ((tx - W / 2) * z) / F, y: ((ty - H / 2) * z) / F, z, r: gold ? 1.3 : r, hp: gold ? 1 : r > 1.9 ? 2 : 1, spin: rng() * 6.28, gold });
  }
  const v = rockSpeed(s) * dt;
  for (const k of s.rocks) { k.z -= v; k.spin += dt; }
  const arrived = s.rocks.filter((k) => k.z <= 2), hit = arrived.filter((k) => !k.gold);
  if (arrived.length) s.rocks = s.rocks.filter((k) => k.z > 2);
  if (hit.length) {
    s.hull -= hit.length; s.combo = 0; ev.push('damage');
    if (s.hull <= 0) { s.hull = 0; s.over = true; ev.push('over'); }
  }
  s.flash = s.flash.filter((f) => (f.ttl -= dt) > 0);
  s.booms = s.booms.filter((b) => (b.ttl -= dt) > 0);
  return ev;
}

/** Shoot at screen point (px, py). The nearest rock under that point is hit. */
export function fire(s: StarState, px: number, py: number): StarEvent | null {
  if (s.over || s.cool > 0) return null;
  s.cool = 0.16;
  s.flash.push({ x: px, y: py, ttl: 0.12 });
  let best: Rock | null = null;
  for (const k of s.rocks) {
    const p = project(k), rad = Math.max(14, (k.r * F) / k.z) + 8;
    if (Math.hypot(p.sx - px, p.sy - py) <= rad && (!best || k.z < best.z)) best = k;
  }
  if (!best) { s.combo = 0; return null; }
  best.hp--;
  if (best.hp > 0) return 'hit';
  s.rocks = s.rocks.filter((k) => k !== best);
  const p = project(best);
  s.booms.push({ x: p.sx, y: p.sy, r: Math.max(10, (best.r * F) / best.z), ttl: 0.4, gold: !!best.gold });
  s.kills++;
  s.combo = s.t - s.lastKill < 1.3 ? s.combo + 1 : 1; s.lastKill = s.t;
  const base = 10 + Math.round(Math.max(0, 40 - best.z) / 4);
  s.score += Math.round(base * (1 + Math.min(4, s.combo - 1) * 0.25)) + (best.gold ? 50 : 0);
  if (best.gold) { s.hull = Math.min(3, s.hull + 1); return 'heal'; }
  return 'kill';
}
