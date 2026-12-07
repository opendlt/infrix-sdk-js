import { SubClient } from './base';
import {
  LIST_MEMBERS,
  REGISTRY_OBJECT_MEMBERS,
  checkPathValue,
  declaredMembers,
  refuseRemovedArguments,
} from './routeShapes';
import type { ListAnswer, RegistryObjectAnswer } from './routeShapes';
import type { TrustEvaluation } from '../types/governance';

const LIST_ROUTE = 'GET /v4/trust';
const GET_ROUTE = 'GET /v4/trust/{id}';

/** One row of GET /v4/trust/dashboard. `score` is a two-decimal string. */
export interface TrustDashboardEntry {
  profileId: string;
  domain: string;
  label: string;
  state: string;
  proofType: string;
  score: string;
}

/** What GET /v4/trust/requirements/{scope} answers: the policy sets governing the scope. */
export interface TrustRequirements {
  scope: string;
  policies: Array<Record<string, unknown>>;
  count: number;
}

/**
 * TrustSubClient provides trust profile management and evaluation.
 */
export class TrustSubClient extends SubClient {
  /**
   * List the trust profiles the caller can see (REST GET /v4/trust). The route takes no parameters.
   *
   * @param removed - Refused: the `domain` and `filter` arguments are gone.
   * @returns `items` and `pagination`.
   */
  async list(...removed: never[]): Promise<ListAnswer> {
    refuseRemovedArguments('trust.list', removed, ['domain', 'filter']);
    const answer = await this.rest<unknown>('GET', '/v4/trust');
    return declaredMembers<ListAnswer>(LIST_ROUTE, answer, LIST_MEMBERS);
  }

  /**
   * Get one trust profile (REST GET /v4/trust/{id}); the profile's own record is in `fields`.
   *
   * @param profileId - The trust profile ID (typically adapterId)
   */
  async get(profileId: string): Promise<RegistryObjectAnswer> {
    checkPathValue(GET_ROUTE, 'id', profileId);
    const answer = await this.rest<unknown>('GET', `/v4/trust/${encodeURIComponent(profileId)}`);
    return declaredMembers<RegistryObjectAnswer>(GET_ROUTE, answer, REGISTRY_OBJECT_MEMBERS);
  }

  /**
   * Evaluate an identity against a trust profile's requirements (POST /v4/trust/{profileId}/evaluate).
   *
   * The identity evaluated is stated, never defaulted: before 2c-main-1207 this sent no identity, so the node evaluated whatever
   * identity the client's disclosure context carried (the caller), and no other identity could be evaluated.
   *
   * @param profileId - The trust profile to evaluate against, by its profileId
   * @param requirements - Minimum trust requirements to check against
   * @param identity - The identity to evaluate (the door's required subject)
   */
  async evaluate(
    profileId: string,
    requirements: Record<string, unknown>,
    identity: string
  ): Promise<TrustEvaluation> {
    if (typeof identity !== 'string' || identity.trim() === '') {
      throw new Error('trust.evaluate: identity is required (the identity to evaluate; it is never taken from the disclosure context)');
    }
    return this.rpc<TrustEvaluation>('trust.evaluate', {
      profileId,
      requirements,
      identity,
    });
  }

  /**
   * Compare two trust profiles.
   */
  async compare(
    profileIdA: string,
    profileIdB: string
  ): Promise<{ comparison: Record<string, unknown> }> {
    return this.rpc<{ comparison: Record<string, unknown> }>('trust.compare', {
      profileIdA,
      profileIdB,
    });
  }

  /**
   * The universal trust dashboard: every external dependency across all trust domains with its
   * state and evaluation score (REST GET /v4/trust/dashboard).
   */
  async dashboard(): Promise<{ profiles: TrustDashboardEntry[]; count: number }> {
    return this.rpc<{ profiles: TrustDashboardEntry[]; count: number }>('trust.dashboard', {});
  }

  /**
   * The policy sets that set trust requirements in a scope (REST GET /v4/trust/requirements/{scope}).
   *
   * @param scope - `global`, `contract:<url>`, `obj:<url>` or `parent:<adi>`; a malformed scope is refused
   */
  async requirements(scope: string): Promise<TrustRequirements> {
    return this.rest<TrustRequirements>('GET', `/v4/trust/requirements/${encodeURIComponent(scope)}`);
  }
}
