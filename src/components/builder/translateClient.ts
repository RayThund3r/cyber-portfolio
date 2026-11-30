// Runs the translator: collects the site's texts, sends them in small batches, and applies the result as ONE undoable edit.
import { batches, collectSlots, getLang, setLang, LANGUAGES } from '@/lib/builder/translate';
import type { EditorApi } from './editorApi';
import { post } from './lib';

export async function translateSite(api: EditorApi, lang: string, onStep?: (done: number, total: number) => void): Promise<{ count: number }> {
  const probe = JSON.parse(JSON.stringify(api.cfg));
  const slots = collectSlots(probe);
  const groups = batches(slots);
  const results: string[] = new Array(slots.length);
  let done = 0;
  onStep?.(0, groups.length);
  for (const g of groups) {
    const d = await post('/api/builder/ai', { mode: 'translate', id: api.projectId, key: api.projectKey, lang, texts: g.map((i) => slots[i].text) });
    g.forEach((i, k) => { results[i] = String(d.texts[k] ?? slots[i].text).slice(0, slots[i].max); });
    onStep?.(++done, groups.length);
  }
  // apply to the live config in one edit (the order of slots is stable because the structure has not changed)
  api.edit('translate', (c) => {
    const live = collectSlots(c);
    if (live.length === slots.length) live.forEach((s, i) => { if (results[i]) s.set(results[i]); });
    setLang(c, lang);
  });
  return { count: slots.length };
}
export { getLang, LANGUAGES };
