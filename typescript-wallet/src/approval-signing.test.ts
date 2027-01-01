import test from 'node:test';
import assert from 'node:assert/strict';
import * as nodeCrypto from 'node:crypto';
import {
  ApprovalSigningRequest,
  settlementApprovalPreimage,
  approvalSigningDigest,
  approvalSigningPreimage,
  bindApprovalSigningRequest,
  signApprovalAsEd25519,
} from './approval-signing';
import { sha256, signEd25519, toHex } from './crypto';

// THE APPROVAL PREIMAGE IS PINNED TO A SHARED VALUE, NOT A SHARED ROUND TRIP.
//
// Session 37 (S24). The canonical approval preimage is implemented twice on
// purpose: in infrix-core (pkg/workflow/approval_preimage.go — the node
// publishes and the approval store verifies over it) and here, so the wallet
// derives the digest itself instead of signing one a node hands it. Both sides
// pin the SAME bytes: VECTOR_HEX / VECTOR_DIGEST are duplicated verbatim in
// infrix-core pkg/workflow/s24_approval_preimage_vector_test.go. Change the
// encoding on either side and both go red.

const VECTOR_HEX =
  '0000001c696e667269782f617070726f76616c2d7369676e61747572652f7632000000066b65726d697400000019696e74656e742d6163633a2f2f616c6963652e61636d652d3100000026696e74656e742d6163633a2f2f616c6963652e61636d652d312d676170342d617070726f7665000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1ffffefdfcfbfaf9f8f7f6f5f4f3f2f1f0efeeedecebeae9e8e7e6e5e4e3e2e1e00000000767686f73742d31000000186163633a2f2f616c6963652e61636d652f636f756e7465720000000000000003000000076465706f73697400000008776974686472617700000007c3bc6d6c61757400000000000f4240000000000003d09000000000000000020000000441434d450000000455534443000000000000000a00000000000000140000000b62616c616e6365203e20300000000000000063000000106163633a2f2f616c6963652e61636d650000000561646d696e000000176163633a2f2f616c6963652e61636d652f626f6f6b2f3100000020404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f';
const VECTOR_DIGEST = '7c365580a76659676298c656cac72e0acc8a8e129dfe395699ee4c8f110352fa';

// The same input as s24ApprovalPreimageVectorInput, in the JSON shape the node
// publishes ([32]byte as arrays, []byte as base64).
function vectorInput(): ApprovalSigningRequest {
  const planHash = Array.from({ length: 32 }, (_, i) => i);
  const simulationHash = Array.from({ length: 32 }, (_, i) => 0xff - i);
  const pub = Uint8Array.from({ length: 32 }, (_, i) => 0x40 + i);
  return {
    networkId: 'kermit',
    workflowId: 'intent-acc://alice.acme-1',
    stageId: 'intent-acc://alice.acme-1-gap4-approve',
    planHash,
    simulationHash,
    ghostReceiptId: 'ghost-1',
    scope: {
      contractUrl: 'acc://alice.acme/counter',
      functions: ['withdraw', 'deposit', 'ümlaut'],
      maxAmount: 1_000_000,
      maxGas: 250_000,
      targetAssets: ['USDC', 'ACME'],
    },
    conditions: { minBlockHeight: 10, maxBlockHeight: 20, requiredState: 'balance > 0' },
    expiresAtBlock: 99,
    signerIdentity: 'acc://alice.acme',
    signerRole: 'admin',
    keyPageRef: 'acc://alice.acme/book/1',
    signerPublicKey: btoa(String.fromCharCode(...pub)),
    digest: '',
  };
}

test('the approval preimage matches the vector infrix-core is pinned to', async () => {
  assert.equal(toHex(approvalSigningPreimage(vectorInput())), VECTOR_HEX);
  assert.equal(await approvalSigningDigest(vectorInput()), VECTOR_DIGEST);
});

test('binding refuses material whose published digest does not derive from its fields', async () => {
  const req = vectorInput();
  req.signerPublicKey = undefined;
  req.digest = await approvalSigningDigest(req);
  const pub = Uint8Array.from({ length: 32 }, (_, i) => 0x40 + i);
  const { bound, preimage } = await bindApprovalSigningRequest(req, pub);
  assert.equal(toHex(preimage), VECTOR_HEX);
  assert.equal(bound.digest, VECTOR_DIGEST);

  const tampered = { ...req, stageId: 'some-other-stage' };
  await assert.rejects(() => bindApprovalSigningRequest(tampered, pub), /refusing to sign/);
});

// The settlement-approval preimage — duplicated verbatim in infrix-core
// pkg/workflow/s24_settlement_approval_preimage_vector_test.go.
const SETTLEMENT_VECTOR_HEX =
  '00000027696e667269782f736574746c656d656e742d617070726f76616c2d7369676e61747572652f7631000000066b65726d69740000000d736574746c656d656e742d3432000000106163633a2f2f616c6963652e61636d65000000087472656173757279000000176163633a2f2f616c6963652e61636d652f626f6f6b2f3100000020404142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f';
const SETTLEMENT_VECTOR_DIGEST = '33838d88b64e5005203739da7969c6585966b28a21bce36b0efa9b767932e0cb';

test('the settlement-approval preimage matches the vector infrix-core is pinned to', async () => {
  const pre = settlementApprovalPreimage({
    networkId: 'kermit',
    settlementId: 'settlement-42',
    signerIdentity: 'acc://alice.acme',
    signerRole: 'treasury',
    keyPageRef: 'acc://alice.acme/book/1',
    signerPublicKey: Uint8Array.from({ length: 32 }, (_, i) => 0x40 + i),
  });
  assert.equal(toHex(pre), SETTLEMENT_VECTOR_HEX);
  assert.equal(toHex(await sha256(pre)), SETTLEMENT_VECTOR_DIGEST);
});

test('a settlement approval on another network is a different statement', () => {
  const base = {
    settlementId: 'settlement-42',
    signerIdentity: 'acc://alice.acme',
    keyPageRef: 'acc://alice.acme/book/1',
    signerPublicKey: new Uint8Array(32),
  };
  assert.notEqual(
    toHex(settlementApprovalPreimage({ ...base, networkId: 'kermit' })),
    toHex(settlementApprovalPreimage({ ...base, networkId: 'mainnet' }))
  );
});

// AN APPROVAL IN THE NETWORK'S OWN FORM — the same constants as infrix-core pkg/auth/approval_sign_vector_test.go, which makes them with Accumulate's
// own signer. The digest and the signature are made here a second time.
const TYPED_VECTOR_DIGEST = '2dcd273758f6f94c37123711a50a175894954513371e4a36ce7171c5fcb32ec6';
const TYPED_VECTOR_SIGNATURE =
  '6aeef78e7ae5bbaffa7201bf300713952e4332c40b57cba7b4ec782558ec3c8bd321ff3e49935d98882b645d7adbc532af0bd2d2b3d83b8e161eaaa498671801';

function envelopeFromSeed(seedHex: string): Uint8Array {
  const pkcs8 = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(seedHex, 'hex')]);
  const key = nodeCrypto.createPrivateKey({ key: pkcs8, format: 'der', type: 'pkcs8' });
  const spki = nodeCrypto.createPublicKey(key).export({ format: 'der', type: 'spki' }) as Buffer;
  const pub = spki.subarray(spki.length - 32);
  return new Uint8Array(Buffer.concat([Buffer.from('IFRXED1'), Buffer.from([pkcs8.length >> 8, pkcs8.length & 0xff]), pkcs8, pub]));
}

function typedInput(): ApprovalSigningRequest {
  return {
    networkId: 'kermit',
    workflowId: 'intent-acc://alice.acme-1',
    stageId: 'intent-acc://alice.acme-1-gap4-approve',
    planHash: Array.from({ length: 32 }, (_, i) => i),
    simulationHash: Array.from({ length: 32 }, (_, i) => 0xff - i),
    scope: { contractUrl: 'acc://alice.acme/counter', maxGas: 250_000 },
    signerIdentity: 'acc://alice.acme',
    signerRole: 'admin',
    keyPageRef: 'acc://alice.acme/book/1',
    keyPageVersion: 7,
    digest: '',
  };
}

test('an approval signed as the network ed25519 form matches the vector infrix-core is pinned to', async () => {
  const key = envelopeFromSeed('42'.repeat(32));
  const publicKey = key.slice(key.length - 32);
  const req = typedInput();
  req.digest = await approvalSigningDigest(req);
  const sign = (m: Uint8Array) => signEd25519(key, m);
  const { bound, signature } = await signApprovalAsEd25519(req, 1_700_000_000_000_042, publicKey, sign);
  assert.equal(bound.digest, TYPED_VECTOR_DIGEST);
  assert.equal(toHex(signature), TYPED_VECTOR_SIGNATURE);
  assert.deepEqual([bound.signatureType, bound.signerVersion, bound.signatureTimestamp], ['ed25519', 7, 1_700_000_000_000_042]);

  await assert.rejects(signApprovalAsEd25519({ ...req, keyPageVersion: undefined }, 1, publicKey, sign), /names no version/);
  await assert.rejects(signApprovalAsEd25519({ ...req, stageId: 'some-other-stage' }, 1, publicKey, sign), /refusing to sign/);
});

// The wallet signs at the page version the node publishes, and in the bare form only when the node publishes none.
test('approveIntent signs in the network form at the published page version', async () => {
  const { InfrixWallet } = await import('./wallet');
  const { verifyEd25519 } = await import('./crypto');
  const { governanceSignatureMetadataHash } = await import('./governance-signing');
  const adi = 'acc://alice.acme';
  const realFetch = globalThis.fetch;
  for (const version of [7, undefined]) {
    const wallet = new InfrixWallet(adi, { rpcUrl: 'http://wallet.test/rpc' });
    const info = await wallet.generateKey();
    const material = { ...typedInput(), keyPageVersion: version };
    material.digest = await approvalSigningDigest(material);
    let sent: Record<string, unknown> = {};
    globalThis.fetch = (async (_url: unknown, init: { body: string }) => {
      const req = JSON.parse(init.body);
      const result = req.method === 'approval.signing' ? material : ((sent = req.params), { status: 'awaiting_more_approvals' });
      return { status: 200, json: async () => ({ jsonrpc: '2.0', id: req.id, result }) };
    }) as never;
    try {
      await wallet.approveIntent('intent-acc://alice.acme-1', { keyPageRef: material.keyPageRef, rationale: 'reviewed the plan' });
    } finally {
      globalThis.fetch = realFetch;
    }
    const bound = { ...material, signerPublicKey: info.publicKey };
    const raw = Uint8Array.from(Buffer.from(sent.signature as string, 'hex'));
    if (version === undefined) {
      assert.deepEqual([sent.signatureAlgorithm, sent.signerVersion, sent.signatureTimestamp], ['ed25519', undefined, undefined]);
      assert.ok(await verifyEd25519(info.publicKey, approvalSigningPreimage(bound), raw));
      continue;
    }
    const timestamp = sent.signatureTimestamp as number;
    assert.deepEqual([sent.signatureAlgorithm, sent.signerVersion], ['accumulate:ed25519', 7]);
    const digest = await sha256(approvalSigningPreimage({ ...bound, signatureType: 'ed25519', signerVersion: 7, signatureTimestamp: timestamp }));
    const metadata = await governanceSignatureMetadataHash(info.publicKey, material.keyPageRef, 7, timestamp);
    assert.ok(await verifyEd25519(info.publicKey, await sha256(new Uint8Array([...metadata, ...digest])), raw));
  }
});
