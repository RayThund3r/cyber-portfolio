// src/components/games/StarStrikeGame.tsx — Star Strike: rocks fly at you in 3D. Tap or click a rock to shoot it.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mulberry32 } from '@/lib/games/rng';
import { F, H, W, fire, newStar, project, step, type StarState } from '@/lib/games/starfield';
import { Banner, Btn, Panel, Pill, useRecord } from './ui';
import { accentColor, say, setupCanvas, useFrameLoop, useGameKeys, useHeldKeys } from './arcade';

const STARS = Array.from({ length: 90 }, (_, i) => ({ x: ((i * 97) % 640) - 320, y: ((i * 53) % 840) - 420, z: 4 + ((i * 29) % 56) }));

export default function StarStrikeGame() {
  const { rec, best } = useRecord('starstrike');
  const rng = useRef(mulberry32((Date.now() & 0xffffff) | 1));
  const st = useRef<StarState>(newStar());
  const canvas = useRef<HTMLCanvasElement>(null);
  const color = useRef('#22d3ee');
  const aim = useRef({ x: W / 2, y: H / 2 });
  const keys = useHeldKeys();
  const redFlash = useRef(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [hull, setHull] = useState(3);
  const overAt = useRef(0);
  const phaseRef = useRef(phase); phaseRef.current = phase;

  const draw = useCallback(() => {
    const c = canvas.current; if (!c) return;
    const ctx = setupCanvas(c, W, H); if (!ctx) return;
    const s = st.current, acc = color.current, t = s.t;
    ctx.fillStyle = '#03040a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#cbd5e1';
    for (const p of STARS) {
      const z = 4 + ((p.z - t * 6) % 56 + 56) % 56, sx = W / 2 + (p.x / z) * 40, sy = H / 2 + (p.y / z) * 40;
      const r = Math.max(0.8, 3 / (z / 8)); ctx.globalAlpha = Math.min(1, 0.35 + 8 / z); ctx.fillRect(sx, sy, r, r);
    }
    ctx.globalAlpha = 1;
    for (const k of s.rocks.slice().sort((a, b) => b.z - a.z)) {
      const p = project(k), r = (k.r * F) / k.z;
      if (r < 0.6) continue;
      const g = ctx.createRadialGradient(p.sx - r * 0.35, p.sy - r * 0.35, r * 0.1, p.sx, p.sy, r);
      g.addColorStop(0, k.gold ? '#fde68a' : k.hp > 1 ? '#a8a29e' : '#9ca3af'); g.addColorStop(1, k.gold ? '#92400e' : '#27272a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 3; i++) { const a = k.spin + i * 2.1, d = r * 0.45; ctx.beginPath(); ctx.arc(p.sx + Math.cos(a) * d, p.sy + Math.sin(a) * d * 0.8, r * 0.18, 0, Math.PI * 2); ctx.fill(); }
      if (k.hp > 1) { ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 2, 0, Math.PI * 2); ctx.stroke(); }
    }
    for (const b of s.booms) {
      const k = 1 - b.ttl / 0.4;
      ctx.globalAlpha = Math.max(0, 1 - k); ctx.strokeStyle = b.gold ? '#fde047' : '#fb923c'; ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (0.6 + k * 1.6), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const a = i * 0.785 + b.r, d = b.r * (0.5 + k * 2); ctx.fillRect(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 2, 2); }
      ctx.globalAlpha = 1;
    }
    for (const f of s.flash) {
      ctx.strokeStyle = acc; ctx.globalAlpha = Math.min(1, f.ttl / 0.12); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2 - 30, H); ctx.lineTo(f.x, f.y); ctx.moveTo(W / 2 + 30, H); ctx.lineTo(f.x, f.y); ctx.stroke(); ctx.globalAlpha = 1;
    }
    const a = aim.current;
    ctx.strokeStyle = acc; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(a.x, a.y, 12, 0, Math.PI * 2); ctx.moveTo(a.x - 18, a.y); ctx.lineTo(a.x - 6, a.y); ctx.moveTo(a.x + 6, a.y); ctx.lineTo(a.x + 18, a.y); ctx.moveTo(a.x, a.y - 18); ctx.lineTo(a.x, a.y - 6); ctx.moveTo(a.x, a.y + 6); ctx.lineTo(a.x, a.y + 18); ctx.stroke();
    if (s.combo > 1 && s.t - s.lastKill < 1.3) { ctx.fillStyle = acc; ctx.font = 'bold 14px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText(`COMBO x${s.combo}`, W / 2, 24); ctx.textAlign = 'start'; }
    if (redFlash.current > 0) { ctx.fillStyle = `rgba(239,68,68,${redFlash.current * 1.4})`; ctx.fillRect(0, 0, W, H); }
  }, []);

  const begin = useCallback(() => { st.current = newStar(); redFlash.current = 0; setScore(0); setHull(3); setPhase('playing'); say('starstrike', 'start'); draw(); }, [draw]);
  useEffect(() => { color.current = accentColor(); say('starstrike', 'open'); draw(); return () => say('starstrike', 'leave'); }, [draw]);

  const shoot = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const s = st.current, e = fire(s, aim.current.x, aim.current.y);
    if (e === 'heal') { setScore(s.score); setHull(s.hull); say('starstrike', 'good', { score: s.score }); }
    if (e === 'kill') { setScore(s.score); if (s.kills % 10 === 0) say('starstrike', 'streak', { streak: s.kills }); else say('starstrike', 'good', { score: s.score }); }
    draw();
  }, [draw]);

  useFrameLoop((dt) => {
    const s = st.current, k = keys.current, v = 230 * dt;
    if (k.has('arrowleft') || k.has('a')) aim.current.x = Math.max(0, aim.current.x - v);
    if (k.has('arrowright') || k.has('d')) aim.current.x = Math.min(W, aim.current.x + v);
    if (k.has('arrowup') || k.has('w')) aim.current.y = Math.max(0, aim.current.y - v);
    if (k.has('arrowdown') || k.has('s')) aim.current.y = Math.min(H, aim.current.y + v);
    if (k.has(' ')) shoot();
    const ev = step(s, dt, rng.current);
    redFlash.current = Math.max(0, redFlash.current - dt * 2.5);
    if (ev.includes('damage')) { redFlash.current = 0.3; setHull(s.hull); say('starstrike', 'mistake'); }
    draw();
    if (s.over) {
      overAt.current = Date.now();
      setPhase('over'); setScore(s.score);
      say('starstrike', 'lose', { score: s.score });
      if (s.score > (rec.best ?? 0) && s.score > 0) say('starstrike', 'highscore', { score: s.score });
      best(s.score);
    }
  }, phase === 'playing');

  useGameKeys((k) => {
    if (k === 'p' || k === 'P') { setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p)); return true; }
    if ((k === 'Enter' || k === ' ') && (phaseRef.current === 'ready' || (phaseRef.current === 'over' && Date.now() - overAt.current > 700))) { begin(); return true; }
  });

  const place = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    aim.current = { x: Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W)), y: Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H)) };
  };

  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Pill label="Score" value={score} tone="accent" /><Pill label="Hull" value={'■'.repeat(hull) + '□'.repeat(3 - hull)} tone={hull === 1 ? 'warn' : 'default'} /><Pill label="Best" value={rec.best ?? 0} />
        <div className="ml-auto"><Btn icon={phase === 'playing' ? 'clock' : 'play'} onClick={() => (phase === 'playing' ? setPhase('paused') : phase === 'paused' ? setPhase('playing') : begin())}>{phase === 'playing' ? 'Pause' : phase === 'paused' ? 'Resume' : 'Start'}</Btn></div>
      </div>
      <div className="relative mx-auto w-full max-w-[340px] touch-none select-none">
        <canvas ref={canvas} role="img" aria-label="Star Strike: asteroids fly toward you in 3D. Tap or click one to shoot it." onPointerMove={place} onPointerDown={(e) => { e.preventDefault(); place(e); if (phaseRef.current === 'ready' || (phaseRef.current === 'over' && Date.now() - overAt.current > 700)) begin(); else shoot(); }} className="block h-auto w-full cursor-crosshair rounded-xl border border-zinc-800 bg-black" style={{ aspectRatio: `${W} / ${H}` }} />
        {phase === 'ready' && <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/50 px-6 text-center font-mono text-xs text-zinc-200">Tap or click a rock to shoot it. Keyboard: arrows aim, Space fires. Do not let rocks reach you.</div>}
        {phase === 'paused' && <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/60 font-mono text-sm text-accent">PAUSED</div>}
      </div>
      {phase === 'over' && <div className="mt-3"><Banner tone="lose" title={`Hull breached. ${score} points`} text={score >= (rec.best ?? 0) && score > 0 ? 'A new personal best.' : 'Shoot the nearest rocks first. Orange rings take two hits. Golden rocks repair the hull.'} action={<Btn variant="solid" icon="refresh" onClick={begin}>Fly again</Btn>} /></div>}
    </Panel>
  );
}
