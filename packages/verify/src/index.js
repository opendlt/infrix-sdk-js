// @infrix/verify — the browser-side check that a portable package is intact (it
// gives no assurance level: verdictText.js), shared by
// the Infrix SDK packages and Nexus (single source of truth: pkg/nexus/web,
// vendored here by scripts/vendor.mjs). Re-exports the verification core; the
// DOM receipt view is available at the './proofReceiptView.js' subpath.
export * from './portableVerifier.js';
export * from './proofReceipt.js';
export * from './canonicalJson.js';
export * from './proofStory.js';
export * from './uxLabels.js';
export * from './verdictText.js';
export * from './stateRootAccumulator.js';
