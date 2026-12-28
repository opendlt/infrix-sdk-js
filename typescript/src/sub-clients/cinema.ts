import { SubClient } from './base';

/** The reader a story is told for. `share` is read anonymously and names nobody. */
export type NarrationView = 'beginner' | 'auditor' | 'developer' | 'share';

/** The six plain-words answers of a story. */
export interface Narration {
  view: NarrationView;
  whatHappened: string;
  whoApproved: string;
  whatHidden: string;
  whatProof: string;
  whatAnchored: string;
  whatStronger: string;
}

/**
 * One intent's story (POST /v4/cinema/intents/story), as the node's records tell it. `withheld` names each
 * part the node could not read for this caller, with why: an empty part that is not named there holds nothing.
 */
export interface IntentStory {
  intentId: string;
  view: NarrationView;
  views: NarrationView[];
  narration: Narration;
  timeline: Array<Record<string, unknown>>;
  lifecycle: Record<string, unknown>;
  planId?: string;
  planOverlay?: Record<string, unknown>;
  ghostOverlay?: Record<string, unknown>;
  workflow?: Record<string, unknown>;
  outcomes: Array<Record<string, unknown>>;
  settlements: Array<Record<string, unknown>>;
  settlementShapes: { buckets: Array<Record<string, unknown>> };
  bridgeProofs: Array<Record<string, unknown>>;
  contracts: Array<{ address: string; artifact?: Record<string, unknown>; assets: Array<Record<string, unknown>> }>;
  reverts: Array<Record<string, unknown>>;
  withheld: string[];
}

/**
 * CinemaSubClient reads what the node's records say about an intent. It changes nothing.
 */
export class CinemaSubClient extends SubClient {
  /**
   * An intent's story for one reader: its timeline, the plan against what ran, approvals, settlements,
   * cross-chain proofs, contracts and reverts, and the same in plain words. The node asks for the caller's
   * disclosure context and the `cinema:view` grant.
   *
   * @param intentId - the intent
   * @param options - `view` (the reader; beginner when absent) and `method` (show one settlement method only)
   */
  async intentStory(
    intentId: string,
    options: { view?: NarrationView; method?: string } = {}
  ): Promise<IntentStory> {
    if (typeof intentId !== 'string' || intentId === '') {
      throw new Error('intentStory: intentId is required');
    }
    return this.rest<IntentStory>('POST', '/v4/cinema/intents/story', {
      intentId,
      view: options.view,
      method: options.method,
    });
  }
}
