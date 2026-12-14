// src/lib/pwa/offlinePage.ts — the page people see when they open the site with no connection. One self-contained HTML document:
// no scripts or styles from the network (they would not load either), so it looks right even with no signal at all.

// Only ways to get in touch. The street address is left out on purpose: the owner can hide it on the public site (Admin -> Settings).
export interface OfflineContact { name?: string; phone?: string; whatsapp?: string; email?: string; hours?: string }

const h = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');

/** A number the dialer understands: international form for 256..., otherwise as typed (digits only). */
export function telHref(raw: string): string {
  const d = digits(raw);
  if (d.length < 7) return '';
  return 'tel:' + (/^256\d{9}$/.test(d) || String(raw).trim().startsWith('+') ? '+' + d : d);
}

export function offlineHtml(c: OfflineContact = {}): string {
  const name = (c.name || '').trim() || 'System Portfolio';
  const phone = (c.phone || '').trim() || (c.whatsapp || '').trim();
  const wa = digits(c.whatsapp);
  const tel = telHref(phone);
  const rows: string[] = [];
  const shown = /^256\d{9}$/.test(phone) ? '+' + phone : phone;
  if (tel) rows.push(`<li><span>Call</span><a href="${h(tel)}">${h(shown)}</a></li>`);
  if (wa.length >= 9) rows.push(`<li><span>WhatsApp</span><a href="https://wa.me/${h(wa)}">+${h(wa)}</a></li>`);
  if (c.email) rows.push(`<li><span>Email</span><a href="mailto:${h(c.email)}">${h(c.email)}</a></li>`);
  if (c.hours) rows.push(`<li><span>Hours</span><b>${h(c.hours)}</b></li>`);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#09090b"><meta name="robots" content="noindex"><link rel="icon" href="data:,">
<title>You are offline | ${h(name)}</title>
<style>
*{box-sizing:border-box}html{background:#09090b}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:max(20px,env(safe-area-inset-top)) 20px max(20px,env(safe-area-inset-bottom));background:#09090b;color:#e4e4e7;font:16px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
main{width:100%;max-width:440px;border:1px solid #27272a;border-radius:14px;padding:26px 22px;background:#0f0f12}
.tag{display:inline-flex;align-items:center;gap:8px;font-size:12px;color:#fbbf24;border:1px solid rgba(251,191,36,.35);border-radius:999px;padding:3px 12px}
.tag i{width:7px;height:7px;border-radius:50%;background:#fbbf24;display:inline-block}
h1{font:700 24px/1.25 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:16px 0 8px;color:#f4f4f5}
p{margin:0 0 18px;color:#a1a1aa;font-size:14px}
ul{list-style:none;margin:0 0 20px;padding:0;border-top:1px solid #27272a}
li{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid #27272a;font-size:14px}
li span{color:#71717a;flex:none}li a,li b{color:#22d3ee;text-align:right;font-weight:600;text-decoration:none;word-break:break-word}li b{color:#e4e4e7}
button{width:100%;min-height:46px;border:0;border-radius:10px;background:#22d3ee;color:#04141a;font:700 15px ui-sans-serif,system-ui,sans-serif;cursor:pointer}
button:focus-visible,a:focus-visible{outline:2px solid #22d3ee;outline-offset:3px}
small{display:block;margin-top:14px;color:#52525b;font-size:12px;text-align:center}
</style></head><body>
<main>
<span class="tag"><i></i>OFFLINE</span>
<h1>You are not connected</h1>
<p>${h(name)} needs an internet connection to load this page. Check your data or Wi-Fi and try again. You can also reach us another way:</p>
${rows.length ? `<ul>${rows.join('')}</ul>` : ''}
<button type="button" id="retry">Try again</button>
<small id="state" role="status" aria-live="polite">This page reloads by itself when you are back online.</small>
</main>
<script>
(function(){var s=document.getElementById('state');
document.getElementById('retry').addEventListener('click',function(){if(navigator.onLine){location.reload()}else{s.textContent='Still no connection. Try again in a moment.'}});
addEventListener('online',function(){s.textContent='Back online. Loading...';try{sessionStorage.removeItem('sysRetry')}catch(e){}location.reload()});
// The browser can say "online" a moment before the network really works (Wi-Fi joined, no data yet). If this page was served while
// the browser believes it is online, try again after growing pauses (2, 4, 8, 15, 30, 60 s), then stop so the battery is not drained.
var n=0,t=0;try{var v=(sessionStorage.getItem('sysRetry')||'').split(':');n=+v[0]||0;t=+v[1]||0}catch(e){}
if(Date.now()-t>120000)n=0;
if(navigator.onLine&&n<6){s.textContent='Connecting...';setTimeout(function(){try{sessionStorage.setItem('sysRetry',(n+1)+':'+Date.now())}catch(e){}location.reload()},[2,4,8,15,30,60][n]*1000)}})();
</script>
</body></html>`;
}
