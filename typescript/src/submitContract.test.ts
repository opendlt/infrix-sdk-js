// THE GOVERNED-SUBMIT WIRE CONTRACT (core item 2c part 28aa): intents.submit sends exactly core.SubmitGovernedRequest.
// The fully populated request below is pinned on both sides: core's TestS28aaTheSDKWireDecodesIntoTheContract decodes
// this exact JSON strictly and requires every member to reach the intent, so a member the client adds, renames or drops
// turns one of the two red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InfrixClient } from './index';
import { InfrixAgentClient } from './agent/client';
import type { IntentGoal, IntentSubmitOptions } from './types/governance';
import { MAX_REQUESTER_METADATA_BYTES, requesterMetadataSize } from './sub-clients/requesterMetadata';

type FetchLike = (url: unknown, init: unknown) => Promise<unknown>;

export const FULL_SDK_SUBMISSION = {
  goalType: 'SWAP',
  actor: 'acc://alice.acme',
  purpose: 'operational',
  workflowInstance: 'wf-28aa',
  sourceAssets: [{ asset: 'acc://acme/ACME', amount: 1000, amountDecimal: '10.00', isMinimum: true, tokenStandard: 'acme', contractUrl: 'acc://acme/ACME' }],
  targetAssets: [{ asset: 'acc://usd.acme/USD', amount: 950, amountDecimal: '9.50', isMaximum: true }],
  targetState: { stateType: 'token_account', parameters: { owner: 'acc://alice.acme' }, contract: 'acc://c.acme' },
  via: 'acc://dex.acme',
  customType: 'label',
  customParams: { slippage: 0.01 },
  priority: 'urgent',
  constraints: { minOutput: 900, minOutputDecimal: '9.00', maxGas: 50000, maxCredits: 7, minConfidence: 0.5, minAvgConfidence: 0.6, maxSteps: 9, maxSlippage: 0.02, requiredContracts: ['acc://dex.acme'], excludedContracts: ['acc://bad.acme'], deadline: 4102444800, allowedImmuneStates: ['quarantined'] },
  preferences: { optimize: 'minimize_cost', customWeights: { cost: 0.7 }, preferContracts: ['acc://dex.acme'], avoidContracts: ['acc://slow.acme'], maxAlternatives: 3 },
  userAddress: 'acc://alice.acme',
  rawInput: 'swap 10 ACME for at least 9 USD',
  expiresAt: 5000,
  preview: true,
  metadata: { ref: 'order-7', tags: ['a', 'b'], n: 3 },
};

const FULL_GOAL: IntentGoal = {
  type: 'SWAP',
  sourceAssets: FULL_SDK_SUBMISSION.sourceAssets,
  targetAssets: FULL_SDK_SUBMISSION.targetAssets,
  targetState: FULL_SDK_SUBMISSION.targetState,
  via: 'acc://dex.acme',
  customType: 'label',
  customParams: { slippage: 0.01 },
  priority: 'urgent',
};

const FULL_OPTS: IntentSubmitOptions = {
  constraints: FULL_SDK_SUBMISSION.constraints,
  preferences: { ...FULL_SDK_SUBMISSION.preferences, optimize: 'minimize_cost' },
  userAddress: 'acc://alice.acme',
  rawInput: 'swap 10 ACME for at least 9 USD',
  expiresAt: 5000,
  preview: true,
  metadata: { ref: 'order-7', tags: ['a', 'b'], n: 3 },
};

async function sent(fn: (c: InfrixClient) => Promise<unknown>): Promise<{ method: string; params: Record<string, unknown> }> {
  const realFetch = (globalThis as { fetch?: FetchLike }).fetch;
  const calls: Array<{ method: string; params: Record<string, unknown> }> = [];
  (globalThis as { fetch?: FetchLike }).fetch = async (_url: unknown, init: unknown) => {
    const body = JSON.parse((init as { body: string }).body);
    calls.push({ method: body.method, params: body.params });
    return { json: async () => ({ result: { intentId: 'i-1', status: 'previewed' } }) };
  };
  try {
    const c = new InfrixClient('http://node.test', { actor: 'acc://alice.acme', purpose: 'operational', workflowInstance: 'wf-28aa', identity: 'acc://alice.acme' });
    await fn(c);
  } finally {
    (globalThis as { fetch?: FetchLike }).fetch = realFetch;
  }
  assert.equal(calls.length, 1);
  return calls[0];
}

test('a fully populated goal and options are sent as exactly the governed-submit contract', async () => {
  const call = await sent((c) => c.intents.submit(FULL_GOAL, FULL_OPTS));
  assert.equal(call.method, 'intent.submit');
  assert.deepEqual(call.params, FULL_SDK_SUBMISSION);
});

test('the default identity is not injected into the strict submit contract', async () => {
  const call = await sent((c) => c.intents.submit({ type: 'SWAP', sourceAssets: FULL_GOAL.sourceAssets }));
  assert.equal(Object.prototype.hasOwnProperty.call(call.params, 'identity'), false, 'intent.submit names no identity: the node would refuse it');
});

test('what the node refuses is refused by name before anything is sent', async () => {
  const c = new InfrixClient('http://node.test', { actor: 'acc://alice.acme', purpose: 'operational', workflowInstance: 'wf-28aa' });
  const submit = c.intents.submit.bind(c.intents) as unknown as (g: unknown, o?: unknown) => Promise<unknown>;
  await assert.rejects(submit('swap 10 ACME for 9 USD'), /intent\.resolve/);
  await assert.rejects(submit({ type: 'SWAP', goal: {} }), /goal member goal is not part of the governed-submit contract/);
  await assert.rejects(submit({ type: 'SWAP' }, { metadata: 'a=b' }), /metadata must be a JSON object of string keys and JSON values, not a string/);
  await assert.rejects(submit({ type: 'SWAP' }, { metadata: ['a'] }), /metadata must be a JSON object of string keys and JSON values, not an array/);
  await assert.rejects(submit({ type: 'SWAP' }, { metadata: null }), /metadata must be a JSON object of string keys and JSON values, not null/);
  await assert.rejects(submit({ type: 'SWAP' }, { metadata: { '': 1 } }), /a metadata key is empty/);
  await assert.rejects(submit({ type: 'SWAP' }, { signature: 'aa' }), /option signature is not part of the governed-submit contract/);
  await assert.rejects(submit({ customParams: {} }), /the goal has no type/);
});

// The requester's metadata bound, measured as the node measures it (infrix-schema TestRequesterMetadataIsMeasuredAsAClientMeasuresIt):
// '<', '&' and '>' count one byte each, U+2028 counts six; at the bound it is sent, over it it is refused by name.
test('requester metadata is bounded exactly as the node bounds it', async () => {
  const pad = MAX_REQUESTER_METADATA_BYTES - '{"v":"<&>"}'.length;
  const at = { v: '<&>' + 'x'.repeat(pad) };
  assert.equal(requesterMetadataSize(at), MAX_REQUESTER_METADATA_BYTES);
  const call = await sent((c) => c.intents.submit({ type: 'SWAP', sourceAssets: FULL_GOAL.sourceAssets }, { metadata: at }));
  assert.deepEqual(call.params.metadata, at);
  const sep = { v: '<&>\u2028' + 'x'.repeat(pad - 3) };
  assert.equal(requesterMetadataSize(sep), 4099);
  const c = new InfrixClient('http://node.test', { actor: 'acc://alice.acme', purpose: 'operational', workflowInstance: 'wf-28aa' });
  await assert.rejects(c.intents.submit({ type: 'SWAP' }, { metadata: sep }), /metadata encodes to 4099 bytes, over the 4096-byte bound/);
  await assert.rejects(c.intents.submit({ type: 'SWAP' }, { metadata: { ['k'.repeat(129)]: 1 } }), /a metadata key is 129 bytes, over the 128-byte bound/);
});

test('an amount past 2^53 - 1 is sent to its last digit, and is refused as a JavaScript number', async () => {
  const realFetch = (globalThis as { fetch?: FetchLike }).fetch;
  const bodies: string[] = [];
  (globalThis as { fetch?: FetchLike }).fetch = async (_url: unknown, init: unknown) => {
    bodies.push((init as { body: string }).body);
    return { ok: true, status: 200, json: async () => ({ result: { intentId: 'i-1', status: 'previewed' }, data: {} }) };
  };
  try {
    const c = new InfrixClient('http://node.test', { actor: 'acc://alice.acme', purpose: 'operational', workflowInstance: 'wf-28aa' });
    const submit = (amount: number | bigint) => c.intents.submit({ type: 'SWAP', sourceAssets: [{ asset: 'acc://acme/ACME', amount }] });
    await submit(2n ** 53n + 1n);
    await assert.rejects(() => submit(2 ** 53), /is past 2\^53 - 1.*state it as a bigint/);
    assert.equal(bodies.length, 1, 'a refused amount was sent');
    assert.ok(bodies[0].includes('"amount":9007199254740993'), bodies[0]);
    // the same over REST, and through the agent client
    const amount = 2n ** 53n + 1n;
    await c.billing.preview({ facts: { amount } as never });
    const agent = new InfrixAgentClient({
      endpoint: 'http://agent.test',
      fetchImpl: async (_url, init) => {
        bodies.push(init?.body ?? '');
        return { ok: true, status: 200, json: async () => ({}), text: async () => '{}' };
      },
    });
    await agent.run('settle', { amount });
    assert.equal(bodies.length, 3);
    for (const body of bodies) assert.ok(body.includes('"amount":9007199254740993'), body);
  } finally {
    (globalThis as { fetch?: FetchLike }).fetch = realFetch;
  }
});
