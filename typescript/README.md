# @infrix/client

The core TypeScript client for the [Infrix](https://github.com/opendlt/infrix-sdk-js)
governance-first execution platform — intents, reads, and the v4 governance API.

## Install

```sh
npm install @infrix/client
```

## From a sentence to a proof you verified yourself

Start an agent server on your machine with `infrix agent serve`, then:

```ts
import { Infrix } from "@infrix/client";

const infrix = new Infrix();
// One intent → one proof. Helpers return a proof receipt by default.
const receipt = await infrix.app.fromPrompt("escrow releasing on two approvals").prove();
const verdict = await infrix.verify(receipt.bundle, { l0Pin: receipt.l0Pin }); // offline; node never trusted
console.log(verdict.assurance, verdict.verified);
```

`infrix.verify` runs the Go verifier of `infrix verify` in your own process, in Node
or in a browser. It ships in this package as WebAssembly, and it is run only when
its SHA-256 is the one the package was built with. A verdict needs something from
outside the package: the pin of the network it was anchored on (`l0Pin` for a local
run, `l0Network: "kermit"` for the network whose pin the verifier holds itself), or an
Accumulate endpoint (`l0`, Node only: it runs the `infrix` program). Without one,
`intact` says that the hashes match and the parts agree, and `verified` is false.

A bundle from someone else is verified with the same call. Pass it as the text of
its file, because `JSON.parse` rounds a whole number past 2^53.

## Usage

```ts
import { InfrixClient, withGovernanceSugar } from "@infrix/client";

// Submit a governed intent describing a desired outcome; plans, policies,
// approvals, evidence, and anchoring are handled by the Infrix spine. Every
// goal type is one of the node's (see INTENT_GOAL_TYPES), and carries the
// customParams that goal declares: CONTRACT_CALL needs `contract` and `function`.
const client = withGovernanceSugar(
  new InfrixClient("kermit", { actor: "acc://alice.acme", purpose: "demo" }),
);
const result = await client.callContract("acc://alice.acme/counter", "increment");
```

The package also ships the `create-infrix-app` scaffolding CLI:

```sh
npx create-infrix-app my-app
```

## Provenance

Published from `opendlt/infrix-sdk-js` via npm trusted publishing (OIDC) with build
provenance. See [`docs/release/npm-publishing.md`](https://github.com/opendlt/infrix-sdk-js/blob/main/docs/release/npm-publishing.md).

## License

MIT — see [LICENSE](./LICENSE).
