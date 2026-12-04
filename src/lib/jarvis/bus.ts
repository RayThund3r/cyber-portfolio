// src/lib/jarvis/bus.ts
//
// The assistant's hands. A builder (design studio, website builder) registers a handler for its target; the assistant sends
// small, validated actions. When the builder is not open yet (the assistant had to navigate there first) the actions wait in
// a queue and are delivered, in order, the moment the handler registers. Actions are plain data decided from what the visitor
// typed, never from model output.

export type JarvisTarget = 'studio' | 'builder' | 'game';
export interface JarvisAction { do: string; [k: string]: unknown }
/** A handler returns a short sentence about what it did (or nothing). */
export type JarvisHandler = (a: JarvisAction) => string | void | Promise<string | void>;

interface Item { a: JarvisAction; done: (r: string | void) => void }
interface State { handlers: Partial<Record<JarvisTarget, JarvisHandler>>; queue: Partial<Record<JarvisTarget, Item[]>>; busy: Partial<Record<JarvisTarget, boolean>> }
const st = (): State => {
  const w = globalThis as unknown as { __jarvis?: State };
  return (w.__jarvis ??= { handlers: {}, queue: {}, busy: {} });
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function drain(t: JarvisTarget) {
  const s = st(); if (s.busy[t]) return; s.busy[t] = true;
  try {
    // A small gap between actions lets the builder re-render, so the next action sees what the last one made.
    while (s.handlers[t] && s.queue[t]?.length) { const it = s.queue[t]!.shift()!; let r: string | void = undefined; try { r = await s.handlers[t]!(it.a); } catch { /* one bad action never stops the rest */ } it.done(r); await sleep(90); }
  } finally { s.busy[t] = false; }
}

/** Called by a builder on mount. Returns the function that unregisters it. */
export function registerJarvis(t: JarvisTarget, h: JarvisHandler): () => void {
  const s = st(); s.handlers[t] = h; void drain(t);
  return () => { if (s.handlers[t] === h) delete s.handlers[t]; };
}

/** Called by the assistant. Safe to call before the builder exists. Resolves with what each action reported (empty strings are dropped);
 *  it gives up after 25 s so a builder that never opens cannot leave the chat waiting. */
export function sendJarvis(t: JarvisTarget, actions: JarvisAction[]): Promise<string[]> {
  const s = st(); const out: string[] = [];
  const all = actions.slice(0, 40).map((a) => new Promise<void>((res) => { (s.queue[t] ??= []).push({ a, done: (r) => { if (typeof r === 'string' && r) out.push(r); res(); } }); }));
  void drain(t);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<string[]>((res) => { timer = setTimeout(() => res(out), 25000); });
  return Promise.race([Promise.all(all).then(() => out), giveUp]).finally(() => clearTimeout(timer));
}

export const jarvisReady = (t: JarvisTarget) => !!st().handlers[t];
