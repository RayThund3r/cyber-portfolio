// Compiles the site's real Tailwind CSS (src/app/globals.css) for the browser tests, so screenshots and layout checks look like the real page.
// Uses Tailwind's own compiler (no CLI needed): it reads the class names out of the given source files and builds only those.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const find = () => { for (const p of [root, '/opt/npm-tools']) { try { return require(require.resolve('tailwindcss', { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('tailwindcss not found'); };
const pkgDir = () => { for (const p of [root, '/opt/npm-tools']) { try { return path.dirname(require.resolve('tailwindcss/package.json', { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('tailwindcss not found'); };
async function buildCss(sourceFiles) {
  const { compile } = find(); const dir = pkgDir();
  const css = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
  const loadStylesheet = async (id, base) => {
    const file = id === 'tailwindcss' ? path.join(dir, 'index.css') : id.startsWith('tailwindcss/') ? path.join(dir, id.slice('tailwindcss/'.length) + (id.endsWith('.css') ? '' : '.css')) : path.resolve(base, id);
    return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') };
  };
  const c = await compile(css, { base: path.join(root, 'src/app'), loadStylesheet });
  const cands = new Set();
  for (const f of sourceFiles) { const t = fs.readFileSync(f, 'utf8'); for (const m of t.matchAll(/[^\s"'`<>{}=;]+/g)) cands.add(m[0]); }
  return c.build([...cands]);
}
module.exports = { buildCss };
