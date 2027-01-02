// AssemblyScript SDK: the host's frame, account, queued-write and query imports.
//
// The compiled AssemblyScript (build/account-probe.wasm, built from
// test/account-probe.ts) runs against a recording host, the only thing stubbed. Each
// row says what the host must be asked and how each answer must be read. infrix-core's
// pkg/executor holds the names and signatures to the platform's module.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const module = await WebAssembly.compile(readFileSync(join(root, 'build', 'account-probe.wasm')));

/** One item block: each item's little-endian u32 length and its bytes. */
const block = (...items) => Buffer.concat(items.flatMap((i) => {
  const n = Buffer.alloc(4);
  n.writeUInt32LE(Buffer.byteLength(i));
  return [n, Buffer.from(i)];
}));

/**
 * Run wrapper op. shape reads the call's arguments: 's' a pointer and length, 32 a
 * pointer to 32 bytes, 'n' a number, 'o' the output pointer, 'c' the output and its
 * capacity. The host leaves write at the output and answers code. calls gathers what it
 * was asked, for a call that fails, and calls.panicked why the contract stopped.
 */
async function call(op, inputs, nums, shape, code, write = '', calls = []) {
  let exp;
  const mem = (ptr, len) => Buffer.from(new Uint8Array(exp.memory.buffer, ptr, len));
  const infrix = {};
  for (const i of WebAssembly.Module.imports(module)) {
    infrix[i.name] = (...args) => {
      if (i.name === 'host_panic') { // the contract stopped: every failure test reads why from calls.panicked
        calls.panicked = mem(...args).toString();
        return undefined;
      }
      const got = [];
      const answer = Array.isArray(shape) ? { shape, code, write } : shape[i.name]; // one answer for every import, or one each
      for (const s of answer.shape) {
        const v = args.shift();
        if (s === 's') got.push(mem(v, args.shift()).toString('latin1'));
        else if (s === 32) got.push(mem(v, 32).toString('latin1'));
        else if (s === 'n') got.push(Number(v));
        else {
          if (s === 'c') got.push(args.shift());
          new Uint8Array(exp.memory.buffer).set(Buffer.from(answer.write), v);
        }
      }
      assert.equal(args.length, 0, `${i.name} got arguments the test does not read`);
      calls.push([i.name, ...got]);
      return answer.code;
    };
  }
  exp = (await WebAssembly.instantiate(module, { infrix })).exports;
  new Uint8Array(exp.memory.buffer).set(block(...inputs), exp.scratchPtr());
  const result = Number(exp.run(op, inputs.length, ...[0, 1, 2].map((i) => BigInt(nums[i] ?? 0))));
  return { calls, result, text: () => mem(exp.scratchPtr(), result).toString('latin1') };
}

const A = 'acc://alice.acme/data';
const B = 'acc://bob.acme/book';
const H = 'k'.repeat(32);
const list = (...items) => block(...items).toString('latin1');

// Reads that answer bytes or text: [op, inputs, numbers, shape, import, arguments, what the host writes].
const reads = [
  [0, [H, 'key'], [], [32, 's', 'o'], 'host_storage_slot', [H, 'key'], 's'.repeat(32), 32],
  [1, [H], [7], [32, 'n', 'o'], 'host_storage_slot_array', [H, 7], 's'.repeat(32), 32],
  [9, [A], [], ['s', 'o'], 'host_env_code_hash', [A], 'h'.repeat(32), 32],
  [11, [A], [], ['s', 'c'], 'host_account_record', [A, 65536], '{"type":"x"}'],
  [12, [A], [], ['s', 'c'], 'host_authority_signers', [A, 65536], '{"signers":[]}'],
  [13, [A], [5, 9], ['s', 'n', 'n', 'c'], 'host_l0_get_data_range', [A, 5, 9, 65536], '{"start":5}'],
  [19, ['p1', '', 'p3'], [], ['s', 'c'], 'host_data_create_lite', [list('p1', '', 'p3'), 70], 'acc://' + 'a'.repeat(64)],
  [26, ['workflow', '{"state":"open"}'], [], ['s', 's', 'o'], 'host_object_query', ['workflow', '{"state":"open"}'], '[]'],
  [31, [A, H], [], ['s', 32, 'o'], 'host_l0_get_data', [A, H], 'an entry'],
  [35, [A, 'input'], [], ['s', 's', 'o'], 'host_delegate_call', [A, 'input'], 'an answer'],
  [36, ['cred-1'], [], ['s', 'o'], 'host_credential_status', ['cred-1'], 'revoked'],
  [37, ['cred-1', 'kyc'], [], ['s', 's', 'o'], 'host_verify_credential', ['cred-1', 'kyc'], '{"valid":false}'],
  [27, [A], [], ['s', 'o'], 'host_capability_query', [A], '[{"id":1}]'],
];
for (const [op, inputs, nums, shape, name, args, write] of reads) {
  test(`${name} is asked for what it was given and its refusal is null`, async () => {
    const ok = await call(op, inputs, nums, shape, write.length, write);
    assert.deepEqual(ok.calls, [[name, ...args]]);
    assert.equal(ok.text(), write);
    assert.equal((await call(op, inputs, nums, shape, -5, write)).result, -1);
  });
}

test('the frame reads', async () => {
  for (const [op, name, code, want] of [
    [2, 'host_env_gas_limit', 2n ** 40n, 2 ** 40], [3, 'host_env_gas_used', 77n, 77], [4, 'host_env_call_depth', 3, 3],
    [5, 'host_env_is_read_only', 1, 1], [5, 'host_env_is_read_only', 0, 0], [6, 'host_env_is_governed', 1, 1], [6, 'host_env_is_governed', 0, 0],
    [28, 'host_approvals_satisfied', 1, 1], [28, 'host_approvals_satisfied', 0, 0],
  ]) {
    const r = await call(op, [], [], [], code);
    assert.deepEqual([r.calls, r.result], [[[name]], want]);
  }
  for (const [op, name] of [[7, 'host_env_tx_info'], [8, 'host_env_call_info']]) {
    const r = await call(op, [], [], ['o'], 7, '{"a":1}');
    assert.deepEqual([r.calls, r.text()], [[[name]], '{"a":1}']);
  }
  for (const [code, want] of [[0n, 0], [90000n, 90000], [-1n, -1], [-24n, -1]]) {
    const r = await call(10, [A], [], ['s'], code);
    assert.deepEqual([r.calls, r.result], [[['host_env_code_size', A]], want]);
  }
});

test('a verdict is yes only for 1: an error code is never yes', async () => {
  for (const [op, inputs, shape, name] of [
    [14, [A], ['s'], 'host_authority_is_contract'], [29, [A, B], ['s', 's'], 'host_l0_check_authority'],
    [28, [], [], 'host_approvals_satisfied'], [6, [], [], 'host_env_is_governed'],
  ]) {
    for (const [code, want] of [[1, 1], [0, 0], [-5, 0]]) {
      const r = await call(op, inputs, [], shape, code);
      assert.deepEqual([r.calls, r.result], [[[name, ...inputs]], want]);
    }
  }
});

// Queued writes: [op, inputs, numbers, shape, import, arguments].
const queued = [
  [15, [A, B, 'acc://c.acme/book'], [], ['s', 's'], 'host_account_create_data', [A, list(B, 'acc://c.acme/book')]],
  [15, [A], [], ['s', 's'], 'host_account_create_data', [A, '']],
  [16, [A, 'acc://ACME', B], [], ['s', 's', 's'], 'host_account_create_token', [A, 'acc://ACME', list(B)]],
  [17, [A, 'memo', 'p1', 'part two'], [1], ['s', 's', 's', 'n'], 'host_data_write', [A, list('p1', 'part two'), 'memo', 1]],
  [17, [A, '', 'p1'], [0], ['s', 's', 's', 'n'], 'host_data_write', [A, list('p1'), '', 0]],
  [18, [A, B, 'p1', 'p2'], [], ['s', 's', 's'], 'host_data_write_to', [A, B, list('p1', 'p2')]],
  [20, [A, B], [], ['s', 's'], 'host_authority_add', [A, B]],
  [21, [A, B], [], ['s', 's'], 'host_authority_remove', [A, B]],
  [22, [B, H, A], [], ['s', 32, 's'], 'host_key_page_add_key', [B, H, A]],
  [22, [B, H, ''], [], ['s', 32, 's'], 'host_key_page_add_key', [B, H, '']],
  [23, [B, H], [], ['s', 32], 'host_key_page_remove_key', [B, H]],
  [24, [B, H, ''], [], ['s', 32, 's'], 'host_key_page_set_delegate', [B, H, '']],
  [54, [A, 'one'], [], ['s', 's', 's', 'n'], 'host_data_write', [A, list('one'), '', 0]],
  [33, [A], [3], ['s', 'n'], 'host_l0_create_account', [A, 3]],
  [34, [B], [500], ['s', 'n'], 'host_l0_burn_credits', [B, 500]],
  [25, [B], [2, 0, 3], ['s', 'n', 'n', 'n'], 'host_key_page_set_thresholds', [B, 2, 0, 3]],
];
test('each write passes what it was given and answers the refusal code', async () => {
  for (const [op, inputs, nums, shape, name, args] of queued) {
    for (const [code, want] of [[0, 0], [-5, 5], [-19, 19]]) {
      const r = await call(op, inputs, nums, shape, code);
      assert.deepEqual([r.calls, r.result], [[[name, ...args]], want], name);
    }
  }
});

test('each ledger act submits the governed act, its amount in decimal', async () => {
  const amount = (n) => Buffer.from(n.toString(16).padStart(64, '0'), 'hex');
  const big = 2n ** 256n - 1n;
  for (const [op, inputs, nums, action, params] of [
    [49, [A, B, amount(big)], [], 'issue_tokens', { issuer: A, recipient: B, amount: String(big) }],
    [50, [A, amount(0n)], [], 'burn_tokens', { account: A, amount: '0' }],
    [50, ['acc://a"\\\n.acme', amount(1000n)], [], 'burn_tokens', { account: 'acc://a"\\\n.acme', amount: '1000' }],
    [51, [A, B], [500], 'add_credits', { from: A, to: B, credits: '500' }],
  ]) {
    const r = await call(op, inputs, nums, ['s', 's', 'c'], 8, 'intent-1');
    assert.deepEqual([r.calls.length, r.calls[0][0], r.calls[0][1], r.text()], [1, 'host_intent_submit', 'SUBSYSTEM_ACTION', 'intent-1']);
    assert.deepEqual(JSON.parse(r.calls[0][2]), { subsystem: 'l0', action, params });
    assert.equal((await call(op, inputs, nums, ['s', 's', 'c'], -5)).result, -1, 'a refusal is null');
  }
});

test('credits and delegates are read from the account and the page', async () => {
  const account = Buffer.alloc(49);
  account[0] = 5;
  account.writeBigUInt64BE(77n, 33);
  assert.equal((await call(52, [B], [], ['s', 'o'], 49, account)).result, 77);
  assert.equal((await call(52, [B], [], ['s', 'o'], -6, account)).result, 0);
  const page = JSON.stringify({ signers: [{ delegate: A, publicKeyHash: 'aa' }, { delegate: '', publicKeyHash: 'bb' }, { delegate: B, publicKeyHash: '' }] });
  const r = await call(53, [B], [], ['s', 'c'], page.length, page);
  assert.deepEqual([r.calls, r.text()], [[['host_authority_signers', B, 65536]], `${A} ${B}`]);
  assert.equal((await call(53, [B], [], ['s', 'c'], -5, page)).result, -1);
});

test('an account and an authority are read from the record the node writes', async () => {
  const account = Buffer.alloc(49);
  account[0] = 5;
  account[32] = 9;
  account.writeBigUInt64BE(1234567n, 33);
  account.writeBigUInt64BE(42n, 41);
  const a = await call(30, [A], [], ['s', 'o'], 49, account);
  assert.deepEqual([a.calls, a.text()], [[['host_l0_get_account', A]], '5 1234567 42 9']);
  assert.equal((await call(30, [A], [], ['s', 'o'], -6, account)).result, -1);
  account[0] = 6; // a type the SDK does not know is not answered as another
  assert.equal((await call(30, [A], [], ['s', 'o'], 49, account)).result, -1);

  const numbers = Buffer.alloc(16);
  numbers.writeBigUInt64BE(2n, 0);
  numbers.writeBigUInt64BE(3n, 8);
  const record = Buffer.concat([Buffer.from([B.length]), Buffer.from(B), numbers]);
  const b = await call(32, [A], [], ['s', 'o'], record.length, record);
  assert.deepEqual([b.calls, b.text()], [[['host_l0_get_authority', A]], `${B} 2 3`]);
  assert.equal((await call(32, [A], [], ['s', 'o'], -1, record)).result, -1);
});

test('a proof verified only when the host ran the check and it wrote 1', async () => {
  for (const [code, byte, want] of [[1, 1, 1], [1, 0, 0], [0, 1, 0], [-1, 1, 0]]) {
    const r = await call(38, ['{"system":"plonk"}'], [], ['s', 'o'], code, Buffer.from([byte]));
    assert.deepEqual([r.calls, r.result], [[['host_zkp_verify', '{"system":"plonk"}']], want], `${code} ${byte}`);
  }
});

test('a disclosure says which message each one is, and is asked again only when it did not fit', async () => {
  const name = 'host_zkp_disclosed_messages';
  const disclosed = (hidden, ...entries) => {
    const b = Buffer.alloc(4 + 36 * entries.length);
    b.writeUInt32LE(hidden, 0);
    entries.forEach(([index, last], i) => {
      b.writeUInt32LE(index, 4 + 36 * i);
      b[4 + 36 * i + 35] = last;
    });
    return b;
  };
  const two = disclosed(3, [1, 7], [300, 9]);
  const r = await call(100, ['{"system":"bbs-proof"}'], [], ['s', 'c'], two.length, two);
  assert.deepEqual([r.calls, r.text()], [[[name, '{"system":"bbs-proof"}', 1024]], '3 kept 1=7 300=9']);
  assert.equal((await call(100, ['{}'], [], ['s', 'c'], 40, disclosed(0, [0, 5]))).text(), '0 shown 0=5');
  for (const refused of [-1, -15, 3, 39]) assert.equal((await call(100, ['{}'], [], ['s', 'c'], refused, two)).result, -1, `${refused}`);
  const calls = [];
  const many = disclosed(0, ...Array.from({ length: 40 }, (_, i) => [i + 1, i]));
  let n = 0;
  await call(100, ['{}'], [], { [name]: { shape: ['s', 'c'], write: many, get code() { return ++n < 2 ? -28 : many.length; } } }, 0, '', calls);
  assert.deepEqual(calls, [[name, '{}', 1024], [name, '{}', 2048]]);
});

test('a shape is read as the node answers it, and a refused read fails the call', async () => {
  const least = -(2n ** 63n);
  const drift = '{"type":"i128","value":"-5"}', none = '{"type":"u64_array","value":[]}';
  const tiers = '{"type":"u64_array","value":["10","18446744073709551615"]}';
  for (const [op, inputs, nums, shape, name, args, code, write, want, refused] of [
    [39, [], [], ['o'], 'env_current_shape', [], 6, 'growth', 'growth', -11],
    [40, ['ltv'], [], ['s'], 'env_shape_param_u64', ['ltv'], 75n, '', 75, -1n],
    [41, ['delta'], [], ['s'], 'env_shape_param_i64', ['delta'], -5n, '', -5, least],
    [42, ['on'], [], ['s'], 'env_shape_param_bool', ['on'], 1, '', 1, -1],
    [42, ['on'], [], ['s'], 'env_shape_param_bool', ['on'], 0, '', 0, -1],
    [43, ['model'], [], ['s', 'o'], 'env_shape_param_string', ['model'], 5, 'curve', 'curve', -1],
    [44, ['blob'], [], ['s', 'o'], 'env_shape_param_bytes', ['blob'], 3, 'xyz', 'xyz', -1],
    [45, ['cap'], [], ['s', 'o'], 'env_shape_param_u128', ['cap'], 16, 'c'.repeat(16), '\0'.repeat(16) + 'c'.repeat(16), -1],
    [46, [], [], [], 'env_shape_active_since', [], 90n, '', 90, -11n],
    [47, ['growth'], [], ['s'], 'env_shape_time_in', ['growth'], 12n, '', 12, -1n],
    [48, [], [5], ['n', 'o'], 'env_shape_history', [5], 2, '[]', '[]', -11],
    [97, ['drift'], [], ['s', 'o'], 'env_shape_param_raw', ['drift'], drift.length, drift, drift, -1],
    [98, [], [], ['o'], 'env_shape_params', [], 13, '{"cap":"170"}', '{"cap":"170"}', -28],
    [99, ['tiers'], [], ['s', 'o'], 'env_shape_param_raw', ['tiers'], tiers.length, tiers, '10 18446744073709551615', -1],
    [99, ['tiers'], [], ['s', 'o'], 'env_shape_param_raw', ['tiers'], none.length, none, '', -1],
  ]) {
    const r = await call(op, inputs, nums, shape, code, write);
    assert.deepEqual([r.calls, typeof want === 'string' ? r.text() : r.result], [[[name, ...args]], want], name);
    await assert.rejects(call(op, inputs, nums, shape, refused, write), WebAssembly.RuntimeError, `${name} refused`);
  }
});

test('a metric is read as the node measured it, and an unmeasured one is not a zero', async () => {
  for (const [op, inputs, name] of [
    [55, [], 'env_mission_calls_total'],
    [56, [], 'env_mission_error_rate'],
    [57, [], 'env_mission_gas_avg'],
    [58, [], 'env_mission_uptime'],
    [59, [], 'env_mission_anomaly_score'],
    [60, ['error_rate_1pct'], 'env_mission_slo_status'],
  ]) {
    const shape = inputs.map(() => 's');
    for (const [code, want] of [[250000n, 250000], [0n, 0], [-11n, -1]]) {
      const r = await call(op, inputs, [], shape, code);
      assert.deepEqual([r.calls, r.result], [[[name, ...inputs]], want], `${name} ${code}`);
    }
    await assert.rejects(call(op, inputs, [], shape, -1n), WebAssembly.RuntimeError, `${name} refused`);
  }
});

test('a slot base that is not 32 bytes never reaches the host', async () => {
  for (const op of [0, 1]) {
    const r = await call(op, ['short', 'key'], [], [], 32);
    assert.deepEqual([r.calls, r.result], [[], -1]);
  }
});

test('every import host.ts declares is reached by a wrapper', () => {
  const declared = [...readFileSync(join(root, 'assembly', 'host.ts'), 'utf8').matchAll(/export declare function (\w+)/g)].map((m) => m[1]);
  const wrappers = ['sdk.ts', 'governance.ts'].map((f) => readFileSync(join(root, 'assembly', f), 'utf8')).join('\n');
  assert.ok(declared.length > 100);
  assert.deepEqual(declared.filter((n) => !wrappers.includes(`${n}(`) && !wrappers.includes(`handed(${n})`)), []);
});

test('a key is read as it was at an earlier block, and a refused read is not an absent value', async () => {
  const shape = ['s', 's', 'n', 'c'];
  const r = await call(61, [A, 'price'], [40], shape, 3, 'old');
  assert.deepEqual([r.calls, r.text()], [[['host_temporal_state_at_block', A, 'price', 40, 65536]], 'old']);
  assert.equal((await call(61, [A, 'price'], [40], shape, 0, 'old')).result, 0); // an empty value
  assert.equal((await call(61, [A, 'price'], [40], shape, -1)).result, -1); // none
  for (const code of [-5, -11, -24, -28]) {
    await assert.rejects(call(61, [A, 'price'], [40], shape, code), WebAssembly.RuntimeError, `${code}`);
  }
});

test("a key's changes are read as the node packs them", async () => {
  // the bytes infrix-core's TestAContractReadsHowItsOwnKeyChanged holds the node to
  const packed = Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 97, 98, 255, 255, 255, 255, 7, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0]);
  const shape = ['s', 'n', 'c'];
  const r = await call(62, ['price'], [2], shape, 2, packed);
  assert.deepEqual([r.calls, r.text()], [[['host_temporal_my_state_history', 'price', 2, 65536]], "1099511627776:'ab'>none;7:none>'';"]);
  assert.equal((await call(62, ['price'], [2], shape, 0, packed)).text(), '');
  await assert.rejects(call(62, ['price'], [101], shape, -24), WebAssembly.RuntimeError);
  // a history its first buffer cannot hold is asked for again with room for all of it, and once
  const larger = [];
  await assert.rejects(call(62, ['price'], [2], shape, -28, '', larger), WebAssembly.RuntimeError);
  assert.deepEqual(larger.map((c) => c[3]), [65536, 2 * (16 + 2 * 65536)]);
});

test('how a contract was called is read as the node counted it', async () => {
  for (const [op, name] of [[63, 'host_temporal_my_call_count'], [64, 'host_temporal_my_gas_trend'], [65, 'host_temporal_my_unique_callers'],
    [71, 'host_temporal_my_gas_total'], [74, 'host_sentient_my_value_outflow']]) {
    for (const code of [0n, 12n]) {
      const r = await call(op, [], [100], ['n'], code);
      assert.deepEqual([r.calls, r.result], [[[name, 100]], Number(code)]);
    }
    await assert.rejects(call(op, [], [100], ['n'], -12n), WebAssembly.RuntimeError, `${name} refused`);
  }
});

test("a contract's last error is read as the node packs it", async () => {
  // the bytes infrix-core's TestAContractReadsItsLastError holds the node to
  const packed = Buffer.concat([Buffer.from([7, 0, 0, 0, 0, 1, 0, 0]), Buffer.from('über the limit')]);
  const r = await call(72, [], [100], ['n', 'c'], packed.length, packed);
  assert.deepEqual([r.calls, r.text()], [[['host_temporal_my_last_error', 100, 1024]], Buffer.from('1099511627783 über the limit').toString('latin1')]);
  assert.equal((await call(72, [], [100], ['n', 'c'], 8, packed)).text(), '1099511627783 '); // it said nothing
  assert.equal((await call(72, [], [100], ['n', 'c'], -1)).result, -1); // none
  const larger = [];
  await assert.rejects(call(72, [], [100], ['n', 'c'], -28, '', larger), WebAssembly.RuntimeError);
  assert.deepEqual(larger.map((c) => c[2]), [1024, 65536]);
});

test('a feed is read as the node packs it, and one that is not to be acted on is none', async () => {
  // the bytes infrix-core's TestAContractReadsAFeed holds the node to
  const packed = Buffer.from([254, 255, 255, 255, 255, 255, 255, 255, 0x98, 0xe0, 0x0e, 0, 3, 0, 0, 0, 0, 1, 0, 0,
    5, 0, 0, 0, ...Buffer.from('cents'), 8, 0, 0, 0, ...Buffer.from('governed')]);
  const r = await call(73, ['BTC/USD'], [], ['s', 'c'], packed.length, packed);
  assert.deepEqual([r.calls, r.text()], [[['host_sentient_feed', 'BTC/USD', 1024]], '-2 975000 1099511627779 cents governed']);
  for (const code of [-1, -5, -11]) assert.equal((await call(73, ['BTC/USD'], [], ['s', 'c'], code)).result, -1, `${code}`);
  await assert.rejects(call(73, [''], [], ['s', 'c'], -24), WebAssembly.RuntimeError);
});

test('a contract reads whether another is quarantined, and a refusal is not a no', async () => {
  for (const flagged of [0, 1]) {
    const r = await call(75, [A], [], ['s'], flagged);
    assert.deepEqual([r.calls, r.result], [[['host_sentient_is_quarantined', A]], flagged]);
  }
  await assert.rejects(call(75, [A], [], ['s'], -5), WebAssembly.RuntimeError);
});

test('a contract reads the level it declared, seals what only it opens, and a refusal is never an answer', async () => {
  for (const level of [0, 1, 2, 3]) {
    const r = await call(76, ['salary_alice'], [], ['s'], level);
    assert.deepEqual([r.calls, r.result], [[['host_shadow_level', 'salary_alice']], level]);
  }
  for (const code of [-24, 4]) await assert.rejects(call(76, ['k'], [], ['s'], code), WebAssembly.RuntimeError, `level ${code}`);

  const sealed = await call(77, ['85000'], [], ['s', 'c'], 33, 'n'.repeat(12) + 'cipher' + 't'.repeat(15));
  assert.deepEqual([sealed.calls, sealed.text()], [[['host_shadow_encrypt', '85000', 33]], 'n'.repeat(12) + 'cipher' + 't'.repeat(15)]);
  await assert.rejects(call(77, ['85000'], [], ['s', 'c'], -24), WebAssembly.RuntimeError);

  const opened = await call(78, ['s'.repeat(33)], [], ['s', 'c'], 5, '85000');
  assert.deepEqual([opened.calls, opened.text()], [[['host_shadow_decrypt', 's'.repeat(33), 33]], '85000']);
  assert.equal((await call(78, ['85000'], [], ['s', 'c'], -1)).result, -1, 'what it did not seal is null');
  assert.equal((await call(78, ['s'.repeat(28)], [], ['s', 'c'], 0)).result, 0, 'sealed nothing is not null');
  await assert.rejects(call(78, ['85000'], [], ['s', 'c'], -24), WebAssembly.RuntimeError);
});

test('a confidential value is a storage value, read with its level and opened when it was sealed', async () => {
  const get = (code, write = '') => ({ shape: ['s', 'o'], code, write });
  const host = (open, stored = get(5, '85000')) => ({ host_storage_get: stored, host_shadow_decrypt: { shape: ['s', 'c'], ...open }, host_shadow_level: { shape: ['s'], code: 2, write: '' } });
  const plain = await call(79, ['salary_alice'], [], host({ code: -1, write: '' }));
  assert.equal(plain.text(), '85000 2 false');
  const sealed = await call(79, ['salary_alice'], [], host({ code: 2, write: '42' }));
  assert.deepEqual([sealed.calls, sealed.text()], [[['host_storage_get', 'salary_alice'], ['host_shadow_decrypt', '85000', 5], ['host_shadow_level', 'salary_alice']], '42 2 true']);
  const none = await call(79, ['salary_alice'], [], host({ code: -1, write: '' }, get(-1)));
  assert.deepEqual([none.calls, none.result], [[['host_storage_get', 'salary_alice']], -1]);

  const kept = await call(80, ['salary_alice', '85000'], [], { host_storage_set: { shape: ['s', 's'], code: 0, write: '' }, host_storage_get: get(5, '85000') });
  assert.deepEqual([kept.calls, kept.text()], [[['host_storage_set', 'salary_alice', '85000'], ['host_storage_get', 'salary_alice']], '85000']);
});

test('a contract reads the block it runs in and the hashes of those before it', async () => {
  const hash = 'h'.repeat(32);
  for (const [op, nums, shape, want] of [[81, [7], ['n', 'o'], ['host_env_block_hash', 7]], [82, [], ['o'], ['host_env_prev_block_hash']]]) {
    const r = await call(op, [], nums, shape, 32, hash);
    assert.deepEqual([r.calls, r.text()], [[want], hash]);
    assert.equal((await call(op, [], nums, shape, 0)).result, -1, 'no such block is null');
  }
  const seed = await call(83, [], [], ['o'], 32, 's'.repeat(32));
  assert.deepEqual([seed.calls, seed.text()], [[['host_env_random_seed']], 's'.repeat(32)]);
  const limit = await call(84, [], [], [], 100_000_000n);
  assert.deepEqual([limit.calls, limit.result], [[['host_env_block_gas_limit']], 100_000_000]);
  for (const [op, name, answer] of [[85, 'host_env_block_proposer', 'acc://node.acme'], [86, 'host_env_chain_id', 'Kermit'], [87, 'host_env_block_info', '{"height":7}']]) {
    const r = await call(op, [], [], ['c'], answer.length, answer);
    assert.deepEqual([r.calls, r.text()], [[[name, 4096]], answer]);
    await assert.rejects(call(op, [], [], ['c'], -28), WebAssembly.RuntimeError);
  }
});

test('a contract schedules, cancels and subscribes itself, each a child intent it is told the id of', async () => {
  const act = (subsystem, action, members) => `{"subsystem":"${subsystem}","action":"${action}","params":{${members}}}`;
  for (const [op, inputs, nums, own, want] of [
    [66, ['re"balance'], [90, 1], true, act('temporal', 'schedule', `"contractUrl":"${A}","function":"re\\"balance","arguments":[1,18446744073709551615],"targetBlock":90`)],
    [66, ['tick'], [90, 0], true, act('temporal', 'schedule', `"contractUrl":"${A}","function":"tick","arguments":[],"targetBlock":90`)],
    [67, ['tick'], [5, 3], true, act('temporal', 'scheduleRecurring', `"contractUrl":"${A}","function":"tick","arguments":[],"intervalBlocks":5,"maxExecutions":3`)],
    [68, ['intent-7'], [], false, act('temporal', 'cancelSchedule', '"scheduledBy":"intent-7"')],
    [69, [B, 'swap', 'on_swap'], [], true, act('events', 'subscribe', `"subscriberContract":"${A}","sourceContract":"${B}","eventName":"swap","handlerFunction":"on_swap"`)],
    [70, ['intent-9'], [], false, act('events', 'unsubscribe', '"subscribedBy":"intent-9"')],
  ]) {
    for (const code of [8, -5]) {
      const calls = [];
      const r = await call(op, inputs, nums, {
        host_env_self_address: { shape: ['o'], code: A.length, write: A },
        host_intent_submit: { shape: ['s', 's', 'c'], code, write: 'intent-1' },
      }, 0, '', calls);
      const submitted = ['host_intent_submit', 'SUBSYSTEM_ACTION', want, 512];
      assert.deepEqual(calls, own ? [['host_env_self_address'], submitted] : [submitted]);
      if (code < 0) assert.equal(r.result, -1, 'a refusal is null');
      else assert.equal(r.text(), 'intent-1');
    }
  }
});

test('a contract says what it does, and why it stopped', async () => {
  assert.deepEqual((await call(96, ['hello'], [], ['s'], 0)).calls, [['host_log', 'hello']]);
  for (const level of [1, 2, 3, 4, 5]) {
    assert.deepEqual((await call(88, ['low'], [level], ['n', 's'], 0)).calls, [['host_log_at', level, 'low']]);
  }
  assert.equal((await call(89, ['no balance'], [], [], 0)).calls.panicked, 'no balance');
  // a thrown error and a failed bounds check name themselves and the line they are on
  for (const [nums, want] of [[[0], /^no owner \(test\/account-probe\.ts:\d+:\d+\)$/], [[7], /^Index out of range \(~lib\/array\.ts:\d+:\d+\)$/]]) {
    const calls = [];
    await assert.rejects(call(90, ['no owner'], nums, [], 0, '', calls), WebAssembly.RuntimeError);
    assert.match(calls.panicked, want);
  }
});

test('data of any length is read whole', async () => {
  for (const [op, name] of [[91, 'host_env_tx_data'], [92, 'host_env_return_data']]) {
    const short = await call(op, [], [], ['c'], 5, 'input');
    assert.deepEqual([short.calls, short.text()], [[[name, 1024]], 'input']);
    const none = await call(op, [], [], ['c'], 0);
    assert.deepEqual([none.calls.length, none.result], [1, 0]);
    const calls = []; // a buffer that is too small is doubled; any other refusal ends the call
    let n = 0;
    const long = await call(op, [], [], { [name]: { shape: ['c'], write: 'x'.repeat(1000), get code() { return ++n < 4 ? -28 : 1000; } } }, 0, '', calls);
    assert.deepEqual([calls, long.result], [[[name, 1024], [name, 2048], [name, 4096], [name, 8192]], 1000]);
    await assert.rejects(call(op, [], [], ['c'], -5, '', calls), WebAssembly.RuntimeError);
    assert.match(calls.panicked, /^the node refused the read: -5 /);
  }
});

test('the numbers of the act', async () => {
  for (const [op, name, code, want] of [
    [93, 'host_env_tx_nonce', 1798765432123456789n, Number(1798765432123456789n)], [94, 'host_env_gas_price', 1250n, 1250],
    [95, 'host_env_block_time_nanos', 1007000000042n, 1007000000042],
  ]) {
    const r = await call(op, [], [], [], code);
    assert.deepEqual([r.calls, r.result], [[[name]], want]);
  }
});
