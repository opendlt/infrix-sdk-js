/**
 * Infrix SDK
 *
 * High-level API for developing Infrix smart contracts in AssemblyScript.
 */

import { U256, Hash, Address, Topic, Context, ErrorCode } from "./types";
import { Governance } from "./governance";
import {
  host_storage_get,
  host_storage_set,
  host_storage_delete,
  host_storage_has,
  host_env_caller,
  host_env_self_address,
  host_env_owner,
  host_env_block_height,
  host_env_block_time,
  host_env_value,
  host_env_gas_remaining,
  host_env_tx_hash,
  host_l0_get_balance,
  host_l0_transfer,
  host_l0_write_data,
  host_l0_check_authority,
  host_event_emit,
  host_crypto_sha256,
  host_crypto_keccak256,
  host_delegate_call,
  host_l0_get_account,
  host_l0_get_data,
  host_l0_get_authority,
  host_l0_create_account,
  host_l0_burn_credits,
  host_account_create_data,
  host_account_create_token,
  host_account_record,
  host_authority_add,
  host_authority_is_contract,
  host_authority_remove,
  host_authority_signers,
  host_data_create_lite,
  host_data_write,
  host_data_write_to,
  host_env_call_depth,
  host_env_block_gas_limit,
  host_env_block_hash,
  host_env_block_info,
  host_env_block_proposer,
  host_env_call_info,
  host_env_chain_id,
  host_env_code_hash,
  host_env_code_size,
  host_env_gas_limit,
  host_env_gas_used,
  host_env_is_governed,
  host_env_is_read_only,
  host_env_prev_block_hash,
  host_env_random_seed,
  host_env_tx_info,
  host_key_page_add_key,
  host_key_page_remove_key,
  host_key_page_set_delegate,
  host_key_page_set_thresholds,
  host_l0_get_data_range,
  host_storage_slot,
  host_storage_slot_array,
  host_crypto_sha3_256,
  host_crypto_blake2b_256,
  host_crypto_ripemd160,
  host_crypto_secp256k1_recover,
  host_crypto_bls12_381_verify,
  host_crypto_sha512,
  host_crypto_sha3_512,
  host_crypto_blake2b_512,
  host_crypto_sha256_multi,
  host_crypto_keccak256_multi,
  host_crypto_hmac_sha256,
  host_crypto_hkdf_sha256,
  host_crypto_ed25519_verify_hash,
  host_crypto_bls12_381_verify_aggregate,
  host_crypto_merkle_verify,
  host_crypto_plasma_verify,
  host_zkp_verify,
  host_zkp_disclosed_messages,
  env_current_shape,
  env_shape_param_u64,
  env_shape_param_i64,
  env_shape_param_bool,
  env_shape_param_string,
  env_shape_param_bytes,
  env_shape_param_u128,
  env_shape_active_since,
  env_shape_time_in,
  env_shape_history,
  env_shape_params,
  env_shape_param_raw,
  env_mission_calls_total,
  env_mission_error_rate,
  env_mission_gas_avg,
  env_mission_uptime,
  env_mission_anomaly_score,
  env_mission_slo_status,
  host_temporal_state_at_block,
  host_temporal_my_state_history,
  host_temporal_my_call_count,
  host_temporal_my_gas_trend,
  host_temporal_my_unique_callers,
  host_temporal_my_gas_total,
  host_temporal_my_last_error,
  host_sentient_feed,
  host_sentient_my_value_outflow,
  host_sentient_is_quarantined,
  host_shadow_level,
  host_shadow_encrypt,
  host_shadow_decrypt,
  host_crypto_contract_address,
  host_crypto_ed25519_verify,
  host_crypto_secp256k1_verify,
  host_call_contract,
  host_log,
  host_log_at,
  host_panic,
  host_env_tx_nonce,
  host_env_tx_data,
  host_env_return_data,
  host_env_block_time_nanos,
  host_env_gas_price,
  host_revert,
  host_assert,
} from "./host";

// =============================================================================
// Storage Module
// =============================================================================

/** Maximum storage value size */
const MAX_VALUE_SIZE: i32 = 65536;

/** The longest frame record (host_env_tx_info, host_env_call_info) */
const MAX_RECORD_SIZE: i32 = 4096;

/** The first len bytes of buffer as text; "" for a negative length. */
function text(buffer: Uint8Array, len: i32): string {
  return len <= 0 ? "" : String.UTF8.decodeUnsafe(buffer.dataStart, <usize>len);
}

/** A record the host wrote, or null for a negative result. */
function record(buffer: Uint8Array, len: i32): string | null {
  return len < 0 ? null : text(buffer, len);
}

export namespace Storage {
  /**
   * The slot of a mapping entry: keccak256(key, base), Solidity's layout. Null for a
   * base that is not 32 bytes or a key longer than a storage key may be.
   */
  export function mappingSlot(base: Uint8Array, key: Uint8Array): Uint8Array | null {
    const slot = new Uint8Array(32);
    if (base.length != 32) {
      return null;
    }
    return host_storage_slot(base.dataStart, key.dataStart, key.length, slot.dataStart) == 32 ? slot : null;
  }

  /** The slot of an array element: keccak256(base) + index. Null for a base that is not 32 bytes. */
  export function arraySlot(base: Uint8Array, index: u64): Uint8Array | null {
    const slot = new Uint8Array(32);
    if (base.length != 32) {
      return null;
    }
    return host_storage_slot_array(base.dataStart, index, slot.dataStart) == 32 ? slot : null;
  }

  /**
   * Get a value from storage
   */
  export function get(key: Uint8Array): Uint8Array | null {
    const buffer = new Uint8Array(MAX_VALUE_SIZE);
    const len = host_storage_get(
      key.dataStart,
      key.length,
      buffer.dataStart
    );

    if (len < 0) {
      return null;
    }

    const result = new Uint8Array(len);
    memory.copy(result.dataStart, buffer.dataStart, len);
    return result;
  }

  /**
   * Get a string value from storage
   */
  export function getString(key: string): string | null {
    const keyBytes = String.UTF8.encode(key);
    const keyArray = new Uint8Array(keyBytes.byteLength);
    memory.copy(keyArray.dataStart, changetype<usize>(keyBytes), keyBytes.byteLength);

    const value = get(keyArray);
    if (value === null) {
      return null;
    }
    return String.UTF8.decode(value.buffer);
  }

  /**
   * Get a U256 value from storage
   */
  export function getU256(key: string): U256 | null {
    const keyBytes = String.UTF8.encode(key);
    const keyArray = new Uint8Array(keyBytes.byteLength);
    memory.copy(keyArray.dataStart, changetype<usize>(keyBytes), keyBytes.byteLength);

    const value = get(keyArray);
    if (value === null || value.length < 32) {
      return null;
    }
    return U256.fromBeBytes(value);
  }

  /**
   * Set a value in storage
   */
  export function set(key: Uint8Array, value: Uint8Array): void {
    host_storage_set(
      key.dataStart,
      key.length,
      value.dataStart,
      value.length
    );
  }

  /**
   * Set a string value in storage
   */
  export function setString(key: string, value: string): void {
    const keyBytes = String.UTF8.encode(key);
    const keyArray = new Uint8Array(keyBytes.byteLength);
    memory.copy(keyArray.dataStart, changetype<usize>(keyBytes), keyBytes.byteLength);

    const valueBytes = String.UTF8.encode(value);
    const valueArray = new Uint8Array(valueBytes.byteLength);
    memory.copy(valueArray.dataStart, changetype<usize>(valueBytes), valueBytes.byteLength);

    set(keyArray, valueArray);
  }

  /**
   * Set a U256 value in storage
   */
  export function setU256(key: string, value: U256): void {
    const keyBytes = String.UTF8.encode(key);
    const keyArray = new Uint8Array(keyBytes.byteLength);
    memory.copy(keyArray.dataStart, changetype<usize>(keyBytes), keyBytes.byteLength);

    set(keyArray, value.toBeBytes());
  }

  /**
   * Delete a value from storage
   */
  export function remove(key: Uint8Array): void {
    host_storage_delete(key.dataStart, key.length);
  }

  /**
   * Delete a string-keyed value from storage
   */
  export function removeString(key: string): void {
    const keyBytes = String.UTF8.encode(key);
    const keyArray = new Uint8Array(keyBytes.byteLength);
    memory.copy(keyArray.dataStart, changetype<usize>(keyBytes), keyBytes.byteLength);
    remove(keyArray);
  }

  /**
   * Check if a key exists in storage
   */
  export function has(key: Uint8Array): bool {
    return host_storage_has(key.dataStart, key.length) != 0;
  }

  /**
   * Check if a string key exists in storage
   */
  export function hasString(key: string): bool {
    const keyBytes = String.UTF8.encode(key);
    const keyArray = new Uint8Array(keyBytes.byteLength);
    memory.copy(keyArray.dataStart, changetype<usize>(keyBytes), keyBytes.byteLength);
    return has(keyArray);
  }

  function utf8(key: string): Uint8Array {
    return Uint8Array.wrap(String.UTF8.encode(key));
  }

  /** The bytes stored under a string key; null when there are none. */
  export function getBytes(key: string): Uint8Array | null {
    return get(utf8(key));
  }

  /** Store bytes under a string key. */
  export function setBytes(key: string, value: Uint8Array): void {
    set(utf8(key), value);
  }

  /** The flag stored under a string key; false when there is none. */
  export function getBool(key: string): bool {
    const value = getBytes(key);
    return value !== null && value.length == 1 && value[0] == 1;
  }

  /** Store a flag. */
  export function setBool(key: string, value: bool): void {
    const one = new Uint8Array(1);
    one[0] = value ? 1 : 0;
    setBytes(key, one);
  }

  /** The address stored under a string key; null when there is none. */
  export function getAddress(key: string): Address | null {
    const value = getBytes(key);
    return value === null ? null : Address.fromBytes(value);
  }

  /** Store an address. */
  export function setAddress(key: string, value: Address): void {
    setBytes(key, value.toBytes());
  }

  /** The size of the value under a string key, or -1 when there is none. */
  export function size(key: string): i32 {
    const value = getBytes(key);
    return value === null ? -1 : value.length;
  }
}

// =============================================================================
// Storage Map
// =============================================================================

/**
 * Storage map for key-value mappings with a prefix
 */
export class StorageMap {
  private prefix: Uint8Array;

  /** A map whose keys all start with the prefix. */
  constructor(prefix: string) {
    const prefixBytes = String.UTF8.encode(prefix);
    this.prefix = new Uint8Array(prefixBytes.byteLength);
    memory.copy(
      this.prefix.dataStart,
      changetype<usize>(prefixBytes),
      prefixBytes.byteLength
    );
  }

  private buildKey(key: Uint8Array): Uint8Array {
    const fullKey = new Uint8Array(this.prefix.length + key.length);
    memory.copy(fullKey.dataStart, this.prefix.dataStart, this.prefix.length);
    memory.copy(
      fullKey.dataStart + this.prefix.length,
      key.dataStart,
      key.length
    );
    return fullKey;
  }

  /** The bytes under a key, or null. */
  get(key: Uint8Array): Uint8Array | null {
    return Storage.get(this.buildKey(key));
  }

  /** The number under a key, or null. */
  getU256(key: Uint8Array): U256 | null {
    const value = this.get(key);
    if (value === null || value.length < 32) {
      return null;
    }
    return U256.fromBeBytes(value);
  }

  /** Store bytes under a key. */
  set(key: Uint8Array, value: Uint8Array): void {
    Storage.set(this.buildKey(key), value);
  }

  /** Store a number under a key. */
  setU256(key: Uint8Array, value: U256): void {
    this.set(key, value.toBeBytes());
  }

  /** The string under a key, or null. */
  getString(key: Uint8Array): string | null {
    const value = this.get(key);
    return value === null ? null : String.UTF8.decode(value.buffer);
  }

  /** Store a string under a key. */
  setString(key: Uint8Array, value: string): void {
    this.set(key, Uint8Array.wrap(String.UTF8.encode(value)));
  }

  /** The address under a key, or null. */
  getAddress(key: Uint8Array): Address | null {
    const value = this.getString(key);
    return value === null ? null : Address.fromString(value);
  }

  /** Store an address under a key. */
  setAddress(key: Uint8Array, value: Address): void {
    this.set(key, value.toBytes());
  }

  /** Remove a key. */
  remove(key: Uint8Array): void {
    Storage.remove(this.buildKey(key));
  }

  /** Whether a key has a value. */
  has(key: Uint8Array): bool {
    return Storage.has(this.buildKey(key));
  }
}

// =============================================================================
// Environment Module
// =============================================================================

/** How serious a message is. A node keeps messages down to the level its operator sets, LogLevel.INFO unless told otherwise. */
export namespace LogLevel {
  export const ERROR: u32 = 1;
  export const WARN: u32 = 2;
  export const INFO: u32 = 3;
  export const DEBUG: u32 = 4;
  export const TRACE: u32 = 5;
}

/** Data of any length the node hands over: read again with twice the room until it fits. */
function handed(read: (ptr: usize, cap: u32) => i32): Uint8Array {
  let buffer = new Uint8Array(1024);
  let length = read(buffer.dataStart, buffer.length);
  while (length == -28) {
    buffer = new Uint8Array(buffer.length * 2);
    length = read(buffer.dataStart, buffer.length);
  }
  if (length < 0) throw new Error("the node refused the read: " + length.toString());
  return buffer.slice(0, length);
}

export namespace Env {
  /** The gas limit of this execution. */
  export function gasLimit(): u64 {
    return host_env_gas_limit();
  }

  /** Gas consumed so far. */
  export function gasUsed(): u64 {
    return host_env_gas_used();
  }

  /** How deep the current call stands: 0 for the called contract, one more per nested call. */
  export function callDepth(): u32 {
    return <u32>host_env_call_depth();
  }

  /** True when this frame may not write. */
  export function isReadOnly(): bool {
    return host_env_is_read_only() != 0;
  }

  /**
   * True only inside a complete governed intent and plan step. Outside one, submit an
   * intent (Governance.submitIntent) instead of acting.
   */
  export function isGoverned(): bool {
    return host_env_is_governed() == 1;
  }

  /** The transaction record as JSON: hash, origin, nonce, gasLimit, value. */
  export function txInfoJson(): string {
    const buffer = new Uint8Array(MAX_RECORD_SIZE);
    return text(buffer, host_env_tx_info(buffer.dataStart));
  }

  /** The account that started the transaction, however deep this call stands. */
  export function origin(): Address {
    const parts = txInfoJson().split('"origin":"');
    return parts.length < 2 ? Address.empty() : Address.fromString(parts[1].split('"')[0]);
  }

  /** The call record as JSON: contract, caller, origin, value, callDepth, readOnly. */
  export function callInfoJson(): string {
    const buffer = new Uint8Array(MAX_RECORD_SIZE);
    return text(buffer, host_env_call_info(buffer.dataStart));
  }

  /** The hash of the code address holds; null when it holds none (account:read). */
  export function codeHash(address: Address): Hash | null {
    const url = address.toBytes();
    const buffer = new Uint8Array(32);
    return host_env_code_hash(url.dataStart, url.length, buffer.dataStart) == 32 ? Hash.fromBytes(buffer) : null;
  }

  /** The size of the code address holds, 0 for none, -1 for a malformed address (account:read). */
  export function codeSize(address: Address): i64 {
    const url = address.toBytes();
    const size = host_env_code_size(url.dataStart, url.length);
    return size < 0 ? -1 : size;
  }

  /**
   * Get the caller's address
   */
  export function caller(): Address {
    const buffer = new Uint8Array(256);
    const len = host_env_caller(buffer.dataStart);
    if (len <= 0) {
      return Address.empty();
    }
    const bytes = new Uint8Array(len);
    memory.copy(bytes.dataStart, buffer.dataStart, len);
    return Address.fromBytes(bytes);
  }

  /**
   * Get this contract's address
   */
  export function selfAddress(): Address {
    const buffer = new Uint8Array(256);
    const len = host_env_self_address(buffer.dataStart);
    if (len <= 0) {
      return Address.empty();
    }
    const bytes = new Uint8Array(len);
    memory.copy(bytes.dataStart, buffer.dataStart, len);
    return Address.fromBytes(bytes);
  }

  /**
   * Get the contract owner's address
   */
  export function owner(): Address {
    const buffer = new Uint8Array(256);
    const len = host_env_owner(buffer.dataStart);
    if (len <= 0) {
      return Address.empty();
    }
    const bytes = new Uint8Array(len);
    memory.copy(bytes.dataStart, buffer.dataStart, len);
    return Address.fromBytes(bytes);
  }

  /**
   * Get the current block height
   */
  export function blockHeight(): u64 {
    return host_env_block_height();
  }

  /**
   * Get the current block time (Unix seconds)
   */
  export function blockTime(): u64 {
    return host_env_block_time();
  }

  /** The current block time in nanoseconds since the Unix epoch. */
  export function blockTimeNanos(): u64 {
    return host_env_block_time_nanos();
  }

  /** What one gas costs in this call's block at the normal priority, in thousandths of a credit. */
  export function gasPrice(): u64 {
    return host_env_gas_price();
  }

  /** The number of the governed act this call runs in: no other act of the node has it, and later ones have higher ones. 0 in a preview. */
  export function txNonce(): u64 {
    return host_env_tx_nonce();
  }

  /**
   * The input of the call the act makes, the same in every contract it reaches: the bytes the first contract was called with. A private call's is its
   * sealed envelope.
   */
  export function txData(): Uint8Array {
    return handed(host_env_tx_data);
  }

  /**
   * The hash of the block at height: one of the 256 before this call's own. null for any other,
   * and for one the node holds no record of.
   */
  export function blockHash(height: u64): Hash | null {
    const buffer = new Uint8Array(32);
    return host_env_block_hash(height, buffer.dataStart) == 32 ? Hash.fromBytes(buffer) : null;
  }

  /** The hash of the block before this call's own; null in the first block. */
  export function prevBlockHash(): Hash | null {
    const buffer = new Uint8Array(32);
    return host_env_prev_block_hash(buffer.dataStart) == 32 ? Hash.fromBytes(buffer) : null;
  }

  /**
   * 32 bytes that differ for every block, transaction and contract, and are the same every time
   * this call asks. They are derived from values known before the call runs, so whoever submits it
   * can work them out first: do not let them decide who wins something of value.
   */
  export function randomSeed(): Uint8Array {
    const seed = new Uint8Array(32);
    host_env_random_seed(seed.dataStart);
    return seed;
  }

  /**
   * The block gas capacity governance had declared when this call's block closed, or 0 while it has
   * declared none. The node measures its congestion against it; no block is stopped at it.
   */
  export function blockGasLimit(): u64 {
    return host_env_block_gas_limit();
  }

  /** The identity that closed this call's block. */
  export function blockProposer(): Address {
    const buffer = new Uint8Array(MAX_RECORD_SIZE);
    return Address.fromString(blockText(buffer, host_env_block_proposer(buffer.dataStart, buffer.length)));
  }

  /** The Accumulate network the node anchors to, such as "Kermit". */
  export function chainId(): string {
    const buffer = new Uint8Array(MAX_RECORD_SIZE);
    return blockText(buffer, host_env_chain_id(buffer.dataStart, buffer.length));
  }

  /** This call's block as JSON: height, time (Unix seconds), hash, prevHash, proposer, chainId, gasLimit. */
  export function blockInfoJson(): string {
    const buffer = new Uint8Array(MAX_RECORD_SIZE);
    return blockText(buffer, host_env_block_info(buffer.dataStart, buffer.length));
  }

  /** A text of the block, which always fits: a refusal is a fault, never an empty answer. */
  function blockText(buffer: Uint8Array, length: i32): string {
    if (length < 0) throw new Error("the node refused a read of the block: " + length.toString());
    return text(buffer, length);
  }

  /**
   * Get the value (tokens) sent with the call
   */
  export function value(): U256 {
    const buffer = new Uint8Array(32);
    host_env_value(buffer.dataStart);
    return U256.fromBeBytes(buffer);
  }

  /**
   * Get the remaining gas
   */
  export function gasRemaining(): u64 {
    return host_env_gas_remaining();
  }

  /**
   * Get the transaction hash
   */
  export function txHash(): Hash {
    const buffer = new Uint8Array(32);
    host_env_tx_hash(buffer.dataStart);
    return Hash.fromBytes(buffer);
  }

  /**
   * Get the full execution context
   */
  export function context(): Context {
    const ctx = new Context();
    ctx.caller = caller();
    ctx.blockHeight = blockHeight();
    ctx.blockTime = blockTime();
    ctx.txHash = txHash();
    ctx.value = value();
    ctx.gasLimit = gasRemaining();
    return ctx;
  }

  /**
   * Log a message at the info level. It is read in the contract's log
   * (GET /v4/mission/contracts/{contract}/logs), a call that failed included.
   */
  export function log(message: string): void {
    const bytes = String.UTF8.encode(message);
    host_log(changetype<usize>(bytes), bytes.byteLength);
  }

  /** Log a message at level. The call pays the same whether or not the node keeps messages at that level. */
  export function logAt(level: u32, message: string): void {
    const bytes = String.UTF8.encode(message);
    host_log_at(level, changetype<usize>(bytes), bytes.byteLength);
  }

  /**
   * End the call for a fault in the contract itself. It is undone as revert undoes it, and the message is also in the contract's log as an error. A thrown
   * error does the same where asconfig.json names contractAbort.
   */
  export function panic(message: string): void {
    const bytes = String.UTF8.encode(message);
    host_panic(changetype<usize>(bytes), bytes.byteLength);
  }

  /**
   * Revert the transaction with a message
   */
  export function revert(message: string): void {
    const bytes = String.UTF8.encode(message);
    host_revert(changetype<usize>(bytes), bytes.byteLength);
  }

  /**
   * Assert a condition, reverting if false
   */
  export function assert(condition: bool, message: string): void {
    const bytes = String.UTF8.encode(message);
    host_assert(condition ? 1 : 0, changetype<usize>(bytes), bytes.byteLength);
  }

  /**
   * Require a condition, reverting with error code if false
   */
  export function require(condition: bool, errorCode: u32): void {
    if (!condition) {
      revert("Error: " + errorCode.toString());
    }
  }
}

// =============================================================================
// L0 Module (Accumulate Layer 0 Operations)
// =============================================================================

/** What the network holds for an account. */
export class L0Account {
  /** Built by `L0.getAccount`. `accountType` is one of `AccountType`. */
  constructor(
    /** One of AccountType. */
    public accountType: u8,
    public balance: U256,
    public creditBalance: u64,
    public dataEntryCount: u64
  ) {}
}

/**
 * The active shape of a shape-shifting contract. The node selects it by the rules the
 * contract declared. Each read fails the call when the contract has no shapes, or the
 * active one has no parameter of that name and type.
 */
export namespace Shapes {
  function read(len: i32, output: Uint8Array): Uint8Array {
    assert(len >= 0, "shape read refused");
    return output.slice(0, len);
  }

  /** The active shape's name. */
  export function current(): string {
    const b = new Uint8Array(64);
    const name = read(env_current_shape(b.dataStart), b);
    return String.UTF8.decodeUnsafe(name.dataStart, name.length);
  }

  /** A u64 parameter; one above the largest i64 cannot be read. */
  export function paramU64(name: string): u64 {
    const n = String.UTF8.encode(name);
    const v = env_shape_param_u64(changetype<usize>(n), n.byteLength);
    assert(v >= 0, "shape parameter refused");
    return v;
  }

  /** An i64 parameter. */
  export function paramI64(name: string): i64 {
    const n = String.UTF8.encode(name);
    const v = env_shape_param_i64(changetype<usize>(n), n.byteLength);
    assert(v != i64.MIN_VALUE, "shape parameter refused");
    return v;
  }

  /** A bool parameter. */
  export function paramBool(name: string): bool {
    const n = String.UTF8.encode(name);
    const v = env_shape_param_bool(changetype<usize>(n), n.byteLength);
    assert(v >= 0, "shape parameter refused");
    return v == 1;
  }

  /** A string parameter, at most 1024 bytes. */
  export function paramString(name: string): string {
    const n = String.UTF8.encode(name), b = new Uint8Array(1024);
    const v = read(env_shape_param_string(changetype<usize>(n), n.byteLength, b.dataStart), b);
    return String.UTF8.decodeUnsafe(v.dataStart, v.length);
  }

  /** A bytes parameter, at most 4096 bytes. */
  export function paramBytes(name: string): Uint8Array {
    const n = String.UTF8.encode(name), b = new Uint8Array(4096);
    return read(env_shape_param_bytes(changetype<usize>(n), n.byteLength, b.dataStart), b);
  }

  /** A u128 parameter. */
  export function paramU128(name: string): U256 {
    const n = String.UTF8.encode(name), b = new Uint8Array(32);
    assert(env_shape_param_u128(changetype<usize>(n), n.byteLength, b.dataStart + 16) >= 0, "shape parameter refused");
    return U256.fromBeBytes(b);
  }

  /**
   * A parameter of any type as JSON, {"type":"u64_array","value":["1","2"]}: a whole number is
   * decimal text, bytes are 0x-hex. It is the one read of an i128 and of a list. At most 4096 bytes.
   */
  export function paramJson(name: string): string {
    const n = String.UTF8.encode(name), b = new Uint8Array(4096);
    const v = read(env_shape_param_raw(changetype<usize>(n), n.byteLength, b.dataStart), b);
    return String.UTF8.decodeUnsafe(v.dataStart, v.length);
  }

  /** Every parameter of the active shape as one JSON object, name to value, each value as paramJson writes it. At most 4096 bytes. */
  export function paramsJson(): string {
    const b = new Uint8Array(4096);
    const v = read(env_shape_params(b.dataStart), b);
    return String.UTF8.decodeUnsafe(v.dataStart, v.length);
  }

  /** A u64_array parameter. */
  export function paramU64Array(name: string): u64[] {
    const json = paramJson(name), head = '{"type":"u64_array","value":[';
    assert(json.startsWith(head), "shape parameter refused");
    const list = json.substring(head.length, json.length - 2), out = new Array<u64>();
    if (list.length == 0) return out;
    const parts = list.split(",");
    for (let i = 0; i < parts.length; i++) {
      out.push(U64.parseInt(parts[i].substring(1, parts[i].length - 1)));
    }
    return out;
  }

  /** The block the active shape was activated at. */
  export function activeSince(): u64 {
    const v = env_shape_active_since();
    assert(v >= 0, "shape read refused");
    return v;
  }

  /** The blocks the contract has spent in the named shape. */
  export function timeIn(shape: string): u64 {
    const n = String.UTF8.encode(shape);
    const v = env_shape_time_in(changetype<usize>(n), n.byteLength);
    assert(v >= 0, "shape read refused");
    return v;
  }

  /** The last count changes of shape as a JSON array, newest last. */
  export function historyJson(count: i32): string {
    const b = new Uint8Array(4096);
    const v = read(env_shape_history(count, b.dataStart), b);
    return String.UTF8.decodeUnsafe(v.dataStart, v.length);
  }
}

/**
 * What the node has measured of this contract. A share is in parts per million: 1,000,000
 * is all of it. Each read answers NOT_MEASURED, never 0, for a metric the node has no
 * measurement of: the contract is not monitored, or has had no calls to take a rate of.
 */
export namespace Mission {
  export const NOT_MEASURED: i64 = -1;

  function read(answer: i64): i64 {
    if (answer == -11) return NOT_MEASURED;
    assert(answer >= 0, "mission read refused");
    return answer;
  }

  /** How many of its calls were measured. */
  export function callsTotal(): i64 {
    return read(env_mission_calls_total());
  }

  /** The share of its calls that failed. */
  export function errorRate(): i64 {
    return read(env_mission_error_rate());
  }

  /** The average gas of a call, in gas units. */
  export function gasAvg(): i64 {
    return read(env_mission_gas_avg());
  }

  /** The share of the measured blocks that hold a call of it. */
  export function uptime(): i64 {
    return read(env_mission_uptime());
  }

  /** How far its recent behaviour is from its baseline. */
  export function anomalyScore(): i64 {
    return read(env_mission_anomaly_score());
  }

  /** Its compliance with the named objective; fails the call when it has none of that name. */
  export function sloStatus(name: string): i64 {
    const n = String.UTF8.encode(name);
    return read(env_mission_slo_status(changetype<usize>(n), n.byteLength));
  }
}

/** A JSON string: quotes, backslashes and control characters escaped. */
function quoted(s: string): string {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c == 0x22 || c == 0x5c) out += "\\" + s.charAt(i);
    else if (c < 0x20) out += "\\u00" + (c < 16 ? "0" : "1") + "0123456789abcdef".charAt(c & 15);
    else out += s.charAt(i);
  }
  return out + '"';
}

/** The members of a parameter map of text; params holds each name followed by its value. */
function textParams(params: string[]): string {
  let json = "";
  for (let i = 0; i < params.length; i += 2) {
    json += (i > 0 ? "," : "") + quoted(params[i]) + ":" + quoted(params[i + 1]);
  }
  return json;
}

/** Submit one of the node's subsystem acts as a child intent; its id, or null when it is refused. */
function subsystemAct(subsystem: string, action: string, members: string): string | null {
  const json = '{"subsystem":' + quoted(subsystem) + ',"action":' + quoted(action) + ',"params":{' + members + "}}";
  return Governance.submitIntent(Governance.GOAL_SUBSYSTEM_ACTION, Uint8Array.wrap(String.UTF8.encode(json)));
}

/** One change of a storage key. A null value is none: the change created the key, or deleted it. */
export class StateChange {
  /** Built by `Temporal.myStateHistory`. */
  constructor(public block: u64, public oldValue: Uint8Array | null, public newValue: Uint8Array | null) {}
}

/** A call that failed: its block, and what it said. */
export class CallError {
  /** Built by `Temporal.myLastError`. */
  constructor(public block: u64, public message: string) {}
}

/**
 * What a verified BBS+ proof discloses of the document its holder was given:
 * messages[i] is message indices[i] of it, and hidden is how many were kept back.
 */
export class Disclosure {
  /** Built by `Crypto.disclosedMessages`. */
  constructor(public indices: u32[], public messages: Uint8Array[], public hidden: u32) {}

  /** The message at index of the signed document, or null when it was kept back. */
  message(index: u32): Uint8Array | null {
    const at = this.indices.indexOf(index);
    return at < 0 ? null : this.messages[at];
  }
}

/**
 * The past the node recorded: what a key held at an earlier block, how a key of the
 * contract's own changed, and how it was called. A read the node refuses fails the call; it
 * never looks like an answer of nothing.
 */
export namespace Temporal {
  /** The most changes one `myStateHistory` answers. */
  export const MAX_HISTORY_ENTRIES: u32 = 100;
  const MAX_VALUE: i32 = 65536;

  /**
   * What a key of a contract held at the end of a closed block (at most `Context.blockHeight`);
   * null when nothing. A contract reads its own history, and another's when that contract's
   * state is open to it.
   */
  export function stateAtBlock(contract: Address, key: Uint8Array, block: u64): Uint8Array | null {
    const u = contract.toBytes();
    const value = new Uint8Array(MAX_VALUE);
    const n = host_temporal_state_at_block(u.dataStart, u.length, key.dataStart, key.length, block, value.dataStart, value.length);
    if (n == -1) return null;
    assert(n >= 0, "history read refused");
    return value.slice(0, n);
  }

  /** The last changes of one of the contract's own keys, newest first. */
  export function myStateHistory(key: Uint8Array, maxEntries: u32): StateChange[] {
    // most histories are small; one that is not is asked for again with room for every value
    const whole = <i32>min(maxEntries, MAX_HISTORY_ENTRIES) * (16 + 2 * MAX_VALUE);
    let packed = new Uint8Array(min(whole, MAX_VALUE));
    let n = host_temporal_my_state_history(key.dataStart, key.length, maxEntries, packed.dataStart, packed.length);
    if (n == -28 && packed.length < whole) {
      packed = new Uint8Array(whole);
      n = host_temporal_my_state_history(key.dataStart, key.length, maxEntries, packed.dataStart, packed.length);
    }
    assert(n >= 0, "history read refused");
    const out: StateChange[] = [];
    let at = 0;
    for (let i = 0; i < n; i++) {
      const block = load<u64>(packed.dataStart + at);
      at += 8;
      const oldLength = load<u32>(packed.dataStart + at);
      const oldValue = part(packed, at + 4, oldLength);
      at += 4 + (oldValue === null ? 0 : <i32>oldLength);
      const newLength = load<u32>(packed.dataStart + at);
      const newValue = part(packed, at + 4, newLength);
      at += 4 + (newValue === null ? 0 : <i32>newLength);
      out.push(new StateChange(block, oldValue, newValue));
    }
    return out;
  }

  function part(packed: Uint8Array, at: i32, length: u32): Uint8Array | null {
    if (length == u32.MAX_VALUE) return null;
    assert(<u64>at + length <= <u64>packed.length, "history cut short");
    return packed.slice(at, at + <i32>length);
  }

  function counted(answer: i64): u64 {
    assert(answer >= 0, "history read refused");
    return <u64>answer;
  }

  /** How many calls of the contract its last blocks hold, failed ones included. */
  export function myCallCount(lastBlocks: u64): u64 {
    return counted(host_temporal_my_call_count(lastBlocks));
  }

  /** The average gas of those calls, 0 when there were none. */
  export function myGasTrend(lastBlocks: u64): u64 {
    return counted(host_temporal_my_gas_trend(lastBlocks));
  }

  /** How many different callers made those calls. */
  export function myUniqueCallers(lastBlocks: u64): u64 {
    return counted(host_temporal_my_unique_callers(lastBlocks));
  }

  /** The gas those calls used in all. */
  export function myGasTotal(lastBlocks: u64): u64 {
    return counted(host_temporal_my_gas_total(lastBlocks));
  }

  /** The last of those calls that failed; null when none did. */
  export function myLastError(lastBlocks: u64): CallError | null {
    let packed = new Uint8Array(1024);
    let n = host_temporal_my_last_error(lastBlocks, packed.dataStart, packed.length);
    if (n == -28) {
      packed = new Uint8Array(MAX_VALUE);
      n = host_temporal_my_last_error(lastBlocks, packed.dataStart, packed.length);
    }
    if (n == -1) return null;
    assert(n >= 8, "history read refused");
    return new CallError(load<u64>(packed.dataStart), String.UTF8.decodeUnsafe(packed.dataStart + 8, n - 8));
  }

  // SCHEDULES. Each is a governed act this contract submits as a child intent, and answers that
  // intent's id, null when it is refused. The manifest must declare intent:submit. A contract
  // schedules calls of itself; only it, and the identity that governs it, may schedule or cancel them.

  function scheduled(action: string, fn: string, args: u64[], when: string): string | null {
    return subsystemAct("temporal", action,
      textParams(["contractUrl", Env.selfAddress().toString(), "function", fn]) + ',"arguments":[' + args.join(",") + "]," + when);
  }

  /** Have the node call fn of this contract at the block, or at the first after it that it can. */
  export function scheduleAt(block: u64, fn: string, args: u64[]): string | null {
    return scheduled("schedule", fn, args, '"targetBlock":' + block.toString());
  }

  /** Have the node call fn of this contract every so many blocks, maxExecutions times, or with 0 until it is cancelled. */
  export function scheduleRecurring(everyBlocks: u64, fn: string, args: u64[], maxExecutions: u32): string | null {
    return scheduled("scheduleRecurring", fn, args, '"intervalBlocks":' + everyBlocks.toString() + ',"maxExecutions":' + maxExecutions.toString());
  }

  /** Cancel the calls a schedule has left; scheduledBy is what the schedule answered. */
  export function cancelSchedule(scheduledBy: string): string | null {
    return subsystemAct("temporal", "cancelSchedule", textParams(["scheduledBy", scheduledBy]));
  }
}

/** What a data feed says. */
export class Feed {
  /** Built by `Sentient.feed`. */
  constructor(
    /** The value, in `unit`. A price is in cents. */
    public value: i64,
    /** How confident the feed is of it, in millionths. */
    public confidence: u32,
    /** The block the value was last set in. */
    public updatedAt: u64,
    /** What the value counts, such as "cents". */
    public unit: string,
    /** Where the value comes from. */
    public source: string
  ) {}
}

/** What a contract reads of its surroundings while it runs. */
export namespace Sentient {
  /**
   * A data feed of the node, such as "BTC/USD". Null when there is no value to act on: the node
   * holds no such feed, it is not fresh, or the node does not trust it. An old value is never answered.
   */
  export function feed(name: string): Feed | null {
    const asked = Uint8Array.wrap(String.UTF8.encode(name));
    const packed = new Uint8Array(1024);
    const n = host_sentient_feed(asked.dataStart, asked.length, packed.dataStart, packed.length);
    if (n == -1 || n == -5 || n == -11) return null;
    assert(n >= 28, "feed read refused");
    const at = packed.dataStart;
    const unit = load<u32>(at + 20);
    const source = load<u32>(at + 24 + unit);
    return new Feed(load<i64>(at), load<u32>(at + 8), load<u64>(at + 12),
      String.UTF8.decodeUnsafe(at + 24, unit), String.UTF8.decodeUnsafe(at + 28 + unit, source));
  }

  /** The value that left the contract in its last blocks: every transfer the node made for it, this call's included. */
  export function myValueOutflow(lastBlocks: u64): u64 {
    const total = host_sentient_my_value_outflow(lastBlocks);
    assert(total >= 0, "outflow read refused");
    return <u64>total;
  }

  /**
   * Whether a contract is quarantined, so that this one can keep from calling it. Asking about a
   * contract this one may not read about, or that does not exist, fails the call.
   */
  export function isQuarantined(contract: Address): bool {
    const u = contract.toBytes();
    const flagged = host_sentient_is_quarantined(u.dataStart, u.length);
    assert(flagged >= 0, "quarantine read refused");
    return flagged != 0;
  }
}

/** Who may read a storage key, as the contract's schema declares it. */
export enum Visibility {
  /** Anyone. */
  Public = 0,
  /** The identity the key names, as acc://alice.acme for "balance_alice". */
  OwnerRead = 1,
  /** The contract's authority. */
  AuthorityOnly = 2,
  /** The contract alone. */
  Private = 3,
}

/** A value read together with who else may read it. */
export class PrivateValue {
  /** Built by `Shadow.read`. */
  constructor(
    /** The value, opened when the contract had sealed it. */
    public data: Uint8Array,
    public level: Visibility,
    /** Whether the value was stored sealed by `Shadow.encrypt`. */
    public decrypted: bool,
  ) {}
}

/**
 * A contract's confidential state. A confidential value is a storage value: the contract's schema
 * declares who may read each key, the node asks that declaration at every door that reads the
 * contract's state for someone else, and the contract itself reads all of it.
 */
export namespace Shadow {
  /** Store a value. A contract whose schema declares no visibility keeps nothing from anyone. */
  export function set(key: string, value: Uint8Array): void {
    Storage.set(Uint8Array.wrap(String.UTF8.encode(key)), value);
  }

  /** Read a value the contract stored, whatever its level. Null if the key does not exist. */
  export function get(key: string): Uint8Array | null {
    return Storage.get(Uint8Array.wrap(String.UTF8.encode(key)));
  }

  /** Read a value with its level, and open it if it was stored sealed (storage:encrypted_read). Null if the key does not exist. */
  export function read(key: string): PrivateValue | null {
    const stored = get(key);
    if (stored === null) return null;
    const opened = decrypt(stored);
    return opened === null ? new PrivateValue(stored, level(key), false) : new PrivateValue(opened, level(key), true);
  }

  /** The visibility the contract's schema declares for a storage key. */
  export function level(key: string): Visibility {
    const asked = Uint8Array.wrap(String.UTF8.encode(key));
    const answer = host_shadow_level(asked.dataStart, asked.length);
    assert(answer >= 0 && answer <= 3, "visibility read refused");
    return <Visibility>answer;
  }

  /**
   * Seal up to 64 KiB of data under the contract's own key (storage:encrypted_write), to put it
   * where the schema's visibility does not reach: an event, a return value, another contract's
   * argument. Only this contract opens it, on a node with the same key seed. The same data seals
   * to the same bytes, so whoever sees two sealed values can tell whether they are equal.
   */
  export function encrypt(data: Uint8Array): Uint8Array {
    const sealed = new Uint8Array(data.length + 28);
    const n = host_shadow_encrypt(data.dataStart, data.length, sealed.dataStart, sealed.length);
    assert(n >= 0, "sealing refused");
    return sealed.slice(0, n);
  }

  /** Open data this contract sealed (storage:encrypted_read). Null for anything it did not seal. */
  export function decrypt(data: Uint8Array): Uint8Array | null {
    const opened = new Uint8Array(data.length);
    const n = host_shadow_decrypt(data.dataStart, data.length, opened.dataStart, opened.length);
    if (n == -1) return null;
    assert(n >= 0, "opening refused");
    return opened.slice(0, n);
  }
}

/** The account types L0.getAccount answers and L0.createAccount takes. */
export namespace AccountType {
  export const ADI: u8 = 0;
  export const TOKEN_ACCOUNT: u8 = 1;
  export const LITE_TOKEN_ACCOUNT: u8 = 2;
  export const DATA_ACCOUNT: u8 = 3;
  export const KEY_BOOK: u8 = 4;
  export const KEY_PAGE: u8 = 5;
}

/** The key book that governs an account, its first page's threshold and signer count. */
export class L0Authority {
  /** Built by `L0.getAuthority`. */
  constructor(public keyBook: Address, public threshold: u64, public signers: u64) {}
}

export namespace L0 {
  /** An account; null when there is none or it cannot be read (account:read). */
  export function getAccount(url: Address): L0Account | null {
    const u = url.toBytes();
    const b = new Uint8Array(1024);
    if (host_l0_get_account(u.dataStart, u.length, b.dataStart) < 0 || b[0] > AccountType.KEY_PAGE) {
      return null;
    }
    return new L0Account(
      b[0],
      U256.fromBeBytes(b.slice(1, 33)),
      bswap<u64>(load<u64>(b.dataStart + 33)),
      bswap<u64>(load<u64>(b.dataStart + 41))
    );
  }

  /** The data of one entry of a data account, by its hash; null when it cannot be read (storage:read). */
  export function getData(url: Address, entryHash: Hash): Uint8Array | null {
    const u = url.toBytes(), h = entryHash.toBytes();
    const b = new Uint8Array(MAX_VALUE_SIZE);
    const len = host_l0_get_data(u.dataStart, u.length, h.dataStart, b.dataStart);
    return len < 0 ? null : b.slice(0, len);
  }

  /**
   * The key book that governs an account, its own or the one it inherits from its parent;
   * null when nothing governs it or it cannot be read (account:read).
   */
  export function getAuthority(url: Address): L0Authority | null {
    const u = url.toBytes();
    const b = new Uint8Array(512);
    if (host_l0_get_authority(u.dataStart, u.length, b.dataStart) < 0) {
      return null;
    }
    const n: i32 = b[0], at = b.dataStart + 1 + n;
    return new L0Authority(new Address(text(b.subarray(1), n)), bswap<u64>(load<u64>(at)), bswap<u64>(load<u64>(at + 8)));
  }

  /**
   * Create an account now, on the network, as the governed call's verified actor. Only
   * AccountType.DATA_ACCOUNT can be created this way (account:create); queueDataAccount
   * and queueTokenAccount create accounts as child intents. ErrorCode.SUCCESS when done.
   */
  export function createAccount(url: Address, accountType: u8): u32 {
    const u = url.toBytes();
    return queued(host_l0_create_account(u.dataStart, u.length, accountType));
  }

  /** Burn credits of a key page the governed call's verified actor governs (token:burn). ErrorCode.SUCCESS when done. */
  export function burnCredits(page: Address, amount: u64): u32 {
    const u = page.toBytes();
    return queued(host_l0_burn_credits(u.dataStart, u.length, amount));
  }

  /**
   * Get the token balance of an L0 account
   */
  export function getBalance(url: Address): U256 {
    const urlBytes = url.toBytes();
    const buffer = new Uint8Array(32);

    const result = host_l0_get_balance(
      urlBytes.dataStart,
      urlBytes.length,
      buffer.dataStart
    );

    if (result < 0) {
      return U256.zero();
    }

    return U256.fromBeBytes(buffer);
  }

  /**
   * Transfer tokens between L0 accounts
   */
  export function transfer(from: Address, to: Address, amount: U256): bool {
    const fromBytes = from.toBytes();
    const toBytes = to.toBytes();
    const amountBytes = amount.toBeBytes();

    const result = host_l0_transfer(
      fromBytes.dataStart,
      fromBytes.length,
      toBytes.dataStart,
      toBytes.length,
      amountBytes.dataStart
    );

    return result >= 0;
  }

  /**
   * Write data to an L0 Data Account
   */
  export function writeData(url: Address, data: Uint8Array): bool {
    const urlBytes = url.toBytes();

    const result = host_l0_write_data(
      urlBytes.dataStart,
      urlBytes.length,
      data.dataStart,
      data.length
    );

    return result >= 0;
  }

  /**
   * Whether signer names the identity whose signature was verified for this governed call
   * (or a key page or key hash of it) and that identity governs the account (storage:read)
   */
  export function checkAuthority(url: Address, signer: Address): bool {
    const urlBytes = url.toBytes();
    const signerBytes = signer.toBytes();

    const result = host_l0_check_authority(
      urlBytes.dataStart,
      urlBytes.length,
      signerBytes.dataStart,
      signerBytes.length
    );

    return result == 1;
  }

  /**
   * The account at url as the network holds it, decoded by its type, as JSON; null
   * when there is none or it cannot be read. Needs account:read, and a
   * token_account_scopes entry for any account but the contract's own.
   */
  export function accountRecordJson(url: Address): string | null {
    const u = url.toBytes();
    const buffer = new Uint8Array(MAX_VALUE_SIZE);
    return record(buffer, host_account_record(u.dataStart, u.length, buffer.dataStart, buffer.length));
  }

  /** A key page's signers and thresholds as JSON; null when it cannot be read (account:read). */
  export function keyPageSignersJson(page: Address): string | null {
    const u = page.toBytes();
    const buffer = new Uint8Array(MAX_VALUE_SIZE);
    return record(buffer, host_authority_signers(u.dataStart, u.length, buffer.dataStart, buffer.length));
  }

  /**
   * A data account's entries from index start, at most count (and at most 100), as
   * JSON; null when they cannot be read (data:read).
   */
  export function dataRangeJson(url: Address, start: u64, count: u64): string | null {
    const u = url.toBytes();
    const buffer = new Uint8Array(MAX_VALUE_SIZE);
    return record(buffer, host_l0_get_data_range(u.dataStart, u.length, start, count, buffer.dataStart, buffer.length));
  }

  /** Whether this contract is an authority of the account; false when it cannot be read (account:read). */
  export function contractIsAuthority(url: Address): bool {
    const u = url.toBytes();
    return host_authority_is_contract(u.dataStart, u.length) == 1;
  }

  // QUEUED WRITES. Each is carried out as its own governed child intent after this
  // call succeeds, and none is when it reverts. ErrorCode.SUCCESS means queued, not
  // done: the child intent can still be refused.

  function queued(code: i32): u32 {
    return code < 0 ? <u32>(-code) : ErrorCode.SUCCESS;
  }

  /** One block holding each item as its little-endian u32 length and its bytes. */
  function list(items: Uint8Array[]): Uint8Array {
    let size = 0;
    for (let i = 0; i < items.length; i++) size += 4 + items[i].length;
    const out = new Uint8Array(size);
    let at = out.dataStart;
    for (let i = 0; i < items.length; i++) {
      store<u32>(at, items[i].length);
      memory.copy(at + 4, items[i].dataStart, items[i].length);
      at += 4 + items[i].length;
    }
    return out;
  }

  function urls(items: Address[]): Uint8Array {
    const out: Uint8Array[] = [];
    for (let i = 0; i < items.length; i++) out.push(items[i].toBytes());
    return list(out);
  }

  /** Queue the creation of a data account (account:create). */
  export function queueDataAccount(url: Address, authorities: Address[]): u32 {
    const u = url.toBytes(), a = urls(authorities);
    return queued(host_account_create_data(u.dataStart, u.length, a.dataStart, a.length));
  }

  /** Queue the creation of an account for token (account:create). */
  export function queueTokenAccount(url: Address, token: Address, authorities: Address[]): u32 {
    const u = url.toBytes(), t = token.toBytes(), a = urls(authorities);
    return queued(host_account_create_token(u.dataStart, u.length, t.dataStart, t.length, a.dataStart, a.length));
  }

  /** Queue one entry of several parts, with a memo ("" for none); scratch writes a scratch entry (data:write). */
  export function queueData(url: Address, parts: Uint8Array[], memo: string = "", scratch: bool = false): u32 {
    const u = url.toBytes(), p = list(parts), m = Uint8Array.wrap(String.UTF8.encode(memo));
    return queued(host_data_write(u.dataStart, u.length, p.dataStart, p.length, m.dataStart, m.length, scratch ? 1 : 0));
  }

  /** Queue one entry written by from, a data account of this contract's, to the lite data account to (data:write). */
  export function queueDataTo(from: Address, to: Address, parts: Uint8Array[]): u32 {
    const f = from.toBytes(), t = to.toBytes(), p = list(parts);
    return queued(host_data_write_to(f.dataStart, f.length, t.dataStart, t.length, p.dataStart, p.length));
  }

  /**
   * Queue the first entry of a new lite data account, at least two parts, and answer
   * the address it will have; null when it is refused (data:write).
   */
  export function queueLiteDataAccount(parts: Uint8Array[]): Address | null {
    const p = list(parts), out = new Uint8Array(70);
    const len = host_data_create_lite(p.dataStart, p.length, out.dataStart, out.length);
    return len <= 0 ? null : new Address(text(out, len));
  }

  /** Queue adding an authority to an account (authority:modify). */
  export function queueAddAuthority(url: Address, authority: Address): u32 {
    const u = url.toBytes(), a = authority.toBytes();
    return queued(host_authority_add(u.dataStart, u.length, a.dataStart, a.length));
  }

  /** Queue removing an authority from an account (authority:modify). */
  export function queueRemoveAuthority(url: Address, authority: Address): u32 {
    const u = url.toBytes(), a = authority.toBytes();
    return queued(host_authority_remove(u.dataStart, u.length, a.dataStart, a.length));
  }

  /** Queue adding a key to a key page by its hash, with the book that may also sign for it (authority:modify). */
  export function queueAddKey(page: Address, keyHash: Hash, delegate: Address = Address.empty()): u32 {
    const u = page.toBytes(), k = keyHash.toBytes(), d = delegate.toBytes();
    return queued(host_key_page_add_key(u.dataStart, u.length, k.dataStart, d.dataStart, d.length));
  }

  /** Queue removing a key from a key page (authority:modify). */
  export function queueRemoveKey(page: Address, keyHash: Hash): u32 {
    const u = page.toBytes(), k = keyHash.toBytes();
    return queued(host_key_page_remove_key(u.dataStart, u.length, k.dataStart));
  }

  /** Queue setting the delegate of a key's entry; the empty address clears it (authority:modify). */
  export function queueSetKeyDelegate(page: Address, keyHash: Hash, delegate: Address): u32 {
    const u = page.toBytes(), k = keyHash.toBytes(), d = delegate.toBytes();
    return queued(host_key_page_set_delegate(u.dataStart, u.length, k.dataStart, d.dataStart, d.length));
  }

  /** Queue setting a key page's thresholds; 0 leaves one as it is, and all three 0 is refused (authority:modify). */
  export function queuePageThresholds(page: Address, accept: u64, reject: u64, response: u64): u32 {
    const u = page.toBytes();
    return queued(host_key_page_set_thresholds(u.dataStart, u.length, accept, reject, response));
  }

  /** Queue data as one more entry of a data account (data:write). */
  export function appendData(url: Address, data: Uint8Array): u32 {
    return queueData(url, [data]);
  }

  // LEDGER ACTS. Each submits a child intent of this contract's own and answers that
  // intent's id, null when it is refused. The network is written when the intent has
  // run its plan. The manifest must declare intent:submit and the capability named.

  function ledgerAct(action: string, params: string[]): string | null {
    return subsystemAct("l0", action, textParams(params));
  }

  /** Issue amount of the token issuer to the token account to (token:mint). */
  export function mint(issuer: Address, to: Address, amount: U256): string | null {
    return ledgerAct("issue_tokens", ["issuer", issuer.toString(), "recipient", to.toString(), "amount", amount.toString()]);
  }

  /** Burn amount from a token account (token:burn). */
  export function burn(account: Address, amount: U256): string | null {
    return ledgerAct("burn_tokens", ["account", account.toString(), "amount", amount.toString()]);
  }

  /** Buy credits for a key page, paid from the ACME account from (credits:add). */
  export function addCredits(from: Address, page: Address, credits: u64): string | null {
    return ledgerAct("add_credits", ["from", from.toString(), "to", page.toString(), "credits", credits.toString()]);
  }

  /** The credits a key page or lite identity holds; 0 when there is no such account. */
  export function getCredits(url: Address): u64 {
    const account = getAccount(url);
    return account === null ? 0 : account.creditBalance;
  }

  /** The key books a key page delegates to; null when the page cannot be read (account:read). */
  export function getDelegates(page: Address): Address[] | null {
    const json = keyPageSignersJson(page);
    if (json === null) return null;
    const out: Address[] = [];
    const parts = json.split('"delegate":"');
    for (let i = 1; i < parts.length; i++) {
      const end = parts[i].indexOf('"');
      if (end > 0) out.push(Address.fromString(parts[i].substring(0, end)));
    }
    return out;
  }
}

// =============================================================================
// Events Module
// =============================================================================

export namespace Events {
  /**
   * Have the node call handler of this contract for each event source emits under name;
   * "*" for either means any. A governed act this contract submits as a child intent: it
   * answers that intent's id, null when it is refused. The manifest must declare intent:submit.
   */
  export function subscribe(source: string, name: string, handler: string): string | null {
    return subsystemAct("events", "subscribe", textParams([
      "subscriberContract", Env.selfAddress().toString(), "sourceContract", source, "eventName", name, "handlerFunction", handler]));
  }

  /** End a subscription; subscribedBy is what subscribe answered. */
  export function unsubscribe(subscribedBy: string): string | null {
    return subsystemAct("events", "unsubscribe", textParams(["subscribedBy", subscribedBy]));
  }

  /**
   * Emit an event with topics and data
   */
  export function emit(topics: Topic[], data: Uint8Array): void {
    const topicCount = min(topics.length, 4);
    const topicBytes = new Uint8Array(topicCount * 32);

    for (let i = 0; i < topicCount; i++) {
      const topicData = topics[i].toBytes();
      memory.copy(
        topicBytes.dataStart + i * 32,
        topicData.dataStart,
        32
      );
    }

    host_event_emit(
      topicBytes.dataStart,
      <u32>(topicCount * 32),
      data.dataStart,
      data.length
    );
  }

  /**
   * Emit a simple event with just a topic signature
   */
  export function emitSimple(signature: u32): void {
    emit([Topic.fromU32(signature)], new Uint8Array(0));
  }

  /**
   * Emit an event with one indexed value
   */
  export function emitIndexed1(
    signature: u32,
    indexed: Uint8Array,
    data: Uint8Array
  ): void {
    const topic1 = Topic.fromBytes(indexed);
    emit([Topic.fromU32(signature), topic1], data);
  }

  /**
   * Emit an event with two indexed values
   */
  export function emitIndexed2(
    signature: u32,
    indexed1: Uint8Array,
    indexed2: Uint8Array,
    data: Uint8Array
  ): void {
    emit(
      [
        Topic.fromU32(signature),
        Topic.fromBytes(indexed1),
        Topic.fromBytes(indexed2),
      ],
      data
    );
  }
}

// =============================================================================
// Crypto Module
// =============================================================================

export namespace Crypto {
  /**
   * Compute SHA-256 hash
   */
  export function sha256(data: Uint8Array): Hash {
    const output = new Uint8Array(32);
    host_crypto_sha256(data.dataStart, data.length, output.dataStart);
    return Hash.fromBytes(output);
  }

  /**
   * Compute Keccak-256 hash (Ethereum compatible)
   */
  export function keccak256(data: Uint8Array): Hash {
    const output = new Uint8Array(32);
    host_crypto_keccak256(data.dataStart, data.length, output.dataStart);
    return Hash.fromBytes(output);
  }

  /**
   * Verify an Ed25519 signature
   */
  export function ed25519Verify(
    message: Uint8Array,
    signature: Uint8Array,
    publicKey: Uint8Array
  ): bool {
    if (signature.length != 64 || publicKey.length != 32) {
      return false;
    }

    const result = host_crypto_ed25519_verify(
      message.dataStart,
      message.length,
      signature.dataStart,
      publicKey.dataStart
    );

    return result == 1;
  }

  /**
   * Verify a secp256k1 signature over the SHA-256 of message: pass the message, not
   * its digest
   */
  export function secp256k1Verify(
    message: Uint8Array,
    signature: Uint8Array,
    publicKey: Uint8Array
  ): bool {
    if (signature.length != 64 || publicKey.length != 33) {
      return false;
    }

    const result = host_crypto_secp256k1_verify(
      message.dataStart,
      message.length,
      signature.dataStart,
      publicKey.dataStart
    );

    return result == 1;
  }

  /**
   * Compute SHA3-256 hash
   */
  export function sha3_256(data: Uint8Array): Hash {
    const output = new Uint8Array(32);
    host_crypto_sha3_256(data.dataStart, data.length, output.dataStart);
    return Hash.fromBytes(output);
  }

  /**
   * Compute Blake2b-256 hash
   */
  export function blake2b256(data: Uint8Array): Hash {
    const output = new Uint8Array(32);
    host_crypto_blake2b_256(data.dataStart, data.length, output.dataStart);
    return Hash.fromBytes(output);
  }

  /**
   * Compute RIPEMD-160 hash
   */
  export function ripemd160(data: Uint8Array): Uint8Array {
    const output = new Uint8Array(20);
    host_crypto_ripemd160(data.dataStart, data.length, output.dataStart);
    return output;
  }

  /**
   * Compute SHA-512 hash
   */
  export function sha512(data: Uint8Array): Uint8Array {
    const output = new Uint8Array(64);
    host_crypto_sha512(data.dataStart, data.length, output.dataStart);
    return output;
  }

  /**
   * Compute SHA3-512 hash
   */
  export function sha3_512(data: Uint8Array): Uint8Array {
    const output = new Uint8Array(64);
    host_crypto_sha3_512(data.dataStart, data.length, output.dataStart);
    return output;
  }

  /**
   * Compute Blake2b-512 hash
   */
  export function blake2b512(data: Uint8Array): Uint8Array {
    const output = new Uint8Array(64);
    host_crypto_blake2b_512(data.dataStart, data.length, output.dataStart);
    return output;
  }

  /** The (ptr, len) table the multi-segment host functions read. */
  function segments(parts: Uint8Array[]): StaticArray<u32> {
    const table = new StaticArray<u32>(parts.length * 2);
    for (let i = 0; i < parts.length; i++) {
      table[2 * i] = <u32>parts[i].dataStart;
      table[2 * i + 1] = parts[i].length;
    }
    return table;
  }

  /**
   * SHA-256 of the parts one after another, without copying them together (up to
   * 1024 parts). Where a part's length can vary, hash the length too.
   */
  export function sha256Multi(parts: Uint8Array[]): Hash {
    const output = new Uint8Array(32);
    host_crypto_sha256_multi(changetype<usize>(segments(parts)), parts.length, output.dataStart);
    return Hash.fromBytes(output);
  }

  /**
   * Keccak-256 of the parts one after another (see sha256Multi).
   */
  export function keccak256Multi(parts: Uint8Array[]): Hash {
    const output = new Uint8Array(32);
    host_crypto_keccak256_multi(changetype<usize>(segments(parts)), parts.length, output.dataStart);
    return Hash.fromBytes(output);
  }

  /**
   * HMAC-SHA256. A contract's code, state and arguments are readable by others: a
   * key held there authenticates nothing by itself.
   */
  export function hmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
    const output = new Uint8Array(32);
    host_crypto_hmac_sha256(key.dataStart, key.length, message.dataStart, message.length, output.dataStart);
    return output;
  }

  /**
   * Derive length bytes (1 to 8160) with HKDF-SHA256; null for a length out of range.
   */
  export function hkdfSha256(ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, length: i32): Uint8Array | null {
    if (length <= 0 || length > 8160) {
      return null;
    }
    const output = new Uint8Array(length);
    const result = host_crypto_hkdf_sha256(
      ikm.dataStart, ikm.length,
      salt.dataStart, salt.length,
      info.dataStart, info.length,
      output.dataStart, length
    );
    return result == length ? output : null;
  }

  /**
   * Verify an Ed25519 signature whose message is a 32-byte digest (how Accumulate
   * signs). It is plain Ed25519 over those bytes, not Ed25519ph.
   */
  export function ed25519VerifyHash(digest: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): bool {
    if (digest.length != 32 || signature.length != 64 || publicKey.length != 32) {
      return false;
    }
    return host_crypto_ed25519_verify_hash(digest.dataStart, signature.dataStart, publicKey.dataStart) == 1;
  }

  /**
   * Recover the 65-byte uncompressed secp256k1 key that signed a 32-byte digest;
   * null when no key did.
   */
  export function secp256k1Recover(digest: Uint8Array, signature: Uint8Array, recoveryId: u8): Uint8Array | null {
    if (digest.length != 32 || signature.length != 64) {
      return null;
    }
    const output = new Uint8Array(65);
    const result = host_crypto_secp256k1_recover(
      digest.dataStart, digest.length, signature.dataStart, recoveryId, output.dataStart
    );
    return result < 0 ? null : output;
  }

  /**
   * Verify a BLS12-381 signature (96 bytes) of a G1 public key (48 bytes).
   */
  export function bls12381Verify(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): bool {
    if (signature.length != 96 || publicKey.length != 48) {
      return false;
    }
    return host_crypto_bls12_381_verify(
      message.dataStart, message.length, signature.dataStart, publicKey.dataStart
    ) == 1;
  }

  /**
   * Verify one aggregate BLS12-381 signature: publicKeys[i] signed messages[i].
   * False as well when the messages are not all different, which the host refuses:
   * over a repeated message an aggregate can be forged with a chosen key. When
   * everyone signs one statement, have each signer put their own key in the message.
   */
  export function bls12381VerifyAggregate(publicKeys: Uint8Array[], messages: Uint8Array[], signature: Uint8Array): bool {
    const count = publicKeys.length;
    if (count == 0 || messages.length != count || signature.length != 96) {
      return false;
    }
    const keys = new Uint8Array(48 * count);
    for (let i = 0; i < count; i++) {
      if (publicKeys[i].length != 48) {
        return false;
      }
      keys.set(publicKeys[i], 48 * i);
    }
    return host_crypto_bls12_381_verify_aggregate(
      keys.dataStart, changetype<usize>(segments(messages)), count, signature.dataStart
    ) == 1;
  }

  /**
   * Whether leaf is the index-th leaf of the binary SHA-256 tree under root;
   * siblings run from the leaf up, at most 64. The tree hashes nodes with no tag, so
   * make a leaf the hash of data that is never 64 bytes long.
   */
  export function merkleVerify(root: Uint8Array, leaf: Uint8Array, index: u64, siblings: Uint8Array[]): bool {
    if (root.length != 32 || leaf.length != 32) {
      return false;
    }
    const packed = new Uint8Array(32 * siblings.length);
    for (let i = 0; i < siblings.length; i++) {
      if (siblings[i].length != 32) {
        return false;
      }
      packed.set(siblings[i], 32 * i);
    }
    return host_crypto_merkle_verify(
      root.dataStart, leaf.dataStart, index, packed.dataStart, siblings.length
    ) == 1;
  }

  /**
   * Verify a plasma proof made by operator, the public key this contract trusts.
   * Returns root (32 bytes), leaf (32) and big-endian index (8), or null unless that
   * key signed the root and the root holds the leaf.
   */
  export function plasmaVerify(proof: Uint8Array, operator: Uint8Array): Uint8Array | null {
    const output = new Uint8Array(72);
    const result = host_crypto_plasma_verify(
      proof.dataStart, proof.length, operator.dataStart, operator.length, output.dataStart
    );
    return result == 1 ? output : null;
  }

  /**
   * Verify the proof a JSON request describes. Its system is groth16, groth16-batch,
   * plonk, bbs-signature, bbs-proof, vc or vp; docs/as-api.md lists the fields each one
   * reads. A request the node cannot read is false.
   */
  export function zkpVerify(requestJson: string): bool {
    const request = String.UTF8.encode(requestJson);
    const output = new Uint8Array(1);
    return host_zkp_verify(changetype<usize>(request), request.byteLength, output.dataStart) == 1 && output[0] == 1;
  }

  /**
   * Verify the BBS+ proof of a bbs-proof request and say which messages of the signed
   * document it discloses; null when it does not verify or the node cannot read it. A
   * proof is spent once: ask this or `zkpVerify`, not both.
   */
  export function disclosedMessages(requestJson: string): Disclosure | null {
    const request = String.UTF8.encode(requestJson);
    let answer = new Uint8Array(1024);
    let length = host_zkp_disclosed_messages(changetype<usize>(request), request.byteLength, answer.dataStart, answer.length);
    while (length == -28) { // an answer that does not fit spends nothing
      answer = new Uint8Array(answer.length * 2);
      length = host_zkp_disclosed_messages(changetype<usize>(request), request.byteLength, answer.dataStart, answer.length);
    }
    if (length < 4 || (length - 4) % 36 != 0) return null;
    const indices: u32[] = [];
    const messages: Uint8Array[] = [];
    for (let at = 4; at < length; at += 36) {
      indices.push(load<u32>(answer.dataStart + at));
      messages.push(answer.slice(at + 4, at + 36));
    }
    return new Disclosure(indices, messages, load<u32>(answer.dataStart));
  }

  /**
   * The address the node gives a contract deployed under authority with salt (1 to
   * 32 bytes), as the text of its URL; null when it can have none.
   */
  export function contractAddress(authority: Address, salt: Uint8Array): Uint8Array | null {
    const url = authority.toBytes();
    const output = new Uint8Array(64);
    const len = host_crypto_contract_address(
      url.dataStart, url.length, salt.dataStart, salt.length, output.dataStart
    );
    return len <= 0 ? null : output.slice(0, len);
  }

  /**
   * Hash an address for event indexing
   */
  export function hashAddress(address: Address): Uint8Array {
    return sha256(address.toBytes()).toBytes();
  }

  /**
   * Hash a U256 for event indexing
   */
  export function hashU256(value: U256): Uint8Array {
    return value.toBeBytes();
  }
}

// =============================================================================
// Cross-Contract Calls Module
// =============================================================================

export namespace Calls {
  /**
   * Call another contract
   */
  export function call(address: Address, input: Uint8Array): Uint8Array | null {
    const addressBytes = address.toBytes();
    const output = new Uint8Array(MAX_VALUE_SIZE);

    const result = host_call_contract(
      addressBytes.dataStart,
      addressBytes.length,
      input.dataStart,
      input.length,
      output.dataStart
    );

    if (result < 0) {
      return null;
    }

    const finalOutput = new Uint8Array(result);
    memory.copy(finalOutput.dataStart, output.dataStart, result);
    return finalOutput;
  }

  /**
   * What the last call or delegateCall answered: the contract's output, or, when that contract ended the call itself (a revert, a failed assertion, a
   * panic), the reason it gave. Empty when it gave none, and after a call the node refused.
   */
  export function returnData(): Uint8Array {
    return handed(host_env_return_data);
  }

  /**
   * Run another contract's code in this contract's own context: its storage, its caller.
   * Null when the call fails.
   */
  export function delegateCall(address: Address, input: Uint8Array): Uint8Array | null {
    const a = address.toBytes();
    const output = new Uint8Array(MAX_VALUE_SIZE);
    const len = host_delegate_call(a.dataStart, a.length, input.dataStart, input.length, output.dataStart);
    return len < 0 ? null : output.slice(0, len);
  }

  /**
   * Build a function call with selector and encoded arguments
   */
  export function buildCall(selector: u32, args: Uint8Array): Uint8Array {
    const callData = new Uint8Array(4 + args.length);
    callData[0] = <u8>(selector >> 24);
    callData[1] = <u8>(selector >> 16);
    callData[2] = <u8>(selector >> 8);
    callData[3] = <u8>selector;
    memory.copy(callData.dataStart + 4, args.dataStart, args.length);
    return callData;
  }
}

// =============================================================================
// ABI Encoding Module
// =============================================================================

export namespace ABI {
  // The wire form the node and the Rust SDK read and write: a call's input is the
  // function's selector and its arguments one after another, each at its own width.
  // Every number is big-endian. A decoder reads the value at offset; data too short
  // for it fails the call, so a truncated argument is never read as another value.

  function at(data: Uint8Array, offset: i32, size: i32): usize {
    assert(offset >= 0 && size >= 0 && size <= data.length - offset, "argument data too short");
    return data.dataStart + offset;
  }

  function prefixed(bytes: Uint8Array): Uint8Array {
    const out = new Uint8Array(4 + bytes.length);
    store<u32>(out.dataStart, bswap<u32>(bytes.length));
    memory.copy(out.dataStart + 4, bytes.dataStart, bytes.length);
    return out;
  }

  /** Encode a u32: 4 bytes. */
  export function encodeU32(value: u32): Uint8Array {
    const out = new Uint8Array(4);
    store<u32>(out.dataStart, bswap<u32>(value));
    return out;
  }

  /** Decode a u32. */
  export function decodeU32(data: Uint8Array, offset: i32 = 0): u32 {
    return bswap<u32>(load<u32>(at(data, offset, 4)));
  }

  /** Encode a u64: 8 bytes. */
  export function encodeU64(value: u64): Uint8Array {
    const out = new Uint8Array(8);
    store<u64>(out.dataStart, bswap<u64>(value));
    return out;
  }

  /** Decode a u64. */
  export function decodeU64(data: Uint8Array, offset: i32 = 0): u64 {
    return bswap<u64>(load<u64>(at(data, offset, 8)));
  }

  /** Encode a U256: 32 bytes. */
  export function encodeU256(value: U256): Uint8Array {
    return value.toBeBytes();
  }

  /** Decode a U256. */
  export function decodeU256(data: Uint8Array, offset: i32 = 0): U256 {
    at(data, offset, 32);
    return U256.fromBeBytes(data.slice(offset, offset + 32));
  }

  /** Encode a bool: 1 byte. */
  export function encodeBool(value: bool): Uint8Array {
    const out = new Uint8Array(1);
    out[0] = value ? 1 : 0;
    return out;
  }

  /** Decode a bool. */
  export function decodeBool(data: Uint8Array, offset: i32 = 0): bool {
    return load<u8>(at(data, offset, 1)) != 0;
  }

  /** Encode an address: its length in 1 byte and its URL. One above 255 bytes fails the call. */
  export function encodeAddress(address: Address): Uint8Array {
    const url = address.toBytes();
    assert(url.length <= 255, "address too long");
    const out = new Uint8Array(1 + url.length);
    out[0] = <u8>url.length;
    memory.copy(out.dataStart + 1, url.dataStart, url.length);
    return out;
  }

  /** Decode an address, which takes 1 byte and its URL's length. */
  export function decodeAddress(data: Uint8Array, offset: i32 = 0): Address {
    const size = <i32>load<u8>(at(data, offset, 1));
    at(data, offset + 1, size);
    return Address.fromBytes(data.slice(offset + 1, offset + 1 + size));
  }

  /** Encode bytes: their length as a u32, then the bytes. */
  export function encodeBytes(value: Uint8Array): Uint8Array {
    return prefixed(value);
  }

  /** Decode bytes, which take 4 bytes and their length. */
  export function decodeBytes(data: Uint8Array, offset: i32 = 0): Uint8Array {
    const size = <i32>decodeU32(data, offset);
    at(data, offset + 4, size);
    return data.slice(offset + 4, offset + 4 + size);
  }

  /** Encode a string as its UTF-8 bytes. */
  export function encodeString(value: string): Uint8Array {
    return prefixed(Uint8Array.wrap(String.UTF8.encode(value)));
  }

  /** Decode a string. */
  export function decodeString(data: Uint8Array, offset: i32 = 0): string {
    return String.UTF8.decode(decodeBytes(data, offset).buffer);
  }

  /** The encoded values one after another: a call's arguments. */
  export function encodePacked(parts: Uint8Array[]): Uint8Array {
    let size = 0;
    for (let i = 0; i < parts.length; i++) size += parts[i].length;
    const out = new Uint8Array(size);
    let to = out.dataStart;
    for (let i = 0; i < parts.length; i++) {
      memory.copy(to, parts[i].dataStart, parts[i].length);
      to += parts[i].length;
    }
    return out;
  }
}

// =============================================================================
// Utility Functions
// =============================================================================

export namespace Utils {
  /**
   * Check if an address is zero/empty
   */
  export function isZeroAddress(address: Address): bool {
    return address.isEmpty();
  }

  /**
   * Require an address is not zero
   */
  export function requireNonZeroAddress(address: Address): void {
    Env.assert(!address.isEmpty(), "Zero address not allowed");
  }

  /**
   * Safe add for U256 (reverts on overflow)
   */
  export function safeAdd(a: U256, b: U256): U256 {
    const result = a.add(b);
    // Check for overflow: result < a means overflow
    Env.assert(!result.lt(a), "Addition overflow");
    return result;
  }

  /**
   * Safe sub for U256 (reverts on underflow)
   */
  export function safeSub(a: U256, b: U256): U256 {
    Env.assert(a.gte(b), "Subtraction underflow");
    return a.sub(b);
  }

  /** Multiply, reverting on overflow. */
  export function safeMul(a: U256, b: U256): U256 {
    const result = a.mul(b);
    Env.assert(a.isZero() || result.div(a).eq(b), "Multiplication overflow");
    return result;
  }

  /** Divide, reverting on division by zero. */
  export function safeDiv(a: U256, b: U256): U256 {
    Env.assert(!b.isZero(), "Division by zero");
    return a.div(b);
  }

  /** Add; null on overflow. */
  export function checkedAdd(a: U256, b: U256): U256 | null {
    const result = a.add(b);
    return result.lt(a) ? null : result;
  }

  /** Subtract; null on underflow. */
  export function checkedSub(a: U256, b: U256): U256 | null {
    return a.lt(b) ? null : a.sub(b);
  }

  /**
   * The selector the node dispatches a function by: FNV-1a over its name alone
   * ("transfer"), not its argument types.
   */
  export function functionSelector(name: string): u32 {
    const bytes = String.UTF8.encode(name);
    let hash: u32 = 0x811c9dc5; // FNV offset basis
    for (let i = 0; i < bytes.byteLength; i++) {
      hash ^= load<u8>(changetype<usize>(bytes) + i);
      hash = hash * 0x01000193; // FNV prime
    }
    return hash;
  }
}

// =============================================================================
// Reentrancy Guard
// =============================================================================

/**
 * Reentrancy guard to prevent reentrancy attacks
 */
export class ReentrancyGuard {
  private key: string;

  /** A guard kept in contract state under the key. */
  constructor(key: string = "__reentrancy_lock") {
    this.key = key;
  }

  /** Take the guard. Fails the call when it is already taken. */
  enter(): void {
    Env.assert(!Storage.hasString(this.key), "Reentrancy detected");
    Storage.setString(this.key, "1");
  }

  /** Release the guard. */
  exit(): void {
    Storage.removeString(this.key);
  }
}
