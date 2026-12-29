// src/lib/builder/year.ts: keeps a customer site's copyright line current without the owner editing it every January.
// The footer text is stored as typed ("© 2026 Brand. All rights reserved."). When a visitor opens the site, the year at the START of that line
// is brought up to date: "© 2026 ..." shows the current year, "© 2019-2026 ..." keeps its first year and ends in the current one.
// Only a leading year right after ©, (c) or "Copyright" is touched, never a year elsewhere in the sentence, and never a year in the future.
const LEAD = /^(\s*(?:©|\(c\)|copyright(?:\s*©)?)\s*)(20\d\d)(?:(\s*[-–—]\s*)(20\d\d))?/i;

/** Pure version (used for new templates and by the tests). */
export function rollCopyrightYear(text: string, nowYear: number): string {
  const m = LEAD.exec(text);
  if (!m) return text;
  const first = Number(m[2]);
  const last = m[4] ? Number(m[4]) : first;
  if (last >= nowYear || first > nowYear) return text;
  const head = m[1];
  return m[4] ? `${head}${m[2]}${m[3]}${nowYear}${text.slice(m[0].length)}` : `${head}${nowYear}${text.slice(m[0].length)}`;
}

/** The same logic as plain browser JavaScript, appended to every generated site's script. Kept as a string because it runs on the customer's site. */
export const ROLL_YEAR_JS = `
  (function(){var Y=new Date().getFullYear(),R=/^(\\s*(?:\\u00a9|\\(c\\)|copyright(?:\\s*\\u00a9)?)\\s*)(20\\d\\d)(?:(\\s*[-\\u2013\\u2014]\\s*)(20\\d\\d))?/i;
    d.querySelectorAll('.site-footer .small').forEach(function(el){if(el.children.length)return;var t=el.textContent,m=R.exec(t);if(!m)return;var a=+m[2],b=m[4]?+m[4]:a;if(b>=Y||a>Y)return;
      el.textContent=m[1]+(m[4]?m[2]+m[3]:'')+Y+t.slice(m[0].length)})})();`;
