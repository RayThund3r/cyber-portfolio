// src/utils/chatEngine/ownerKnowledge.ts
//
// Turns what the owner types into Admin > Content (prices, packages, FAQ, promise, service areas, remote support) into
// assistant answers. Before this, those facts reached only the AI model's prompt, so the built-in assistant (used whenever AI is off
// or busy) kept saying "pricing depends on the job" even after real prices were published. Rebuilt on every content change.

import type { KnowledgeEntry } from './types';
import type { SiteContent } from '@/lib/siteContent';

const ugx = (n: number) => `UGX ${Math.round(n).toLocaleString('en-US')}`;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const uniq = (a: string[]) => a.map((x) => x.trim()).filter((x, i, l) => x && l.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
const ASK = ['Get a quote', 'Send my question to the owner'];

/** Entries use the "taught:" prefix so they rank as the owner's own words (see retriever.ts). */
export function ownerEntries(c: SiteContent): KnowledgeEntry[] {
  const out: KnowledgeEntry[] = [];
  const NOTE = 'The final price is confirmed after a look at the job.';

  const prices = c.prices.filter((p) => p.shown && p.name);
  prices.forEach((p) => {
    const range = p.from && p.to && p.to > p.from ? `${ugx(p.from)} to ${ugx(p.to)}` : p.from ? `from ${ugx(p.from)}` : '';
    if (!range) return;
    const reply = `**${p.name}**: ${range}.${p.note ? ' ' + p.note.trim().replace(/\.?$/, '.') : ''} ${NOTE}`;
    out.push({
      id: `taught:owner-price-${p.id}`, domain: 'PRICING_RATES', title: `${p.name} price`,
      keywords: uniq([p.name, `${p.name} price`, `price of ${p.name}`, `${p.name} cost`, `how much is ${p.name}`, `how much for ${p.name}`, `${p.name} price in uganda`]),
      content: `${p.name}: ${range}. ${p.note || ''} ${NOTE}`, reply, expert: `PRICE // ${p.name}: ${range}`, suggestions: ASK,
    });
  });
  if (prices.length) {
    const groups = new Map<string, string[]>();
    prices.forEach((p) => { const r = p.from ? (p.to && p.to > p.from ? `${ugx(p.from)} to ${ugx(p.to)}` : `from ${ugx(p.from)}`) : ''; if (r) groups.set(p.group || 'Prices', [...(groups.get(p.group || 'Prices') || []), `${p.name}: ${r}`]); });
    const lines = [...groups.entries()].map(([g, l]) => `**${g}**\n${l.slice(0, 8).map((x) => `- ${x}`).join('\n')}`).join('\n\n');
    out.push({
      id: 'taught:owner-prices', domain: 'PRICING_RATES', title: 'Price list',
      keywords: ['prices', 'price list', 'pricelist', 'rates', 'how much', 'how much do you charge', 'what do you charge', 'cost', 'costs', 'charges', 'your prices', 'what are your prices', 'how much do you charge for repairs'],
      content: 'PRICES: ' + prices.map((p) => `${p.name} ${p.from ? ugx(p.from) : ''}`).join('; '),
      reply: `Here are my current prices:\n\n${clip(lines, 1400)}\n\n${NOTE} Tell me the **device and fault** for a closer figure.`, expert: 'PRICES // ' + prices.slice(0, 8).map((p) => `${p.name}${p.from ? ' ' + ugx(p.from) : ''}`).join(' | '), suggestions: ASK,
    });
  }

  const pk = c.packages.filter((k) => k.shown && k.name);
  pk.forEach((k) => {
    const bits = [k.from ? `from ${ugx(k.from)}` : '', k.turnaround ? `ready in ${k.turnaround}` : ''].filter(Boolean).join(', ');
    const inc = k.includes.length ? `\n\nIncludes:\n${k.includes.slice(0, 8).map((i) => `- ${i}`).join('\n')}` : '';
    out.push({
      id: `taught:owner-package-${k.id}`, domain: k.kind === 'repair' ? 'HARDWARE_REPAIR' : k.kind === 'design' ? 'DESIGN_BRANDING' : 'WEB_DEV', title: `${k.name} package`,
      keywords: uniq([k.name, `${k.name} package`, `${k.name} price`, `how much is ${k.name}`, `what is in ${k.name}`, `what does ${k.name} include`]),
      content: `Package ${k.name}: ${k.blurb} ${bits}. ${k.includes.join('; ')}`, reply: `**${k.name}**${k.popular ? ' (most popular)' : ''}${bits ? ': ' + bits : ''}.\n${k.blurb}${inc}\n\nYou can pick it on the **Services** page.`,
      expert: `PACKAGE // ${k.name} ${bits}`, suggestions: ['Open services', ...ASK],
    });
  });
  if (pk.length) out.push({
    id: 'taught:owner-packages', domain: 'PRICING_RATES', title: 'Packages',
    keywords: ['packages', 'package', 'package deals', 'packages and prices', 'bundles', 'bundle', 'fixed price', 'fixed prices', 'deals', 'offers', 'do you have packages', 'what packages do you have', 'special offers'],
    content: 'PACKAGES: ' + pk.map((k) => `${k.name} ${k.from ? ugx(k.from) : ''}`).join('; '),
    reply: `Fixed-price packages right now:\n${pk.slice(0, 8).map((k) => `- **${k.name}**${k.from ? ` from ${ugx(k.from)}` : ''}${k.turnaround ? `, ${k.turnaround}` : ''}${k.blurb ? `: ${clip(k.blurb, 90)}` : ''}`).join('\n')}\n\nSee them all on the **Services** page.`,
    expert: 'PACKAGES // ' + pk.map((k) => k.name).join(' | '), suggestions: ['Open services', ...ASK],
  });

  c.faqs.filter((f) => f.shown && f.q && f.a).forEach((f) => {
    const q = f.q.replace(/[?!.]+$/, '').trim();
    out.push({ id: `taught:owner-faq-${f.id}`, domain: 'GENERAL_QA', title: q, keywords: uniq([q, f.q]), content: `${f.q} ${f.a}`, reply: f.a.trim(), expert: f.a.trim(), suggestions: ASK });
  });

  if (c.promise.enabled && c.promise.points.length) {
    out.push({
      id: 'taught:owner-promise', domain: 'GENERAL_QA', title: c.promise.title || 'My promise',
      keywords: uniq([c.promise.title, 'guarantee', 'my promise', 'your promise', 'warranty', 'do you give a warranty', 'do you offer a guarantee', 'refund', 'money back', 'can i trust you', 'is it safe', 'what do you promise']),
      content: `${c.promise.title}: ${c.promise.points.join('; ')}`, reply: `${c.promise.title || 'What you can count on'}:\n${c.promise.points.map((p) => `- ${p}`).join('\n')}`, expert: `PROMISE // ${c.promise.points.join(' | ')}`, suggestions: ASK,
    });
  }

  if (c.local.areas || c.local.directions) {
    out.push({
      id: 'taught:owner-areas', domain: 'CONTACT', title: 'Areas served and directions',
      keywords: ['areas', 'areas you serve', 'where do you serve', 'do you come to me', 'do you deliver', 'do you do home visits', 'home visit', 'directions', 'how do i get there', 'how do i find you', 'which areas', 'service area', 'do you come to', 'pickup', 'delivery'],
      content: `Areas served: ${c.local.areas}. Directions: ${c.local.directions}`,
      reply: `${c.local.areas ? `**Areas I cover:** ${c.local.areas}.` : ''}${c.local.directions ? `\n\n**Finding me:** ${c.local.directions}` : ''}${c.local.mapsUrl ? `\n\nMap: ${c.local.mapsUrl}` : ''}`.trim(), expert: `AREAS // ${c.local.areas}`, suggestions: ['Open contact section', ...ASK.slice(1)],
    });
  }

  if (!c.remote.enabled) out.push({
    id: 'taught:owner-remote-off', domain: 'HARDWARE_REPAIR', title: 'Remote support is off',
    keywords: ['remote support', 'remote', 'fix remotely', 'remote fix', 'fix my pc remotely', 'fix my pc over the internet', 'teamviewer', 'anydesk', 'online repair', 'remote repair', 'can you fix my pc remotely'],
    content: 'Remote support is currently switched off.', reply: 'Remote support is **switched off right now**. Send a normal repair request, or bring the device in, and I will look at it properly.', expert: 'REMOTE // off', suggestions: ['Book a repair', 'Open contact section'],
  });
  return out;
}
