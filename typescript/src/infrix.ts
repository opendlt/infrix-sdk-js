/**
 * @infrix/client — the golden path: describe an app, run it under governance, verify its proof yourself.
 *
 *   const infrix = new Infrix();                       // talks to `infrix agent serve` on this machine
 *   const receipt = await infrix.app.fromPrompt("escrow releasing on two approvals").prove();
 *   const verdict = await infrix.verify(receipt.bundle, { l0Pin: receipt.l0Pin });
 *   console.log(verdict.assurance, verdict.verified);
 *
 * `verify` runs the Go verifier of `infrix verify` in this process (WebAssembly): no node and no agent server is asked for the verdict. Without a pin, and
 * without an L0 endpoint, nothing outside the package is checked, and the verdict is intact and not verified.
 */
import { InfrixAgentClient } from './agent/client';
import type { InfrixAgentClientOptions } from './agent/client';
import type { Assurance } from './agent/actions';
import { fromPrompt } from './app/fromPrompt';
import type { FromPromptOptions, HeroApp } from './app/fromPrompt';
import { runInfrixVerify } from './proofs/verifyCli';
import { verifyOffline } from './proofs/verifier';
import type { OfflineVerifyOptions } from './proofs/verifier';
import type { PortableProof, ProofVerifyResult } from './proofs/verifyLocal';

/** Where `infrix agent serve` listens when it is not told otherwise. */
export const DEFAULT_AGENT_ENDPOINT = 'http://127.0.0.1:8765';

export type InfrixOptions = Partial<InfrixAgentClientOptions>;

/** What a run hands over: the proof itself, and what to check it by. */
export interface ProvedApp {
  /** The workspace name. */
  name: string;
  /** The portable proof package as its JSON text: write it to a file, or hand it to `infrix.verify`. */
  bundle: string;
  /** The proof receipt as its JSON text. It states the verdict of the agent server; the bundle is what proves it. */
  receipt?: string;
  /** The pin of the network that a local run made for itself, as its JSON text. It is the word of the agent server that ran the app, which is yours. */
  l0Pin?: string;
  /** The verdict of the verifier on the agent server. */
  assurance?: Assurance;
}

export interface InfrixVerifyOptions extends OfflineVerifyOptions {
  /** An Accumulate endpoint or network (`kermit`) that the verifier asks itself. Node only: it runs the `infrix` program. */
  l0?: string;
  /** The `infrix` program, when it is not on the PATH. */
  cli?: string;
}

/** The verifier's report, with its two levels in one word. */
export interface InfrixVerdict extends ProofVerifyResult {
  /** For example "L4/G2". A level without `verified` is what the package says of itself. */
  assurance: string;
}

/** An app that is not run yet. */
export class PromptedApp {
  constructor(private readonly client: InfrixAgentClient, private readonly prompt: string, private readonly opts: Omit<FromPromptOptions, 'client'>) {}

  /** Ground the prompt into an app, without running it. */
  ground(): Promise<HeroApp> {
    return fromPrompt(this.prompt, { ...this.opts, client: this.client });
  }

  /** Ground, build and run the app under governance, and fetch its proof. */
  async prove(): Promise<ProvedApp> {
    const app = await this.ground();
    const run = await app.run();
    const shared = await this.client.run('app.share', { name: app.name });
    if (!shared.ok) throw new Error('app.share failed: ' + (shared.errors[0]?.code ?? 'unknown'));
    const files = ((shared.data as { bundle?: { files?: Record<string, string> } } | undefined)?.bundle?.files) ?? {};
    const text = (name: string) => (typeof files[name] === 'string' ? fromBase64(files[name]) : undefined);
    const bundle = text('proof.infrix.json');
    if (!bundle) throw new Error('app.share gave no proof.infrix.json');
    return { name: app.name, bundle, receipt: text('receipt.infrix.json'), l0Pin: text('pin.local-embedded.json'), assurance: run.assurance };
  }
}

/** The documented entry point. */
export class Infrix {
  /** The governed actions of the agent server. */
  readonly agent: InfrixAgentClient;
  /** The prompt-to-proof app helpers. */
  readonly app: { fromPrompt(prompt: string, opts?: Omit<FromPromptOptions, 'client'>): PromptedApp };

  constructor(opts: InfrixOptions = {}) {
    const endpoint = opts.endpoint ?? DEFAULT_AGENT_ENDPOINT;
    const given = opts.fetchImpl ?? ((url: string, init?: RequestInit) => fetch(url, init));
    this.agent = new InfrixAgentClient({
      ...opts,
      endpoint,
      fetchImpl: (async (url: string, init?: RequestInit) => {
        try {
          return await given(url, init as never);
        } catch (e) {
          throw new Error(`no agent server answers at ${endpoint}: start one with \`infrix agent serve\` (${e instanceof Error ? e.message : String(e)})`);
        }
      }) as never,
    });
    this.app = { fromPrompt: (prompt, o = {}) => new PromptedApp(this.agent, prompt, o) };
  }

  /** Verify a portable proof in this process. The node that made it is never asked. */
  async verify(bundle: PortableProof | string, opts: InfrixVerifyOptions = {}): Promise<InfrixVerdict> {
    const { l0, cli, ...offline } = opts;
    if (l0 === undefined) return verdict(await verifyOffline(bundle, offline));
    if (typeof process === 'undefined' || !process.versions?.node) {
      throw new Error('the verifier in a browser has no network, so it cannot ask an L0 endpoint: pass l0Pin, or run `infrix verify <bundle> --l0 ' + l0 + '`');
    }
    const { l0Pin, l0Network, ...held } = offline;
    if (l0Pin !== undefined || l0Network !== undefined) throw new Error('pass l0, or l0Pin, or l0Network, not both: each is the one thing that the anchor is checked against');
    const r = runInfrixVerify(bundle, { l0, cli, ...held });
    if (!r.report) throw new Error('infrix verify gave no report: ' + r.output.trim());
    return verdict({ ...r.report, verified: r.verified });
  }
}

const verdict = (r: ProofVerifyResult): InfrixVerdict => ({ ...r, assurance: `${r.proofLevel}/${r.governanceLevel}` });

function fromBase64(b64: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
}
