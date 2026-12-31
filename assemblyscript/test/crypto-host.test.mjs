// AssemblyScript SDK: the crypto host imports.
//
// The compiled AssemblyScript (build/crypto-probe.wasm, built from
// test/crypto-probe.ts) runs against a host that answers with Node's own crypto, or
// records what it was asked. The host is the only thing stubbed. infrix-core's
// pkg/executor TestASSDKHostImportsAreServedByThePlatform holds the names and
// signatures to the platform's module.

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const probePath = join(dirname(fileURLToPath(import.meta.url)), '..', 'build', 'crypto-probe.wasm');
const module = await WebAssembly.compile(readFileSync(probePath));
const bytes = (v) => (typeof v === 'string' ? Buffer.from(v) : Buffer.from(v));

/** Run wrapper op over inputs; answer(m, ...args) is the host (m reads and writes memory). */
async function call(op, inputs, answer, n = 0) {
  const calls = [];
  let exp;
  const m = {
    read: (ptr, len) => Buffer.from(new Uint8Array(exp.memory.buffer, ptr, len)),
    write: (ptr, b) => new Uint8Array(exp.memory.buffer).set(b, ptr),
    table: (ptr, count) => {
      const v = new DataView(exp.memory.buffer);
      return Array.from({ length: count }, (_, i) =>
        m.read(v.getUint32(ptr + 8 * i, true), v.getUint32(ptr + 8 * i + 4, true)));
    },
  };
  const infrix = {};
  for (const i of WebAssembly.Module.imports(module)) {
    infrix[i.name] = (...args) => {
      calls.push(i.name);
      return answer(m, ...args);
    };
  }
  exp = (await WebAssembly.instantiate(module, { infrix })).exports;
  let at = exp.scratchPtr();
  for (const input of inputs.map(bytes)) {
    new DataView(exp.memory.buffer).setInt32(at, input.length, true);
    m.write(at + 4, input);
    at += 4 + input.length;
  }
  const result = exp.run(op, inputs.length, BigInt(n));
  return { result, calls, out: result > 0 ? m.read(exp.scratchPtr(), result) : null };
}

const digest = (alg, ...parts) => parts.reduce((h, p) => h.update(p), crypto.createHash(alg)).digest();

for (const [op, name, alg] of [
  [0, 'host_crypto_sha512', 'sha512'], [1, 'host_crypto_sha3_512', 'sha3-512'], [2, 'host_crypto_blake2b_512', 'blake2b512'],
  [14, 'host_crypto_sha3_256', 'sha3-256'],
]) {
  test(`${name} returns the whole digest`, async () => {
    for (const data of ['', 'abc', 'x'.repeat(300)]) {
      const r = await call(op, [data], (m, p, len, out) => m.write(out, digest(alg, m.read(p, len))));
      assert.deepEqual(r.calls, [name]);
      assert.deepEqual(r.out, digest(alg, data));
    }
  });
}

test('Blake2b-256 and RIPEMD-160 read their own lengths', async () => {
  for (const [op, name, len] of [[15, 'host_crypto_blake2b_256', 32], [16, 'host_crypto_ripemd160', 20]]) {
    const r = await call(op, ['abc'], (m, p, n, out) => m.write(out, digest('sha256', m.read(p, n)).subarray(0, len)));
    assert.deepEqual(r.calls, [name]);
    assert.deepEqual(r.out, digest('sha256', 'abc').subarray(0, len));
  }
});

test('the multi-segment hashes pass a table of the parts, empty ones included', async () => {
  for (const [op, name] of [[3, 'host_crypto_sha256_multi'], [4, 'host_crypto_keccak256_multi']]) {
    for (const parts of [['ab', '', 'c'], ['abc'], []]) {
      const r = await call(op, parts, (m, table, count, out) => {
        const got = m.table(table, count);
        assert.deepEqual(got, parts.map(bytes));
        m.write(out, digest('sha256', ...got));
      });
      assert.deepEqual(r.calls, [name]);
      assert.deepEqual(r.out, digest('sha256', ...parts));
    }
  }
});

test('HMAC and HKDF pass key, salt and info apart', async () => {
  const mac = await call(5, ['Jefe', 'what do ya want for nothing?'], (m, k, kl, d, dl, out) =>
    m.write(out, crypto.createHmac('sha256', m.read(k, kl)).update(m.read(d, dl)).digest()));
  assert.equal(mac.out.toString('hex'), '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  const hkdf = (m, k, kl, s, sl, i, il, out, len) => {
    m.write(out, Buffer.from(crypto.hkdfSync('sha256', m.read(k, kl), m.read(s, sl), m.read(i, il), len)));
    return len;
  };
  const r = await call(6, ['key', 'salt', 'info'], hkdf, 42);
  assert.deepEqual(r.out, Buffer.from(crypto.hkdfSync('sha256', 'key', 'salt', 'info', 42)));
  for (const n of [0, -1, 8161]) assert.deepEqual((await call(6, ['key', '', ''], hkdf, n)), { result: -1, calls: [], out: null });
  assert.equal((await call(6, ['key', '', ''], () => -1, 32)).result, -1);
});

const b = (n, v) => Buffer.alloc(n, v);

test('verdicts are true only for 1, and a wrong length never reaches the host', async () => {
  const cases = [
    [7, [b(32, 1), b(64, 2), b(32, 3)], 0, [[b(31), b(64), b(32)], [b(32), b(63), b(32)], [b(32), b(64), b(33)]]],
    [9, ['msg', b(96, 2), b(48, 3)], 0, [['msg', b(95), b(48)], ['msg', b(96), b(49)]]],
    [10, [b(96, 9), b(48, 1), b(48, 2), 'm1', 'm2'], 2, [[b(95), b(48), b(48), 'm1', 'm2'], [b(96), b(48), b(47), 'm1', 'm2'], [b(96), b(48), b(48), 'm1']]],
    [11, [b(32, 1), b(32, 2), b(32, 3)], 1, [[b(31), b(32)], [b(32), b(33)], [b(32), b(32), b(31)]]],
  ];
  for (const [op, good, n, bad] of cases) {
    for (const [host, want] of [[1, 1], [0, 0], [-1, 0]]) assert.equal((await call(op, good, () => host, n)).result, want, `op ${op} host ${host}`);
    for (const inputs of bad) assert.deepEqual(await call(op, inputs, () => 1, n), { result: 0, calls: [], out: null }, `op ${op}`);
  }
  assert.deepEqual(await call(10, [b(96)], () => 1, 0), { result: 0, calls: [], out: null });
});

test('the aggregate check pairs each key with its message, and the tree check passes its index and siblings', async () => {
  await call(10, [b(96, 9), b(48, 1), b(48, 2), 'm1', 'message two'], (m, keys, table, count, sig) => {
    assert.deepEqual(m.read(keys, 96), Buffer.concat([b(48, 1), b(48, 2)]));
    assert.deepEqual(m.table(table, count), [bytes('m1'), bytes('message two')]);
    assert.deepEqual(m.read(sig, 96), b(96, 9));
    return 1;
  }, 2);
  await call(11, [b(32, 1), b(32, 2), b(32, 3), b(32, 4)], (m, root, leaf, index, siblings, depth) => {
    assert.deepEqual([m.read(root, 32), m.read(leaf, 32), index, depth], [b(32, 1), b(32, 2), 2n ** 40n + 1n, 2]);
    assert.deepEqual(m.read(siblings, 64), Buffer.concat([b(32, 3), b(32, 4)]));
    return 1;
  }, 2n ** 40n + 1n);
});

test('a refusal is null, never an all-zero key, claim or address', async () => {
  for (const [op, inputs, n] of [[8, [b(32), b(64)], 1], [12, ['proof', b(32)], 0], [13, ['acc://alice.acme', 'salt'], 0]]) {
    for (const host of op === 12 ? [0, -1] : [-1]) assert.equal((await call(op, inputs, () => host, n)).result, -1);
  }
  assert.deepEqual(await call(8, [b(31), b(64)], () => 65), { result: -1, calls: [], out: null });
  const key = await call(8, [b(32, 5), b(64, 6)], (m, d, dl, sig, id, out) => {
    assert.deepEqual([m.read(d, dl), m.read(sig, 64), id], [b(32, 5), b(64, 6), 1]);
    m.write(out, b(65, 7));
    return 65;
  }, 1);
  assert.deepEqual(key.out, b(65, 7));
  const claim = await call(12, ['proof', b(33, 2)], (m, p, pl, o, ol, out) => {
    assert.deepEqual([m.read(p, pl), m.read(o, ol)], [bytes('proof'), b(33, 2)]);
    m.write(out, b(72, 8));
    return 1;
  });
  assert.deepEqual(claim.out, b(72, 8));
  const address = await call(13, ['acc://alice.acme', 'salt'], (m, a, al, s, sl, out) => {
    assert.deepEqual([m.read(a, al), m.read(s, sl)], [bytes('acc://alice.acme'), bytes('salt')]);
    m.write(out, bytes('acc://cabc.acme'));
    return 15;
  });
  assert.deepEqual(address.out, bytes('acc://cabc.acme'));
});
