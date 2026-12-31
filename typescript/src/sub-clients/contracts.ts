import { SubClient } from './base';
import type {
  QueryResult,
  CallResult,
  ContractInfo,
  ContractSchema,
} from '../types/contract';

/**
 * What GET /v4/contracts/{addr} answers. `codeHash` and `abiHash` are the 32 bytes as a JSON array
 * of numbers (an all-zero `abiHash` is a contract deployed without an ABI), and `deployedAt` is an
 * RFC 3339 timestamp. `deployedBy` is present only for a reader that asserts an audit or
 * investigation purpose: the node drops it for every other reader.
 */
export interface ContractMetadata {
  name: string;
  version: string;
  deployedAt: string;
  codeHash: number[];
  abiHash: number[];
  deployedBy?: string;
}

/** What GET /v4/contracts/{addr}/abi answers. */
export interface ContractAbiDocument {
  version: string;
  functions: Array<Record<string, unknown>>;
  events: Array<Record<string, unknown>>;
}

/** What GET /v4/contracts/{addr}/code answers: the bytecode as 0x-prefixed hex. */
export interface ContractCode {
  address: string;
  size: number;
  code: string;
}

/** What one call or deploy costs, as the node measured it. */
export interface ContractCostEstimate {
  gasEstimate: number;
  gasLimit: number;
  totalFeeCredits: number;
  /** ACME in millionths; 0 where the node reads no price oracle. */
  totalFeeACME: number;
  /** US cents. */
  totalFeeUSD: number;
  confidence: number;
  simulationBased: boolean;
  historicalBased: boolean;
  warnings?: string[];
  estimatedAt: number;
  validUntil: number;
}

/**
 * One operation of a list `estimate` prices. `kind` and `name` say which: instruction (a one-byte WASM
 * opcode in hex), memory (alloc, read, write, copy, fill), storage (read, create, update, clear), host
 * (a served import), crypto (sha256, keccak256, ...), precompile (0x01 to 0x09, groth16, plonk, bbs) or
 * contract (call, delegatecall, staticcall, create, crosschain).
 */
export interface ContractOperation {
  kind: string;
  name: string;
  /** The bytes it works on. */
  size?: number;
  /** What a host import counts beside its bytes. */
  items?: number;
  /** A precompile's hex input; it prices modexp (0x05) and blake2f (0x09). */
  input?: string;
  /** How many times it is made; once when absent. */
  count?: number;
  value?: boolean;
  newAccount?: boolean;
  /** What a contract operation's callee runs within, and does. */
  gasLimit?: number;
  operations?: ContractOperation[];
}

/** A priced list. When an operation does not fit, `fits` is false, `stoppedAt` names it, and the figures are of those before it. */
export interface ContractOperationsQuote {
  gasLimit: number;
  gasUsed: number;
  gasRefunded: number;
  gasRemaining: number;
  totalFeeCredits: number;
  totalFeeACME: number;
  totalFeeUSD: number;
  fits: boolean;
  stoppedAt?: string;
  operations: Array<{ kind: string; name: string; count: number; gas: number; note?: string }>;
  /** Gas by category. */
  profile: Record<string, number>;
  byOperation: Record<string, number>;
}

/** The answer of `estimate`: one estimate a call, with `report` the report beside it, and with `operations` their prices. */
export interface ContractEstimateAnswer {
  estimates: ContractCostEstimate[];
  report?: Record<string, unknown>;
  operations?: ContractOperationsQuote;
}

/**
 * ContractSubClient exposes read-only contract inspection and simulation
 * RPCs. All state-changing contract operations (deploy, call, upgrade)
 * are governance-routed and must be submitted as intents via
 * `client.intents.submit(...)` with a goal of `CONTRACT_DEPLOY`,
 * `CONTRACT_CALL`, or `CONTRACT_UPGRADE`. There is no low-level mutation
 * path on this sub-client.
 *
 * Transports:
 *   - query / inspect / schema → JSON-RPC (registered in
 *     pkg/devnet/rpc_handler.go: contract.query / contract.inspect /
 *     contract.schema). Read-only and gated.
 *   - info / abi / code → REST GET /v4/contracts/{addr}[/abi|/code]
 *   - simulate → REST POST /v4/contracts/{addr}/simulate
 *     (pkg/api/v4/rest/contracts.go::handleSimulate). The simulate
 *     endpoint is REST-native; it carries the V4 governance-metadata
 *     envelope that the JSON-RPC dispatcher does not produce.
 */
export class ContractSubClient extends SubClient {
  /** Execute a read-only query on a contract (no state change). */
  async query(
    url: string,
    fn: string,
    args: unknown[] = []
  ): Promise<QueryResult> {
    return this.rpc<QueryResult>('contract.query', {
      url,
      function: fn,
      args,
    });
  }

  /**
   * Simulate a call without committing state. Used for gas estimation
   * and preview; does not emit evidence or mutate state.
   *
   * Routed through REST POST /v4/contracts/{addr}/simulate to match the
   * server-side handler at pkg/api/v4/rest/contracts.go:51. The legacy
   * JSON-RPC `contract.simulate` method was never registered server-side
   * and would have returned method-not-found at runtime.
   *
   * `caller` is REQUIRED: a simulation predicts what happens when a particular
   * actor calls the contract, and the node refuses one that names none (it used
   * to run as the contract calling ITSELF).
   *
   * `args` are the call's PRE-ENCODED argument bytes — a Uint8Array or a hex
   * string. The REST body field is hex, and the SDK defines no ABI encoding of
   * its own, so an array of values is refused here instead of being sent as a
   * body the node cannot decode.
   */
  async simulate(
    url: string,
    fn: string,
    opts: { caller: string; args?: Uint8Array | string; gasLimit?: number }
  ): Promise<CallResult> {
    if (!opts || typeof opts.caller !== 'string' || opts.caller === '') {
      throw new Error(
        'simulate: caller is required — a simulation predicts what happens when a particular actor calls the contract'
      );
    }
    if (opts.args !== undefined && typeof opts.args !== 'string' && !(opts.args instanceof Uint8Array)) {
      throw new Error(
        'simulate: args must be pre-encoded bytes (a Uint8Array or a hex string); an array of values has no defined encoding'
      );
    }
    return this.rest<CallResult>(
      'POST',
      `/v4/contracts/${encodeURIComponent(url)}/simulate`,
      {
        function: fn,
        arguments: argsToHex(opts.args),
        caller: opts.caller,
        gasLimit: opts.gasLimit ?? 500000,
      }
    );
  }

  /**
   * What calls of a contract cost (REST POST /v4/contracts/{addr}/estimate): the node simulates each of the
   * caller's calls and answers the gas it needs, the limit to submit it with and its credits. `quick`
   * simulates nothing and answers recorded history or a static figure, labelled as which; `report` (one
   * call) adds the simulation, the history and the static figure. `operations` prices operations a
   * contract will make, with calls or with an empty list of them, within `operationsGasLimit`.
   */
  async estimate(
    url: string,
    calls: Array<{ function: string; args?: Uint8Array | string; gasLimit?: number }>,
    opts: {
      caller: string;
      quick?: boolean;
      report?: boolean;
      operations?: ContractOperation[];
      operationsGasLimit?: number;
    }
  ): Promise<ContractEstimateAnswer> {
    if (!opts || typeof opts.caller !== 'string' || opts.caller === '') {
      throw new Error('estimate: caller is required — an estimate measures a particular actor\'s call');
    }
    return this.rest<ContractEstimateAnswer>('POST', `/v4/contracts/${encodeURIComponent(url)}/estimate`, {
      caller: opts.caller,
      calls: calls.map((c) => ({ function: c.function, arguments: argsToHex(c.args), gasLimit: c.gasLimit })),
      quick: opts.quick,
      report: opts.report,
      operations: opts.operations,
      operationsGasLimit: opts.operationsGasLimit,
    });
  }

  /**
   * What deploying a module costs (REST POST /v4/contracts/estimate-deploy): the node runs the deploy's
   * checks and constructor over a preview and deploys nothing.
   */
  async estimateDeploy(
    code: Uint8Array | string,
    opts: {
      caller: string;
      constructor_?: string;
      constructorArgs?: Uint8Array | string;
      salt?: Uint8Array | string;
      gasLimit?: number;
    }
  ): Promise<{ estimate: ContractCostEstimate }> {
    if (!opts || typeof opts.caller !== 'string' || opts.caller === '') {
      throw new Error('estimateDeploy: caller is required — an estimate measures a particular actor\'s deploy');
    }
    return this.rest<{ estimate: ContractCostEstimate }>('POST', '/v4/contracts/estimate-deploy', {
      caller: opts.caller,
      code: argsToHex(code),
      constructor: opts.constructor_,
      constructorArgs: argsToHex(opts.constructorArgs),
      salt: argsToHex(opts.salt),
      gasLimit: opts.gasLimit,
    });
  }

  /** The deployed contract's name, version, deployer and code/ABI hashes (REST GET /v4/contracts/{addr}). */
  async info(url: string): Promise<ContractMetadata> {
    return this.rest<ContractMetadata>('GET', `/v4/contracts/${encodeURIComponent(url)}`);
  }

  /** The deployed contract's ABI as the node holds it (REST GET /v4/contracts/{addr}/abi). */
  async abi(url: string): Promise<ContractAbiDocument> {
    return this.rest<ContractAbiDocument>('GET', `/v4/contracts/${encodeURIComponent(url)}/abi`);
  }

  /**
   * The deployed contract's bytecode (REST GET /v4/contracts/{addr}/code). Bytecode decompiles to
   * near-source, so the node serves it only to an actor that asserts an audit or investigation
   * purpose; any other caller is answered not-found.
   */
  async code(url: string): Promise<ContractCode> {
    return this.rest<ContractCode>('GET', `/v4/contracts/${encodeURIComponent(url)}/code`);
  }

  /** Get contract metadata. */
  async inspect(url: string): Promise<ContractInfo> {
    return this.rpc<ContractInfo>('contract.inspect', { url });
  }

  /** Get the contract's ABI/schema. */
  async schema(url: string): Promise<ContractSchema | null> {
    const result = await this.rpc<{ schema: ContractSchema | null }>(
      'contract.schema',
      { url }
    );
    return result.schema;
  }
}

/** argsToHex normalizes pre-encoded call arguments to the bare hex the REST body carries. */
function argsToHex(args: Uint8Array | string | undefined): string {
  if (args === undefined) return '';
  if (typeof args === 'string') {
    const h = args.startsWith('0x') ? args.slice(2) : args;
    if (h.length % 2 !== 0 || /[^0-9a-fA-F]/.test(h)) {
      throw new Error('simulate: args string must be valid hex');
    }
    return h.toLowerCase();
  }
  let out = '';
  for (let i = 0; i < args.length; i++) out += args[i].toString(16).padStart(2, '0');
  return out;
}
