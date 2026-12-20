// src/lib/events/fxScenes.ts: the festive "scene" effects (fireworks, string lights, eggs, bats, petals, gears, pi digits, hyperspace,
// flag confetti). Pure drawing logic, no DOM: <FxLayer /> owns the canvas, the loop, the tab-hidden pause and reduced motion; a scene only
// knows how to move and paint itself. Every scene caps its own particle count and stops spawning when `fading` turns true.
export const SCENE_FX = ['fireworks', 'lights', 'eggs', 'bats', 'petals', 'gears', 'pi', 'warp', 'flag'] as const;
export type SceneFx = (typeof SCENE_FX)[number];
export const isSceneFx = (fx: string): fx is SceneFx => (SCENE_FX as readonly string[]).includes(fx);

export interface SceneOpts { w: number; h: number; small: boolean; accent: string; rnd?: () => number }
export interface Scene {
  /** f = elapsed time in 60 fps frames (clamped), t = ms since the effect started, fading = the effect's time is up. */
  step(f: number, t: number, fading: boolean): void;
  draw(ctx: CanvasRenderingContext2D): void;
  /** True once nothing is left on screen (only asked after `fading`). */
  done(): boolean;
}

const TAU = Math.PI * 2;
const PICK = <T,>(a: readonly T[], r: () => number): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
const BRIGHT = ['#22d3ee', '#fbbf24', '#f472b6', '#34d399', '#a78bfa', '#f87171'] as const;

/** A generic falling/drifting particle scene: the effect supplies how to spawn, move and paint one particle. */
interface Part { x: number; y: number; vx: number; vy: number; r: number; a: number; va: number; w: number; c: string; k: number }
function particles(o: SceneOpts, spec: {
  cap: number; capSmall: number; rate: number;
  spawn: (r: () => number, w: number, h: number) => Partial<Part> & { x: number; y: number };
  move?: (p: Part, f: number) => void;
  paint: (ctx: CanvasRenderingContext2D, p: Part) => void;
  alive?: (p: Part, w: number, h: number) => boolean;
  /** Frames to run before the first paint, so slow effects (gears rising, bats flying in) are already on screen. */
  warm?: number;
}): Scene {
  const r = o.rnd ?? Math.random;
  const max = o.small ? spec.capSmall : spec.cap;
  const ps: Part[] = [];
  const alive = spec.alive ?? ((p, w, h) => p.y < h + 40 && p.y > -60 && p.x > -60 && p.x < w + 60);
  const scene: Scene = {
    step(f, _t, fading) {
      if (!fading && ps.length < max && r() < spec.rate * f) {
        const s = spec.spawn(r, o.w, o.h);
        ps.push({ vx: 0, vy: 1, r: 6, a: r() * TAU, va: (r() - 0.5) * 0.08, w: r() * TAU, c: '#fff', k: r(), ...s });
      }
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.w += 0.03 * f; p.a += p.va * f;
        if (spec.move) spec.move(p, f); else { p.x += p.vx * f; p.y += p.vy * f; }
        if (!alive(p, o.w, o.h)) ps.splice(i, 1);
      }
    },
    draw(ctx) { for (const p of ps) { ctx.save(); ctx.translate(p.x, p.y); spec.paint(ctx, p); ctx.restore(); } },
    done: () => ps.length === 0,
  };
  for (let i = 0; i < (spec.warm ?? 0); i++) scene.step(1, 0, false);
  return scene;
}

// ---------------------------------------------------------------------------------------------------------------------------------
function fireworks(o: SceneOpts): Scene {
  const r = o.rnd ?? Math.random;
  interface Rocket { x: number; y: number; vy: number; ty: number; c: string }
  interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number }
  const rockets: Rocket[] = []; const sparks: Spark[] = [];
  const sparkCap = o.small ? 150 : 280; let wait = 8;
  const burst = (x: number, y: number, c: string) => {
    const n = o.small ? 18 : 30; const ring = r() < 0.35; const second = r() < 0.4 ? PICK(BRIGHT, r) : c;
    for (let i = 0; i < n && sparks.length < sparkCap; i++) {
      const ang = (i / n) * TAU + r() * 0.2; const sp = ring ? 2.8 : 1.2 + r() * 3.2;
      sparks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, max: 55 + r() * 35, c: i % 3 === 0 ? second : c, s: 1.2 + r() * 1.4 });
    }
  };
  return {
    step(f, _t, fading) {
      wait -= f;
      if (!fading && wait <= 0 && rockets.length < 3) {
        wait = 22 + r() * 34;
        rockets.push({ x: o.w * (0.12 + r() * 0.76), y: o.h + 6, vy: -(6.5 + r() * 2.5), ty: o.h * (0.14 + r() * 0.3), c: PICK(BRIGHT, r) });
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const k = rockets[i]; k.y += k.vy * f; k.vy *= 0.992;
        if (k.y <= k.ty || k.vy > -1.2) { burst(k.x, k.y, k.c); rockets.splice(i, 1); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life += f; s.vy += 0.045 * f; s.vx *= 0.985; s.vy *= 0.985; s.x += s.vx * f; s.y += s.vy * f;
        if (s.life >= s.max || s.y > o.h + 20) sparks.splice(i, 1);
      }
    },
    draw(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      for (const k of rockets) { ctx.globalAlpha = 0.9; ctx.fillStyle = '#fef3c7'; ctx.fillRect(k.x - 1, k.y, 2, 9); }
      for (const s of sparks) { ctx.globalAlpha = Math.max(0, 1 - s.life / s.max); ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    },
    done: () => rockets.length === 0 && sparks.length === 0,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
function lights(o: SceneOpts): Scene {
  const r = o.rnd ?? Math.random;
  const snow = particles(o, {
    cap: 26, capSmall: 14, rate: 0.2,
    spawn: (rr, w) => ({ x: rr() * w, y: -8, vy: 0.5 + rr() * 1, r: 1.2 + rr() * 2.2 }),
    move: (p, f) => { p.y += p.vy * f; p.x += Math.sin(p.w) * 0.6 * f; },
    paint: (ctx, p) => { ctx.globalAlpha = 0.8; ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, TAU); ctx.fill(); },
  });
  const cols = ['#f87171', '#fbbf24', '#34d399', '#22d3ee', '#f472b6'];
  const swag = o.small ? 150 : 210; const gap = o.small ? 26 : 30;
  let a = 0; let now = 0; const off = r() * 1000;
  return {
    step(f, t, fading) { now = t; a = Math.max(0, Math.min(1, a + (fading ? -0.02 : 0.04) * f)); snow.step(f, t, fading); },
    draw(ctx) {
      snow.draw(ctx);
      if (a <= 0) return;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 1.5;
      let idx = 0;
      const n = Math.ceil(o.w / swag);
      for (let s = 0; s < n; s++) {
        const x0 = s * swag; const x1 = Math.min(o.w, x0 + swag); const dip = 16 + (s % 2) * 6;
        ctx.beginPath(); ctx.moveTo(x0, 4); ctx.quadraticCurveTo((x0 + x1) / 2, 4 + dip * 2, x1, 4); ctx.stroke();
        const count = Math.max(2, Math.floor((x1 - x0) / gap));
        for (let i = 1; i < count; i++, idx++) {
          const t = i / count; const x = x0 + (x1 - x0) * t; const y = 4 + 2 * dip * t * (1 - t) * 2 + 3;
          const tw = 0.55 + 0.45 * Math.sin((now + off) * 0.004 + idx * 1.3);
          const c = cols[idx % cols.length];
          ctx.globalAlpha = a * tw; ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.ellipse(x, y + 4, 2.6, 4, 0, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    },
    done: () => a <= 0 && snow.done(),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
const EGG = ['#fbcfe8', '#bae6fd', '#bbf7d0', '#fde68a', '#ddd6fe'];
function eggs(o: SceneOpts): Scene {
  return particles(o, {
    cap: 26, capSmall: 14, rate: 0.13,
    spawn: (r, w) => ({ x: r() * w, y: -20, vy: 0.9 + r() * 1.1, r: 8 + r() * 5, c: PICK(EGG, r) }),
    move: (p, f) => { p.y += p.vy * f; p.x += Math.sin(p.w) * 0.7 * f; },
    paint: (ctx, p) => {
      ctx.rotate(Math.sin(p.w * 1.4) * 0.5); ctx.globalAlpha = 0.92; ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 0.72, p.r, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.moveTo(-p.r, -p.r * 0.1);
      for (let i = 0; i <= 6; i++) ctx.lineTo(-p.r + (i * p.r * 2) / 6, i % 2 ? p.r * 0.15 : -p.r * 0.25);
      ctx.lineTo(p.r, p.r * 0.3); ctx.lineTo(-p.r, p.r * 0.3); ctx.closePath(); ctx.fill(); ctx.restore();
    },
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
function bats(o: SceneOpts): Scene {
  return particles(o, {
    cap: 14, capSmall: 7, rate: 0.06,
    spawn: (r, w, h) => { const dir = r() < 0.5 ? 1 : -1; return { x: dir > 0 ? -30 : w + 30, y: h * (0.08 + r() * 0.5), vx: dir * (1.6 + r() * 1.8), vy: 0, r: 8 + r() * 7, c: '#a78bfa', k: dir }; },
    move: (p, f) => { p.x += p.vx * f; p.y += Math.sin(p.w * 0.7) * 0.9 * f; p.w += 0.12 * f; },
    paint: (ctx, p) => {
      const flap = Math.sin(p.w * 3.2); const s = p.r; ctx.scale(Math.sign(p.vx) || 1, 1);
      ctx.globalAlpha = 0.9; ctx.fillStyle = p.c; ctx.shadowColor = '#7c3aed'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.28, s * 0.4, 0, 0, TAU); ctx.fill();
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(0, -s * 0.1);
        ctx.quadraticCurveTo(side * s * 0.9, -s * (0.7 + flap * 0.5), side * s * 1.5, -s * (0.1 + flap * 0.35));
        ctx.quadraticCurveTo(side * s * 1.1, s * 0.1, side * s * 0.75, s * 0.25);
        ctx.quadraticCurveTo(side * s * 0.45, s * 0.05, 0, s * 0.3); ctx.fill();
      }
      ctx.shadowBlur = 0; ctx.fillStyle = '#fb923c'; ctx.fillRect(-s * 0.16, -s * 0.28, 2, 2); ctx.fillRect(s * 0.1, -s * 0.28, 2, 2);
    },
    alive: (p, w) => (p.vx > 0 ? p.x < w + 60 : p.x > -60),
    warm: 24,
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
const PETAL = ['#fbcfe8', '#f9a8d4', '#fda4af', '#fecdd3'];
function petals(o: SceneOpts): Scene {
  return particles(o, {
    cap: 48, capSmall: 26, rate: 0.3,
    spawn: (r, w) => ({ x: r() * w, y: -14, vy: 0.7 + r() * 1.1, r: 5 + r() * 4, c: PICK(PETAL, r) }),
    move: (p, f) => { p.y += p.vy * f; p.x += (Math.sin(p.w) * 0.9 + 0.2) * f; },
    paint: (ctx, p) => {
      ctx.rotate(p.a); ctx.scale(Math.cos(p.w * 1.5) * 0.8 + 0.2, 1); ctx.globalAlpha = 0.85; ctx.fillStyle = p.c;
      const s = p.r; ctx.beginPath(); ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.9, -s * 0.4, s * 0.6, s * 0.8, 0, s); ctx.bezierCurveTo(-s * 0.6, s * 0.8, -s * 0.9, -s * 0.4, 0, -s); ctx.fill();
    },
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
function gearPath(ctx: CanvasRenderingContext2D, R: number, teeth: number) {
  const ri = R * 0.78; ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * TAU; const a = TAU / teeth;
    const pts: Array<[number, number]> = [[a0, ri], [a0 + a * 0.2, R], [a0 + a * 0.5, R], [a0 + a * 0.7, ri]];
    pts.forEach(([ang, rad], j) => { const x = Math.cos(ang) * rad; const y = Math.sin(ang) * rad; if (i === 0 && j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  }
  ctx.closePath();
}
function gears(o: SceneOpts): Scene {
  return particles(o, {
    cap: 18, capSmall: 10, rate: 0.05,
    spawn: (r, w, h) => { const R = 14 + r() * 22; return { x: r() * w, y: h + R, vy: -(0.35 + r() * 0.5), r: R, va: (r() < 0.5 ? 1 : -1) * (0.9 / R), k: r() }; },
    move: (p, f) => { p.y += p.vy * f; p.a += p.va * 2 * f; },
    paint: (ctx, p) => {
      ctx.rotate(p.a); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
      gearPath(ctx, p.r, 8 + Math.floor(p.k * 5)); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, p.r * 0.3, 0, TAU); ctx.stroke();
    },
    alive: (p, _w, h) => p.y > -p.r * 2 && p.y < h + p.r * 3,
    warm: 90,
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
const PI_DIGITS = '14159265358979323846264338327950288419716939937510582097494459230781640628620899';
function pi(o: SceneOpts): Scene {
  const r = o.rnd ?? Math.random;
  interface Col { x: number; head: number; speed: number; off: number; len: number }
  const cols: Col[] = []; const max = o.small ? 14 : 28; const step = o.small ? 24 : 26; let glyph = 0;
  const fresh = (): Col => ({ x: Math.floor((r() * o.w) / step) * step, head: -r() * 200, speed: 1.4 + r() * 1.6, off: Math.floor(r() * PI_DIGITS.length), len: 8 + Math.floor(r() * 8) });
  return {
    step(f, _t, fading) {
      glyph = Math.min(1, glyph + (fading ? -0.02 : 0.02) * f);
      if (!fading && cols.length < max && r() < 0.15 * f) cols.push(fresh());
      for (let i = cols.length - 1; i >= 0; i--) { const c = cols[i]; c.head += c.speed * f; if (c.head - c.len * 16 > o.h) cols.splice(i, 1); }
    },
    draw(ctx) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, glyph) * 0.1; ctx.fillStyle = o.accent; ctx.font = `bold ${Math.round(Math.min(o.w, o.h) * 0.7)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('\u03c0', o.w / 2, o.h / 2);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = '15px monospace';
      for (const c of cols) for (let k = 0; k < c.len; k++) {
        const y = c.head - k * 16; if (y < -16 || y > o.h + 16) continue;
        ctx.globalAlpha = k === 0 ? 1 : Math.max(0.05, 0.75 - k / c.len); ctx.fillStyle = k === 0 ? '#ecfeff' : o.accent;
        ctx.fillText(PI_DIGITS[(c.off + k) % PI_DIGITS.length], c.x, y);
      }
      ctx.restore();
    },
    done: () => cols.length === 0 && glyph <= 0,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
function warp(o: SceneOpts): Scene {
  const r = o.rnd ?? Math.random;
  interface Star { a: number; d: number; v: number; c: string; on: boolean }
  const n = o.small ? 70 : 130; const reach = Math.hypot(o.w, o.h) / 2 + 40;
  const make = (): Star => ({ a: r() * TAU, d: 4 + r() * 40, v: 1 + r() * 2, c: r() < 0.3 ? o.accent : '#e0f2fe', on: true });
  const stars: Star[] = Array.from({ length: n }, make);
  return {
    step(f, _t, fading) {
      for (const s of stars) {
        if (!s.on) continue;
        s.v += 0.04 * f; s.d += (s.v + s.d * 0.03) * f;
        if (s.d > reach) { if (fading) s.on = false; else Object.assign(s, make()); }
      }
    },
    draw(ctx) {
      const cx = o.w / 2; const cy = o.h / 2; ctx.lineCap = 'round';
      for (const s of stars) {
        if (!s.on) continue;
        const len = Math.min(s.d, 6 + s.v * 5); const dx = Math.cos(s.a); const dy = Math.sin(s.a);
        ctx.globalAlpha = Math.min(1, s.d / 120); ctx.strokeStyle = s.c; ctx.lineWidth = 0.8 + Math.min(1.8, s.d / 220);
        ctx.beginPath(); ctx.moveTo(cx + dx * (s.d - len), cy + dy * (s.d - len)); ctx.lineTo(cx + dx * s.d, cy + dy * s.d); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    done: () => stars.every((s) => !s.on),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Uganda's flag: black, yellow, red. Black pieces get a thin grey edge so they show on the dark site.
const FLAG = ['#fcdc04', '#d90000', '#18181b', '#fcdc04', '#d90000', '#18181b', '#fafafa'];
function flag(o: SceneOpts): Scene {
  return particles(o, {
    cap: 64, capSmall: 34, rate: 0.5,
    spawn: (r, w) => ({ x: r() * w, y: -12, vx: (r() - 0.5) * 1.2, vy: 1.4 + r() * 2, r: 5 + r() * 4, c: PICK(FLAG, r) }),
    move: (p, f) => { p.vy = Math.min(p.vy + 0.015 * f, 3.6); p.y += p.vy * f; p.x += (p.vx + Math.sin(p.w) * 0.5) * f; },
    paint: (ctx, p) => {
      ctx.rotate(p.a); ctx.scale(1, Math.cos(p.w * 2)); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      if (p.c === '#18181b') { ctx.strokeStyle = '#71717a'; ctx.lineWidth = 1; ctx.strokeRect(-p.r, -p.r / 2, p.r * 2, p.r); }
    },
  });
}

const MAKERS: Record<SceneFx, (o: SceneOpts) => Scene> = { fireworks, lights, eggs, bats, petals, gears, pi, warp, flag };
export function makeScene(fx: SceneFx, o: SceneOpts): Scene { return MAKERS[fx](o); }
