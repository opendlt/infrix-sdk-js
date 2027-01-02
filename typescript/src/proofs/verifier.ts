/**
 * The verifier itself: the Go verifier of `infrix verify`, compiled to WebAssembly and shipped with this package, so there is no second
 * implementation that could answer otherwise. It runs in Node and in a browser, and only when the file's SHA-256 is the one it was built with.
 *
 * It has no network. An anchor that the package does not prove by itself under a pin you pass is "not checked", and the report names the option or the
 * command that checks it.
 */
import type { PortableProof, ProofVerifyResult } from './verifyLocal';
import { readReport } from './report';

/** What the relying party passes. Nothing here is read from the package. */
export interface OfflineVerifyOptions {
  /**
   * The pin file that a local run wrote, `pin.local-embedded.json`: its text, or what JSON.parse made of it. It names the run's own network, account and
   * page, so it is passed without the three options below.
   */
  l0Pin?: string | object;
  /** The network whose pin the verifier holds itself, such as `kermit`. */
  l0Network?: string;
  /** The account and key page that govern the release, for G1 and G2. */
  governanceAccount?: string;
  governancePage?: string;
  /** The least tier, such as "L4/G2". */
  require?: string;
}

/** Which infrix-verify commit the shipped verifier was built from, and the SHA-256 it must have to be run. */
export interface VerifierManifest {
  readonly module: string;
  readonly version: string;
  readonly goVersion: string;
  readonly wasmSha256: string;
  readonly wasmBytes: number;
}

/** TypeScript keeps this import() as it stands, so that Node and a bundler both load the ES module. */
const load = () => import('../../verifier/verifier.js');

export async function verifierManifest(): Promise<VerifierManifest> {
  return (await load()).MANIFEST;
}

/** The report of the Go verifier as its JSON text, byte for byte what the Go verifier writes. */
export async function verifyOfflineJSON(bundle: PortableProof | string, options: OfflineVerifyOptions = {}): Promise<string> {
  const { l0Pin, ...rest } = options;
  const l0PinFile = typeof l0Pin === 'object' ? JSON.stringify(l0Pin) : l0Pin;
  return (await load()).verifyProofJSON(bundle, { ...rest, l0PinFile });
}

/** Verify a portable proof without a node and without a network. */
export async function verifyOffline(bundle: PortableProof | string, options: OfflineVerifyOptions = {}): Promise<ProofVerifyResult> {
  const report = readReport(await verifyOfflineJSON(bundle, options));
  if (!report) throw new Error('the verifier gave no report');
  return report;
}
