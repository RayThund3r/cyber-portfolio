// src/lib/securityTxt.ts: the body of /.well-known/security.txt (RFC 9116), so researchers know where to report a problem.
// Pure: the route passes the site address, the owner's email and "now". Expires is always 180 days ahead (RFC 9116 says at most a year).
export function securityTxt(opts: { siteUrl: string; email: string; now?: Date }): string {
  const base = opts.siteUrl.replace(/\/+$/, '');
  const now = opts.now ?? new Date();
  const exp = new Date(now.getTime() + 180 * 86_400_000);
  const email = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(opts.email) ? opts.email : '';
  return [
    '# Found a security problem on this site? Please tell us first and give us a reasonable time to fix it.',
    '# Do not access other people\'s data, and do not run denial-of-service or spam tests. Good-faith reports are welcome and appreciated.',
    `Contact: ${email ? 'mailto:' + email : base + '/contact'}`,
    ...(email ? [`Contact: ${base}/contact`] : []),
    `Expires: ${exp.toISOString().replace(/\.\d{3}Z$/, 'Z')}`,
    'Preferred-Languages: en',
    `Canonical: ${base}/.well-known/security.txt`,
    '',
  ].join('\n');
}
