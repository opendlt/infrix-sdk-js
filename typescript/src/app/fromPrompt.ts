/**
 * @infrix fromPrompt — the hero-path one-liner (plan-06).
 *
 *   const app = await fromPrompt("regulated escrow with proof of release");
 *   const run = await app.run();
 *   const receipt = await run.verify();   // the agent server runs the verifier
 *   await receipt.share();
 *
 * It is a thin, honest composition over the governed app.* agent actions:
 * assurance always comes from the verifier, a failed proof is NEVER hidden
 * (verify throws), and a share bundle cannot be produced without a verified
 * result. A local run is verified against the pin of the network it made for
 * itself; nothing targets mainnet.
 *
 * The verifier runs on the agent server the client talks to, so the verdict is
 * that server's. Whoever does not run that server themselves runs
 * `infrix verify` on the shared proof.
 *
 * With `node` the plan runs through a production node instead of in-process: the plan's workflow.execute step is submitted to that node as a governed
 * WORKFLOW_START intent, the proof is the node's own export, and with `l0` the verifier confirms the node's anchor on live Accumulate (L4). A node run
 * is an external write, so it is NOT auto-approved: the caller approves it (`node.approve: true` states that they did).
 */

import { InfrixAgentClient } from '../agent/client.js';
import type { Assurance } from '../agent/actions.js';

/** Options for {@link fromPrompt}. */
export interface FromPromptOptions {
  /** The agent client that talks to the governed app.* surface. */
  client: InfrixAgentClient;
  /** Workspace name (default: derived from the prompt). */
  name?: string;
  /** The network that the run anchors on: 'local' (default), which is one of its own, or 'kermit'. */
  network?: string;
  /** Run the plan through a production node instead of in-process (app.run mode 'node'). */
  node?: NodeRun;
}

/** The node a node-mode run goes through and who acts there. */
export interface NodeRun {
  /** The node's origin (http or https). */
  rpc: string;
  /** The acting identity (an ADI) the governed intent is submitted as. */
  actor: string;
  /** The id of the workflow definition the node serves, which the plan's workflow.execute step starts. */
  workflowDefinition: string;
  /** The Accumulate L0 endpoint (URL or network name) the verifier confirms the node's anchor against; without it the proof stays below L4. */
  l0?: string;
  /** True when the caller has approved this external write; a node run is never auto-approved. */
  approve?: boolean;
}

/** deriveName turns a prompt into a stable, filesystem-safe workspace name. */
function deriveName(prompt: string): string {
  const slug = prompt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'hero-app';
}

/** A sealed, verified hero receipt — the only object that can be shared. */
export class HeroReceipt {
  constructor(
    private readonly client: InfrixAgentClient,
    private readonly name: string,
    /** The verdict of the verifier (Source = verifykit) on the agent server. */
    readonly assurance: Assurance
  ) {}

  /** share packs a self-contained, offline-verifiable proof bundle. */
  async share(): Promise<unknown> {
    const r = await this.client.run('app.share', { name: this.name });
    if (!r.ok) {
      throw new Error('app.share failed: ' + (r.errors[0]?.code ?? 'unknown'));
    }
    return r.data ?? r.artifacts;
  }
}

/** A completed hero run. verify() has the agent server run the verifier on its proof. */
export class HeroRun {
  constructor(
    private readonly client: InfrixAgentClient,
    private readonly name: string,
    /** The run's assurance as produced (still must be re-verified). */
    readonly assurance: Assurance | undefined,
    /** Where the agent server holds the pin of the network that this local run made for itself. */
    readonly l0Pin?: string
  ) {}

  /**
   * verify has the agent server run the verifier on the proof and returns a
   * shareable receipt. The verdict is that server's. It throws if the verifier
   * did not say `verified`: a failed proof is never silently hidden, and neither
   * is one that is intact with nothing outside it checked. A local run is checked
   * against its own pin. `endpoint` is the live L0 that confirms a Kermit run.
   */
  async verify(opts: { endpoint?: string } = {}): Promise<HeroReceipt> {
    const input: Record<string, unknown> = { name: this.name };
    if (opts.endpoint) input.endpoint = opts.endpoint;
    else if (this.l0Pin) input.l0Pin = this.l0Pin;
    const r = await this.client.run('app.verify', input);
    const a = r.assurance;
    if (!r.ok || !a) {
      throw new Error('hero proof did not verify');
    }
    // A verdict that rests on the producing node is rejected.
    if (a.trustsInfrixNode) {
      throw new Error('assurance must not trust the node');
    }
    if (a.verified !== true) {
      throw new Error(a.intact === true
        ? 'hero proof is intact, not verified: nothing outside it was checked (pass the L0 endpoint that it is anchored on)'
        : 'hero proof did not verify');
    }
    return new HeroReceipt(this.client, this.name, a);
  }
}

/** A hero app built from a prompt. run() produces a governed proof. */
export class HeroApp {
  constructor(
    private readonly client: InfrixAgentClient,
    /** The workspace name. */
    readonly name: string,
    private readonly prompt: string,
    private readonly network: string,
    private readonly node?: NodeRun
  ) {}

  /** run builds + runs the app through the canonical governed flow. */
  async run(): Promise<HeroRun> {
    const node = this.node;
    const input: Record<string, unknown> = { name: this.name, prompt: this.prompt, network: this.network };
    if (node) {
      input.mode = 'node';
      input.rpc = node.rpc;
      input.actor = node.actor;
      input.workflowDefinition = node.workflowDefinition;
      if (node.l0) input.l0 = node.l0;
    }
    // A local run is a local write and is auto-approved; a node run is an external write and is approved only when the caller says they approved it.
    const r = await this.client.run('app.run', input, { autoApprove: node ? node.approve === true : true });
    if (!r.ok) {
      throw new Error('app.run failed: ' + (r.errors[0]?.code ?? 'unknown'));
    }
    const pin = (r.data as { l0Pin?: unknown } | undefined)?.l0Pin;
    return new HeroRun(this.client, this.name, r.assurance, typeof pin === 'string' ? pin : undefined);
  }
}

/**
 * fromPrompt grounds a plain-language prompt into a hero app. The returned
 * app's run/verify/share chain is the canonical hero path.
 */
export async function fromPrompt(prompt: string, opts: FromPromptOptions): Promise<HeroApp> {
  if (!opts || !opts.client) {
    throw new Error('fromPrompt: an InfrixAgentClient is required (opts.client)');
  }
  const network = opts.network ?? 'local';
  if (network === 'mainnet') {
    throw new Error('fromPrompt: mainnet is not a valid hero-path network');
  }
  const node = opts.node;
  if (node) {
    for (const k of ['rpc', 'actor', 'workflowDefinition'] as const) {
      if (!node[k] || String(node[k]).trim() === '') {
        throw new Error('fromPrompt: a node run needs node.' + k);
      }
    }
  }
  const name = opts.name ?? deriveName(prompt);
  // app.ask grounds the prompt read-only; a refusal surfaces here, before run.
  const ask = await opts.client.run('app.ask', { prompt, network });
  if (!ask.ok) {
    throw new Error('fromPrompt: could not ground the prompt: ' + (ask.errors[0]?.code ?? 'unknown'));
  }
  return new HeroApp(opts.client, name, prompt, network, node);
}
