// src/components/games/MazeGame.tsx — Maze Run: find the green beacon in a first-person 3D maze. Each level is bigger.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mulberry32 } from '@/lib/games/rng';
import { atGoal, castRay, generateMaze, goalOf, mazeSize, parSeconds, shortestPath, solid, startWalker, starsFor, walk, type Maze, type Walker } from '@/lib/games/maze3d';
import { Banner, Btn, Panel, Pill, fmt, useRecord } from './ui';
import { Arrow, accentColor, say, setupCanvas, useFrameLoop, useHeldKeys } from './arcade';

const W = 320, H = 320, FOV = Math.PI / 3, COLS = 160;

/** A pad button that reports "held" through a ref, so walking and turning are smooth. */
function HoldButton({ label, flag, children }: { label: string; flag: { current: boolean }; children: React.ReactNode }) {
  const off = () => { flag.current = false; };
  return (
    <button type="button" aria-label={label} onPointerDown={(e) => { e.preventDefault(); flag.current = true; }} onPointerUp={off} onPointerLeave={off} onPointerCancel={off} onContextMenu={(e) => e.preventDefault()}
      className="flex h-14 min-w-14 flex-1 touch-none select-none items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900/80 font-mono text-xs text-zinc-200 active:scale-95 active:border-accent active:text-accent">
      {children}
    </button>
  );
}

export default function MazeGame() {
  const { rec, best, time } = useRecord('maze');
  const rng = useRef(mulberry32((Date.now() & 0xffffff) | 1));
  const maze = useRef<Maze>(generateMaze(mazeSize(1), rng.current));
  const me = useRef<Walker>(startWalker());
  const canvas = useRef<HTMLCanvasElement>(null);
  const color = useRef('#22d3ee');
  const keys = useHeldKeys();
  const pad = { fwd: useRef(false), back: useRef(false), left: useRef(false), right: useRef(false) };
  const clock = useRef(0);
  const seen = useRef<Uint8Array>(new Uint8Array(0));
  const par = useRef(0);
  const drag = useRef<{ x: number } | null>(null);
  const [stars, setStars] = useState(0);
  const [level, setLevel] = useState(1);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'won'>('ready');
  const [secs, setSecs] = useState(0);
  const [mapMode, setMapMode] = useState<'explored' | 'full' | 'off'>('explored');
  const mapRef = useRef<'explored' | 'full' | 'off'>('explored'); mapRef.current = mapMode;

  const draw = useCallback(() => {
    const c = canvas.current; if (!c) return;
    const ctx = setupCanvas(c, W, H); if (!ctx) return;
    const m = maze.current, w = me.current, acc = color.current;
    const sky = ctx.createLinearGradient(0, 0, 0, H / 2); sky.addColorStop(0, '#05060f'); sky.addColorStop(1, '#14142b');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H / 2);
    const fl = ctx.createLinearGradient(0, H / 2, 0, H); fl.addColorStop(0, '#0d0d16'); fl.addColorStop(1, '#23232f');
    ctx.fillStyle = fl; ctx.fillRect(0, H / 2, W, H / 2);
    const cw = W / COLS;
    for (let i = 0; i < COLS; i++) {
      const ang = (i / COLS - 0.5) * FOV;
      const r = castRay(m, w.x, w.y, w.a + ang);
      const perp = Math.max(0.05, r.dist * Math.cos(ang));
      const h = Math.min(H * 1.4, (H * 0.95) / perp);
      const lit = Math.max(0.07, 1 - perp / 9) * (r.side ? 0.72 : 1);
      const edge = r.u < 0.035 || r.u > 0.965 ? 0.55 : 1; // dark seams at the corners of each wall block
      ctx.fillStyle = `rgb(${Math.round(30 * lit * edge)},${Math.round(90 * lit * edge)},${Math.round(140 * lit * edge)})`;
      ctx.fillRect(i * cw, (H - h) / 2, cw + 0.6, h);
      const band = Math.max(1, h * 0.04);
      ctx.fillStyle = `rgba(255,255,255,${0.10 * lit})`; ctx.fillRect(i * cw, (H - h) / 2 + h * 0.12, cw + 0.6, band); // a light stripe, so the walls read as 3D at a glance
    }
    // the goal beacon, hidden behind walls when something blocks the view
    const g = goalOf(m), gd = Math.hypot(g.x - w.x, g.y - w.y);
    let ga = Math.atan2(g.y - w.y, g.x - w.x) - w.a; ga = Math.atan2(Math.sin(ga), Math.cos(ga));
    if (Math.abs(ga) < FOV / 2 + 0.1 && castRay(m, w.x, w.y, w.a + ga).dist > gd - 0.3) {
      const perp = Math.max(0.15, gd * Math.cos(ga)), bh = (H * 0.55) / perp, bx = (ga / FOV + 0.5) * W;
      ctx.fillStyle = 'rgba(16,185,129,0.25)'; ctx.fillRect(bx - bh * 0.4, (H - bh) / 2 - 6, bh * 0.8, bh + 12);
      ctx.fillStyle = '#10b981'; ctx.fillRect(bx - bh * 0.15, (H - bh) / 2, bh * 0.3, bh);
    }
    if (mapRef.current !== 'off') {
      const full = mapRef.current === 'full';
      const cs = Math.max(3, Math.floor(84 / m.size)), ox = W - m.size * cs - 6, oy = 6;
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#000'; ctx.fillRect(ox - 2, oy - 2, m.size * cs + 4, m.size * cs + 4);
      for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) {
        if (!full && !seen.current[y * m.size + x]) continue;
        ctx.fillStyle = m.grid[y * m.size + x] ? '#3f3f5a' : '#15152a'; ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
      }
      ctx.fillStyle = '#10b981'; ctx.fillRect(ox + (m.size - 2) * cs, oy + (m.size - 2) * cs, cs, cs);
      ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(ox + w.x * cs, oy + w.y * cs, Math.max(2, cs / 2), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = acc; ctx.beginPath(); ctx.moveTo(ox + w.x * cs, oy + w.y * cs); ctx.lineTo(ox + (w.x + Math.cos(w.a) * 1.6) * cs, oy + (w.y + Math.sin(w.a) * 1.6) * cs); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }, []);

  const load = useCallback((lv: number, go: boolean) => {
    maze.current = generateMaze(mazeSize(lv), rng.current);
    me.current = startWalker();
    // face an open corridor so the first view is never a wall
    const m = maze.current; me.current.a = solid(m, 2.5, 1.5) ? Math.PI / 2 : 0;
    seen.current = new Uint8Array(m.size * m.size); par.current = parSeconds(shortestPath(m)); setStars(0);
    clock.current = 0; setSecs(0); setLevel(lv); setPhase(go ? 'playing' : 'ready');
    draw();
  }, [draw]);

  useEffect(() => { color.current = accentColor(); say('maze', 'open'); load(1, false); return () => say('maze', 'leave'); }, [load]);

  useFrameLoop((dt) => {
    const k = keys.current;
    const fwd = (k.has('arrowup') || k.has('w') || pad.fwd.current ? 1 : 0) - (k.has('arrowdown') || k.has('s') || pad.back.current ? 1 : 0);
    const turn = (k.has('arrowright') || k.has('d') || pad.right.current ? 1 : 0) - (k.has('arrowleft') || k.has('a') || pad.left.current ? 1 : 0);
    walk(maze.current, me.current, fwd, turn, dt);
    { const m = maze.current, cx = Math.floor(me.current.x), cy = Math.floor(me.current.y); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < m.size && y < m.size) seen.current[y * m.size + x] = 1; } }
    clock.current += dt;
    if (Math.floor(clock.current) !== secs) setSecs(Math.floor(clock.current));
    draw();
    if (atGoal(maze.current, me.current)) {
      const t = Math.max(1, Math.round(clock.current));
      setPhase('won'); say('maze', 'win', { level });
      setStars(starsFor(t, par.current)); time(`L${level}`, t); best(level);
    }
  }, phase === 'playing');

  // P pauses, Enter or Space starts / continues. Movement keys are read live above.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.key === 'p' || e.key === 'P') setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
      if ((e.key === 'Enter' || e.key === ' ') && (phase === 'ready' || phase === 'won')) { e.preventDefault(); if (phase === 'won') load(level + 1, true); else { setPhase('playing'); say('maze', 'start'); } }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [phase, level, load]);

  const bestTime = rec.times?.[`L${level}`];
  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Pill label="Level" value={level} tone="accent" /><Pill label="Time" value={fmt(secs)} />{bestTime ? <Pill label="Best here" value={fmt(bestTime)} /> : null}<Pill label="Furthest" value={rec.best ?? 0} />
        <div className="ml-auto flex gap-2">
          <Btn icon="compass" onClick={() => setMapMode((v) => (v === 'explored' ? 'full' : v === 'full' ? 'off' : 'explored'))}>{mapMode === 'explored' ? 'Map: seen' : mapMode === 'full' ? 'Map: full' : 'Map: off'}</Btn>
          <Btn icon={phase === 'playing' ? 'clock' : 'play'} onClick={() => (phase === 'playing' ? setPhase('paused') : phase === 'paused' ? setPhase('playing') : phase === 'won' ? load(level + 1, true) : (setPhase('playing'), say('maze', 'start')))}>{phase === 'playing' ? 'Pause' : phase === 'paused' ? 'Resume' : phase === 'won' ? 'Next level' : 'Start'}</Btn>
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[340px] touch-none select-none">
        <canvas ref={canvas} role="img" aria-label="First-person 3D maze. Walk to the green beacon. Drag sideways to look around." onPointerDown={(e) => { drag.current = { x: e.clientX }; }} onPointerMove={(e) => { const d = drag.current; if (!d || phase !== 'playing') return; me.current.a += (e.clientX - d.x) * 0.012; d.x = e.clientX; }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} className="block h-auto w-full rounded-xl border border-zinc-800 bg-black" style={{ aspectRatio: `${W} / ${H}` }} />
        {phase === 'ready' && <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/50 px-6 text-center font-mono text-xs text-zinc-200">Walk with the arrow keys or W A S D, or hold the pad buttons. Find the green beacon.</div>}
        {phase === 'paused' && <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/60 font-mono text-sm text-accent">PAUSED</div>}
      </div>
      <div className="mx-auto mt-3 grid max-w-[340px] grid-cols-4 gap-2">
        <HoldButton label="Turn left" flag={pad.left}><Arrow dir="L" /></HoldButton>
        <HoldButton label="Walk forward" flag={pad.fwd}><Arrow dir="U" /></HoldButton>
        <HoldButton label="Walk back" flag={pad.back}><Arrow dir="D" /></HoldButton>
        <HoldButton label="Turn right" flag={pad.right}><Arrow dir="R" /></HoldButton>
      </div>
      {phase === 'won' && <div className="mt-3"><Banner tone="win" title={`Level ${level} done in ${fmt(Math.max(1, Math.round(clock.current)))}`} text={`${stars} of 3 stars. Par was ${fmt(par.current)}. The next maze is a little bigger.`} action={<Btn variant="solid" icon="arrowUp" onClick={() => load(level + 1, true)}>Next level</Btn>} /></div>}
    </Panel>
  );
}
