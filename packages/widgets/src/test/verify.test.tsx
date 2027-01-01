// @infrix/widgets — verification core tests (nextux-09).
//
// What the checks of this package pass is intact, and nothing says more: no level of
// its own, no "verified", no positive (green) badge, for a real package, a package
// written by hand, a story and a receipt.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { assuranceState, badges, verifyBundle, verifyStory, verifyReceiptResult } from '../verifier.js';
import { canonicalBadges } from '../shared.js';
import { loadSampleBundle, loadForgedPackage, FORGED, decodeBundleFile, tamperedBundle } from './fixtures.js';

test('a story is intact, and its level is what it states of itself', async () => {
  const r = await verifyStory(loadSampleBundle());
  assert.equal(r.ran, true);
  assert.equal(r.intact, true);
  assert.equal(r.status, 'partial');
  assert.equal(r.statedLevel, 'L3/G2');
  assert.equal(r.l0Reported, false);
  assert.equal(r.l0Checked, false);
  assert.match(r.honestLabel, /It states L3\/G2\. That was not checked here/);
  assert.equal(r.cinemaBound, true, 'cinema must bind to the proof');
  assert.equal(r.replayPresent, true);
  // whom the node asks to be trusted is not something this check can settle
  assert.equal(assuranceState(r).nodeTrusted, true);
  assert.deepEqual(badges(r).filter((b) => b.name === 'node trust'), [{ name: 'node trust', text: 'node trust: not shown by this check', on: false }]);
});

for (const [name, load] of [['a real package', () => decodeBundleFile(loadSampleBundle(), 'proof.infrix.json')], ...FORGED.map((n) => [n, () => loadForgedPackage(n)] as const)] as const) {
  test(`${name} is intact, and is not called verified`, async () => {
    const r = await verifyBundle(load());
    assert.equal(r.ran, true);
    assert.equal(r.intact, true, JSON.stringify(r.warnings));
    assert.equal(r.status, 'partial');
    assert.equal(r.statedLevel, '');
    assert.match(r.honestLabel, /^The package is intact: .* were not checked here; run infrix verify\.$/);
    assert.equal(/\bverified\b|\b[LG][1-4]\b/i.test(r.honestLabel), false);
    assert.deepEqual(canonicalBadges(r).filter((b) => b.colorRole === 'positive' || /trust/i.test(b.short)), [], 'no badge of a verification');
    assert.equal(badges(r).some((b) => b.on), false);
  });
}

test('a tampered story fails verification and shows no green badge', async () => {
  const r = await verifyStory(tamperedBundle());
  assert.equal(r.ran, true);
  assert.equal(r.intact, false);
  assert.equal(r.status, 'failed');
  const greens = canonicalBadges(r).filter((b) => b.colorRole === 'positive');
  assert.equal(greens.length, 0, 'a failed verification must carry no positive badge');
});

test('verifyReceiptResult is fail-closed: L4 without L0 is rejected', () => {
  const good = verifyReceiptResult({
    version: '1',
    subject: { type: 'evidence', id: 'ev1' },
    summary: 'ok', status: 'verified',
    assurance: { proofLevel: 'L3', governanceLevel: 'G2', label: 'L3/G2', nodeTrusted: false, l0Verified: false },
    artifacts: {}, verification: {}, warnings: [],
  });
  assert.equal(good.status, 'partial', 'a receipt anybody can write is not a verification');
  assert.equal(good.honestLabel, 'It states L3/G2. That was not checked here; run infrix verify on its proof.');

  const overclaim = verifyReceiptResult({
    version: '1',
    subject: { type: 'evidence', id: 'ev1' },
    summary: 'ok', status: 'verified',
    assurance: { proofLevel: 'L4', label: 'L4', nodeTrusted: false, l0Verified: false },
    artifacts: {}, verification: {}, warnings: [],
  });
  assert.equal(overclaim.status, 'failed', 'L4 without l0Verified must fail closed');
  assert.equal(overclaim.honestLabel, 'The receipt contradicts itself. Do not rely on it.');
});

test("an endpoint's answer about L0 is named as the endpoint's", async () => {
  const bundle = decodeBundleFile(loadSampleBundle(), 'proof.infrix.json');
  const fetchImpl = (async () => ({
    ok: true,
    json: async () => ({ l0Verified: true, network: 'Kermit' }),
  })) as unknown as typeof fetch;
  const r = await verifyBundle(bundle, { l0: 'https://verify.example/l0', fetchImpl });
  assert.equal(r.l0Checked, true);
  assert.equal(r.l0Reported, true);
  assert.equal(r.status, 'partial');
  assert.match(r.honestLabel, /The verification endpoint reports the L0 anchor confirmed on Kermit\. That is the endpoint's own check\./);
  assert.deepEqual(canonicalBadges(r).filter((b) => b.colorRole === 'positive'), []);
});

test('nothing is fetched when no l0 endpoint is supplied (no payload leak)', async () => {
  let called = false;
  const fetchImpl = (async () => {
    called = true;
    return { ok: true, json: async () => ({}) };
  }) as unknown as typeof fetch;
  await verifyBundle(decodeBundleFile(loadSampleBundle(), 'proof.infrix.json'), { fetchImpl });
  assert.equal(called, false, 'the verifier must not contact any network without an explicit l0 endpoint');
});
