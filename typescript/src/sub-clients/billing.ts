import { SubClient } from './base';
import { genQuery } from './gen/runtime';

const CONSUMPTION_ROUTE = 'GET /v4/billing/consumption';

/** What GET /v4/billing/consumption answers. */
export interface BillingConsumption {
  payer: string;
  /** Unix start of the period the total covers. */
  periodStartUnix: number;
  /** The metered IU the payer has been charged since that start. */
  consumedIU: number;
}

/** The version of the governed fee schedule a base price was read from, and what its rules took off, in millionths of an IU. */
export interface BillingFee {
  scheduleVersion: number;
  exemptionId?: string;
  exempted?: number;
  discounts?: { id: string; amount: number }[];
}

/** What GET /v4/intents/{id}/billing answers: the IU entry for one intent. */
export interface IntentBillingEntry {
  intentId: string;
  actor: string;
  payer: string;
  planId: string;
  planName: string;
  assuranceClass: string;
  assuranceMultiplier: number;
  baseIU: number;
  fee: BillingFee;
  meteredIU: number;
  includedDrawn: number;
  overageIU: number;
  /** The governed congestion tier in force, the version of the gas schedule that states it, and its multiplier. */
  congestionTier: string;
  congestionScheduleVersion: number;
  congestionMultiplier: number;
  /** The priority declared (`normal` when none) and its multiplier under that schedule. */
  priority: string;
  priorityMultiplier: number;
  stakingTier: number;
  stakingDiscount: number;
  usdCharged: number;
  evidenceBundleId: string;
  blockHeight: number;
  timestampUnix: number;
  /** The charge was made after its outcome, by the intent `rebillIntentId` names. */
  pricedLate: boolean;
  rebillIntentId: string;
}

/** What POST /v4/billing/preview is asked: the work (`facts`) and the proof expected (`verdictInputs`). */
export interface BillingPreviewInput {
  /** The work the outcome does; it sets the base IU. */
  facts?: {
    planSteps?: number;
    approverRounds?: number;
    evidenceSealed?: boolean;
    anchorSubmitted?: boolean;
    internalGas?: number;
    dataBytes?: number;
  };
  /** The proof the outcome reaches; it sets the assurance class (an unknown evidence level derives the lowest). */
  verdictInputs?: {
    evidenceLevel?: string;
    anchored?: boolean;
    l0Confirmed?: boolean;
    policyAllowed?: boolean;
    approvalThreshold?: number;
    approvalsGranted?: number;
    credentialVerified?: boolean;
    regulated?: boolean;
  };
  /**
   * The act the outcome is of: what it calls, its gas estimate, its priority and its goal type. With it the quote says whether a
   * sponsor would pay. No request chooses the congestion tier: the quote names the one in force.
   */
  act?: {
    contracts?: string[];
    /** The function called on each contract, in the same order; an empty string is an unnamed one. */
    functions?: string[];
    gasEstimate?: number;
    priority?: 'normal' | 'high' | 'urgent';
    operation?: string;
  };
  /** Unix start of the period to draw down (default: the start of the current month). */
  periodStartUnix?: number;
}

/** What POST /v4/billing/preview answers: a quote that nothing records. */
export interface BillingQuote {
  payer: string;
  planName: string;
  assuranceClass: string;
  assuranceMultiplier: number;
  baseIU: number;
  fee: BillingFee;
  meteredIU: number;
  includedDrawn: number;
  overageIU: number;
  /** The governed congestion tier in force, the version of the gas schedule that states it, and its multiplier. */
  congestionTier: string;
  congestionScheduleVersion: number;
  congestionMultiplier: number;
  /** The priority declared (`normal` when none) and its multiplier under that schedule. */
  priority: string;
  priorityMultiplier: number;
  stakingTier: number;
  stakingDiscount: number;
  usdCharged: number;
  /** Whether an `act` was given to decide sponsorship by, the sponsor that would pay, and why one that names the caller would not. */
  sponsorshipEvaluated: boolean;
  sponsorConfigId: string;
  sponsorRefusal: string;
}

/**
 * BillingSubClient reads what the calling actor has been billed. Both reads are about the caller
 * only: there is no override that reads another payer's total.
 */
export class BillingSubClient extends SubClient {
  /**
   * The IU the caller has been charged as payer in a period.
   *
   * @param opts.periodStart - Unix start of the period (default: the start of the current month).
   *   The node refuses a value that is not a non-negative integer.
   */
  async consumption(opts: { periodStart?: number } = {}): Promise<BillingConsumption> {
    const start = opts.periodStart;
    if (start !== undefined && (!Number.isInteger(start) || start < 0)) {
      throw new Error('consumption: periodStart must be a non-negative unix timestamp');
    }
    const query = genQuery(CONSUMPTION_ROUTE, [['periodStart', start, 'int']]);
    return this.rest<BillingConsumption>('GET', `/v4/billing/consumption${query}`);
  }

  /**
   * Price an outcome that has not happened (REST POST /v4/billing/preview). The quote uses the
   * caller's plan, stake and what they have drawn this period, exactly as a real charge would, and
   * records nothing. Only the fields the route accepts are sent; a field left out is left to the
   * node's default. The caller is the client's disclosure actor.
   */
  async preview(input: BillingPreviewInput = {}): Promise<BillingQuote> {
    const { facts, verdictInputs, act, periodStartUnix } = input;
    if (act !== undefined && (act.contracts ?? []).length !== (act.functions ?? []).length) {
      throw new Error('preview: act names a function for each contract (an empty string is an unnamed one)');
    }
    if (periodStartUnix !== undefined && (!Number.isInteger(periodStartUnix) || periodStartUnix < 0)) {
      throw new Error('preview: periodStartUnix must be a non-negative unix timestamp');
    }
    return this.rest<BillingQuote>('POST', '/v4/billing/preview', { facts, verdictInputs, act, periodStartUnix });
  }

  /** The billing entry for one intent. */
  async forIntent(intentId: string): Promise<IntentBillingEntry> {
    return this.rest<IntentBillingEntry>('GET', `/v4/intents/${encodeURIComponent(intentId)}/billing`);
  }
}
