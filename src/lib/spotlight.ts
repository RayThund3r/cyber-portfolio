// src/lib/spotlight.ts
//
// Points at something on the page: a glowing ring and a short note, for a few seconds. Used by the assistant's guided tour ("this
// menu reaches every page"). Waits for the element to exist (the page may still be loading after a navigation), scrolls it into view,
// follows it while the page moves, and cleans up after itself. Respects reduced motion. Never throws.

export interface SpotTarget { href?: string; text?: string; selector?: string; note?: string }

const visible = (el: Element) => { const r = (el as HTMLElement).getBoundingClientRect(); return r.width > 4 && r.height > 4; };
function find(t: SpotTarget): HTMLElement | null {
  try {
    if (t.selector) { const e = document.querySelector<HTMLElement>(t.selector); return e && visible(e) ? e : null; }
    if (t.href) { const e = [...document.querySelectorAll<HTMLElement>(`a[href="${t.href.replace(/"/g, '')}"]`)].find(visible); if (e) return e; }
    if (t.text) {
      const want = t.text.toLowerCase();
      const all = [...document.querySelectorAll<HTMLElement>('a, button, [role="tab"], h1, h2, h3')];
      return all.find((e) => visible(e) && (e.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/[\[\]]/g, '') === want.replace(/[\[\]]/g, '')) ?? all.find((e) => visible(e) && (e.getAttribute('aria-label') || '').toLowerCase() === want) ?? all.find((e) => visible(e) && (e.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase().startsWith(want)) ?? null;
    }
  } catch { /* ignore */ }
  return null;
}

let clear: (() => void) | null = null;

export function spotlight(t: SpotTarget, opts: { wait?: number; hold?: number } = {}): void {
  if (typeof document === 'undefined') return;
  clear?.();
  const started = Date.now(); const wait = opts.wait ?? 5000; const hold = opts.hold ?? 6500;
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, timer = 0, ring: HTMLDivElement | null = null, tip: HTMLDivElement | null = null, target: HTMLElement | null = null, stopped = false;

  const stop = () => { stopped = true; cancelAnimationFrame(raf); clearTimeout(timer); ring?.remove(); tip?.remove(); window.removeEventListener('pointerdown', stop, true); if (clear === stop) clear = null; };
  clear = stop;

  const place = () => {
    if (stopped || !target || !ring) return;
    if (!document.contains(target)) { stop(); return; }
    const r = target.getBoundingClientRect(); const pad = 6;
    Object.assign(ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    if (tip) { const below = r.bottom + 70 < window.innerHeight; Object.assign(tip.style, { left: `${Math.max(8, Math.min(window.innerWidth - 248, r.left))}px`, top: below ? `${r.bottom + pad + 8}px` : `${Math.max(8, r.top - pad - 8 - tip.offsetHeight)}px` }); }
    raf = requestAnimationFrame(place);
  };
  const show = (el: HTMLElement) => {
    target = el;
    const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > window.innerHeight - 60) el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    ring = document.createElement('div'); ring.setAttribute('aria-hidden', 'true');
    Object.assign(ring.style, { position: 'fixed', zIndex: '2147483000', pointerEvents: 'none', borderRadius: '12px', border: '2px solid rgb(var(--accent-rgb, 34 211 238))', boxShadow: '0 0 0 4px rgb(var(--accent-rgb, 34 211 238) / 0.18), 0 0 28px rgb(var(--accent-rgb, 34 211 238) / 0.55)', transition: still ? 'none' : 'opacity .25s' });
    if (!still) ring.animate([{ boxShadow: '0 0 0 2px rgb(var(--accent-rgb, 34 211 238) / 0.35), 0 0 12px rgb(var(--accent-rgb, 34 211 238) / 0.4)' }, { boxShadow: '0 0 0 8px rgb(var(--accent-rgb, 34 211 238) / 0.10), 0 0 34px rgb(var(--accent-rgb, 34 211 238) / 0.7)' }], { duration: 900, iterations: Infinity, direction: 'alternate' });
    document.body.appendChild(ring);
    if (t.note) { tip = document.createElement('div'); tip.textContent = t.note.slice(0, 120); tip.setAttribute('role', 'status'); Object.assign(tip.style, { position: 'fixed', zIndex: '2147483001', pointerEvents: 'none', maxWidth: '240px', padding: '8px 10px', borderRadius: '10px', background: 'rgba(9,9,11,.94)', color: '#e4e4e7', border: '1px solid rgb(var(--accent-rgb, 34 211 238) / 0.6)', font: '12px/1.35 system-ui, sans-serif' }); document.body.appendChild(tip); }
    window.addEventListener('pointerdown', stop, true);
    timer = window.setTimeout(stop, hold); place();
  };
  const attempt = () => {
    if (stopped) return;
    const el = find(t); if (el) { show(el); return; }
    if (Date.now() - started < wait) timer = window.setTimeout(attempt, 150); else stop();
  };
  attempt();
}
