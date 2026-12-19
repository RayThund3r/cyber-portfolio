// src/components/builder/PremiumExtras.tsx: shown next to the download button. With a pass: the domain for the SEO pack and deploy kit. Without: what a pass adds.
'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import PremiumDialog from '@/components/premium/PremiumDialog';
import { usePremium } from '@/components/premium/usePremium';
import { lsGet, lsSet } from './lib';

export const domainKey = (id: string) => `sys_domain_${id}`;

export default function PremiumExtras({ project }: { project: { id: string; key: string } }) {
  const p = usePremium(project);
  const [domain, setDomain] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => { setDomain(lsGet(domainKey(project.id)) || ''); }, [project.id]);
  if (!p.data || (!p.data.enabled && !p.data.ent.owner)) return null;
  const seo = p.has('seo'), deploy = p.has('deploy');
  const save = (v: string) => { setDomain(v); lsSet(domainKey(project.id), v.trim()); };

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-left text-xs">
      {seo || deploy ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-semibold text-emerald-300"><Icon name="check" size={14} />Premium extras are in your download</div>
          <ul className="list-inside list-disc text-zinc-400">
            {seo && <li>SEO pack: sitemap, robots file, Google business data, share tags and a checklist</li>}
            {deploy && <li>Deploy kit: Netlify, Vercel and Cloudflare files and a custom domain guide</li>}
          </ul>
          <label className="block text-zinc-300">Your website address (optional, you can add it later)
            <input className="mt-1 min-h-11 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-base text-zinc-100 placeholder-zinc-600 focus:border-cyan-400 focus:outline-none sm:text-sm" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="www.yourbusiness.com" maxLength={120} value={domain} onChange={(e) => save(e.target.value)} />
          </label>
          <p className="text-zinc-500">Without an address the files use YOUR-DOMAIN.com and the checklist tells you where to replace it.</p>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <Icon name="star" size={16} className="mt-0.5 shrink-0 text-cyan-300" />
          <div className="min-w-0 flex-1"><div className="font-semibold text-zinc-200">Get found on Google and go live faster</div><div className="text-zinc-400">Premium adds an SEO pack and a hosting kit to this download, plus version history and more pictures.</div></div>
          <button type="button" onClick={() => setOpen(true)} className="min-h-11 shrink-0 rounded-lg border border-cyan-400/50 px-3 font-semibold text-cyan-300">See Premium</button>
        </div>
      )}
      {open && <PremiumDialog open scope="builder" project={project} focus="seo" onClose={() => setOpen(false)} onChanged={() => p.reload()} />}
    </div>
  );
}
