/**
 * The verifier that ships with this package. fixtures/run-proof.json is a real local run and run-pin.json the pin of its network; the forged-* packages
 * were written by hand.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';

import { verifierManifest, verifyOffline, verifyOfflineJSON } from './verifier';

const read = (name: string) => fs.readFileSync(path.join(__dirname, '..', '..', '..', 'packages', 'verify', 'test', 'fixtures', name), 'utf8');
const proof = read('run-proof.json');
const pin = read('run-pin.json');

test('a real run verifies under the pin of its network, as text and as an object', async () => {
  for (const l0Pin of [pin, JSON.parse(pin) as object]) {
    const r = await verifyOffline(proof, { l0Pin, require: 'L4/G2' });
    assert.equal(r.verified, true, JSON.stringify(r));
    assert.equal(r.tier, 'L4/G2');
  }
});

test('without the pin the same run is intact and not verified, and so is every package written by hand', async () => {
  for (const name of ['run-proof.json', 'forged-chain.json', 'forged-batch.json']) {
    const r = await verifyOffline(read(name));
    assert.equal(r.verified, false, name);
    assert.equal(r.intact, true, name);
    assert.ok(r.notChecked?.some((c) => c.startsWith('outside_evidence')), name);
  }
  assert.equal((await verifyOffline(read('forged-batch.json'), { l0Pin: pin })).verified, false);
});

test('a changed package, a file that is no pin and a second trust root are refused', async () => {
  const changed = JSON.parse(proof) as { bundleData: string };
  const r = await verifyOffline({ ...changed, planHash: Array(32).fill(7) } as never, { l0Pin: pin });
  assert.equal(r.verified, false);
  await assert.rejects(verifyOffline('no package'), /decode the package/);
  await assert.rejects(verifyOffline(proof, { l0Pin: '{}' }), /local-embedded/);
  await assert.rejects(verifyOffline(proof, { l0Pin: pin, l0Network: 'kermit' }), /l0PinFile/);
  await assert.rejects(verifyOffline(proof, { l0Pin: pin, governancePage: 'acc://a.acme/book/1' }), /l0PinFile/);
});

test('the report is the text that the verifier wrote, and the manifest names its source', async () => {
  const text = await verifyOfflineJSON(proof, { l0Pin: pin });
  assert.equal((JSON.parse(text) as { tier: string }).tier, 'L4/G2');
  const m = await verifierManifest();
  assert.equal(m.module, 'github.com/opendlt/infrix-verify');
  assert.match(m.version, /^v\d/);
  assert.match(m.wasmSha256, /^[0-9a-f]{64}$/);
});
