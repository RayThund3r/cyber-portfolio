// Makes a matching pair of push-notification keys. Run: node scripts/vapid.mjs   then copy both lines into your environment (Vercel > Settings > Environment Variables).
// You only need this if you want the same keys on every deploy; otherwise the site makes its own the first time and keeps them in your data store.
import crypto from 'node:crypto';
const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const j = privateKey.export({ format: 'jwk' });
const b = (s) => Buffer.from(s, 'base64url');
console.log('VAPID_PUBLIC_KEY=' + Buffer.concat([Buffer.from([4]), b(j.x), b(j.y)]).toString('base64url'));
console.log('VAPID_PRIVATE_KEY=' + j.d);
console.log('\nKeep VAPID_PRIVATE_KEY secret. Do not commit it to GitHub.');
