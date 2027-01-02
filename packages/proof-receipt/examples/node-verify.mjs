// Example: check in Node that a portable proof package is intact, and print the receipt.
//
//   node examples/node-verify.mjs <bundle.infrix.json>
//
// The check is offline and gives no level. The receipt prints the `infrix verify`
// command that does; pass --l0 <network> to have it check the anchor too.

import fs from 'node:fs';
import { verifyProof, renderReceiptText, validateReceipt } from '@infrix/proof-receipt';

const file = process.argv[2];
if (!file) {
  console.error('usage: node examples/node-verify.mjs <bundle.infrix.json> [--l0 <network>]');
  process.exit(2);
}
const l0Index = process.argv.indexOf('--l0');
const l0 = l0Index >= 0 ? process.argv[l0Index + 1] : undefined;

const bundle = JSON.parse(fs.readFileSync(file, 'utf8'));
const receipt = await verifyProof(bundle, l0 ? { l0 } : {});

console.log(renderReceiptText(receipt));

const violations = validateReceipt(receipt);
if (violations.length) {
  console.error('\nreceipt did not validate:', violations.join('; '));
  process.exit(1);
}
process.exit(receipt.status === 'failed' ? 1 : 0);
