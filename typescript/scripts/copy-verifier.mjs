// Put the verifier that @infrix/verify holds (../packages/verify/src/verifier) into this package, so that it ships in it. The copy is not committed: there is
// one committed file, and infrix-core's tests hold that one to the infrix-verify commit that core pins.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = process.env.INFRIX_VERIFIER_DIR ? path.resolve(process.env.INFRIX_VERIFIER_DIR) : path.resolve(root, '..', 'packages', 'verify', 'src', 'verifier');
const to = path.join(root, 'verifier');
if (!fs.existsSync(path.join(from, 'infrix-verify.wasm'))) {
  console.error(`the verifier is not at ${from}: check out infrix-sdk-js whole, or name the directory in INFRIX_VERIFIER_DIR`);
  process.exit(1);
}
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
// This package is CommonJS and the verifier's files are ES modules.
fs.writeFileSync(path.join(to, 'package.json'), '{ "type": "module" }\n');
console.log(`verifier: copied from ${path.relative(root, from)}`);
