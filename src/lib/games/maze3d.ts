// src/lib/games/maze3d.ts — pure logic for Maze Run: a random maze, a ray caster for the first-person view and walking with wall collision.
import { Rng } from './rng';

export interface Maze { n: number; size: number; grid: Uint8Array }
export interface Walker { x: number; y: number; a: number }
export interface Ray { dist: number; side: 0 | 1; /** where along the wall face the ray hit, 0 to 1 */ u: number }

/** n x n cells become a (2n+1) x (2n+1) grid where 1 is wall. Depth-first carving, so every cell is reachable. */
export function generateMaze(n: number, rng: Rng): Maze {
  const size = 2 * n + 1;
  const grid = new Uint8Array(size * size).fill(1);
  const seen = new Uint8Array(n * n);
  const stack: number[] = [0];
  seen[0] = 1; grid[1 * size + 1] = 0;
  while (stack.length) {
    const c = stack[stack.length - 1], cx = c % n, cy = Math.floor(c / n);
    const opts: Array<[number, number]> = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < n && ny < n && !seen[ny * n + nx]) opts.push([nx, ny]);
    }
    if (!opts.length) { stack.pop(); continue; }
    const [nx, ny] = opts[Math.floor(rng() * opts.length)];
    seen[ny * n + nx] = 1;
    grid[(2 * ny + 1) * size + (2 * nx + 1)] = 0;
    grid[(cy + ny + 1) * size + (cx + nx + 1)] = 0;
    stack.push(ny * n + nx);
  }
  return { n, size, grid };
}

export const solid = (m: Maze, x: number, y: number) => {
  const cx = Math.floor(x), cy = Math.floor(y);
  return cx < 0 || cy < 0 || cx >= m.size || cy >= m.size || m.grid[cy * m.size + cx] === 1;
};
export const startWalker = (): Walker => ({ x: 1.5, y: 1.5, a: 0 });
export const goalOf = (m: Maze) => ({ x: m.size - 1.5, y: m.size - 1.5 });
export const atGoal = (m: Maze, w: Walker) => { const g = goalOf(m); return Math.hypot(g.x - w.x, g.y - w.y) < 0.6; };

/** Distance to the first wall along angle `a` (digital differential analyser). Never loops forever. */
export function castRay(m: Maze, px: number, py: number, a: number): Ray {
  const dx = Math.cos(a), dy = Math.sin(a);
  let mx = Math.floor(px), my = Math.floor(py);
  const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
  const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
  let sdx = (dx < 0 ? px - mx : mx + 1 - px) * ddx, sdy = (dy < 0 ? py - my : my + 1 - py) * ddy;
  let side: 0 | 1 = 0;
  for (let i = 0; i < m.size * 3; i++) {
    if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; }
    if (mx < 0 || my < 0 || mx >= m.size || my >= m.size || m.grid[my * m.size + mx] === 1) break;
  }
  const dist = side === 0 ? sdx - ddx : sdy - ddy;
  const hit = side === 0 ? py + dist * dy : px + dist * dx;
  return { dist, side, u: hit - Math.floor(hit) };
}

const R = 0.22, SPEED = 2.6, TURN = 2.4;
/** fwd and turn are -1, 0 or 1. Slides along walls instead of sticking to them. */
export function walk(m: Maze, w: Walker, fwd: number, turn: number, dt: number) {
  w.a += turn * TURN * dt;
  const d = fwd * SPEED * dt, nx = w.x + Math.cos(w.a) * d, ny = w.y + Math.sin(w.a) * d;
  const free = (x: number, y: number) => !solid(m, x - R, y - R) && !solid(m, x + R, y - R) && !solid(m, x - R, y + R) && !solid(m, x + R, y + R);
  if (free(nx, w.y)) w.x = nx;
  if (free(w.x, ny)) w.y = ny;
}
export const mazeSize = (level: number) => Math.min(11, 3 + level);

/** Fewest unit steps from the start to the goal (breadth-first search). Used to set a fair par time. */
export function shortestPath(m: Maze): number {
  const goal = (m.size - 2) * m.size + (m.size - 2), start = m.size + 1;
  const dist = new Int32Array(m.size * m.size).fill(-1); dist[start] = 0;
  const q = [start];
  for (let i = 0; i < q.length; i++) {
    const c = q[i]; if (c === goal) return dist[c];
    for (const d of [1, -1, m.size, -m.size]) { const n = c + d; if (n >= 0 && n < dist.length && !m.grid[n] && dist[n] < 0 && !((d === 1 && (c + 1) % m.size === 0) || (d === -1 && c % m.size === 0))) { dist[n] = dist[c] + 1; q.push(n); } }
  }
  return -1;
}
/** Par time in seconds and a 1 to 3 star rating for a finished run. */
export const parSeconds = (steps: number) => Math.max(8, Math.ceil((steps / SPEED) * 1.7));
export const starsFor = (secs: number, par: number) => (secs <= par ? 3 : secs <= par * 1.7 ? 2 : 1);
