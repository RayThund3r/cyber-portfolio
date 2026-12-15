// Subresource Integrity for the Bootstrap files that classic-template exports load from the jsDelivr CDN.
// Empty = no `integrity` attribute is emitted (the files are then trusted on the CDN's say-so). Fill it with:   node scripts/vendor-bootstrap.mjs
// (that script also bundles Bootstrap into public/vendor/bootstrap, after which exports are fully self-contained and don't use the CDN at all).
export const BS_SRI: { css: string; js: string } = { css: '', js: '' };
