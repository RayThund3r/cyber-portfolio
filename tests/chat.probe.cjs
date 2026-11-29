// Probe: prints source + reply start for many queries. Usage: node tests/chat.probe.cjs "q1" "q2" ... (or no args = built-in list from tests/chat.queries.json)
const H = require('./server-setup.cjs');
global.fetch = async () => { throw new Error('offline'); };
const E = H.req('utils/chatEngine/index');
const mem = () => ({ interactionCount: 0, lastTopic: 'general', userContext: {}, conversationHistory: [] });
const qs = process.argv.length > 2 ? process.argv.slice(2) : require('./chat.queries.json').map((x) => x[0]);
(async () => { for (const q of qs) { try { const r = await E.processChatQuery(q, 'FRIENDLY', mem(), {}); console.log(`${(r.source || '?').padEnd(14)} | ${q.padEnd(46)} | ${String(r.reply).replace(/\s+/g, ' ').slice(0, 95)}`); } catch (e) { console.log('CRASH', q, e.message); } } })();
