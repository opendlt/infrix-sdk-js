/**
 * The levels of a proof come from the verifier's own report. The CLI here is
 * node itself, running a file named "verify" that prints a report, so the test
 * sees the exact command and needs no Go toolchain.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { runInfrixVerify } from './verifyCli';
import { waitForGovernedResult } from '../results';
import { receiptFromVerifyResult, validateReceipt } from '../proofReceipt';
import type { InfrixClient } from '../index';

const REPORT = {
  verified: true, intact: true, proofLevel: 'L3', governanceLevel: 'G1', tier: 'L3/G1', l0Verified: false, replayAvailable: true, replayVerified: true,
  checks: [{ name: 'bundle_hash', status: 'pass' }],
};

/** Run fn where `node verify <args>` prints the given text and exits with the given code. */
async function withCLI<T>(stdout: string, exit: number, fn: (args: () => string[]) => Promise<T> | T): Promise<T> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'infrix-cli-'));
  const before = process.cwd();
  fs.writeFileSync(path.join(dir, 'verify'),
    `require('fs').writeFileSync('args.json', JSON.stringify(process.argv.slice(2))); process.stdout.write(${JSON.stringify(stdout)}); process.exitCode = ${exit};`);
  process.chdir(dir);
  try {
    return await fn(() => JSON.parse(fs.readFileSync(path.join(dir, 'args.json'), 'utf8')) as string[]);
  } finally {
    process.chdir(before);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const client = {
  intents: {
    get: async () => ({ intent: { id: 'int-1' }, status: 'completed' }),
    outcome: async () => ({ id: 'out-1', planId: 'plan-1', overallStatus: 'completed', totalGasUsed: 1, approvalEvidence: [], evidenceBundleId: 'ev-1', anchorId: 'anc-1', finality: 'l0_anchored_final' }),
    evidence: async () => ({ bundles: [{ id: 'ev-1' }], count: 1, intent: { id: 'int-1' }, intentId: 'int-1' }),
  },
  evidence: { exportPortable: async () => ({ version: '4', bundleData: '{"policyDecisions":[{"decision":"allow"}]}' }) },
} as unknown as InfrixClient;

test('the report is the one that the verifier printed', async () => {
  await withCLI(JSON.stringify(REPORT), 0, (args) => {
    const r = runInfrixVerify({ version: '4' }, { cli: process.execPath, l0: 'kermit', l0Pin: 'pin.json', require: 'L3/G1' });
    assert.deepEqual(args().slice(1), ['--json', '--l0', 'kermit', '--l0-pin', 'pin.json', '--require', 'L3/G1']);
    assert.equal(r.verified, true);
    assert.deepEqual(r.report, { verified: true, intact: true, proofLevel: 'L3', governanceLevel: 'G1', tier: 'L3/G1', replayAvailable: true, l0Verified: false, replayVerified: true, reasons: [], notChecked: [] });
    const receipt = receiptFromVerifyResult(r.report!, { intentId: 'int-1' });
    assert.deepEqual(validateReceipt(receipt), []);
    assert.equal(receipt.assurance.replayVerified, true);
    assert.equal(receipt.verification.verifier, 'infrix verify');
  });
});

test('a failed check is a reason, and output without a report gives none', async () => {
  const failed = { ...REPORT, verified: false, proofLevel: 'L0', governanceLevel: 'ungoverned', tier: 'L0/ungoverned', checks: [{ name: 'bundle_hash', status: 'fail', detail: 'the bundle was changed' }, { name: 'plan', status: 'pass' }] };
  await withCLI(JSON.stringify(failed), 1, () => {
    const r = runInfrixVerify({}, { cli: process.execPath });
    assert.equal(r.verified, false);
    assert.deepEqual(r.report?.reasons, ['bundle_hash: the bundle was changed']);
  });
  for (const text of ['NOT VERIFIED', '{}', 'null', '{"verified":true}']) {
    await withCLI(text, 1, () => assert.equal(runInfrixVerify({}, { cli: process.execPath }).report, undefined));
  }
});

// Anybody can write a package that is intact. `infrix verify --require L0` exits 0 on it, and that is no verdict either.
test('an intact package that nothing outside was checked for is not verified', async () => {
  const intact = { ...REPORT, verified: false, tier: 'L3/G0', governanceLevel: 'G0', checks: [{ name: 'bundle_hash', status: 'pass' }, { name: 'outside_evidence', status: 'skip', detail: 'nothing outside the package was checked' }] };
  for (const exit of [0, 1]) {
    await withCLI(JSON.stringify(intact), exit, async () => {
      const r = runInfrixVerify({}, { cli: process.execPath, require: 'L0' });
      assert.equal(r.verified, false);
      assert.equal(r.report?.intact, true);
      assert.deepEqual(r.report?.notChecked, ['outside_evidence: nothing outside the package was checked']);
      const receipt = receiptFromVerifyResult(r.report!, { intentId: 'int-1' });
      assert.equal(receipt.status, 'failed');
      assert.match(receipt.summary, /^Intact, not verified:/);
      const governed = await waitForGovernedResult(client, 'int-1', { exportProof: true, verifyProofCLI: { cli: process.execPath } });
      assert.equal(governed.assurance?.tier, undefined);
      assert.match(governed.proofUnverifiedReason ?? '', /^intact, not verified: outside_evidence: nothing outside/);
    });
  }
  // a command that succeeded and gave no report shows nothing
  await withCLI('', 0, () => assert.equal(runInfrixVerify({}, { cli: process.execPath }).verified, false));
});

test('a governed result has a level only from the verifier', async () => {
  const read = await waitForGovernedResult(client, 'int-1', { exportProof: true, verifyProofLocal: true });
  assert.equal(read.proofCheck?.mode, 'structural');
  assert.equal(read.proofVerification, undefined);
  assert.equal(read.assurance?.proofLevel ?? read.assurance?.governanceLevel ?? read.assurance?.tier, undefined);

  await withCLI(JSON.stringify(REPORT), 0, async () => {
    const r = await waitForGovernedResult(client, 'int-1', { exportProof: true, verifyProofCLI: { cli: process.execPath } });
    assert.equal(r.assurance?.tier, 'L3/G1');
    assert.equal(r.proofVerification?.verified, true);
  });
  await withCLI(JSON.stringify({ ...REPORT, verified: false }), 1, async () => {
    const r = await waitForGovernedResult(client, 'int-1', { exportProof: true, verifyProofCLI: { cli: process.execPath } });
    assert.equal(r.proofVerification?.verified, false);
    assert.equal(r.assurance?.tier, undefined, 'a proof that failed has a level');
  });
  const none = await waitForGovernedResult(client, 'int-1', { exportProof: true, verifyProofCLI: { cli: 'no-such-infrix-binary' } });
  assert.equal(none.proofAvailable, true, 'a missing verifier made the proof unavailable');
  assert.match(none.proofUnverifiedReason ?? '', /could not run/);
  assert.equal(none.proofVerification, undefined);
});
