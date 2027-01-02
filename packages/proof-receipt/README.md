# @infrix/proof-receipt

Check that an Infrix portable proof package is intact and render the receipt of
that check — in the browser or in Node, offline.

## Install (30 seconds)

```sh
npm install @infrix/proof-receipt
```

## One working snippet

```js
import { verifyProof, renderReceipt } from '@infrix/proof-receipt';

const bundle = await (await fetch('/my-proof.infrix.json')).json();

const receipt = await verifyProof(bundle);     // offline: is the package intact?
renderReceipt(receipt, document.getElementById('proof')); // browser only
```

Node:

```js
import { verifyProof, renderReceiptText } from '@infrix/proof-receipt';
const receipt = await verifyProof(bundle);
console.log(renderReceiptText(receipt));
```

## Expected output

`verifyProof` returns a canonical `ProofReceipt`:

```jsonc
{
  "version": "1",
  "status": "partial",
  "summary": "The package is intact: its hashes match and its parts agree. Approval signatures, policy decisions and the anchor were not checked here; run infrix verify.",
  "assurance": {
    "proofLevel": "",
    "governanceLevel": "",
    "label": "",
    "nodeTrusted": false,
    "l0Verified": false,
    "replayVerified": false,
    "witnessQuorumVerified": false
  },
  "warnings": []
}
```

## Proof & assurance

The receipt says what was checked and what was not. It has no assurance level:
whoever changes a package can recompute its hashes, so an intact package is not
yet a verified one. The card keeps raw hashes inside an expandable section so
the headline stays readable.

## Offline vs live

This package works **offline**: it recomputes the package's hashes
(`exportHash`, inclusion proofs, plan/outcome digests, the policy decision
digest, …) and compares its parts, entirely in your runtime.

`infrix verify` also checks the approval signatures and the policy decisions
(up to **L3** offline) and, with `--l0`, the anchor on Accumulate L0 (**L4**).
Pass `{ l0 }` to get the exact command:

```js
const receipt = await verifyProof(bundle, { l0: 'kermit' });
// receipt.verification.command === 'infrix verify <bundle>.infrix.json --l0 kermit'
// receipt.warnings says that the anchor was not looked for
```

## Error handling

`verifyProof` never throws on an invalid proof — it returns a receipt with
`status: "failed"` and the failing checks surfaced as `warnings`. It throws a `TypeError` only when you pass something that is not a
parsed bundle object. Use `validateReceipt(receipt)` to fail closed: it returns
a list of violations (empty means valid) and rejects any receipt that overclaims.

## API

- `verifyProof(bundle, { l0? }): Promise<ProofReceipt>`
- `renderReceipt(receipt, element, { expanded? }): HTMLElement` (browser)
- `validateReceipt(receipt): string[]`
- `renderReceiptText(receipt): string`

The package check and the receipt are the same modules the Nexus app uses — this
package vendors them at build so it ships self-contained.
