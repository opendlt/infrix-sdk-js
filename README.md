# infrix-sdk-js

**The JavaScript / TypeScript / AssemblyScript SDKs for [Infrix](https://github.com/opendlt) — the policy-governed, identity-native execution fabric on Accumulate.**

> **▶ Try it live, no install:** run a governed flow and have its proof checked at **https://play.infrix.opendlt.org**. Public devnet API:
> **https://devnet.infrix.opendlt.org** (point `@infrix/client` at it).

## What Infrix is, in one sentence

Infrix turns every state change into a **governed intent** that runs through one
canonical path — **intent → policy → approval → outcome → evidence → anchor** —
and emits a portable cryptographic **proof that `infrix verify` re-verifies on
your own machine.** Governance is enforced by construction
(default-deny policy, explicit capabilities, explain traces), not bolted on.

<a id="start-here-prove-it-to-yourself-in-30-seconds"></a>

## Start here: look into a proof in 30 seconds

No wallet, no funding, no account, no node. Install the package check and run it
offline on a **real** Infrix proof package:

```sh
mkdir infrix-taste && cd infrix-taste && npm init -y && npm install @infrix/verify
```

```js
// verify.mjs
import { verifyPortablePackage } from '@infrix/verify';
import { createRequire } from 'node:module';

// @infrix/verify ships a real, known-good portable proof to check against:
const proof = createRequire(import.meta.url)('@infrix/verify/portable-fixture.valid.json');

const result = await verifyPortablePackage(proof);
console.log(result.passed ? 'the package is intact' : 'the package is broken');
for (const c of result.checks) {
  console.log(`  ${c.passed ? '✓' : '✗'} ${c.name}${c.detail ? ' — ' + c.detail : ''}`);
}
```

```sh
node verify.mjs
# the package is intact
#   ✓ version — v4
#   ✓ export_hash — 27d4629d210dc010…
#   ✓ bundle_data — embedded bundle id=ev-nexus-fixture-intent
#   ✓ plan_hash — matches an ApprovalEvidence.PlanHash
#   ✓ outcome_digest
#   ✓ inclusion_proofs …
```

`@infrix/verify` recomputes the package's hashes and compares its parts. It does
**not** check the approval signatures, the policy decisions or the anchor, so an
intact package is not yet a verified proof: whoever changes a package can recompute
its hashes. The full verifier decides the assurance level on your machine, against the
pin of a network or an Accumulate endpoint. It is in the same package as WebAssembly,
for Node and the browser:

```js
import { verifyProof } from '@infrix/verify/verifier';

const report = await verifyProof(textOfTheProofFile, { l0Network: 'kermit' });
console.log(report.verified, report.tier);
```

and it is the `infrix` CLI:

```sh
infrix verify proof.infrix.json                                              # signatures and policies, offline
infrix verify proof.infrix.json --l0 https://kermit.accumulatenetwork.io/v3  # and the anchor
```

## What you can run today (and what needs a node)

Be honest with yourself about the boundary before you start:

| You want to… | Use | Needs an Infrix node? |
|---|---|---|
| Check offline that a proof package is intact (the demo above) | `@infrix/verify` | **No** — runs anywhere |
| Verify a proof: signatures, policies, anchor | `infrix verify` (the CLI) | **No** |
| Render a proof receipt / badges in your UI | `@infrix/proof-receipt`, `@infrix/widgets` | No |
| Submit a governed intent & read state | `@infrix/client` | **Yes** — point it at an Infrix node |
| Author a WASM contract | `@infrix/sdk` (AssemblyScript) or the [`infrix-sdk`](https://github.com/opendlt/infrix-crates) crate (Rust) | to deploy, yes |

> Running governed flows yourself needs an Infrix node. Infrix is **open-core**:
> the SDKs, the [offline verifier](https://github.com/opendlt/infrix-verify), and the [schema](https://github.com/opendlt/infrix-schema)
> are open; the governance runtime / node is the access-gated component. A **public
> devnet endpoint is live at https://devnet.infrix.opendlt.org** — point
> `@infrix/client` at it (or run your own node).

The verifier and fixtures are vendored into the packages, so everything in this
repo builds and tests **standalone**, with no dependency on the Go monorepo.

## Submit a governed intent (needs a node)

Point `@infrix/client` at a network by **name** (`kermit` is the public testnet;
`local` is `http://localhost:8080`) or a full URL, and set the **disclosure
context** (`actor` + `purpose`) up front — the node rejects governed calls
without it, so passing it to the constructor is what makes this run first try:

```sh
npm install @infrix/client
```

```js
// submit.mjs
import { InfrixClient, withGovernanceSugar } from '@infrix/client';

// 'kermit' resolves to the public devnet node; actor+purpose are the disclosure
// context every governed call needs.
const client = new InfrixClient('kermit', {
  actor: 'acc://alice.acme',
  purpose: 'demo',
});

// submitAndWait runs the full spine and returns the outcome + proof references.
const governed = withGovernanceSugar(client);
const r = await governed.callContract('acc://mytoken.acme', 'check_balance', []);
console.log('intent:', r.intentId, 'outcome:', r.outcomeId, 'evidence:', r.evidenceId);
```

If you forget the disclosure context, the node returns a stable, typed
`InfrixUserError` you can catch — but setting it in the constructor (above) is the
frictionless path. To reach a **funded** flow on Kermit, see
[connect-kermit](https://github.com/opendlt/infrix-core/blob/main/docs/connect-kermit.md).

## DIDs & verifiable credentials

`client.credentials` gives you DID + VC ergonomics. Deriving a DID is **offline**
(a DID is a deterministic function of the Accumulate ADI); issuing a credential
calls the node's credential engine and reuses the disclosure context you already
set on the client:

```js
// Offline — no node needed:
const did = client.credentials.createDID('acc://alice.acme', { networkId: 'g1-<64 hex digits>' });
// → "did:infrix:v1:acc:g1-<64 hex digits>:alice.acme"  (the legacy did:infrix:acc://... form is refused by the node)

// Issue a verifiable credential (uses the node's vc.issue):
const vc = await client.credentials.issue({
  subjectDID: did,
  credentialTypes: ['KYCCredential'],
  claims: { tier: '2', country: 'US' },
});

// Assemble a selective-disclosure request revealing only some claims:
const request = client.credentials.presentationRequest({
  credential: vc.id,
  disclose: ['age_over_21'],
  challenge: 'verifier-nonce',
});
```

Selective-disclosure **proof generation** ships in the SDK as the
[`@infrix/prover`](./packages/prover) package — a WebAssembly build of the same
gnark/Groth16 predicate prover the node uses, so a data owner can generate proofs
client-side. The package runs from a committed, integrity-checked WASM asset in a
published install. In a monorepo checkout where the `infrix-core` source is present,
it **rebuilds the WASM from source and fails closed** if that rebuild fails (rather
than silently shipping a stale asset); the committed-asset fallback then requires an
explicit `INFRIX_PROVER_ALLOW_VENDORED=1` opt-in. **Verification** of a proof
envelope is available via `client.predicates.verify(...)`.
`identity` (the `@infrix/client` `identity` namespace) is wallet-signing/session
UX, **not** DID/VC — use `client.credentials` for those.

## Install the CLI

Prebuilt, checksum-verified `infrix` binaries (open-core: the runtime source is
private; the compiled CLI is public):

```sh
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/opendlt/infrix-cli/main/install.sh | sh
```

```powershell
# Windows
iwr -useb https://raw.githubusercontent.com/opendlt/infrix-cli/main/install.ps1 | iex
```

```sh
# Node users, no global install
npx @infrix/cli version
```

Then `infrix doctor`. Releases + verification details: [opendlt/infrix-cli](https://github.com/opendlt/infrix-cli).

## Published packages

| Package | Source | What it is |
|---------|--------|------------|
| [`@infrix/client`](https://www.npmjs.com/package/@infrix/client) | `typescript/` | The core TypeScript client (intents, reads, the v4 governance API) |
| [`@infrix/wallet`](https://www.npmjs.com/package/@infrix/wallet) | `typescript-wallet/` | Wallet / signing integration |
| [`@infrix/sdk`](https://www.npmjs.com/package/@infrix/sdk) | `assemblyscript/` | The AssemblyScript contract SDK |
| [`@infrix/verify`](https://www.npmjs.com/package/@infrix/verify) | `packages/verify` | The check that a portable proof package is intact, in the browser or Node |
| [`@infrix/proof-receipt`](https://www.npmjs.com/package/@infrix/proof-receipt) | `packages/proof-receipt` | Render / read the canonical proof receipt |
| [`@infrix/metamask`](https://www.npmjs.com/package/@infrix/metamask) | `packages/metamask` | MetaMask typed-data signing helpers |
| [`@infrix/widgets`](https://www.npmjs.com/package/@infrix/widgets) | `packages/widgets` | React widget kit (proof receipt, error resolution) |
| [`@infrix/widgets-webcomponent`](https://www.npmjs.com/package/@infrix/widgets-webcomponent) | `packages/widgets-webcomponent` | The same widgets as framework-free Web Components |
| [`@infrix/golden-escrow`](https://www.npmjs.com/package/@infrix/golden-escrow) | `packages/golden-escrow` | One-call golden-escrow demo flow |

## Install

```sh
npm install @infrix/client
# or just the package check, for the browser or Node:
npm install @infrix/verify
```

## Layout

```
typescript/         @infrix/client      (standalone project)
typescript-wallet/  @infrix/wallet      (standalone project)
assemblyscript/     @infrix/sdk         (standalone project)
packages/           @infrix/{verify, proof-receipt, metamask, widgets,
                    widgets-webcomponent, golden-escrow}  (npm workspace)
```

## Build & test

Each project area installs and tests independently:

```sh
cd packages && npm ci && npm test     # the happy-path workspace
cd typescript && npm ci && npm test   # @infrix/client
```

## License

MIT — see [LICENSE](LICENSE).
