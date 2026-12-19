// src/lib/premium/deploy.ts: the Premium "Deploy kit": hosting files and a step-by-step guide for putting an exported site online (pure).
// It sets security headers but deliberately NO Content-Security-Policy: sites can contain the owner's own scripts, embeds and fonts, and a blanket policy would break them.
import { cleanDomain } from './seo';

const name = (s: unknown) => String(s ?? '').replace(/[<>`$\\]/g, ' ').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'your website';
const SEC: Array<[string, string]> = [
  ['X-Content-Type-Options', 'nosniff'], ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['X-Frame-Options', 'SAMEORIGIN'], ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'],
];

export function buildDeployKit(siteName: unknown, domainIn?: unknown): { files: Array<{ name: string; text: string }> } {
  const n = name(siteName); const dom = cleanDomain(domainIn); const host = dom.replace(/^https:\/\//, '');
  const headersFile = ['/*', ...SEC.map(([k, v]) => `  ${k}: ${v}`), '/css/*', '  Cache-Control: public, max-age=3600', '/js/*', '  Cache-Control: public, max-age=3600', ''].join('\n');
  const vercel = JSON.stringify({ cleanUrls: false, trailingSlash: false, headers: [{ source: '/(.*)', headers: SEC.map(([key, value]) => ({ key, value })) }, { source: '/(css|js)/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600' }] }] }, null, 2) + '\n';
  const netlify = ['[build]', '  publish = "."', '', '[[headers]]', '  for = "/*"', '  [headers.values]', ...SEC.map(([k, v]) => `    ${k} = "${v}"`), ''].join('\n');
  const guide = [
    `# Putting ${n} online`, '',
    'Your site is plain files, so any static host can serve it. Pick one. All of these have a free plan that is enough for a business website.', '',
    '## Option A: Netlify (easiest, no account tools needed)',
    '1. Unzip this download on your computer.', '2. Go to app.netlify.com/drop and drag the whole folder onto the page.', '3. You get a working address straight away. Open it on your phone to check.', '',
    '## Option B: Cloudflare Pages',
    '1. In Cloudflare open Workers and Pages, then Create, then Pages, then "Upload assets".', '2. Upload the unzipped folder and press Deploy.', '',
    '## Option C: Vercel',
    '1. Install the Vercel tool or use their dashboard "Add new project" with a GitHub repository that holds these files.', '2. Leave the build command empty and the output folder as the root.', '',
    '## Option D: GitHub Pages',
    '1. Create a repository and upload these files to it.', '2. In Settings open Pages, choose the main branch and the root folder, and save.', '(The `.nojekyll` file in this kit stops GitHub from changing your files.)', '',
    '## Using your own domain',
    dom ? `You entered ${host}. In your host's dashboard add that domain to the project, then add the DNS records the host shows you at the company where you bought the domain.` : 'In your host\'s dashboard add your domain to the project, then add the DNS records the host shows you at the company where you bought the domain.',
    '1. Buy the domain (for example from a registrar you trust), or use one you already own.', '2. Add it in the host dashboard. The host tells you exactly which records to create (usually one `A` or `CNAME` record).',
    '3. Wait. DNS changes can take from a few minutes to a day. HTTPS switches on by itself once the domain works.', '',
    dom ? `The \`CNAME\` file in this kit contains ${host} for GitHub Pages. Delete it if you use another host.` : 'If you use GitHub Pages and a custom domain, create a file called `CNAME` that contains only your domain, for example `www.yourbusiness.com`.', '',
    '## What the other files do',
    '- `_headers`, `vercel.json` and `netlify.toml`: safe browser headers and short caching. Each host reads only its own file, so you can leave the others in place.',
    '- `.nojekyll`: for GitHub Pages only.', '',
    '## After it is live',
    '1. Open the site on your phone and on a computer. Click every menu item and button.', '2. Send the link to yourself on WhatsApp and check how the preview looks.', '3. Keep this zip as your backup. To change the site later, edit it in the builder and upload the new files.', '',
  ].join('\n');
  const files = [{ name: 'DEPLOY.md', text: guide }, { name: '_headers', text: headersFile }, { name: 'vercel.json', text: vercel }, { name: 'netlify.toml', text: netlify }, { name: '.nojekyll', text: '' }];
  if (dom) files.push({ name: 'CNAME', text: host + '\n' });
  return { files };
}
