import type { ProofVerifyResult } from './verifyLocal';

/** The verifier's report, or undefined when the text holds none. */
export function readReport(text: string): ProofVerifyResult | undefined {
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return undefined;
  }
  if (!r || typeof r.verified !== 'boolean' || typeof r.proofLevel !== 'string' || typeof r.governanceLevel !== 'string') return undefined;
  const checks = Array.isArray(r.checks) ? (r.checks as Array<{ name?: string; status?: string; detail?: string }>) : [];
  return {
    verified: r.verified,
    intact: r.intact === true,
    proofLevel: r.proofLevel,
    governanceLevel: r.governanceLevel,
    tier: typeof r.tier === 'string' ? r.tier : `${r.proofLevel}/${r.governanceLevel}`,
    replayAvailable: r.replayAvailable === true,
    l0Verified: r.l0Verified === true,
    replayVerified: r.replayVerified === true,
    reasons: checks.filter((c) => c.status === 'fail').map((c) => `${c.name}: ${c.detail ?? 'failed'}`),
    notChecked: checks.filter((c) => c.status === 'skip').map((c) => `${c.name}: ${c.detail ?? 'skipped'}`),
  };
}
