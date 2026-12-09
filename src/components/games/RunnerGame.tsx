// src/components/games/RunnerGame.tsx — Neon Run: a 3D lane runner. Swipe, arrow keys or the pad.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mulberry32 } from '@/lib/games/rng';
import { CAM_Y, F, H, HY, LANE_W, LOW_HEIGHT, PZ, W, jump, moveLane, newRun, runScore, step, type RunState } from '@/lib/games/runner3d';
import { Banner, Btn, Panel, Pill, useRecord } from './ui';
import { Arrow, PadButton, accentColor, say, setupCanvas, useFrameLoop, useGameKeys } from './arcade';

export default function RunnerGame() {
  const { rec, best } = useRecord('runner');
  const rng = useRef(mulberry32((Date.now() & 0xffffff) | 1));
  const st = useRef<RunState>(newRun());
  const canvas = useRef<HTMLCanvasElement>(null);
  const color = useRef('#22d3ee');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const lastShown = useRef(0);
  const overAt = useRef(0);

  const draw = useCallback(() => {
    const c = canvas.current; if (!c) return;
    const ctx = setupCanvas(c, W, H); if (!ctx) return;
    const s = st.current, camX = s.px * 0.55, acc = color.current;
    const P = (x: number, y: number, z: number) => ({ x: W / 2 + ((x - camX) / z) * F, y: HY + ((CAM_Y - y) / z) * F });
    const sky = ctx.createLinearGradient(0, 0, 0, HY); sky.addColorStop(0, '#05060f'); sky.addColorStop(1, '#2a1250');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HY + 1);
    ctx.fillStyle = acc; ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.arc(W / 2 - camX * 6, HY, 62, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1;
    const gr = ctx.createLinearGradient(0, HY, 0, H); gr.addColorStop(0, '#12122a'); gr.addColorStop(1, '#0a0a14');
    ctx.fillStyle = gr; ctx.fillRect(0, HY, W, H - HY);
    // pylons on both sides give a strong sense of speed
    for (let k = 0; k < 10; k++) {
      const z = 2 + k * 8 - (s.dist % 8);
      if (z < 1.2) continue;
      for (const sx of [-1, 1]) {
        const a = P(sx * LANE_W * 2.1, 0, z), b = P(sx * LANE_W * 2.1, 2.4, z), pw = Math.max(1.5, 14 / z);
        ctx.globalAlpha = Math.min(1, 1.3 - z / 80); ctx.fillStyle = acc; ctx.fillRect(a.x - pw / 2, b.y, pw, a.y - b.y); ctx.globalAlpha = 1;
      }
    }
    // ground stripes that rush toward you
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    for (let k = 0; k < 14; k++) {
      const z = 1.2 + k * 6 - (s.dist % 6); if (z < 1) continue;
      const a = P(-LANE_W * 1.5, 0, z), b = P(LANE_W * 1.5, 0, z);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.strokeStyle = acc; ctx.globalAlpha = 0.55;
    for (const lx of [-1.5, -0.5, 0.5, 1.5]) {
      const a = P(lx * LANE_W, 0, 1), b = P(lx * LANE_W, 0, 95);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const box = (cx: number, w: number, h: number, y0: number, z: number, d: number, face: string, top: string) => {
      const z1 = Math.max(0.8, z), z2 = Math.max(0.8, z + d);
      if (z2 <= 0.8) return;
      const t1 = P(cx - w / 2, y0 + h, z2), t2 = P(cx + w / 2, y0 + h, z2), t3 = P(cx + w / 2, y0 + h, z1), t4 = P(cx - w / 2, y0 + h, z1);
      ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(t3.x, t3.y); ctx.lineTo(t4.x, t4.y); ctx.closePath(); ctx.fill();
      const a = P(cx - w / 2, y0 + h, z1), b = P(cx + w / 2, y0, z1);
      ctx.fillStyle = face; ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    };
    const objs = s.objs.slice().sort((a, b) => b.z - a.z);
    for (const o of objs) {
      if (o.z < 0.8 || o.z > 90) continue;
      const fade = Math.min(1, Math.max(0.15, 1.2 - o.z / 80));
      ctx.globalAlpha = fade;
      if (o.kind === 'coin') {
        const p = P(o.lane * LANE_W, 1, o.z), r = Math.max(2, (0.45 * F) / o.z);
        const spin = Math.abs(Math.cos(s.t * 5 + o.z * 0.7));
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(1, r * 0.8 * spin), r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1; ctx.stroke();
      } else if (o.kind === 'wall') box(o.lane * LANE_W, 1.8, 2.2, 0, o.z, 1.2, '#7f1d1d', '#ef4444');
      else box(o.lane * LANE_W, 1.9, LOW_HEIGHT, 0, o.z, 0.6, '#92400e', '#f59e0b');
      ctx.globalAlpha = 1;
    }
    // runner and its shadow
    const sh = P(s.px, 0, PZ), sr = (0.55 * F) / PZ;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, sr, sr * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    box(s.px, 0.9, 1.1, s.y, PZ, 0.6, s.over ? '#b91c1c' : acc, '#ffffff');
    // speed lines
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText(String(runScore(s)), W / 2, 34); ctx.textAlign = 'start';
  }, []);

  const begin = useCallback(() => { st.current = newRun(); lastShown.current = 0; setScore(0); setPhase('playing'); say('runner', 'start'); draw(); }, [draw]);
  useEffect(() => { color.current = accentColor(); say('runner', 'open'); draw(); return () => say('runner', 'leave'); }, [draw]);

  useFrameLoop((dt) => {
    const s = st.current;
    const ev = step(s, dt, rng.current);
    const sc = runScore(s);
    if (sc - lastShown.current >= 5 || ev.length) { lastShown.current = sc; setScore(sc); }
    if (ev.includes('coin')) say('runner', 'good', { score: sc });
    draw();
    if (s.over) {
      overAt.current = Date.now();
      setPhase('over'); setScore(sc);
      say('runner', 'lose', { score: sc });
      if (sc > (rec.best ?? 0) && sc > 0) say('runner', 'highscore', { score: sc });
      best(sc);
    }
  }, phase === 'playing');

  const act = useCallback((a: 'L' | 'R' | 'J') => {
    if (phase === 'over' && Date.now() - overAt.current < 700) return; // frantic taps at the moment of a crash must not restart the run
    if (phase === 'ready' || phase === 'over') { begin(); return; }
    if (phase !== 'playing') return;
    if (a === 'L') moveLane(st.current, -1); else if (a === 'R') moveLane(st.current, 1); else jump(st.current);
  }, [phase, begin]);

  useGameKeys((k) => {
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { act('L'); return true; }
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { act('R'); return true; }
    if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { act('J'); return true; }
    if (k === 'p' || k === 'P') { setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p)); return true; }
  });

  const onDown = (e: React.PointerEvent) => { e.preventDefault(); touch.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e: React.PointerEvent) => {
    const t = touch.current; touch.current = null; if (!t) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'R' : 'L'); else act('J');
  };

  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Pill label="Score" value={score} tone="accent" /><Pill label="Best" value={rec.best ?? 0} />
        <div className="ml-auto flex gap-2">
          <Btn icon={phase === 'playing' ? 'clock' : 'play'} onClick={() => (phase === 'playing' ? setPhase('paused') : phase === 'paused' ? setPhase('playing') : begin())}>{phase === 'playing' ? 'Pause' : phase === 'paused' ? 'Resume' : 'Start'}</Btn>
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[340px] touch-none select-none">
        <canvas ref={canvas} role="img" aria-label="Neon Run: a three-lane runner in 3D. Swipe left or right to change lane, tap to jump." onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { touch.current = null; }} className="block h-auto w-full cursor-pointer rounded-xl border border-zinc-800 bg-black" style={{ aspectRatio: `${W} / ${H}` }} />
        {phase === 'ready' && <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/50 px-6 text-center font-mono text-xs text-zinc-200">Swipe or use the arrow keys to change lane. Tap or press Space to jump low barriers. Red blocks: go around.</div>}
        {phase === 'paused' && <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/60 font-mono text-sm text-accent">PAUSED</div>}
      </div>
      <div className="mx-auto mt-3 flex max-w-[340px] justify-center gap-3">
        <PadButton label="Move left" onPress={() => act('L')} className="flex-1"><Arrow dir="L" /></PadButton>
        <PadButton label="Jump" onPress={() => act('J')} className="flex-1"><Arrow dir="U" /></PadButton>
        <PadButton label="Move right" onPress={() => act('R')} className="flex-1"><Arrow dir="R" /></PadButton>
      </div>
      {phase === 'over' && <div className="mt-3"><Banner tone="lose" title={`Crashed. ${score} points`} text={score >= (rec.best ?? 0) && score > 0 ? 'A new personal best.' : 'Look two rows ahead and move early.'} action={<Btn variant="solid" icon="refresh" onClick={begin}>Run again</Btn>} /></div>}
    </Panel>
  );
}
