// src/lib/designStudio/brushes.ts: brush presets for the freehand Draw tool. A preset is just a size and a few layer settings (opacity, blend,
// line style, glow), so a stroke made with it stays an ordinary item you can recolour, move and restyle afterwards. Pure TypeScript, tested.
import type { Blend, Layer } from './model';
import { cleanShadow, type Shadow } from './effects';

export interface BrushPreset { id: string; name: string; hint: string; /** brush width as a fraction of the page's shorter side */ size: number; opacity: number; blend?: Blend; dash?: 'solid' | 'dashed' | 'dotted'; glow?: boolean }
export const BRUSH_PRESETS: BrushPreset[] = [
  { id: 'pen', name: 'Pen', hint: 'A clean, even line', size: 0.008, opacity: 1 },
  { id: 'marker', name: 'Marker', hint: 'A thick, slightly see-through line', size: 0.024, opacity: 0.92 },
  { id: 'highlighter', name: 'Highlighter', hint: 'A wide see-through band that darkens what is under it', size: 0.042, opacity: 0.5, blend: 'multiply' },
  { id: 'neon', name: 'Neon', hint: 'A glowing line in the brush colour', size: 0.012, opacity: 1, glow: true },
  { id: 'dotted', name: 'Dotted', hint: 'A line of dots', size: 0.014, opacity: 1, dash: 'dotted' },
  { id: 'dashed', name: 'Dashed', hint: 'A line of dashes', size: 0.01, opacity: 1, dash: 'dashed' },
];
export const brushPreset = (id: unknown): BrushPreset => BRUSH_PRESETS.find((p) => p.id === id) ?? BRUSH_PRESETS[0];

/** The layer settings a preset adds to a new stroke. `hex` is the brush colour (the glow matches it). */
export function brushProps(preset: BrushPreset, hex: string): Partial<Layer> {
  const o: Partial<Layer> = { opacity: preset.opacity };
  if (preset.blend) o.blend = preset.blend;
  if (preset.dash && preset.dash !== 'solid') o.dash = preset.dash;
  if (preset.glow) { const fx = cleanShadow({ x: 0, y: 0, blur: 0.45, color: /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#22d3ee', opacity: 1 } satisfies Shadow); if (fx) o.fx = { shadow: fx }; }
  return o;
}
