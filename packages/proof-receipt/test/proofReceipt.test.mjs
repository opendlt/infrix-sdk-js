// @infrix/proof-receipt tests (adoption-10): the package imports, the one-call
// happy path calls a known-good bundle intact and not verified, a forged one too,
// receipts validate, a malformed bundle fails closed, and the receipt renders.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { verifyProof, validateReceipt, renderReceipt, renderReceiptText } from '../index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// @infrix/verify (workspace sibling, drift-fenced) holds the sample proof.
const fixturePath = path.join(here, '..', '..', 'verify', 'src', 'portable-fixture.valid.json');
const bundle = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));

test('the package imports and exposes its API', () => {
  assert.equal(typeof verifyProof, 'function');
  assert.equal(typeof renderReceipt, 'function');
  assert.equal(typeof validateReceipt, 'function');
  assert.equal(typeof renderReceiptText, 'function');
});

// forged-package.json was written by hand: no node, no run, the word "none" as signature, an anchor transaction that does not exist. Its hashes were
// recomputed, so the check passes it, as it passes a real package, and neither receipt may say "verified" or state a level.
// forged-chain and forged-batch were written by hand too, with consistent proofs: the verifier itself finds them intact, at L0/ungoverned and at L3/G0.
const forged = ['forged-package', 'forged-chain', 'forged-batch'].map((n) => [n, JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'verify', 'test', 'fixtures', `${n}.json`), 'utf8'))]);
for (const [name, pkg] of [['a known-good bundle', bundle], ...forged]) {
  test(`verifyProof calls ${name} intact, not verified`, async () => {
    const receipt = await verifyProof(pkg);
    assert.equal(receipt.status, 'partial', receipt.warnings.join('; '));
    assert.equal(receipt.assurance.proofLevel + receipt.assurance.governanceLevel + receipt.assurance.label, '');
    assert.equal(receipt.assurance.l0Verified, false, 'offline never claims L0');
    assert.match(receipt.summary, /^The package is intact: .* were not checked here; run infrix verify\.$/);
    assert.deepEqual(validateReceipt(receipt), [], 'the receipt validates');
    const text = renderReceiptText(receipt);
    assert.match(text, /^PARTLY CHECKED/);
    assert.ok(!/\bverified\b|\b[LG][1-4]\b/i.test(text.replace(/^(L0 anchor|Replay|Witness quorum):.*$/gm, '')), text);
  });
}

test('offline vs live labeling is honest when an l0 endpoint is given', async () => {
  const receipt = await verifyProof(bundle, { l0: 'kermit' });
  assert.equal(receipt.assurance.l0Verified, false, 'offline package never inflates to L4');
  assert.match(receipt.verification.command, /--l0 kermit/);
  assert.ok(
    receipt.warnings.some((w) => /the L0 anchor was not looked for/.test(w)),
    'the receipt says that the anchor was not looked for',
  );
});

test('a malformed bundle fails closed (no false verified)', async () => {
  const broken = JSON.parse(JSON.stringify(bundle));
  broken.exportHash = '00'.repeat(32); // break the export hash
  const receipt = await verifyProof(broken);
  assert.equal(receipt.status, 'failed');
  assert.equal(receipt.assurance.l0Verified, false);
});

test('rejects a non-object bundle with a typed error', async () => {
  await assert.rejects(() => verifyProof('not-a-bundle'), /must be a parsed portable evidence package/);
});

test('renderReceipt mounts a card into a DOM element', async () => {
  installFakeDom();
  const receipt = await verifyProof(bundle);
  const host = document.createElement('div');
  const card = renderReceipt(receipt, host);
  assert.ok(card, 'a card element is returned');
  assert.ok(host.children.length > 0, 'the card is mounted into the host');
  uninstallFakeDom();
});

// --- minimal FakeDom (no browser) ---
let savedDoc;
function installFakeDom() {
  savedDoc = globalThis.document;
  class FakeNode {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.children = [];
      this.dataset = {};
      this.attributes = {};
      this._className = '';
      this.textContent = '';
    }
    get className() { return this._className; }
    set className(v) { this._className = v || ''; }
    appendChild(c) { this.children.push(c); return c; }
    replaceChildren(...k) { this.children = k.slice(); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
  }
  globalThis.document = { createElement: (t) => new FakeNode(t) };
}
function uninstallFakeDom() {
  globalThis.document = savedDoc;
}
