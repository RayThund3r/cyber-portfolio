const H = require('./server-setup.cjs'); const W = H.req('utils/chatEngine/webAnswer');
for (const q of process.argv.slice(2)) { const p = W.parseQuestion(q); console.log(q.padEnd(40), '|', p.kind.padEnd(9), '| topic:', JSON.stringify(p.topic), '| must:', p.must.join(','), '| asks:', p.asks.join(',')); }
