/**
 * Host Function Declarations
 *
 * These functions are provided by the Infrix runtime and called by contracts.
 */

// =============================================================================
// Storage Operations
// =============================================================================

/** Get a value from storage. Returns length of value, or -1 if not found. */
// @ts-ignore: decorator
@external("infrix", "host_storage_get")
export declare function host_storage_get(
  key_ptr: usize,
  key_len: u32,
  value_ptr: usize
): i32;

/** Set a value in storage */
// @ts-ignore: decorator
@external("infrix", "host_storage_set")
export declare function host_storage_set(
  key_ptr: usize,
  key_len: u32,
  value_ptr: usize,
  value_len: u32
): void;

/** Delete a value from storage */
// @ts-ignore: decorator
@external("infrix", "host_storage_delete")
export declare function host_storage_delete(key_ptr: usize, key_len: u32): void;

/** Check if a key exists in storage */
// @ts-ignore: decorator
@external("infrix", "host_storage_has")
export declare function host_storage_has(key_ptr: usize, key_len: u32): i32;

// =============================================================================
// Environment
// =============================================================================

/** Get the caller's address. Returns length of address. */
// @ts-ignore: decorator
@external("infrix", "host_env_caller")
export declare function host_env_caller(output_ptr: usize): i32;

/** Get this contract's address. Returns length of address. */
// @ts-ignore: decorator
@external("infrix", "host_env_self_address")
export declare function host_env_self_address(output_ptr: usize): i32;

/** Get the contract owner's address. Returns length of address. */
// @ts-ignore: decorator
@external("infrix", "host_env_owner")
export declare function host_env_owner(output_ptr: usize): i32;

/** Get the current block height */
// @ts-ignore: decorator
@external("infrix", "host_env_block_height")
export declare function host_env_block_height(): u64;

/** Get the current block time (Unix seconds) */
// @ts-ignore: decorator
@external("infrix", "host_env_block_time")
export declare function host_env_block_time(): u64;

/** Get the value (tokens) sent with the call (32 bytes). Returns 32. */
// @ts-ignore: decorator
@external("infrix", "host_env_value")
export declare function host_env_value(output_ptr: usize): i32;

/** Get the remaining gas */
// @ts-ignore: decorator
@external("infrix", "host_env_gas_remaining")
export declare function host_env_gas_remaining(): u64;

/** Get the transaction hash (32 bytes). Returns 32. */
// @ts-ignore: decorator
@external("infrix", "host_env_tx_hash")
export declare function host_env_tx_hash(output_ptr: usize): i32;

// =============================================================================
// L0 Account Operations
// =============================================================================

/** Get L0 account information. Returns length or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_get_account")
export declare function host_l0_get_account(
  url_ptr: usize,
  url_len: u32,
  output_ptr: usize
): i32;

/** Get token balance (32 bytes). Returns length or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_get_balance")
export declare function host_l0_get_balance(
  url_ptr: usize,
  url_len: u32,
  output_ptr: usize
): i32;

/** Get data from a data account. Returns length or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_get_data")
export declare function host_l0_get_data(
  url_ptr: usize,
  url_len: u32,
  entry_hash_ptr: usize,
  output_ptr: usize
): i32;

/** Create an L0 account. Returns 0 on success or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_create_account")
export declare function host_l0_create_account(
  url_ptr: usize,
  url_len: u32,
  account_type: u8
): i32;

/** Write data to a data account. Returns 0 on success or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_write_data")
export declare function host_l0_write_data(
  url_ptr: usize,
  url_len: u32,
  data_ptr: usize,
  data_len: u32
): i32;

/** Transfer tokens. Returns 0 on success or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_transfer")
export declare function host_l0_transfer(
  from_ptr: usize,
  from_len: u32,
  to_ptr: usize,
  to_len: u32,
  amount_ptr: usize
): i32;

/** Burn credits. Returns 0 on success or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_burn_credits")
export declare function host_l0_burn_credits(
  url_ptr: usize,
  url_len: u32,
  amount: u64
): i32;

/** Get authority information. Returns length or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_get_authority")
export declare function host_l0_get_authority(
  url_ptr: usize,
  url_len: u32,
  output_ptr: usize
): i32;

/** Check if signer has authority. Returns 1 if authorized, 0 if not. */
// @ts-ignore: decorator
@external("infrix", "host_l0_check_authority")
export declare function host_l0_check_authority(
  url_ptr: usize,
  url_len: u32,
  signer_ptr: usize,
  signer_len: u32
): i32;

// =============================================================================
// Events
// =============================================================================

/** Emit an event with topics and data */
// @ts-ignore: decorator
@external("infrix", "host_event_emit")
export declare function host_event_emit(
  topics_ptr: usize,
  topics_len: u32,
  data_ptr: usize,
  data_len: u32
): void;

// =============================================================================
// Cryptography
// =============================================================================

/** Compute SHA-256 hash (32 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_sha256")
export declare function host_crypto_sha256(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** Compute SHA3-256 hash (32 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_sha3_256")
export declare function host_crypto_sha3_256(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** Compute Keccak-256 hash (32 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_keccak256")
export declare function host_crypto_keccak256(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** Compute Blake2b-256 hash (32 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_blake2b_256")
export declare function host_crypto_blake2b_256(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** Compute RIPEMD-160 hash (20 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_ripemd160")
export declare function host_crypto_ripemd160(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** Verify Ed25519 signature. Returns 1 if valid, 0 if invalid. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_ed25519_verify")
export declare function host_crypto_ed25519_verify(
  msg_ptr: usize,
  msg_len: u32,
  sig_ptr: usize,
  pubkey_ptr: usize
): i32;

/** Verify a secp256k1 signature over the SHA-256 of the message (the host hashes it). Returns 1 if valid, 0 if invalid. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_secp256k1_verify")
export declare function host_crypto_secp256k1_verify(
  msg_ptr: usize,
  msg_len: u32,
  sig_ptr: usize,
  pubkey_ptr: usize
): i32;

/** Recover secp256k1 public key. Returns length or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_secp256k1_recover")
export declare function host_crypto_secp256k1_recover(
  msg_ptr: usize,
  msg_len: u32,
  sig_ptr: usize,
  recovery_id: u8,
  output_ptr: usize
): i32;

/** Verify BLS12-381 signature. Returns 1 if valid, 0 if invalid. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_bls12_381_verify")
export declare function host_crypto_bls12_381_verify(
  msg_ptr: usize,
  msg_len: u32,
  sig_ptr: usize,
  pubkey_ptr: usize
): i32;

/** Compute SHA-512 hash (64 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_sha512")
export declare function host_crypto_sha512(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** Compute SHA3-512 hash (64 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_sha3_512")
export declare function host_crypto_sha3_512(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** Compute Blake2b-512 hash (64 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_blake2b_512")
export declare function host_crypto_blake2b_512(
  data_ptr: usize,
  data_len: u32,
  output_ptr: usize
): void;

/** SHA-256 over the segments of a (ptr u32, len u32) table, one after another (32 bytes output). Up to 1024 segments. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_sha256_multi")
export declare function host_crypto_sha256_multi(
  table_ptr: usize,
  count: u32,
  output_ptr: usize
): void;

/** Keccak-256 over the segments of a (ptr u32, len u32) table, one after another (32 bytes output). Up to 1024 segments. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_keccak256_multi")
export declare function host_crypto_keccak256_multi(
  table_ptr: usize,
  count: u32,
  output_ptr: usize
): void;

/** Compute HMAC-SHA256 (32 bytes output) */
// @ts-ignore: decorator
@external("infrix", "host_crypto_hmac_sha256")
export declare function host_crypto_hmac_sha256(
  key_ptr: usize,
  key_len: u32,
  msg_ptr: usize,
  msg_len: u32,
  output_ptr: usize
): void;

/** Derive output_len bytes (1 to 8160) with HKDF-SHA256. Returns output_len, or -1 for a length out of range. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_hkdf_sha256")
export declare function host_crypto_hkdf_sha256(
  ikm_ptr: usize,
  ikm_len: u32,
  salt_ptr: usize,
  salt_len: u32,
  info_ptr: usize,
  info_len: u32,
  output_ptr: usize,
  output_len: u32
): i32;

/** Verify an Ed25519 signature over a 32-byte digest. Returns 1 if valid, 0 if invalid. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_ed25519_verify_hash")
export declare function host_crypto_ed25519_verify_hash(
  digest_ptr: usize,
  sig_ptr: usize,
  pubkey_ptr: usize
): i32;

/** Verify one aggregate BLS12-381 signature of count 48-byte keys over the (ptr, len) table of messages. Returns 1 if valid, 0 if invalid, -1 when refused (no signer, more than 1024, or a repeated message). */
// @ts-ignore: decorator
@external("infrix", "host_crypto_bls12_381_verify_aggregate")
export declare function host_crypto_bls12_381_verify_aggregate(
  pubkeys_ptr: usize,
  table_ptr: usize,
  count: u32,
  sig_ptr: usize
): i32;

/** Verify a leaf at an index under a binary SHA-256 root. Returns 1 if valid, 0 if invalid, -1 for a depth over 64. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_merkle_verify")
export declare function host_crypto_merkle_verify(
  root_ptr: usize,
  leaf_ptr: usize,
  index: u64,
  siblings_ptr: usize,
  depth: u32
): i32;

/** Verify a plasma proof against the operator key the caller trusts, writing root, leaf and index (72 bytes). Returns 1 if valid, 0 if invalid, -1 if malformed. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_plasma_verify")
export declare function host_crypto_plasma_verify(
  proof_ptr: usize,
  proof_len: u32,
  operator_ptr: usize,
  operator_len: u32,
  output_ptr: usize
): i32;

/** The address a deployment under an authority with a salt gets (up to 52 bytes output). Returns its length or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_crypto_contract_address")
export declare function host_crypto_contract_address(
  authority_ptr: usize,
  authority_len: u32,
  salt_ptr: usize,
  salt_len: u32,
  output_ptr: usize
): i32;

// =============================================================================
// Cross-Contract Calls
// =============================================================================

/** Call another contract. Returns output length or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_call_contract")
export declare function host_call_contract(
  address_ptr: usize,
  address_len: u32,
  input_ptr: usize,
  input_len: u32,
  output_ptr: usize
): i32;

/** Delegate call to another contract. Returns output length or negative error. */
// @ts-ignore: decorator
@external("infrix", "host_delegate_call")
export declare function host_delegate_call(
  address_ptr: usize,
  address_len: u32,
  input_ptr: usize,
  input_len: u32,
  output_ptr: usize
): i32;

// =============================================================================
// Utility
// =============================================================================

/** Log a message (for debugging) */
// @ts-ignore: decorator
@external("infrix", "host_log")
export declare function host_log(msg_ptr: usize, msg_len: u32): void;

/** Revert the transaction with a message */
// @ts-ignore: decorator
@external("infrix", "host_revert")
export declare function host_revert(msg_ptr: usize, msg_len: u32): void;

/** Assert a condition, reverting if false */
// @ts-ignore: decorator
@external("infrix", "host_assert")
export declare function host_assert(
  condition: i32,
  msg_ptr: usize,
  msg_len: u32
): void;

// =============================================================================
// Governance Operations
// =============================================================================

/**
 * Submit a CHILD INTENT — the one way a contract initiates governance. The goal
 * type and its parameter map are two distinct arguments (the node validates the
 * map as that goal's customParams). Returns the child intent id's byte length,
 * written at out_id_ptr, or a negative ABI result code.
 *
 * This is the import the platform's "infrix" module exports for the purpose
 * (pkg/executor/wazero_infrix_module.go, host_intent_submit); the signature is
 * the one the Rust SDK declares. The earlier `host_governance_submit_intent`
 * declaration named an import the platform has never exported, so a module that
 * referenced it failed to LINK.
 */
// @ts-ignore: decorator
@external("infrix", "host_intent_submit")
export declare function host_intent_submit(
  goal_type_ptr: usize,
  goal_type_len: u32,
  params_ptr: usize,
  params_len: u32,
  out_id_ptr: usize,
  out_id_max_len: u32
): i32;

// -----------------------------------------------------------------------------
// The governance reads the platform serves under its own names. These were
// declared as host_governance_get_object / host_governance_evaluate_policy,
// names the platform has never exported; the platform serves the same reads as
// host_object_read and host_policy_evaluate (the names the Rust SDK declares),
// and a second name for one function would be a second door.
// -----------------------------------------------------------------------------

/**
 * Read a governed object, disclosure-gated: the contract is the actor and the
 * purpose is "operational", so fields it holds no grant for come back redacted.
 * Returns the JSON length written at output_ptr, or -1 when absent. The result
 * is at most 64 KiB (the buffer every SDK reserves); a larger one answers a
 * negative code instead of overrunning it.
 */
// @ts-ignore: decorator
@external("infrix", "host_object_read")
export declare function host_object_read(
  type_ptr: usize,
  type_len: u32,
  id_ptr: usize,
  id_len: u32,
  output_ptr: usize
): i32;

/**
 * Ask the policy registry for a decision about THIS CONTRACT'S OWN scope. The
 * contract names a policy type and nothing else: the scope is pinned by the host
 * and the evaluation context is the platform's. Returns the decision's JSON
 * length, or a negative ABI result code.
 */
// @ts-ignore: decorator
@external("infrix", "host_policy_evaluate")
export declare function host_policy_evaluate(
  type_ptr: usize,
  type_len: u32,
  output_ptr: usize
): i32;

// -----------------------------------------------------------------------------
// The host_governance_* family, served by pkg/executor/wazero_infrix_governance.go.
// Every write is a CHILD INTENT (it returns the child intent's id, not an
// object); every read is bounded to what the calling contract may see.
// -----------------------------------------------------------------------------

/**
 * Read the lifecycle status of an intent this contract submitted (or is
 * executing under). Writes the bare status word at output_ptr and returns its
 * length; negative on refusal (Unauthorized for anything it may not read).
 */
// @ts-ignore: decorator
@external("infrix", "host_governance_get_intent_status")
export declare function host_governance_get_intent_status(
  intent_id_ptr: usize,
  intent_id_len: u32,
  output_ptr: usize,
  output_max: u32
): i32;

/**
 * Submit an OBJECT_CREATE child intent. Returns the child intent id's length
 * (written at output_ptr) or a negative ABI result code. Needs the intent:submit
 * and object:create capabilities and a manifest object scope for the type.
 */
// @ts-ignore: decorator
@external("infrix", "host_governance_create_object")
export declare function host_governance_create_object(
  type_ptr: usize,
  type_len: u32,
  fields_ptr: usize,
  fields_len: u32,
  output_ptr: usize,
  output_max: u32
): i32;

/**
 * Submit an OBJECT_TRANSITION child intent. Returns the child intent id's length
 * or a negative ABI result code. Needs intent:submit, object:mutate and a write
 * scope for the type.
 */
// @ts-ignore: decorator
@external("infrix", "host_governance_transition_object")
export declare function host_governance_transition_object(
  type_ptr: usize,
  type_len: u32,
  id_ptr: usize,
  id_len: u32,
  state_ptr: usize,
  state_len: u32,
  output_ptr: usize,
  output_max: u32
): i32;

/**
 * Whether an identity holds a capability through an active, unexpired,
 * unconditional grant in scope for this contract. 1 yes, 0 no; an empty identity
 * is the caller. Needs capability:read.
 */
// @ts-ignore: decorator
@external("infrix", "host_governance_has_capability")
export declare function host_governance_has_capability(
  identity_ptr: usize,
  identity_len: u32,
  cap_ptr: usize,
  cap_len: u32
): i32;

/**
 * Submit a CAPABILITY_GRANT child intent. Returns the child intent id's length or
 * a negative ABI result code. Needs intent:submit, capability:grant and a write
 * scope on capability_grant.
 */
// @ts-ignore: decorator
@external("infrix", "host_governance_grant_capability")
export declare function host_governance_grant_capability(
  grantee_ptr: usize,
  grantee_len: u32,
  caps_ptr: usize,
  caps_len: u32,
  target_ptr: usize,
  target_len: u32,
  stage_ptr: usize,
  stage_len: u32,
  purpose_ptr: usize,
  purpose_len: u32,
  output_ptr: usize,
  output_max: u32
): i32;

/** Whether an identity holds a role now. 1 yes, 0 no; an empty identity is the caller. Needs role:read. */
// @ts-ignore: decorator
@external("infrix", "host_governance_has_role")
export declare function host_governance_has_role(
  identity_ptr: usize,
  identity_len: u32,
  role_ptr: usize,
  role_len: u32
): i32;

/**
 * Whether the approvals that authorised this execution include at least
 * `threshold` distinct approvers in `role`, and are still valid. 1 met, 0 not
 * met, negative when it could not be answered. It does not open an approval and
 * does not suspend the call. Needs approval:read.
 */
// @ts-ignore: decorator
@external("infrix", "host_governance_require_approval")
export declare function host_governance_require_approval(
  role_ptr: usize,
  role_len: u32,
  threshold: u32
): i32;

/**
 * The evidence bundle of an intent this contract may read, as JSON, in the
 * disclosure-redacted form an operational reader gets. Returns its length or a
 * negative ABI result code. Needs evidence:read.
 */
// @ts-ignore: decorator
@external("infrix", "host_governance_get_evidence")
export declare function host_governance_get_evidence(
  intent_id_ptr: usize,
  intent_id_len: u32,
  output_ptr: usize,
  output_max: u32
): i32;
