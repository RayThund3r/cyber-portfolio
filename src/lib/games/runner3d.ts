// src/lib/games/runner3d.ts — pure logic for Neon Run: a three-lane runner seen from behind in perspective.
// Camera sits at the origin looking down +z. `step` mutates the state and returns events.
import { Rng } from './rng';

export const W = 320, H = 480, F = 250, HY = 160, CAM_Y = 2.2, PZ = 4.5, LANE_W = 2.2;
const GRAVITY = 26, JUMP_V = 9.5, LOW_H = 0.8;
export type RunKind = 'wall' | 'low' | 'coin';
export type RunEvent = 'coin' | 'crash';
export interface RunObj { z: number; lane: number; kind: RunKind; taken?: boolean }
export interface RunState { lane: number; px: number; y: number; vy: number; objs: RunObj[]; speed: number; dist: number; coins: number; over: boolean; nextZ: number; t: number }

export const newRun = (): RunState => ({ lane: 0, px: 0, y: 0, vy: 0, objs: [], speed: 9, dist: 0, coins: 0, over: false, nextZ: 30, t: 0 });
export const runScore = (s: RunState) => Math.floor(s.dist / 2) + s.coins * 10;
export const LOW_HEIGHT = LOW_H;

export function moveLane(s: RunState, d: -1 | 1) { if (!s.over) s.lane = Math.max(-1, Math.min(1, s.lane + d)); }
export function jump(s: RunState) { if (!s.over && s.y <= 0.001) s.vy = JUMP_V; }

function spawn(s: RunState, rng: Rng) {
  const z = s.nextZ, r = rng();
  if (r < 0.45) {
    const free = Math.floor(rng() * 3) - 1;
    for (const lane of [-1, 0, 1]) if (lane !== free && (r > 0.2 || lane === (free === 0 ? -1 : 0))) s.objs.push({ z, lane, kind: 'wall' });
  } else if (r < 0.7) {
    for (const lane of [-1, 0, 1]) s.objs.push({ z, lane, kind: 'low' });
  } else {
    const lane = Math.floor(rng() * 3) - 1;
    for (let i = 0; i < 4; i++) s.objs.push({ z: z + i * 2.2, lane, kind: 'coin' });
  }
  s.nextZ += Math.max(12, 24 - s.speed * 0.5);
}

export function step(s: RunState, dt: number, rng: Rng): RunEvent[] {
  const ev: RunEvent[] = [];
  if (s.over) return ev;
  s.t += dt;
  s.speed = Math.min(22, 9 + s.dist / 140);
  s.px += (s.lane * LANE_W - s.px) * Math.min(1, dt * 14);
  s.vy -= GRAVITY * dt; s.y += s.vy * dt;
  if (s.y < 0) { s.y = 0; s.vy = 0; }
  const adv = s.speed * dt;
  s.dist += adv; s.nextZ -= adv;
  for (const o of s.objs) o.z -= adv;
  while (s.nextZ < 80) spawn(s, rng);
  for (const o of s.objs) {
    if (o.taken || Math.abs(o.z - PZ) > 0.9 || Math.abs(s.px - o.lane * LANE_W) > 1.1) continue;
    if (o.kind === 'coin') { o.taken = true; s.coins++; ev.push('coin'); }
    else if (o.kind === 'wall' || s.y < LOW_H) { s.over = true; ev.push('crash'); }
  }
  s.objs = s.objs.filter((o) => o.z > -2 && !o.taken);
  return ev;
}
