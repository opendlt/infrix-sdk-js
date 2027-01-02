/**
 * The golden path as the README and infrix-core's AGENTS.md print it. The block is run as it stands in its own process; the agent server it talks to is a
 * stand-in that hands over a real local run (packages/verify/test/fixtures/run-*.json), and the verdict is the shipped verifier's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { Infrix } from './infrix';

const pkgRoot = path.join(__dirname, '..');
const fixture = (name: string) => path.join(pkgRoot, '..', 'packages', 'verify', 'test', 'fixtures', name);
const read = (name: string) => fs.readFileSync(fixture(name), 'utf8');

/** What the agent server answers, by action. `files` are the files of the shared proof. */
function agent(files: Record<string, string>) {
  const answers: Record<string, unknown> = {
    'app.ask': { ok: true, data: { preview: {} }, errors: [] },
    'app.run': { ok: true, data: { l0Pin: 'pin.local-embedded.json' }, assurance: { verified: true, intact: true, proofLevel: 'L4', governanceLevel: 'G2' }, errors: [] },
    'app.share': { ok: true, data: { bundle: { files } }, errors: [] },
  };
  const asked: string[] = [];
  const answer = (url: string, body: string) => {
    const { action } = JSON.parse(body) as { action: string };
    asked.push(`${url} ${action}`);
    return url.endsWith('/agent/approve') ? { ok: true, approval: { token: 't' } } : answers[action];
  };
  return { asked, fetchImpl: (async (url: string, init?: { body?: string }) => ({ ok: true, status: 200, text: async () => JSON.stringify(answer(url, init?.body ?? '{}')) })) as never };
}
const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');
const shared = () => ({ 'proof.infrix.json': b64(read('run-proof.json')), 'pin.local-embedded.json': b64(read('run-pin.json')), 'receipt.infrix.json': b64('{}') });

test('the code block of the README runs as it is printed, and its verdict is the verifier\'s', () => {
  const block = /```ts\n(import \{ Infrix \}[\s\S]*?)```/.exec(fs.readFileSync(path.join(pkgRoot, 'README.md'), 'utf8'));
  assert.ok(block, 'the README holds no golden path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'infrix-golden-'));
  try {
    for (const [files, want] of [[shared(), 'L4/G2 true'], [{ 'proof.infrix.json': shared()['proof.infrix.json'] }, 'L3/G0 false']] as const) {
      fs.writeFileSync(path.join(dir, 'server.mjs'), `
const answers = ${JSON.stringify({ 'app.ask': { ok: true, errors: [] }, 'app.run': { ok: true, errors: [] }, 'app.share': { ok: true, data: { bundle: { files } }, errors: [] } })};
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith('http://127.0.0.1:8765/agent/')) throw new Error('asked ' + url);
  const { action } = JSON.parse(init.body);
  return new Response(JSON.stringify(String(url).endsWith('/approve') ? { ok: true, approval: {} } : answers[action]));
};`);
      fs.writeFileSync(path.join(dir, 'block.mjs'), block[1].replace('"@infrix/client"', JSON.stringify(pathToFileURL(path.join(__dirname, 'index.js')).href)));
      const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(dir, 'server.mjs')).href, path.join(dir, 'block.mjs')], { encoding: 'utf8', timeout: 120_000 });
      assert.equal(r.stdout.trim(), want, r.stderr);
      assert.equal(r.status, 0, r.stderr);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the server\'s own verdict is handed on as its own, and never read by verify', async () => {
  const { asked, fetchImpl } = agent({ ...shared(), 'proof.infrix.json': b64(read('forged-batch.json')) });
  const infrix = new Infrix({ fetchImpl });
  const receipt = await infrix.app.fromPrompt('escrow releasing on two approvals').prove();
  assert.equal(receipt.assurance?.verified, true); // the server says so
  const before = asked.length;
  const verdict = await infrix.verify(receipt.bundle, { l0Pin: receipt.l0Pin });
  assert.equal(verdict.verified, false);
  assert.equal(asked.length, before, 'verify asked the server');
  assert.ok(asked.every((a) => a.startsWith('http://127.0.0.1:8765/agent/')), asked.join('\n'));
});

test('a server that is not there, a run that shares no proof and two trust roots are refused by name', async () => {
  const gone = new Infrix({ fetchImpl: (async () => { throw new Error('ECONNREFUSED'); }) as never });
  await assert.rejects(gone.app.fromPrompt('escrow').prove(), /infrix agent serve/);
  const empty = new Infrix({ fetchImpl: agent({}).fetchImpl });
  await assert.rejects(empty.app.fromPrompt('escrow').prove(), /no proof\.infrix\.json/);
  await assert.rejects(empty.verify(read('run-proof.json'), { l0: 'kermit', l0Pin: read('run-pin.json') }), /not both/);
});

test('with an L0 endpoint the verdict is that of the infrix program over the same text', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'infrix-l0-'));
  const before = process.cwd();
  // node itself, running a file named "verify" that answers as the program does and keeps what it was given
  fs.writeFileSync(path.join(dir, 'verify'), `const fs = require('fs'); fs.writeFileSync('given.json', fs.readFileSync(process.argv[2])); fs.writeFileSync('args.json', JSON.stringify(process.argv.slice(3)));
process.stdout.write(JSON.stringify({ verified: true, intact: true, proofLevel: 'L4', governanceLevel: 'G2', tier: 'L4/G2', checks: [] }));`);
  process.chdir(dir);
  try {
    const text = '{"version":"4","amount":18446744073709551615}';
    const v = await new Infrix({ fetchImpl: agent({}).fetchImpl }).verify(text, { l0: 'kermit', require: 'L4/G2', cli: process.execPath });
    assert.equal(v.assurance + ' ' + v.verified, 'L4/G2 true');
    assert.equal(fs.readFileSync('given.json', 'utf8'), text);
    assert.deepEqual(JSON.parse(fs.readFileSync('args.json', 'utf8')), ['--json', '--l0', 'kermit', '--require', 'L4/G2']);
  } finally {
    process.chdir(before);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
