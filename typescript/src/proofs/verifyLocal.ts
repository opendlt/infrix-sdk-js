/**
 * What can be said of a portable proof without a verifier: whether the package
 * is one a verifier can read, and what it states about itself.
 *
 * `verifyLocalProof` recomputes no hash, checks no signature and decides no
 * policy again. A node wrote every member that it reads, and anybody can write
 * the same members by hand. So its answer has no proof level, no governance
 * level and no `verified`. Those come from the verifier alone, which is
 * `infrix verify`: see `verifyWithCLI` and `verifyLiveL0` of withProofs.
 */

/** A portable evidence package (the JSON `infrix verify` consumes). */
export type PortableProof = Record<string, unknown>;

/** What the caller needs of a package. */
export interface VerifyRequire {
  /**
   * A tier such as "L4/G2". Only a verifier can show one, so this check refuses
   * it by name and never meets it.
   */
  require?: string;
  /** When true, the package must carry a replay capsule. */
  replay?: boolean;
}

/** What a package states about itself. Its node wrote this, and nothing here was verified. */
export interface StatedByPackage {
  /** The anchor state, or '' when the package states none. */
  anchor: string;
  /** The recorded policy decisions, in order. */
  policyDecisions: string[];
  /** How many approvals it records. */
  approvals: number;
  /** How many external proofs it records. */
  externalProofs: number;
}

/** The answer of the check that runs without a verifier. */
export interface LocalProofCheck {
  /** Always 'structural': the package was read, and not verified. */
  mode: 'structural';
  /** True when a verifier can read the package and it holds what the caller asked for. It does not say that the proof is true. */
  wellFormed: boolean;
  /** What was checked. */
  checked: string[];
  /** What was not checked, and so is not known. */
  notChecked: string[];
  stated: StatedByPackage;
  replayAvailable: boolean;
  reasons: string[];
}

/** What a verifier found (the members of the `infrix verify --json` report that this SDK uses). */
export interface ProofVerifyResult {
  /** The package is intact, and a level it is credited with rests on evidence from outside it: a pin or an L0 endpoint that the verifier was given. */
  verified: boolean;
  /** No check failed: the hashes match and the parts agree. Anybody can write such a package, so this is not a verdict on what it says. */
  intact: boolean;
  proofLevel: string;
  governanceLevel: string;
  tier: string;
  replayAvailable: boolean;
  /** True when the verifier confirmed the anchor on a live L0. */
  l0Verified?: boolean;
  /** True when the verifier ran the act again and got the same outcome. */
  replayVerified?: boolean;
  /** The checks that failed. */
  reasons: string[];
  /** The checks that were not done, each with what it needs. */
  notChecked: string[];
}

const NOT_CHECKED = [
  'the hashes of the package, the bundle and the plan',
  'the signatures of the approvals',
  'the policy decisions, which were read and not decided again',
  'the anchor on Accumulate',
  'the replay of the act',
];

/**
 * Read a portable proof without a verifier. It never throws on a malformed
 * package: it reports the reason instead.
 */
export function verifyLocalProof(pkg: PortableProof, opts: VerifyRequire = {}): LocalProofCheck {
  const reasons: string[] = [];
  const checked = ['the package version', 'the form of the evidence bundle'];
  const replayAvailable = hasReplayCapsule(pkg);

  if ((pkg?.version ?? '') !== '4') {
    reasons.push(`unsupported package version ${String(pkg?.version)} (expected 4)`);
  }
  const bundle = parseBundle(pkg);
  if (!bundle) reasons.push('the package carries no evidence bundle that can be read');

  if (opts.require) {
    reasons.push(
      `the tier ${opts.require} cannot be shown by this check: run a verifier (verifyWithCLI, verifyLiveL0, or infrix verify --require ${opts.require})`,
    );
  }
  if (opts.replay) {
    checked.push('the presence of a replay capsule');
    if (!replayAvailable) reasons.push('deterministic replay required but no replay capsule is present');
  }

  return {
    mode: 'structural',
    wellFormed: reasons.length === 0,
    checked,
    notChecked: [...NOT_CHECKED],
    stated: {
      anchor: String(bundle?.anchor ?? ''),
      policyDecisions: asArray(bundle?.policyDecisions).map((d) => String((d as Record<string, unknown> | null)?.decision ?? '')),
      approvals: asArray(bundle?.approvalEvidence).length,
      externalProofs: asArray(bundle?.externalProofs).length,
    },
    replayAvailable,
    reasons,
  };
}

/** hasReplayCapsule reports whether the package carries replay material. */
export function hasReplayCapsule(pkg: PortableProof): boolean {
  const c = pkg?.replayCapsule;
  if (c == null) return false;
  if (typeof c === 'string') return c.length > 0 && c !== 'null';
  return Object.keys(c as object).length > 0;
}

function parseBundle(pkg: PortableProof): Record<string, unknown> | undefined {
  let raw = pkg?.bundleData;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return undefined;
    }
  }
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : undefined;
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
