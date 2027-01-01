// @infrix/proof-receipt (adoption-10) — one import to check an Infrix portable
// proof package and render the receipt of that check. The check is OFFLINE: it
// answers "is this package intact?" without contacting a server: its hashes
// match and its parts agree. It checks no approval signature, no policy decision
// and no anchor, so its receipt is "partial" and has no level. The Go verifier
// (`infrix verify`) does those.

import { verifyPortablePackage } from './vendor/portableVerifier.js';
import { buildReceiptFromVerifier, validateReceipt, renderReceiptText } from './vendor/proofReceipt.js';
import { mountProofReceipt, buildProofReceiptCard } from './vendor/proofReceiptView.js';

/**
 * verifyProof checks offline that a portable evidence package is intact and
 * returns the receipt of that check: status "partial", no level, or "failed".
 * Pass `{ l0 }` to have the command name the network of the anchor.
 *
 * @param {object} bundle parsed portable evidence package
 * @param {{ l0?: string }} [options]
 * @returns {Promise<import('./index.js').ProofReceipt>}
 */
export async function verifyProof(bundle, options = {}) {
  if (!bundle || typeof bundle !== 'object') {
    throw new TypeError('verifyProof: bundle must be a parsed portable evidence package object');
  }
  const result = await verifyPortablePackage(bundle);

  const opts = {
    evidenceId: typeof bundle.bundleId === 'string' ? bundle.bundleId : undefined,
    verifier: '@infrix/proof-receipt (package check)',
    command: 'infrix verify <bundle>.infrix.json',
  };
  if (options.l0) {
    opts.network = String(options.l0);
    opts.command = `infrix verify <bundle>.infrix.json --l0 ${options.l0}`;
  }

  const receipt = buildReceiptFromVerifier(result, opts);

  // the caller asked about L0, which nothing here looked at
  if (options.l0) {
    receipt.warnings.push(`the L0 anchor was not looked for — run \`${opts.command}\``);
  }
  return receipt;
}

/**
 * renderReceipt mounts the canonical proof-receipt card into a DOM element.
 * Browser-only (requires a document). Raw hashes live in an expandable section.
 *
 * @param {import('./index.js').ProofReceipt} receipt
 * @param {HTMLElement} element
 * @param {{ expanded?: boolean }} [options]
 * @returns {HTMLElement}
 */
export function renderReceipt(receipt, element, options = {}) {
  if (!element) throw new TypeError('renderReceipt: a target element is required');
  return mountProofReceipt(element, receipt, options);
}

export { validateReceipt, renderReceiptText, buildProofReceiptCard };
