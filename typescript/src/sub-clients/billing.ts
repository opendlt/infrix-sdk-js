import { SubClient } from './base';
import { genQuery } from './gen/runtime';

const CONSUMPTION_ROUTE = 'GET /v4/billing/consumption';

/** What prices are made of, in units of an IU (`unitsPerIU` of them make one), before assurance, congestion and priority. */
export interface BillingParts {
  /** The version of the governed fee schedule one outcome was priced by; 0 on a sum, whose outcomes may have had different ones. */
  scheduleVersion: number;
  baseFee: number;
  stepFee: number;
  approvalFee: number;
  evidenceFee: number;
  l0WriteFee: number;
  computeFee: number;
  dataFee: number;
  /** The parts above, within the operation's own bounds or at its fixed price, before an exemption or a discount. */
  price: number;
  exemptionId?: string;
  exempted?: number;
  discounts?: { id: string; amount: number }[];
  totalFee: number;
}

/** What a period's charges are made of, in all and day by day. */
export interface BillingPeriodCost {
  unitsPerIU: number;
  outcomes: number;
  parts: BillingParts;
  /** The days (UTC) with a charge, earliest first. */
  days: { dayStartUnix: number; outcomes: number; totalFee: number }[];
  /** Charges of the period recorded before a charge kept its parts: they are in no sum here. */
  unstated: number;
}

/** What several outcomes cost together: each in the order asked, and all of them part by part. */
export interface BillingBatchCost {
  unitsPerIU: number;
  parts: BillingParts;
  outcomes: BillingParts[];
}

/** The work an outcome does; it sets the base IU. */
export interface BillingWork {
  planSteps?: number;
  approverRounds?: number;
  evidenceSealed?: boolean;
  anchorSubmitted?: boolean;
  internalGas?: number;
  dataBytes?: number;
}

/** What GET /v4/billing/consumption answers. */
export interface BillingConsumption {
  payer: string;
  /** Unix start of the period the total covers. */
  periodStartUnix: number;
  /** The metered IU the payer has been charged since that start. */
  consumedIU: number;
  /** What those charges are made of. */
  cost: BillingPeriodCost;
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
  facts?: BillingWork;
  /** Up to 256 outcomes priced together; the quote then answers `batch`. */
  batch?: { facts: BillingWork; operation?: string }[];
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
  /** What the outcomes of `batch` cost, when any were asked. */
  batch?: BillingBatchCost;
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
    const { facts, verdictInputs, act, batch, periodStartUnix } = input;
    if (act !== undefined && (act.contracts ?? []).length !== (act.functions ?? []).length) {
      throw new Error('preview: act names a function for each contract (an empty string is an unnamed one)');
    }
    if (batch !== undefined && batch.length > 256) {
      throw new Error('preview: at most 256 outcomes are priced together');
    }
    if (periodStartUnix !== undefined && (!Number.isInteger(periodStartUnix) || periodStartUnix < 0)) {
      throw new Error('preview: periodStartUnix must be a non-negative unix timestamp');
    }
    return this.rest<BillingQuote>('POST', '/v4/billing/preview', { facts, verdictInputs, act, batch, periodStartUnix });
  }

  /** The billing entry for one intent. */
  async forIntent(intentId: string): Promise<IntentBillingEntry> {
    return this.rest<IntentBillingEntry>('GET', `/v4/intents/${encodeURIComponent(intentId)}/billing`);
  }
}
