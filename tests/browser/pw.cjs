// Resolves Playwright / sharp whether they are installed in the project or globally.
const tryReq = (n) => { try { return require(n); } catch (e) { return require('/home/claude/.npm-global/lib/node_modules/' + n); } };
module.exports = { chromium: tryReq('playwright').chromium, sharp: () => tryReq('sharp') };
