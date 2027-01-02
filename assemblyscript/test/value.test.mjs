// AssemblyScript SDK: arithmetic, the call encoding, storage and contract helpers.
//
// The compiled AssemblyScript (build/value-probe.wasm) runs against a small host that
// keeps storage in a Map. Arithmetic is held to JavaScript's BigInt. The encodings are
// held to test/abi-vectors.json, which infrix-core checks against the node's encoder.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const module = await WebAssembly.compile(readFileSync(join(here, '..', 'build', 'value-probe.wasm')));
const { arguments: vectors } = JSON.parse(readFileSync(join(here, 'abi-vectors.json'), 'utf8'));

class Reverted extends Error {}

/** A probe over its own storage. */
async function probe({ caller = '', owner = '', txInfo = '' } = {}) {
  let exp;
  const store = new Map();
  const mem = (p, n) => Buffer.from(new Uint8Array(exp.memory.buffer, p, n));
  const put = (p, b) => (new Uint8Array(exp.memory.buffer).set(Buffer.from(b), p), Buffer.byteLength(b));
  const key = (p, n) => mem(p, n).toString('latin1');
  const served = {
    host_storage_get: (k, n, out) => (store.has(key(k, n)) ? put(out, store.get(key(k, n))) : -1),
    host_storage_set: (k, n, v, m) => void store.set(key(k, n), Buffer.from(mem(v, m))),
    host_storage_has: (k, n) => (store.has(key(k, n)) ? 1 : 0),
    host_env_caller: (out) => put(out, caller),
    host_env_owner: (out) => put(out, owner),
    host_env_tx_info: (out) => put(out, txInfo),
    host_panic: () => {}, // the contract traps right after it
    host_assert: (ok, p, n) => {
      if (!ok) throw new Reverted(mem(p, n).toString());
    },
  };
  const infrix = Object.fromEntries(WebAssembly.Module.imports(module).map((i) => [i.name, served[i.name] ?? (() => assert.fail(i.name))]));
  exp = (await WebAssembly.instantiate(module, { infrix })).exports;
  const run = (op, inputs = [], x = 0) => {
    let at = exp.scratchPtr();
    for (const input of inputs) {
      const b = Buffer.from(input);
      new DataView(exp.memory.buffer).setUint32(at, b.length, true);
      at += 4 + put(at + 4, b);
    }
    return exp.run(op, inputs.length, x);
  };
  const out = (op, inputs, x) => {
    const n = run(op, inputs, x);
    return n < 0 ? null : mem(exp.scratchPtr(), n);
  };
  return { run, out, store };
}

const MAX = 2n ** 256n - 1n;
const be = (v) => Buffer.from(v.toString(16).padStart(64, '0'), 'hex');
const num = (b) => (b === null ? null : BigInt('0x' + b.toString('hex')));

/** Edge values and 60 values of mixed sizes, the same on every run. */
function values() {
  const out = [0n, 1n, 2n, 10n, 2n ** 32n - 1n, 2n ** 32n, 2n ** 64n - 1n, 2n ** 64n, 2n ** 128n - 1n, 2n ** 128n, 2n ** 255n, MAX - 1n, MAX];
  let seed = 0x9e3779b97f4a7c15n;
  for (let i = 0; i < 60; i++) {
    let v = 0n;
    for (let j = 0; j < 4; j++) {
      seed = (seed * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n;
      v = (v << 64n) | seed;
    }
    out.push(v >> BigInt((i * 37) % 250));
  }
  return out;
}

test('arithmetic agrees with BigInt', async () => {
  const { out } = await probe();
  const all = values();
  for (const [i, a] of all.entries()) {
    assert.equal(out(4, [be(a)]).toString(), a.toString());
    assert.equal(out(5, [be(a)]).toString(), a.toString(16).padStart(64, '0'));
    assert.equal(num(out(20, [a.toString()])), a);
    for (const b of [...all.slice(0, 13), all[(i * 7 + 3) % all.length]]) {
      const at = `${a} ${b}`;
      const pair = [be(a), be(b)];
      assert.equal(num(out(0, pair)), (a * b) % 2n ** 256n, `mul ${at}`);
      assert.equal(num(out(3, pair)), (a * (b % 2n ** 64n)) % 2n ** 256n, `mulU64 ${at}`);
      assert.equal(num(out(8, pair)), a + b > MAX ? null : a + b, `checkedAdd ${at}`);
      assert.equal(num(out(9, pair)), a < b ? null : a - b, `checkedSub ${at}`);
      if (a * b <= MAX) assert.equal(num(out(6, pair)), a * b, `safeMul ${at}`);
      else assert.throws(() => out(6, pair), Reverted, `safeMul ${at}`);
      if (b === 0n) {
        for (const op of [1, 2]) assert.throws(() => out(op, pair), WebAssembly.RuntimeError);
        assert.throws(() => out(7, pair), Reverted);
      } else {
        assert.equal(num(out(1, pair)), a / b, `div ${at}`);
        assert.equal(num(out(2, pair)), a % b, `mod ${at}`);
        assert.equal(num(out(7, pair)), a / b, `safeDiv ${at}`);
      }
    }
  }
  assert.equal(out(10, [be(255n)]).toString(), 'ff'.padStart(64, '0'));
});

test('text that is not a decimal number of at most 256 bits fails the call', async () => {
  for (const bad of ['', '-1', '0x10', '1 ', '1.5', (MAX + 1n).toString(), (MAX * 10n).toString()]) {
    const { out } = await probe();
    assert.throws(() => out(20, [bad]), WebAssembly.RuntimeError, bad);
  }
});

const ops = { u32: 0, u64: 1, u256: 2, bool: 3, address: 4, bytes: 5, string: 6 };

test('each argument is encoded and read as the node does', async () => {
  const { out } = await probe();
  for (const v of vectors) {
    const value = v.type === 'bytes' ? Buffer.from(v.value, 'hex') : v.value;
    assert.equal(out(40 + ops[v.type], [value]).toString('hex'), v.hex, `encode ${v.type} ${v.value}`);
    const shifted = Buffer.concat([Buffer.from('abc'), Buffer.from(v.hex, 'hex'), Buffer.from('z')]);
    assert.equal(out(30 + ops[v.type], [shifted], 3).toString('hex'), v.hex, `decode ${v.type} ${v.value}`);
  }
  assert.equal(out(37, vectors.map((v) => Buffer.from(v.hex, 'hex'))).toString('hex'), vectors.map((v) => v.hex).join(''));
});

test('an argument cut short is refused, never read as another value', async () => {
  for (const v of vectors) {
    const whole = Buffer.from(v.hex, 'hex');
    const { out } = await probe();
    assert.throws(() => out(30 + ops[v.type], [whole.subarray(0, whole.length - 1)]), WebAssembly.RuntimeError, `${v.type} ${v.value}`);
    assert.throws(() => out(30 + ops[v.type], [whole], -1), WebAssembly.RuntimeError);
  }
  const { out } = await probe();
  assert.throws(() => out(35, [Buffer.from('ffffffff00', 'hex')]), WebAssembly.RuntimeError);
  assert.throws(() => out(44, ['a'.repeat(256)]), WebAssembly.RuntimeError, 'an address its length byte cannot hold');
});

test('a selector is the hash of the function name the node dispatches by', async () => {
  const { run } = await probe();
  assert.equal(run(21, ['']) >>> 0, 0x811c9dc5);
  assert.equal(run(21, ['a']) >>> 0, 0xe40c292c);
  assert.equal(run(70), run(21, ['transfer']));
  assert.equal(run(71), run(21, ['owner_of']));
});

test('typed storage reads back what it wrote, and nothing when nothing was', async () => {
  const { run, out } = await probe();
  assert.equal(run(53, ['k']), -1);
  assert.equal(run(54, ['k']), 0);
  assert.equal(run(57, ['k']), 1);
  assert.equal(out(50, ['k', 'raw']).toString(), 'raw');
  assert.equal(run(53, ['k']), 3);
  assert.deepEqual([run(51, ['f'], 1), run(51, ['f'], 0)], [1, 0]);
  assert.equal(out(52, ['a', 'acc://a.acme/x']).toString(), 'acc://a.acme/x');
  assert.equal(out(55, ['k', 'text']).toString(), 'text');
  assert.equal(out(56, ['k', 'acc://b.acme']).toString(), 'acc://b.acme');
});

test('a contract initializes once and knows its owner', async () => {
  const me = 'acc://a.acme';
  const p = await probe({ caller: me, owner: me, txInfo: '{"gasLimit":1,"origin":"acc://o.acme","value":"0"}' });
  assert.equal(p.out(60).toString(), 'acc://o.acme');
  assert.equal(p.run(61), 0);
  assert.equal(p.run(64), 0);
  assert.throws(() => p.run(63), Reverted);
  p.run(62);
  assert.equal(p.run(61), 1);
  assert.equal(p.run(63), 0);
  assert.throws(() => p.run(64), Reverted);
  assert.equal(p.run(65), 0);
  for (const who of [{ caller: 'acc://b.acme', owner: me }, { caller: '', owner: '' }]) {
    const other = await probe({ ...who, txInfo: '{}' });
    assert.throws(() => other.run(65), Reverted);
    assert.equal(other.run(60), 0);
  }
});
