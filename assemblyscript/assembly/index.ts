/**
 * Infrix SDK for AssemblyScript
 *
 * Infrix is a governance-first execution fabric. The PRIMARY way you
 * interact with Infrix from AssemblyScript is by emitting governance
 * intents that describe a desired outcome — submitIntent(goal,
 * params, ...). Plans, policies, approvals, trust, evidence, and
 * anchoring are first-class.
 *
 * Contract operations (@contract decorator pattern, raw Storage /
 * Env access) remain available as a secondary, lower-level surface
 * for the WASM execution family. Most users should reach for the
 * governance API first; contract operations are what the spine
 * schedules under the hood once a plan is approved.
 *
 * @example Governance-first
 * ```typescript
 * import { Governance } from "@infrix/sdk";
 *
 * // Call a contract through the governed spine — the canonical surface. The
 * // goal type is one of the node's goals; its parameters are that goal's
 * // customParams (CONTRACT_CALL declares `contract` and `function`). The
 * // contract's manifest must declare the "intent:submit" capability.
 * const params = String.UTF8.encode(
 *   '{"contract":"acc://alice.acme/counter","function":"increment"}',
 * );
 * const childIntentId = Governance.submitIntent("CONTRACT_CALL", Uint8Array.wrap(params));
 * ```
 *
 * @example Contract operations (secondary, low-level)
 * ```typescript
 * import { Storage, U256 } from "@infrix/sdk";
 *
 * // Direct contract storage — used inside WASM contract bodies that
 * // execute as the result of an approved governance plan.
 * const COUNTER_KEY = "counter";
 *
 * export function increment(): void {
 *   let count = Storage.getU256(COUNTER_KEY);
 *   if (count === null) count = U256.zero();
 *   Storage.setU256(COUNTER_KEY, count.add(U256.one()));
 * }
 * ```
 *
 * G-21 phase 2: governance exports are listed FIRST so any tool that
 * reads index.ts surface alphabetically or top-down sees governance
 * first. The governance-first sentinel test in
 * sdk/assemblyscript/__tests__/governance_first_sentinel.test.ts
 * locks the export ordering.
 */

// =============================================================================
// PRIMARY: governance surface
// =============================================================================

// Governance module is the canonical first contact with Infrix.
import { ABI, Env, Storage } from "./sdk";
import { ErrorCode } from "./types";

export { Governance } from "./governance";

// Cross-cutting governance enums (wire-compatible with TS / Rust SDKs).
export {
  AnchorClass,
  PrivacyClass,
  SettlementMethod,
  ExecutionFamily,
  TrustResponseAction,
  OutcomeFinality,
} from "./governance";

// =============================================================================
// SECONDARY: contract operations + value types
// =============================================================================

// Value-type primitives shared across both surfaces.
export {
  U256,
  Hash,
  Address,
  Topic,
  Context,
  ErrorCode,
} from "./types";

// Contract / execution-family modules. These are the lower-level
// primitives the spine schedules once a plan is approved; user code
// generally reaches for governance first.
export {
  Storage,
  StorageMap,
  Env,
  L0,
  L0Account,
  Shapes,
  L0Authority,
  AccountType,
  LogLevel,
  Events,
  Crypto,
  Disclosure,
  Calls,
  CallError,
  ABI,
  Utils,
  ReentrancyGuard,
  Visibility,
  PrivateValue,
  Mission,
  StateChange,
  Temporal,
  Feed,
  Sentient,
  Shadow,
} from "./sdk";

// Export testing framework
export {
  describe,
  it,
  test,
  expect,
  Expect,
  assertEq,
  assertEq64,
  assertTrue,
  assertFalse,
  fail,
  TestContext,
  TestResult,
  ctx,
  runTests,
  testCount,
  getTestName,
  testSummary,
} from "./testing";

// =============================================================================
// ACU-20 Token Standard Interface
// =============================================================================

/**
 * ACU-20 function selectors: Utils.functionSelector of each function's name, which is
 * how the node and the Rust SDK dispatch ("transfer", "balance_of", ...).
 */
export namespace ACU20 {
  export const NAME_SELECTOR: u32 = 0x8d39bde6;
  export const SYMBOL_SELECTOR: u32 = 0xf3fb51d1;
  export const DECIMALS_SELECTOR: u32 = 0x19765a2d;
  export const TOTAL_SUPPLY_SELECTOR: u32 = 0x60eb0e3d;
  export const BALANCE_OF_SELECTOR: u32 = 0xff2f12fd;
  export const TRANSFER_SELECTOR: u32 = 0xe2857f86;
  export const APPROVE_SELECTOR: u32 = 0xcf903bba;
  export const ALLOWANCE_SELECTOR: u32 = 0xda38a015;
  export const TRANSFER_FROM_SELECTOR: u32 = 0x8559b297;

  // Event signatures
  export const TRANSFER_EVENT: u32 = 0xddf252ad;
  export const APPROVAL_EVENT: u32 = 0x8c5be1e5;
}

// =============================================================================
// ACU-721 NFT Standard Interface
// =============================================================================

/**
 * ACU-721 function selectors, formed as the ACU-20 ones are.
 */
export namespace ACU721 {
  export const OWNER_OF_SELECTOR: u32 = 0x1e7c2234;
  export const BALANCE_OF_SELECTOR: u32 = 0xff2f12fd;
  export const APPROVE_SELECTOR: u32 = 0xcf903bba;
  export const GET_APPROVED_SELECTOR: u32 = 0xc14704e7;
  export const SET_APPROVAL_FOR_ALL_SELECTOR: u32 = 0x34af4ad3;
  export const IS_APPROVED_FOR_ALL_SELECTOR: u32 = 0xf14751a1;
  export const TRANSFER_FROM_SELECTOR: u32 = 0x8559b297;
  export const SAFE_TRANSFER_FROM_SELECTOR: u32 = 0xa26937d7;
  export const TOKEN_URI_SELECTOR: u32 = 0xd1ef126f;

  // Event signatures
  export const TRANSFER_EVENT: u32 = 0xddf252ad;
  export const APPROVAL_EVENT: u32 = 0x8c5be1e5;
  export const APPROVAL_FOR_ALL_EVENT: u32 = 0x17307eab;
}

// =============================================================================
// Contract Entry Point Helpers
// =============================================================================

/**
 * Extract function selector from call data
 */
export function getSelector(input: Uint8Array): u32 {
  if (input.length < 4) {
    return 0;
  }
  return (
    ((<u32>input[0]) << 24) |
    ((<u32>input[1]) << 16) |
    ((<u32>input[2]) << 8) |
    (<u32>input[3])
  );
}

/**
 * Get call data (without selector)
 */
export function getCallData(input: Uint8Array): Uint8Array {
  if (input.length <= 4) {
    return new Uint8Array(0);
  }
  const data = new Uint8Array(input.length - 4);
  memory.copy(data.dataStart, input.dataStart + 4, input.length - 4);
  return data;
}

/** The bytes a call answers, as they are. */
export function encodeReturn(data: Uint8Array): Uint8Array {
  return data;
}

/** An error code as 4 bytes, for data that carries one. To refuse a call, use Contract.refuse. */
export function encodeError(errorCode: u32): Uint8Array {
  return ABI.encodeU32(errorCode);
}

/** The most a call may answer: the node hands a contract an output buffer of this size. */
export const MAX_RETURN_SIZE: i32 = 4096;

/** The body of a contract's __alloc export: the node puts a call's input and output here. */
export function abiAlloc(size: i32): i32 {
  return size <= 0 ? 0 : <i32>heap.alloc(<usize>size);
}

/** The body of a contract's __free export. */
export function abiFree(ptr: i32): void {
  if (ptr != 0) heap.free(<usize>ptr);
}

// =============================================================================
// Contract Dispatcher Template
// =============================================================================

/**
 * Base class of a contract: dispatch answers each function by its selector, and serve is
 * the entry point the node calls. See examples/token for a whole contract, with the three
 * exports every contract needs and the contract.json its build reads.
 */
export abstract class Contract {
  private refusal: u32 = 0;

  /**
   * The body of the contract's __infrix_call export. Answers the length of what it wrote
   * at outPtr, or the negative ErrorCode of a refused call.
   */
  serve(inPtr: i32, inLen: i32, outPtr: i32): i32 {
    const input = new Uint8Array(inLen);
    memory.copy(input.dataStart, <usize>inPtr, <usize>inLen);
    this.refusal = 0;
    if (inLen < 4) return -(<i32>ErrorCode.INVALID_INPUT);
    const answer = this.call(input);
    if (this.refusal != 0) return -(<i32>this.refusal);
    if (answer.length > MAX_RETURN_SIZE) return -(<i32>ErrorCode.BUFFER_TOO_SMALL);
    memory.copy(<usize>outPtr, answer.dataStart, <usize>answer.length);
    return answer.length;
  }

  /** Refuse the call with an ErrorCode: return this from dispatch. */
  protected refuse(errorCode: u32): Uint8Array {
    this.refusal = errorCode;
    return new Uint8Array(0);
  }

  /** The storage key that records the contract's initialization. */
  protected initializedKey: string = "__initialized";

  /** Whether markInitialized was called. */
  isInitialized(): bool {
    return Storage.hasString(this.initializedKey);
  }

  /** Record that the contract is initialized. */
  markInitialized(): void {
    Storage.setString(this.initializedKey, "1");
  }

  /** Revert unless the contract is initialized. */
  requireInitialized(): void {
    Env.assert(this.isInitialized(), "Not initialized");
  }

  /** Revert when the contract is already initialized. */
  requireNotInitialized(): void {
    Env.assert(!this.isInitialized(), "Already initialized");
  }

  /** Revert unless the caller is the contract's owner. */
  onlyOwner(): void {
    const owner = Env.owner();
    Env.assert(!owner.isEmpty() && Env.caller().eq(owner), "Caller is not the owner");
  }

  /**
   * Answer one function: data holds its encoded arguments (ABI.decode...), and the answer
   * is its encoded return. The constructor's selector is 0; every other function's is
   * Utils.functionSelector of its name.
   */
  abstract dispatch(selector: u32, data: Uint8Array): Uint8Array;

  /**
   * Main entry point for contract calls
   */
  call(input: Uint8Array): Uint8Array {
    const selector = getSelector(input);
    const data = getCallData(input);
    return this.dispatch(selector, data);
  }
}
