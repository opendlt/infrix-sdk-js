// Test fixtures: the canonical sample proof story bundle (shared with Nexus +
// the SDK) and helpers to decode + tamper it. These run in-repo only (tests are
// not part of the published package).

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)); // test-dist/test
// The sample bundle is vendored into @infrix/verify (workspace sibling), itself
// drift-fenced against pkg/nexus/web — read from there so this runs in the
// extracted SDK repo too. test-dist/test -> test-dist -> widgets -> packages.
const verifyFixtures = join(here, '..', '..', '..', 'verify', 'src');

export function loadSampleBundle(): any {
  const p = join(verifyFixtures, 'sample.infrixstory.bundle.json');
  return JSON.parse(readFileSync(p, 'utf8'));
}

/** loadForgedPackage is the package written by hand: the word "none" as signature, an anchor transaction that does not exist, its hashes recomputed. */
export function loadForgedPackage(name = 'forged-package'): any {
  return JSON.parse(readFileSync(join(verifyFixtures, '..', 'test', 'fixtures', `${name}.json`), 'utf8'));
}

/** FORGED names every package written by hand. The verifier itself finds forged-chain and forged-batch intact, at L0/ungoverned and at L3/G0. */
export const FORGED = ['forged-package', 'forged-chain', 'forged-batch'];

/** decodeBundleFile decodes a manifested file (base64) from the share bundle. */
export function decodeBundleFile(bundle: any, name: string): any {
  const b64 = bundle.files[name];
  return JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
}

/** tamperedBundle flips a byte in a manifested file so its checksum no longer
 *  matches — a genuine tamper the verifier must catch. */
export function tamperedBundle(): any {
  const b = loadSampleBundle();
  const name = b.story.manifest[0].file;
  const raw = Buffer.from(b.files[name], 'base64');
  raw[raw.length - 1] ^= 0xff;
  b.files[name] = raw.toString('base64');
  return b;
}
