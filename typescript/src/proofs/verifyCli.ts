/**
 * The bridge to the verifier: `infrix verify`, the engine that an auditor runs.
 * Node only.
 */
import { readReport } from './report';
import type { PortableProof, ProofVerifyResult } from './verifyLocal';

/** What the verifier is given to check a proof against, and what the caller requires. */
export interface VerifierOptions {
  /** An Accumulate endpoint or network (`kermit`) that the verifier asks itself. */
  l0?: string;
  /** The file with the pin of the network the proof was made on. A local run writes its own: `pin.local-embedded.json`. */
  l0Pin?: string;
  /** The account and key page that govern the release, for G1 and G2. */
  governanceAccount?: string;
  governancePage?: string;
  /** The least tier, such as "L4/G2". */
  require?: string;
  /** The `infrix` program, when it is not on the PATH. */
  cli?: string;
}

/** Result of delegating verification to the `infrix verify` CLI. */
export interface CliVerifyResult {
  /** True when the command succeeded and its report says `verified`. Without `l0` or `l0Pin` nothing outside the package is checked, so it is false. */
  verified: boolean;
  /** Always 'cli' — a verifier ran, and not the structural check. */
  mode: 'cli';
  exitCode: number;
  output: string;
  /** What the verifier found. Absent when the CLI stopped before it had a report, for example over a file it cannot read. */
  report?: ProofVerifyResult;
}

/** Lazily resolve Node's require (the SDK compiles to CommonJS). */
function nodeRequire(mod: string): unknown {
  const req = (globalThis as { require?: (m: string) => unknown }).require
    ?? (typeof require !== 'undefined' ? require : undefined);
  if (!req) {
    throw new Error('this method is Node-only (no require available in this runtime)');
  }
  return req(mod);
}

/** Run `infrix verify --json` over a proof and read its report. */
export function runInfrixVerify(
  pkg: PortableProof | string, // the text of its file, or the object it was read into
  opts: VerifierOptions,
): CliVerifyResult {
  const cp = nodeRequire('child_process') as { spawnSync: (c: string, a: string[], o: unknown) => { status: number | null; stdout?: string; stderr?: string; error?: Error } };
  const fs = nodeRequire('fs') as { writeFileSync: (p: string, d: string) => void; rmSync: (p: string, o?: unknown) => void };
  const os = nodeRequire('os') as { tmpdir: () => string };
  const path = nodeRequire('path') as { join: (...p: string[]) => string };
  const tmp = path.join(os.tmpdir(), `infrix-proof-${process.pid}-${process.hrtime.bigint()}.json`);
  fs.writeFileSync(tmp, typeof pkg === 'string' ? pkg : JSON.stringify(pkg));
  try {
    const args = ['verify', tmp, '--json'];
    if (opts.l0) args.push('--l0', opts.l0);
    if (opts.l0Pin) args.push('--l0-pin', opts.l0Pin);
    if (opts.governanceAccount) args.push('--governance-account', opts.governanceAccount);
    if (opts.governancePage) args.push('--governance-page', opts.governancePage);
    if (opts.require) args.push('--require', opts.require);
    const res = cp.spawnSync(opts.cli ?? 'infrix', args, { encoding: 'utf8' });
    if (res.error) {
      throw new Error(`verifyWithCLI: could not run "${opts.cli ?? 'infrix'}": ${res.error.message}`);
    }
    const report = readReport(res.stdout ?? '');
    return {
      verified: res.status === 0 && report?.verified === true,
      mode: 'cli',
      exitCode: res.status ?? -1,
      output: `${res.stdout ?? ''}${res.stderr ?? ''}`,
      report,
    };
  } finally {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {
      // best-effort temp cleanup
    }
  }
}
