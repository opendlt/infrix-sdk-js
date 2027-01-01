// A request carries the numbers its caller wrote (requestJson.ts), and everything else as JSON.stringify writes it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { requestJSON, sortedJSON } from './requestJson';

test('a request without a bigint is what JSON.stringify writes', () => {
  const request = {
    s: 'a"b\\\n\u0001\u2028é😀',
    n: [0, -0, 1.5e-7, 0.000001, 2 ** 53 - 1, 1e-300],
    when: new Date(0),
    left: undefined,
    out: [undefined, () => 1, null, true, false],
    fn: () => 1,
    boxed: [new Number(3), new String('x'), new Boolean(false)],
    nested: { b: {}, a: [] },
  };
  assert.equal(requestJSON(request), JSON.stringify(request));
  assert.equal(requestJSON(undefined), 'null');
  assert.equal(sortedJSON({ b: 1, a: { d: 1, c: 2n } }), '{"a":{"c":2,"d":1},"b":1}');
});

test('a whole number past 2^53 - 1 is a bigint, and is refused by name as a number', () => {
  assert.equal(requestJSON({ v: [2n ** 53n + 1n, 2n ** 64n - 1n, -(2n ** 63n), 7n] }), '{"v":[9007199254740993,18446744073709551615,-9223372036854775808,7]}');
  for (const v of [2 ** 53, -(2 ** 53), 2 ** 60, 1e21]) assert.throws(() => requestJSON({ v }), /is past 2\^53 - 1.*state it as a bigint/);
  for (const v of [2n ** 64n, -(2n ** 63n) - 1n]) assert.throws(() => requestJSON({ v }), /is wider than 64 bits: state it as text/);
  for (const v of [NaN, Infinity]) assert.throws(() => requestJSON({ v }), /a JSON number cannot be/);
});

test('the client and the wallet write a request with the same file', () => {
  const root = join(__dirname, '..', '..');
  assert.equal(readFileSync(join(root, 'typescript', 'src', 'requestJson.ts'), 'utf8'), readFileSync(join(root, 'typescript-wallet', 'src', 'requestJson.ts'), 'utf8'));
});
