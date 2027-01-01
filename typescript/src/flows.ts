/**
 * High-level developer flows (platform-review-3 Epic 7).
 *
 * Each `with*` helper augments an InfrixClient with a focused, day-one
 * facade so a new developer reaches a working governed app without first
 * learning the spine:
 *
 *   withGoldenApp     — escrow create/release/export (see ./golden/escrow)
 *   withProofs        — export proofs, read them, and verify them with the CLI
 *   withReadiness     — query the substrate readiness dashboard
 *   withWitnesses     — evaluate independent witness receipts on a proof
 *   withHostedDevnet  — point a client at a hosted devnet + L0 endpoint
 */
import type { InfrixClient } from './index';
import { evidenceIdForIntent } from './evidenceId';
import { nodeAuthRequired } from './userError';
import { verifyLocalProof, hasReplayCapsule } from './proofs/verifyLocal';
import type { PortableProof, VerifyRequire, LocalProofCheck } from './proofs/verifyLocal';
import { runInfrixVerify } from './proofs/verifyCli';
import type { CliVerifyResult, VerifierOptions } from './proofs/verifyCli';

export type { CliVerifyResult, VerifierOptions } from './proofs/verifyCli';

/**
 * withProofs adds proof export and verification. The export refuses to
 * emit a public-production proof that lacks a replay capsule — the SDK
 * mirrors the node's fail-closed export gate.
 */
export function withProofs(client: InfrixClient) {
  return {
    ...client,
    proofs: {
      /** Export a portable proof for an intent's evidence bundle. */
      async export(params: { intentId: string; profile?: string }): Promise<PortableProof> {
        const evidenceId = await evidenceIdForIntent(client, params.intentId);
        if (!evidenceId) {
          throw new Error('withProofs: evidence bundle has no id to export');
        }
        const pkg = await client.evidence.exportPortable(evidenceId);
        if (params.profile === 'public_production' && !hasReplayCapsule(pkg)) {
          throw new Error(
            'withProofs: refusing to export a public_production proof without a replay capsule (deterministic replay material missing)'
          );
        }
        return pkg;
      },

      /**
       * Read a portable proof without a verifier: is it a package that a
       * verifier can read, and what does it state about itself? No hash, no
       * signature and no policy is checked, so the answer has no level and no
       * `verified`. To verify offline use {@link verifyWithCLI} with the pin of
       * the network the proof was made on; for live-L0 confirmation use
       * {@link verifyLiveL0}.
       */
      verifyOffline(pkg: PortableProof, opts: VerifyRequire = {}): LocalProofCheck {
        return verifyLocalProof(pkg, opts);
      },

      /**
       * Alias of {@link verifyOffline}. Structural only.
       * @deprecated prefer `verifyOffline` (unambiguous name).
       */
      verifyLocal(pkg: PortableProof, opts: VerifyRequire = {}): LocalProofCheck {
        return verifyLocalProof(pkg, opts);
      },

      /**
       * Verify a proof with LIVE L0 confirmation by delegating to the canonical
       * `infrix verify` engine (the same one third parties run) — direct
       * in-SDK live verification is not available, so this shells out to the
       * CLI. Node-only. The result `mode` is always 'cli' so callers never
       * mistake it for an offline check.
       */
      async verifyLiveL0(
        pkg: PortableProof,
        opts: VerifierOptions & { l0: string },
      ): Promise<CliVerifyResult> {
        return runInfrixVerify(pkg, opts);
      },

      /**
       * Verify a proof by invoking the `infrix verify` CLI (full cryptographic
       * + optional live-L0 verification). Node-only; returns the CLI's verdict
       * + raw output. Use when you want the exact verification a third-party
       * auditor runs. Give it `l0` or `l0Pin`: without either the verifier has
       * nothing outside the package to check, and the answer is at most
       * `report.intact`, never `verified`.
       */
      async verifyWithCLI(
        pkg: PortableProof,
        opts: VerifierOptions = {},
      ): Promise<CliVerifyResult> {
        return runInfrixVerify(pkg, opts);
      },
    },
  };
}

/** A substrate readiness row, as returned by /v4/readiness/substrates. */
export interface SubstrateRow {
  category: string;
  name: string;
  status: string;
  detail?: string;
}

/** The readiness report shape. */
export interface ReadinessReport {
  substrates: SubstrateRow[];
  profile?: string;
  profileMet?: boolean;
}

type FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status?: number; json: () => Promise<unknown> }>;

/** Credentials and disclosure context for withReadiness; see InfrixClientOptions. */
export interface ReadinessAuth {
  /** Bearer token for a node that enforces api.auth. */
  token?: string;
  actor?: string;
  purpose?: string;
  workflowInstance?: string;
}

/**
 * withReadiness queries the node's substrate readiness dashboard. baseUrl is
 * the node's v4 API base (e.g. http://localhost:8080); fetchImpl defaults to
 * the global fetch (injectable for tests).
 */
export function withReadiness(baseUrl: string, fetchImpl?: FetchLike, auth?: ReadinessAuth) {
  const doFetch: FetchLike = fetchImpl ?? ((url: string, init?: { headers?: Record<string, string> }) =>
    (globalThis as unknown as { fetch: FetchLike }).fetch(url, init));
  const base = baseUrl.replace(/\/+$/, '');
  // A node that enforces api.auth answers 401 to this route without its token, and 400 without the
  // disclosure context; this function sent neither.
  const headers: Record<string, string> = {};
  if (auth?.token?.trim()) headers['Authorization'] = `Bearer ${auth.token.trim()}`;
  if (auth?.actor) headers['X-Actor'] = auth.actor;
  if (auth?.purpose) headers['X-Purpose'] = auth.purpose;
  if (auth?.workflowInstance) headers['X-Workflow-Instance'] = auth.workflowInstance;
  return {
    readiness: {
      /** Fetch the readiness report, optionally evaluated against a profile. */
      async fetch(profile?: string): Promise<ReadinessReport> {
        const q = profile ? `?profile=${encodeURIComponent(profile)}` : '';
        const res = await doFetch(`${base}/v4/readiness/substrates${q}`, { headers });
        if (res.status === 401) throw nodeAuthRequired(Boolean(headers['Authorization']));
        if (!res.ok) throw new Error(`withReadiness: readiness request failed`);
        const body = (await res.json()) as { data?: ReadinessReport } & ReadinessReport;
        return body.data ?? body;
      },
      /** True iff the node meets the given profile. */
      async meets(profile: string): Promise<boolean> {
        const r = await this.fetch(profile);
        return r.profileMet === true;
      },
    },
  };
}

/** One witness receipt attached to a proof. */
export interface WitnessReceipt {
  witnessIdentity?: string;
  replayResult?: string;
  [k: string]: unknown;
}

/** Result of evaluating witness receipts on a proof. */
export interface WitnessEvaluation {
  count: number;
  identities: string[];
  thresholdMet: (min: number) => boolean;
}

/** Full structural witness-quorum verdict (see witnesses.verifyQuorum). */
export interface WitnessQuorumResult {
  /** Valid (reproduced) distinct-identity receipt count. */
  count: number;
  /** Distinct witness identities that reproduced the outcome. */
  distinctIdentities: number;
  /** Distinct independent operators (via the registry) among valid witnesses. */
  distinctOperators: number;
  /** Requested identity threshold. */
  threshold: number;
  /** Requested distinct-operator threshold. */
  operatorThreshold: number;
  /** identities >= threshold. */
  thresholdMet: boolean;
  /** distinct operators >= operatorThreshold. */
  operatorDiversityMet: boolean;
  /** Receipts older than maxAgeSeconds (when a freshness window is given). */
  staleReceipts: number;
  /** Valid receipts whose identity is absent from the registry (when given). */
  unauthorizedReceipts: number;
  identities: string[];
  operators: string[];
  /**
   * 'structural' — registry/replay/freshness checks only. L0 key-page
   * authorization of each witness key is performed by `infrix verify
   * --require-witness-threshold` (delegate via withProofs.verifyWithCLI).
   */
  mode: 'structural';
}

/** Options for witnesses.verifyQuorum. */
export interface WitnessQuorumOptions {
  threshold?: number;
  operatorThreshold?: number;
  /** Reject receipts older than this many seconds (needs nowUnix). */
  maxAgeSeconds?: number;
  /** Current time (unix seconds) for the freshness check; defaults to now. */
  nowUnix?: number;
}

/**
 * withWitnesses evaluates the independent witness receipts attached to a
 * proof: it counts DISTINCT witnesses that reproduced the outcome. Full
 * cross-binding + signature verification is performed by `infrix verify
 * --require-witness-threshold`; this is the day-one convenience view.
 */
export function withWitnesses(client: InfrixClient) {
  return {
    ...client,
    witnesses: {
      evaluate(pkg: PortableProof): WitnessEvaluation {
        const raw = (pkg.witnessReceipts as WitnessReceipt[] | undefined) ?? [];
        const seen = new Set<string>();
        for (const r of raw) {
          if (r.replayResult === 'reproduced' && r.witnessIdentity) {
            seen.add(r.witnessIdentity);
          }
        }
        const identities = [...seen].sort();
        return {
          count: identities.length,
          identities,
          thresholdMet: (min: number) => identities.length >= min,
        };
      },

      /**
       * Full structural witness-quorum verification: counts distinct reproduced
       * witnesses, maps them to independent operators via `registry`
       * (identity -> operator), and reports threshold, operator diversity,
       * stale receipts, and unauthorized (unregistered) receipts. The verdict
       * `mode` is always 'structural' — it does NOT perform L0 key-page
       * authorization (use withProofs.verifyWithCLI for the full `infrix verify`
       * witness check). It never claims more than it checks.
       */
      verifyQuorum(
        pkg: PortableProof,
        registry: Record<string, string> = {},
        opts: WitnessQuorumOptions = {},
      ): WitnessQuorumResult {
        const raw = (pkg.witnessReceipts as WitnessReceipt[] | undefined) ?? [];
        const threshold = opts.threshold ?? 1;
        const operatorThreshold = opts.operatorThreshold ?? 1;
        const hasRegistry = Object.keys(registry).length > 0;
        const now = opts.nowUnix ?? Math.floor(Date.now() / 1000);

        const validIdentities = new Set<string>();
        const operators = new Set<string>();
        let staleReceipts = 0;
        let unauthorizedReceipts = 0;

        for (const r of raw) {
          if (r.replayResult !== 'reproduced' || !r.witnessIdentity) continue;
          const ts = typeof r.timestamp === 'number' ? r.timestamp : undefined;
          if (opts.maxAgeSeconds && ts !== undefined && now - ts > opts.maxAgeSeconds) {
            staleReceipts++;
            continue; // stale receipts do not count toward the quorum
          }
          if (hasRegistry && !(r.witnessIdentity in registry)) {
            unauthorizedReceipts++;
            continue; // unregistered identity is not an authorized operator
          }
          validIdentities.add(r.witnessIdentity);
          if (hasRegistry) operators.add(registry[r.witnessIdentity]);
        }

        const identities = [...validIdentities].sort();
        const ops = [...operators].sort();
        // Without a registry, operator diversity is unknown; report operators as
        // the distinct identities only when a registry maps them.
        const distinctOperators = hasRegistry ? ops.length : 0;
        return {
          count: identities.length,
          distinctIdentities: identities.length,
          distinctOperators,
          threshold,
          operatorThreshold,
          thresholdMet: identities.length >= threshold,
          operatorDiversityMet: hasRegistry ? distinctOperators >= operatorThreshold : false,
          staleReceipts,
          unauthorizedReceipts,
          identities,
          operators: ops,
          mode: 'structural',
        };
      },
    },
  };
}

/** Hosted-devnet connection metadata. */
export interface HostedDevnet {
  endpoint: string;
  l0: string;
  faucetHint: string;
}

/**
 * withHostedDevnet augments a client with hosted-devnet metadata: the v4
 * endpoint and the Accumulate L0 network the demo anchors to, plus a faucet
 * hint. The happy-path hosted demo can reach L4 against this L0.
 */
export function withHostedDevnet(client: InfrixClient, opts: { endpoint?: string; l0?: string } = {}) {
  const l0 = opts.l0 ?? 'kermit';
  return {
    ...client,
    hostedDevnet: {
      endpoint: opts.endpoint ?? 'https://devnet.infrix.opendlt.org',
      l0,
      faucetHint: `infrix faucet acc://<lite-token-account> --endpoint ${l0}`,
    } as HostedDevnet,
  };
}
