# @infrix/widgets

Embed Infrix proof package checks, receipts, Cinema replay, task cards, and
trust-boundary explanations in your app — **checked in-browser.**

```bash
npm install @infrix/widgets
```

```tsx
import {
  InfrixProofReceipt,
  InfrixVerifyButton,
  InfrixCinemaReplay,
  InfrixTrustBoundary,
  InfrixProofStory,
  InfrixTaskCard,
  InfrixErrorResolution,
} from '@infrix/widgets';

<InfrixProofReceipt bundle={bundle} />
<InfrixVerifyButton bundleUrl="/proof.infrix.json" onVerify={(r) => console.log(r.status)} />
<InfrixCinemaReplay story={story} />
<InfrixTrustBoundary receipt={receipt} />
```

`react` and `react-dom` (>= 18) are peer dependencies. A framework-neutral Web
Component build lives in [`@infrix/widgets-webcomponent`](../widgets-webcomponent).

## Honest by construction

- **The check runs in the browser.** Nothing is sent anywhere unless you
  explicitly pass an `l0` verification endpoint — by default no proof payload
  leaves the page.
- **An intact package is not called verified.** The check recomputes the hashes of
  a package and compares its parts. It checks no approval signature, no policy
  decision and no anchor, so the widget says so, gives no assurance level and names
  the command that does: `infrix verify`.
- **No green badge unless it was earned.** Assurance badges are data-gated by the
  same canonical UX label fixture Nexus and the SDK use, and this check earns none.
- **Somebody else's verdict is named as theirs**: the level a story or a receipt
  states, and the answer of an `l0` endpoint.

## Every component supports

`theme` (`light` | `dark` | `auto`), `variant` (`full` | `compact`), mobile
layout, accessibility labels, `onVerify`, `onError`, and **no external telemetry**.
Styles are injected once under a scoped `.iw-widget` root (every class is
`iw-`-prefixed) so they cannot collide with — or be broken by — your app's CSS.
You can instead link the stylesheet:

```ts
import '@infrix/widgets/styles.css';
```

## Live L0 verification

To ask about the L0 anchor live, pass `l0` — a verification-backend URL you control
(e.g. an `infrix verify` service). The bundle is POSTed to it ONLY then, and the
widget names the answer as the endpoint's:

```tsx
<InfrixProofReceipt bundle={bundle} l0="https://verify.example/l0" />
```

The endpoint must return `{ "l0Verified": boolean, "network"?: string }`.

## The verifier core

The framework-neutral verifier is exported for non-React use:

```ts
import { verifyBundle, verifyStory, verifyReceiptResult } from '@infrix/widgets/verifier';
const result = await verifyStory(shareBundle);
console.log(result.status);      // "partial": intact, or "failed"
console.log(result.honestLabel); // what was checked, and what was not
```
