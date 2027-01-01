// src/lib/designStudio/history.ts: plain-English names for the steps in the History panel ("Moved Headline", "Added a star"), and text-case helpers.
// Pure, tested. Compares two versions of a design and says what changed.
import type { Doc, Layer } from './model';

const name = (l: Layer): string => (l.kind === 'text' ? `"${(l.text || 'Text').replace(/\s+/g, ' ').slice(0, 18)}"` : l.name === 'border' ? 'the page border' : l.kind === 'image' ? 'the photo' : l.kind === 'icon' ? 'the icon' : l.kind === 'draw' ? 'the drawing' : l.kind === 'poly' ? 'the shape' : l.kind === 'ellipse' ? 'the circle' : 'the box');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function describeChange(prev: Doc | undefined, next: Doc): string {
  if (!prev) return 'Start';
  const pm = new Map(prev.layers.map((l) => [l.id, l])), nm = new Map(next.layers.map((l) => [l.id, l]));
  const added = next.layers.filter((l) => !pm.has(l.id)), removed = prev.layers.filter((l) => !nm.has(l.id));
  if (added.length === 1 && !removed.length) return `Added ${name(added[0])}`; if (added.length > 1 && !removed.length) return `Added ${added.length} items`;
  if (removed.length === 1 && !added.length) return `Deleted ${name(removed[0])}`; if (removed.length > 1 && !added.length) return `Deleted ${removed.length} items`;
  if (added.length || removed.length) return 'Replaced the design';
  const changed = next.layers.filter((l) => !same(l, pm.get(l.id)));
  if (changed.length === 1) {
    const a = pm.get(changed[0].id)!, b = changed[0]; const keys = (Object.keys({ ...a, ...b }) as (keyof Layer)[]).filter((k) => !same(a[k], b[k]));
    const only = (...ks: (keyof Layer)[]) => keys.every((k) => ks.includes(k));
    if (only('x', 'y')) return `Moved ${name(b)}`; if (only('w', 'h', 'x', 'y', 'size')) return `Resized ${name(b)}`; if (only('rot')) return `Turned ${name(b)}`;
    if (only('text')) return `Edited ${name(b)}`; if (only('fill', 'fill2', 'stroke')) return `Changed the colour of ${name(b)}`; if (only('opacity')) return `Faded ${name(b)}`;
    if (only('hidden')) return `${b.hidden ? 'Hid' : 'Showed'} ${name(b)}`; if (only('locked')) return `${b.locked ? 'Locked' : 'Unlocked'} ${name(b)}`;
    if (only('font', 'bold', 'italic', 'underline', 'caps', 'spacing', 'lh', 'align', 'curve')) return `Styled ${name(b)}`;
    if (only('shadow', 'fx')) return `Changed the shadow on ${name(b)}`; if (only('filters', 'adjust')) return `Adjusted ${name(b)}`; if (only('fade')) return `Changed the fade on ${name(b)}`; if (only('paint')) return `Painted the mask on ${name(b)}`; if (only('blend')) return `Changed the blend on ${name(b)}`;
    return `Edited ${name(b)}`;
  }
  if (changed.length > 1) return `Changed ${changed.length} items`;
  if (!same(prev.guides, next.guides)) return 'Changed the page guides'; if (!same(prev.finish, next.finish)) return 'Changed the finish';
  if (prev.palette !== next.palette) return 'Changed the palette'; if (prev.bgStyle !== next.bgStyle || prev.bgColor !== next.bgColor || prev.transparent !== next.transparent) return 'Changed the background';
  if (prev.w !== next.w || prev.h !== next.h) return 'Resized the canvas'; if (prev.title !== next.title) return 'Renamed the design';
  if (!same(prev.layers.map((l) => l.id), next.layers.map((l) => l.id))) return 'Reordered the layers';
  return 'Edit';
}
/** Steps for the panel, newest first: [{ label, back }] where `back` is how many undo presses reach that state. */
export function historySteps(past: Doc[], now: Doc, max = 30): { label: string; back: number }[] {
  const all = [...past, now]; const out: { label: string; back: number }[] = [];
  for (let i = all.length - 1; i >= 1 && out.length < max; i--) out.push({ label: describeChange(all[i - 1], all[i]), back: all.length - 1 - i });
  if (out.length < max && all.length) out.push({ label: 'Start', back: all.length - 1 });
  return out;
}
export type TextCase = 'upper' | 'lower' | 'title' | 'sentence';
export function changeCase(s: string, how: TextCase): string {
  if (how === 'upper') return s.toUpperCase(); if (how === 'lower') return s.toLowerCase();
  if (how === 'title') return s.toLowerCase().replace(/(^|[\s\-"(])([a-z\u00e0-\u024f])/g, (_m, a: string, b: string) => a + b.toUpperCase());
  return s.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z\u00e0-\u024f])/g, (_m, a: string, b: string) => a + b.toUpperCase());
}

/** A text size at which the longest word still fits the box (so "Barbershop" never runs off the poster). Pure: `width` measures one word at a size. */
export function fitWordsSize(words: string[], boxW: number, size: number, width: (word: string, size: number) => number, floor = 12): number {
  let s = Math.max(floor, size); if (!(boxW > 0) || !words.length) return s;
  for (let i = 0; i < 6; i++) { const worst = Math.max(...words.map((w) => width(w, s))); if (!(worst > boxW * 0.94)) break; const next = Math.max(floor, Math.floor((s * boxW * 0.92) / worst)); if (next >= s) break; s = next; }
  return s;
}

/** A label sitting on a pill: makes the pill and its words wide enough for the words on ONE line, shrinking the words only if the page is too narrow.
 *  `pill` and `text` are the two boxes (x, w) and the text size; `width` measures the whole label at a size. Returns the new pill width, text width and size. */
export function fitLabel(pill: { x: number; w: number }, text: { x: number; w: number; size: number }, pageW: number, width: (size: number) => number, margin: number): { pillW: number; textW: number; size: number } {
  const pad = Math.max(4, text.x - pill.x); let size = Math.max(10, text.size); const room = Math.max(40, pageW - margin - pill.x);
  let need = width(size) + pad * 2;
  if (need <= pill.w) return { pillW: pill.w, textW: Math.max(text.w, width(size) + 2), size };
  for (let i = 0; i < 6 && need > room; i++) { size = Math.max(10, Math.floor(size * ((room - pad * 2) / Math.max(1, width(size))) * 0.98)); need = width(size) + pad * 2; if (size <= 10) break; }
  const pillW = Math.min(room, Math.max(pill.w, need)); return { pillW, textW: Math.max(20, pillW - pad * 2 + 2), size };
}
