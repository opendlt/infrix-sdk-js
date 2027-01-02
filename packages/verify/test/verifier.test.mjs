// The verifier that this package holds is the one Nexus embeds, and it gives a verdict only against something outside the package.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MANIFEST, VerifierFileError, startVerifier, verifyProof } from '@infrix/verify/verifier';

const read = (name) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

test('a real run verifies under its own pin, and a package written by hand never does', async () => {
  const pin = read('run-pin.json');
  const good = await verifyProof(read('run-proof.json'), { l0PinFile: pin });
  assert.equal(good.verified, true);
  assert.equal(good.tier, 'L4/G2');
  for (const name of ['run-proof.json', 'forged-chain.json', 'forged-batch.json']) assert.equal((await verifyProof(read(name))).verified, false, name);
  for (const name of ['forged-chain.json', 'forged-batch.json']) assert.equal((await verifyProof(read(name), { l0PinFile: pin })).verified, false, name);
});

test('another file is refused by name and never started', async () => {
  const bytes = new Uint8Array(fs.readFileSync(new URL('../src/verifier/infrix-verify.wasm', import.meta.url)));
  assert.equal(bytes.length, MANIFEST.wasmBytes);
  bytes[bytes.length >> 1] ^= 1;
  await assert.rejects(startVerifier(bytes), (e) => e instanceof VerifierFileError && e.code === 'VERIFIER_FILE_MISMATCH');
  assert.equal(globalThis.infrixVerify, undefined);
});
