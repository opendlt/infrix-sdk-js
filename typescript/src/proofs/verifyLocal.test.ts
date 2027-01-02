/**
 * The structural check reads a package and says what it read. It gives no level
 * and no "verified", because a node, or anybody else, can write all it reads.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { verifyLocalProof, hasReplayCapsule } from './verifyLocal';
import { receiptFromVerifyResult } from '../proofReceipt';
import type { ProofVerifyResult } from './verifyLocal';

/** A package written by hand that states everything a G2 bundle states. */
function pkg(opts: { replay?: boolean; bundleData?: unknown; version?: string } = {}): Record<string, unknown> {
  const bundle = {
    anchor: 'anchored',
    policyDecisions: [{ decision: 'allow' }, { decision: 'deny' }],
    approvalEvidence: [{ identity: 'acc://officer.acme', planHash: 'abcd' }],
    externalProofs: [{ verified: true }],
  };
  const p: Record<string, unknown> = {
    version: opts.version ?? '4',
    bundleData: 'bundleData' in opts ? opts.bundleData : JSON.stringify(bundle),
  };
  if (opts.replay !== false) p.replayCapsule = { capsuleVersion: '1', profile: 'public_production' };
  return p;
}

test('a package written by hand earns no level, no tier and no "verified"', () => {
  const r = verifyLocalProof(pkg(), { replay: true });
  assert.equal(r.mode, 'structural');
  assert.equal(r.wellFormed, true, r.reasons.join(', '));
  for (const claim of ['verified', 'proofLevel', 'governanceLevel', 'tier', 'l0Verified']) {
    assert.ok(!(claim in r), `the structural check states ${claim}`);
  }
  assert.ok(!/\b[LG][0-4]\b|ungoverned/.test(JSON.stringify(r)), 'the structural check names a level');
});

test('the answer names what was checked, what was not, and what the package states', () => {
  const r = verifyLocalProof(pkg(), { replay: true });
  assert.deepEqual(r.checked, ['the package version', 'the form of the evidence bundle', 'the presence of a replay capsule']);
  for (const word of ['hashes', 'signatures', 'policy decisions', 'anchor', 'replay']) {
    assert.ok(r.notChecked.some((x) => x.includes(word)), `the answer does not say that the ${word} were not checked`);
  }
  assert.deepEqual(r.stated, { anchor: 'anchored', policyDecisions: ['allow', 'deny'], approvals: 1, externalProofs: 1 });
  assert.deepEqual(verifyLocalProof(pkg()).checked, ['the package version', 'the form of the evidence bundle']);
});

test('a required tier is refused by name, and the refusal names the verifier', () => {
  for (const tier of ['L0/ungoverned', 'L3/G2', 'L4/G2']) {
    const r = verifyLocalProof(pkg(), { require: tier });
    assert.equal(r.wellFormed, false);
    assert.ok(r.reasons.some((x) => x.includes(tier) && x.includes('verifyWithCLI')), r.reasons.join(', '));
  }
});

test('no receipt is written from the structural check', () => {
  const check = verifyLocalProof(pkg()) as unknown as ProofVerifyResult;
  assert.throws(() => receiptFromVerifyResult(check, { intentId: 'intent-1' }), /not a verifier's report/);
  assert.throws(() => receiptFromVerifyResult(undefined as unknown as ProofVerifyResult), /not a verifier's report/);
});

test('a package that no verifier can read is reported, and nothing throws', () => {
  for (const bad of [pkg({ version: '3' }), pkg({ bundleData: '{' }), pkg({ bundleData: '[]' }), pkg({ bundleData: undefined }), pkg({ bundleData: 'null' }), undefined as unknown as Record<string, unknown>]) {
    const r = verifyLocalProof(bad);
    assert.equal(r.wellFormed, false, JSON.stringify(bad));
    assert.ok(r.reasons.length > 0);
  }
});

test('a replay capsule that is required and absent is reported', () => {
  const r = verifyLocalProof(pkg({ replay: false }), { replay: true });
  assert.equal(r.wellFormed, false);
  assert.ok(r.reasons.some((x) => x.includes('replay')));
});

test('hasReplayCapsule reflects capsule presence', () => {
  assert.equal(hasReplayCapsule(pkg()), true);
  assert.equal(hasReplayCapsule(pkg({ replay: false })), false);
});
