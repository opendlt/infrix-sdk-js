// Copyright 2026 The Infrix Authors
// Use of this source code is governed by an MIT-style license.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { x25519 } from '@noble/curves/ed25519';
import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import { sealCall, openReturn, openSealedCall, sealReturn } from './sealedCall';

// The shared vector with infrix-core pkg/shadow (TestTheSDKSealedCallVectorOpensUnderTheNodesCallKey): the node's call key for seed 0x07 x 32,
// contract acc://vector.acme/c at epoch 2 is HMAC-SHA256(seed, "infrix:shadow:node-key:v1:call:2:acc://vector.acme/c") as an X25519 scalar.
const seed = new Uint8Array(32).fill(7);
const contractUrl = 'acc://vector.acme/c';
const nodePriv = hmac(sha256, seed, utf8ToBytes(`infrix:shadow:node-key:v1:call:2:${contractUrl}`));
const nodePub = bytesToHex(x25519.getPublicKey(nodePriv));

test('the node call key the SDK derives for the vector is the one infrix-core publishes', () => {
  assert.equal(nodePub, '0e05afbf2b236f062c03ed79c4026d1aef2d6aa6a85162335c5ab62d2cf8fd4a');
});

test('a sealed call opens under the node key and its return opens under the agreed key', async () => {
  const args = new Uint8Array([0, 0, 0, 0, 0x5e, 0xa1, 0xed, 0x42]);
  const { envelope, key } = await sealCall({ contractUrl, epoch: 2, curve: 'X25519', publicKey: nodePub }, 'set', args);
  assert.equal(envelope.encrypted, true);
  assert.equal(envelope.epoch, 2);
  assert.notEqual(envelope.arguments.length, 0);
  const opened = await openSealedCall(nodePriv, envelope);
  assert.deepEqual(opened.args, args);
  assert.deepEqual(opened.key, key);
  const ret = await sealReturn(opened.key, envelope, new Uint8Array([1, 2, 3]));
  assert.deepEqual(await openReturn(key, JSON.stringify(ret)), new Uint8Array([1, 2, 3]));
});

test('a moved binding does not open, and an unsealed return is refused', async () => {
  const { envelope } = await sealCall({ contractUrl, epoch: 2, curve: 'X25519', publicKey: nodePub }, 'set', new Uint8Array([9]));
  for (const moved of [{ ...envelope, function: 'drain' }, { ...envelope, epoch: 3 }, { ...envelope, callNonce: 'other' }]) {
    await assert.rejects(openSealedCall(nodePriv, moved));
  }
  await assert.rejects(openReturn(new Uint8Array(32), { contractUrl, function: 'set', encrypted: false, returnData: '', nonce: '', epoch: 2, callNonce: 'x' }));
  await assert.rejects(sealCall({ contractUrl, epoch: 2, curve: 'P-256', publicKey: nodePub }, 'set', new Uint8Array()));
});
