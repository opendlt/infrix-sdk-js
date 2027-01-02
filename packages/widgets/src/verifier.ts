// @infrix/widgets — framework-neutral verification core (nextux-09).
//
// Every widget checks through this module. It composes the SAME browser modules
// Nexus and the SDK use (vendored from pkg/nexus/web): the portable-package
// check, the proof-receipt builder/validator, and the proof-story check.
//
//   - the checks show that a package or a story is intact; they check no
//     approval signature, no policy decision and no anchor, so a result is never
//     "verified" and states no level (vendor/verdictText.js);
//   - a receipt handed to a widget states its own verdict, which the widget
//     names as the receipt's;
//   - it NEVER contacts a network by default — an `l0` verification endpoint is
//     asked ONLY when the caller supplies one, and its answer is named as the
//     endpoint's.

// @ts-ignore — vendored browser module (typed as any via allowJs).
import { verifyPortablePackage } from './vendor/portableVerifier.js';
// @ts-ignore
import { buildReceiptFromVerifier, validateReceipt, receiptBadges } from './vendor/proofReceipt.js';
// @ts-ignore
import { verifyStoryStructure, verifyShareBundle } from './vendor/proofStory.js';
// @ts-ignore
import { setUxFixture, badgesFor } from './vendor/uxLabels.js';
// @ts-ignore
import { VERDICT, statedVerdict, endpointVerdict } from './vendor/verdictText.js';
import uxFixture from './vendor/uxFixture.js';

// Initialize the canonical UX label fixture ONCE so every widget renders the
// same assurance badges / trust-boundary wording as Nexus + the SDK (no
// duplicate wording). Guarded so re-imports are harmless.
let _fixtureLoaded = false;
function ensureLabels(): void {
  if (_fixtureLoaded) return;
  try {
    setUxFixture(uxFixture);
    _fixtureLoaded = true;
  } catch {
    /* the fixture is bundled; this never realistically fails */
  }
}
ensureLabels();

export type VerifyKind = 'receipt' | 'bundle' | 'story';
/** 'partial' is a package or story that is intact, or a receipt that is well formed. 'verified' takes the full verifier, which no widget runs. */
export type VerifyStatus = 'verified' | 'partial' | 'failed' | 'unverified';

export interface VerifyCheck {
  name: string;
  passed: boolean;
  detail?: string;
}

export interface VerifyResult {
  kind: VerifyKind;
  /** ran is true only when the check actually executed. */
  ran: boolean;
  /** intact: the hashes match and the parts agree (of a receipt: its fields agree). It is not a verification. */
  intact: boolean;
  status: VerifyStatus;
  /** what a given receipt or story states of itself, '' for a package; nothing here earned it */
  statedLevel: string;
  /** l0Checked is true only when a live L0 endpoint was supplied AND queried. */
  l0Checked: boolean;
  /** l0Reported is what that endpoint answered about the anchor. */
  l0Reported: boolean;
  network: string;
  replayPresent: boolean;
  cinemaBound: boolean;
  checks: VerifyCheck[];
  warnings: string[];
  /** honestLabel is the user-facing sentence: what was checked, and what was not. */
  honestLabel: string;
  /** receipt is the canonical proof receipt (when a bundle/receipt was given). */
  receipt?: unknown;
}

export interface VerifyOptions {
  /** l0, when set, is a verification-backend URL the caller explicitly opts into
   *  for a live L0 confirmation. The proof bundle is POSTed to it ONLY then — by
   *  default nothing leaves the browser. The endpoint must return
   *  { l0Verified: boolean, network?: string }. */
  l0?: string;
  /** network labels which network an L4 confirmation targets. */
  network?: string;
  /** fetchImpl overrides global fetch (for tests / custom transports). */
  fetchImpl?: typeof fetch;
}

function honestLabelFor(r: VerifyResult): string {
  if (!r.ran) return VERDICT.nothing;
  if (!r.intact && r.kind === 'receipt') return r.checks.length ? VERDICT.badReceipt : VERDICT.failedReceipt;
  if (!r.intact) return VERDICT.broken;
  const parts: string[] = r.kind === 'receipt' ? [] : [VERDICT.intact];
  if (r.statedLevel) parts.push(statedVerdict(r.statedLevel));
  if (r.l0Checked) parts.push(endpointVerdict(r.l0Reported, r.network));
  return parts.join(' ') || statedVerdict('');
}

// confirmL0 performs the OPT-IN live L0 confirmation against a caller-supplied
// verification backend. It POSTs the bundle ONLY because the caller passed an
// endpoint; nothing leaves the browser otherwise (invariant: no payload leak by
// default).
async function confirmL0(bundle: unknown, opts: VerifyOptions): Promise<{ l0Verified: boolean; network: string }> {
  const f = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : undefined);
  if (!f) return { l0Verified: false, network: opts.network || '' };
  try {
    const res = await f(opts.l0 as string, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bundle }),
    });
    if (!res.ok) return { l0Verified: false, network: opts.network || '' };
    const json = (await res.json()) as { l0Verified?: boolean; network?: string };
    return { l0Verified: !!json.l0Verified, network: json.network || opts.network || '' };
  } catch {
    return { l0Verified: false, network: opts.network || '' };
  }
}

/** verifyBundle checks offline that a portable evidence package is intact (and, only when an
 *  l0 endpoint is supplied, asks it about the L0 anchor). */
export async function verifyBundle(bundle: unknown, opts: VerifyOptions = {}): Promise<VerifyResult> {
  if (!bundle || typeof bundle !== 'object') {
    return failed('bundle', 'bundle must be a parsed portable evidence package object');
  }
  const result = await verifyPortablePackage(bundle);
  const checks: VerifyCheck[] = (result.checks || []).map((c: { name: string; passed: boolean; detail?: string; error?: string }) => ({
    name: c.name, passed: !!c.passed, detail: c.detail || c.error,
  }));

  const receipt = buildReceiptFromVerifier(result, { verifier: '@infrix/widgets (package check)', command: 'infrix verify <bundle>.infrix.json' });
  const intact = receipt.status === 'partial';

  let l0Checked = false;
  let l0Reported = false;
  let network = opts.network || '';
  if (opts.l0 && intact) {
    l0Checked = true;
    const c = await confirmL0(bundle, opts);
    l0Reported = c.l0Verified;
    network = c.network;
  }

  const r: VerifyResult = {
    kind: 'bundle',
    ran: true,
    intact,
    status: receipt.status,
    statedLevel: '',
    l0Checked,
    l0Reported,
    network,
    replayPresent: checks.some((c) => c.name.includes('replay')),
    cinemaBound: false,
    checks,
    warnings: receipt.warnings || [],
    honestLabel: '',
    receipt,
  };
  r.honestLabel = honestLabelFor(r);
  return r;
}

/** verifyStory checks a proof story (a self-contained share bundle, or a
 *  { story, files } pair): the manifest, Cinema binding, replay presence, and
 *  that the level it states is no more than its files back — offline. */
export async function verifyStory(input: unknown, opts: VerifyOptions = {}): Promise<VerifyResult> {
  const obj = input as { story?: unknown; files?: Record<string, unknown>; version?: number; manifest?: unknown[]; assurance?: any; artifacts?: Record<string, string> };
  let storyObj: any;
  let result: { ok: boolean; checks: { name: string; ok: boolean; detail?: string }[] };

  if (obj && obj.story && obj.files) {
    storyObj = obj.story;
    result = await verifyShareBundle(obj, { l0Confirmed: opts.l0 ? undefined : false });
  } else if (obj && Array.isArray(obj.manifest)) {
    // A bare story with no co-located files can only assert honesty, not the
    // manifest checksums — report that plainly rather than over-claiming.
    storyObj = obj;
    result = await verifyStoryStructure(obj, {}, { l0Confirmed: opts.l0 ? undefined : false });
  } else {
    return failed('story', 'input is not a proof story or a self-contained share bundle');
  }

  const checks: VerifyCheck[] = (result.checks || []).map((c) => ({ name: c.name, passed: !!c.ok, detail: c.detail }));
  const a = (storyObj && storyObj.assurance) || {};
  const intact = !!result.ok && checks.length > 0;
  const cinemaBound = checks.some((c) => c.name === 'cinema-binding' && c.passed);
  const replayPresent = !!a.replayVerified || !!(storyObj.artifacts && storyObj.artifacts.cinemaReplay);

  let l0Checked = false;
  let l0Reported = false;
  let network = opts.network || a.network || '';
  if (opts.l0 && intact) {
    l0Checked = true;
    const c = await confirmL0(input, opts);
    l0Reported = c.l0Verified;
    network = c.network;
  }

  const r: VerifyResult = {
    kind: 'story',
    ran: true,
    intact,
    status: intact ? 'partial' : 'failed',
    statedLevel: [a.proofLevel, a.governanceLevel].filter(Boolean).join('/'),
    l0Checked,
    l0Reported,
    network,
    replayPresent,
    cinemaBound,
    checks,
    warnings: checks.filter((c) => !c.passed).map((c) => `check failed: ${c.name}${c.detail ? ' — ' + c.detail : ''}`),
    honestLabel: '',
    receipt: undefined,
  };
  r.honestLabel = honestLabelFor(r);
  return r;
}

/** verifyReceiptResult validates that a receipt's own fields agree, fail-closed. What the receipt states was not checked here. */
export function verifyReceiptResult(receipt: unknown): VerifyResult {
  const errs: string[] = validateReceipt(receipt);
  const rec = receipt as any;
  const a = (rec && rec.assurance) || {};
  const intact = errs.length === 0 && rec.status !== 'failed';
  const r: VerifyResult = {
    kind: 'receipt',
    ran: true,
    intact,
    status: intact ? 'partial' : 'failed',
    statedLevel: String(a.label || a.proofLevel || ''),
    l0Checked: false,
    l0Reported: false,
    network: (rec && rec.verification && rec.verification.network) || '',
    replayPresent: !!a.replayVerified,
    cinemaBound: false,
    checks: errs.map((e) => ({ name: 'validate', passed: false, detail: e })),
    warnings: errs.length === 0 ? (rec.warnings || []) : errs,
    honestLabel: '',
    receipt,
  };
  r.honestLabel = honestLabelFor(r);
  return r;
}

function failed(kind: VerifyKind, detail: string): VerifyResult {
  return {
    kind, ran: false, intact: false, status: 'failed', statedLevel: '',
    l0Checked: false, l0Reported: false, network: '', replayPresent: false, cinemaBound: false,
    checks: [{ name: 'input', passed: false, detail }],
    warnings: [detail], honestLabel: VERDICT.nothing, receipt: undefined,
  };
}

/** statusWord is the headline of a status. */
export function statusWord(status: string): string {
  return status === 'verified' ? 'Verified' : status === 'partial' ? 'Partly checked' : 'Check failed';
}

/** l0Text says what is known of the L0 anchor, and from whom. */
export function l0Text(r: VerifyResult): string {
  return r.l0Checked ? endpointVerdict(r.l0Reported, r.network) : 'not checked here';
}

/** badges returns the canonical assurance badges for a verify result (the SAME
 *  data-gated badge set Nexus uses — a green badge is impossible unless the
 *  state supports it). */
export function badges(r: VerifyResult): { name: string; text: string; on: boolean }[] {
  if (r.receipt) return receiptBadges(r.receipt).badges;
  return [
    { name: 'node trust', text: VERDICT.notShown, on: false },
    { name: 'L0', text: l0Text(r), on: false },
    { name: 'replay', text: r.replayPresent ? 'present' : 'not present', on: r.replayPresent },
    { name: 'cinema', text: r.cinemaBound ? 'bound to proof' : 'n/a', on: r.cinemaBound },
  ];
}

/** assuranceBadgesFor exposes the canonical Nexus assurance badges for a state
 *  string (so widgets and Nexus share one badge vocabulary). */
export function assuranceBadgesFor(state: Record<string, unknown>): unknown[] {
  try {
    return badgesFor(state);
  } catch {
    return [];
  }
}

export interface AssuranceState {
  verified: boolean;
  cryptographicallyVerified: boolean;
  l0Verified: boolean;
  replayVerified: boolean;
  nodeTrusted: boolean;
  operatorAttested: boolean;
  witnessQuorumMet: boolean;
  distinctOperatorsMet: boolean;
  disclosureProofVerified: boolean;
  releaseEvidenceVerified: boolean;
  /** the L0 confirmation rests on a local run's own network pin; the browser verifier confirms L0 only live, so it is always false here */
  localEmbedded: boolean;
}

/** assuranceState maps a VerifyResult to the data-gated badge state. Every
 *  positive is gated on a verification, which the checks of this package are
 *  not, so no result of theirs lights a green badge. */
export function assuranceState(r: VerifyResult): AssuranceState {
  const ok = r.status === 'verified';
  return {
    verified: ok && r.l0Reported,
    cryptographicallyVerified: ok,
    l0Verified: ok && r.l0Reported,
    replayVerified: ok && r.replayPresent,
    nodeTrusted: !ok, // no badge may say that no node is trusted
    operatorAttested: false,
    witnessQuorumMet: false,
    distinctOperatorsMet: false,
    disclosureProofVerified: false,
    releaseEvidenceVerified: false,
    localEmbedded: false,
  };
}

export interface CanonicalBadge {
  id: string;
  short: string;
  plain?: string;
  colorRole?: string;
  screenReader?: string;
}

/** canonicalBadges returns the data-gated assurance badges (Nexus vocabulary).
 *  Because the gate only admits badges whose conditions hold, no green badge can
 *  appear unless the state supports it. This is React-free so the Web Component
 *  build can reuse it. */
export function canonicalBadges(r: VerifyResult): CanonicalBadge[] {
  try {
    return badgesFor(assuranceState(r) as unknown as Record<string, unknown>) as CanonicalBadge[];
  } catch {
    return [];
  }
}
