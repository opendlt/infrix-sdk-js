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

/** The current block time in nanoseconds since the Unix epoch */
// @ts-ignore: decorator
@external("infrix", "host_env_block_time_nanos")
export declare function host_env_block_time_nanos(): u64;

/** The price of one gas at the normal priority, in thousandths of a credit */
// @ts-ignore: decorator
@external("infrix", "host_env_gas_price")
export declare function host_env_gas_price(): u64;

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

/** The number of the governed act the call runs in; 0 outside one */
// @ts-ignore: decorator
@external("infrix", "host_env_tx_nonce")
export declare function host_env_tx_nonce(): u64;

/** The input of the call the act makes. Returns its length, or -28 and nothing written when it is longer than output_cap. */
// @ts-ignore: decorator
@external("infrix", "host_env_tx_data")
export declare function host_env_tx_data(output_ptr: usize, output_cap: u32): i32;

/** What this contract's last call to another contract answered. Returns its length, or -28 and nothing written when it is longer than output_cap. */
// @ts-ignore: decorator
@external("infrix", "host_env_return_data")
export declare function host_env_return_data(output_ptr: usize, output_cap: u32): i32;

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
// Execution frame, accounts, queued writes and object queries
// =============================================================================

/** Queue the creation of a data account. authorities is a list block (each item a little-endian u32 length and its bytes). */
// @ts-ignore: decorator
@external("infrix", "host_account_create_data")
export declare function host_account_create_data(
  url_ptr: usize,
  url_len: u32,
  authorities_ptr: usize,
  authorities_len: u32
): i32;

/** Queue the creation of a token account. authorities is a list block. */
// @ts-ignore: decorator
@external("infrix", "host_account_create_token")
export declare function host_account_create_token(
  url_ptr: usize,
  url_len: u32,
  token_ptr: usize,
  token_len: u32,
  authorities_ptr: usize,
  authorities_len: u32
): i32;

/** Read an account as JSON into output, at most output_cap bytes. Returns the length or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_account_record")
export declare function host_account_record(
  url_ptr: usize,
  url_len: u32,
  output_ptr: usize,
  output_cap: u32
): i32;

/** Returns 1 when the executing plan's approvals are all given, 0 when not. */
// @ts-ignore: decorator
@external("infrix", "host_approvals_satisfied")
export declare function host_approvals_satisfied(): i32;

/** Queue adding an authority to an account. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_authority_add")
export declare function host_authority_add(
  url_ptr: usize,
  url_len: u32,
  authority_ptr: usize,
  authority_len: u32
): i32;

/** Returns 1 when this contract is an authority of the account, 0 when not, or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_authority_is_contract")
export declare function host_authority_is_contract(
  url_ptr: usize,
  url_len: u32
): i32;

/** Queue removing an authority from an account. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_authority_remove")
export declare function host_authority_remove(
  url_ptr: usize,
  url_len: u32,
  authority_ptr: usize,
  authority_len: u32
): i32;

/** Read a key page's signers and thresholds as JSON. Returns the length or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_authority_signers")
export declare function host_authority_signers(
  url_ptr: usize,
  url_len: u32,
  output_ptr: usize,
  output_cap: u32
): i32;

/** Read the capability grants an identity holds as JSON. Returns the length or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_capability_query")
export declare function host_capability_query(
  grantee_ptr: usize,
  grantee_len: u32,
  output_ptr: usize
): i32;

/** Queue the first entry of a lite data account, writing its address. Returns the length or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_data_create_lite")
export declare function host_data_create_lite(
  parts_ptr: usize,
  parts_len: u32,
  out_ptr: usize,
  out_max: u32
): i32;

/** Queue one entry of a data account. parts is a list block. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_data_write")
export declare function host_data_write(
  url_ptr: usize,
  url_len: u32,
  parts_ptr: usize,
  parts_len: u32,
  memo_ptr: usize,
  memo_len: u32,
  scratch: u32
): i32;

/** Queue one entry written by from to a lite data account. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_data_write_to")
export declare function host_data_write_to(
  from_ptr: usize,
  from_len: u32,
  to_ptr: usize,
  to_len: u32,
  parts_ptr: usize,
  parts_len: u32
): i32;

/** The governed block gas capacity, 0 while governance has declared none. */
// @ts-ignore: decorator
@external("infrix", "host_env_block_gas_limit")
export declare function host_env_block_gas_limit(): u64;

/** Read the hash of a block before this one. Returns 32, or 0 for one this call can read no hash of. */
// @ts-ignore: decorator
@external("infrix", "host_env_block_hash")
export declare function host_env_block_hash(
  height: u64,
  output_ptr: usize
): i32;

/** Read the call's block as JSON. Returns its length, or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_env_block_info")
export declare function host_env_block_info(
  output_ptr: usize,
  output_cap: u32
): i32;

/** Read the identity that closed the call's block. Returns its length, or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_env_block_proposer")
export declare function host_env_block_proposer(
  output_ptr: usize,
  output_cap: u32
): i32;

/** How deep the current call stands: 0 for the called contract. */
// @ts-ignore: decorator
@external("infrix", "host_env_call_depth")
export declare function host_env_call_depth(): i32;

/** Read the call record as JSON. Returns its length. */
// @ts-ignore: decorator
@external("infrix", "host_env_call_info")
export declare function host_env_call_info(
  output_ptr: usize
): i32;

/** Read the hash of the code an address holds. Returns 32, or another value when it holds none. */
// @ts-ignore: decorator
@external("infrix", "host_env_code_hash")
export declare function host_env_code_hash(
  url_ptr: usize,
  url_len: u32,
  output_ptr: usize
): i32;

/** The size of the code an address holds, 0 for none, negative for a malformed address. */
// @ts-ignore: decorator
@external("infrix", "host_env_code_size")
export declare function host_env_code_size(
  url_ptr: usize,
  url_len: u32
): i64;

/** The gas limit of this execution. */
// @ts-ignore: decorator
@external("infrix", "host_env_gas_limit")
export declare function host_env_gas_limit(): u64;

/** Gas consumed so far. */
// @ts-ignore: decorator
@external("infrix", "host_env_gas_used")
export declare function host_env_gas_used(): u64;

/** Returns 1 only inside a complete governed intent and plan step. */
// @ts-ignore: decorator
@external("infrix", "host_env_is_governed")
export declare function host_env_is_governed(): i32;

/** Returns 1 when this frame may not write. */
// @ts-ignore: decorator
@external("infrix", "host_env_is_read_only")
export declare function host_env_is_read_only(): i32;

/** Read the transaction record as JSON. Returns its length. */
// @ts-ignore: decorator
@external("infrix", "host_env_tx_info")
export declare function host_env_tx_info(
  output_ptr: usize
): i32;

/** Read the Accumulate network the node anchors to. Returns its length, or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_env_chain_id")
export declare function host_env_chain_id(
  output_ptr: usize,
  output_cap: u32
): i32;

/** Read the hash of the block before this one. Returns 32, or 0 in the first block. */
// @ts-ignore: decorator
@external("infrix", "host_env_prev_block_hash")
export declare function host_env_prev_block_hash(
  output_ptr: usize
): i32;

/** Read 32 bytes that are the call's own. Returns 32. */
// @ts-ignore: decorator
@external("infrix", "host_env_random_seed")
export declare function host_env_random_seed(
  output_ptr: usize
): i32;

/** Queue adding a key to a key page by its 32-byte hash. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_key_page_add_key")
export declare function host_key_page_add_key(
  page_ptr: usize,
  page_len: u32,
  key_hash_ptr: usize,
  delegate_ptr: usize,
  delegate_len: u32
): i32;

/** Queue removing a key from a key page. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_key_page_remove_key")
export declare function host_key_page_remove_key(
  page_ptr: usize,
  page_len: u32,
  key_hash_ptr: usize
): i32;

/** Queue setting (or clearing, with length 0) the delegate of a key's entry. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_key_page_set_delegate")
export declare function host_key_page_set_delegate(
  page_ptr: usize,
  page_len: u32,
  key_hash_ptr: usize,
  delegate_ptr: usize,
  delegate_len: u32
): i32;

/** Queue setting a key page's thresholds; 0 leaves one as it is. Returns 0 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_key_page_set_thresholds")
export declare function host_key_page_set_thresholds(
  page_ptr: usize,
  page_len: u32,
  accept: u64,
  reject: u64,
  response: u64
): i32;

/** Read a data account's entries as JSON. Returns the length or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_l0_get_data_range")
export declare function host_l0_get_data_range(
  url_ptr: usize,
  url_len: u32,
  start: u64,
  count: u64,
  output_ptr: usize,
  output_cap: u32
): i32;

/** Query governed objects of a type by a JSON filter. Returns the length or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_object_query")
export declare function host_object_query(
  type_ptr: usize,
  type_len: u32,
  filter_ptr: usize,
  filter_len: u32,
  output_ptr: usize
): i32;

/** The slot of a mapping entry: keccak256(key, base). Returns 32 or a negative error. */
// @ts-ignore: decorator
@external("infrix", "host_storage_slot")
export declare function host_storage_slot(
  base_ptr: usize,
  key_ptr: usize,
  key_len: u32,
  output_ptr: usize
): i32;

/** The slot of an array element: keccak256(base) + index. Returns 32. */
// @ts-ignore: decorator
@external("infrix", "host_storage_slot_array")
export declare function host_storage_slot_array(
  base_ptr: usize,
  index: u64,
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

/** Log a message at the info level */
// @ts-ignore: decorator
@external("infrix", "host_log")
export declare function host_log(msg_ptr: usize, msg_len: u32): void;

/** Log a message at level 1 (error), 2 (warn), 3 (info), 4 (debug) or 5 (trace). Returns 0, or a negative error code for any other level. */
// @ts-ignore: decorator
@external("infrix", "host_log_at")
export declare function host_log_at(level: u32, msg_ptr: usize, msg_len: u32): i32;

/** End the call as a revert does, naming a fault in the contract; the message is also logged at the error level */
// @ts-ignore: decorator
@external("infrix", "host_panic")
export declare function host_panic(msg_ptr: usize, msg_len: u32): void;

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

let aborting = false;

/**
 * What the compiler calls for a thrown error, a failed assert and a failed bounds or null check. Name it in asconfig.json, and the node tells the call's
 * sender, its caller and the contract's log what went wrong and where; without it they learn only that the contract stopped:
 *
 *   "options": { "use": ["abort=~lib/@infrix/sdk/assembly/host/contractAbort"] }
 */
export function contractAbort(message: string | null, fileName: string | null, line: u32, column: u32): void {
  if (!aborting) { // a fault while the message is built ends the call without one
    aborting = true;
    const said = String.UTF8.encode((message === null ? "aborted" : message) + " (" + (fileName === null ? "" : fileName) + ":" + line.toString() + ":" + column.toString() + ")");
    host_panic(changetype<usize>(said), said.byteLength);
  }
  unreachable();
}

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

// CREDENTIALS AND PROOFS.

/** The state of a credential ("active", "revoked", ...): its length, -1 when there is none. Needs credential:verify. */
// @ts-ignore: decorator
@external("infrix", "host_credential_status")
export declare function host_credential_status(
  id_ptr: usize,
  id_len: u32,
  output_ptr: usize
): i32;

/**
 * Whether a credential is of the required type and not revoked, as JSON: valid,
 * credentialId, credentialType, state, reason. Returns its length. Needs credential:verify.
 */
// @ts-ignore: decorator
@external("infrix", "host_verify_credential")
export declare function host_verify_credential(
  id_ptr: usize,
  id_len: u32,
  type_ptr: usize,
  type_len: u32,
  output_ptr: usize
): i32;

/** Verify the proof a JSON request describes; writes one byte, 1 when it verified. Needs crypto:verify. */
// @ts-ignore: decorator
@external("infrix", "host_zkp_verify")
export declare function host_zkp_verify(
  request_ptr: usize,
  request_len: u32,
  output_ptr: usize
): i32;

/**
 * Verify the BBS+ proof of a bbs-proof request and write what it discloses: the number
 * of messages kept back, then the place and the 32 bytes of each disclosed message
 * (numbers are little-endian u32). Its length, or a negative code: -28 when output_cap
 * is too small, with nothing spent. Needs crypto:verify.
 */
// @ts-ignore: decorator
@external("infrix", "host_zkp_disclosed_messages")
export declare function host_zkp_disclosed_messages(
  request_ptr: usize,
  request_len: u32,
  output_ptr: usize,
  output_cap: u32
): i32;

// SHAPES. A contract that declares shapes reads the active one, which the node selects.

/** The active shape's name: its length, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_current_shape")
export declare function env_current_shape(
  output_ptr: usize
): i32;

/** A u64 parameter of the active shape; negative when it has none of that name and type. */
// @ts-ignore: decorator
@external("infrix", "env_shape_param_u64")
export declare function env_shape_param_u64(
  name_ptr: usize,
  name_len: u32
): i64;

/** An i64 parameter of the active shape; the least i64 when it has none. */
// @ts-ignore: decorator
@external("infrix", "env_shape_param_i64")
export declare function env_shape_param_i64(
  name_ptr: usize,
  name_len: u32
): i64;

/** A bool parameter of the active shape: 1, 0 or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_param_bool")
export declare function env_shape_param_bool(
  name_ptr: usize,
  name_len: u32
): i32;

/** A string parameter of the active shape: its length, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_param_string")
export declare function env_shape_param_string(
  name_ptr: usize,
  name_len: u32,
  output_ptr: usize
): i32;

/** A bytes parameter of the active shape: its length, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_param_bytes")
export declare function env_shape_param_bytes(
  name_ptr: usize,
  name_len: u32,
  output_ptr: usize
): i32;

/** A u128 parameter of the active shape, 16 big-endian bytes, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_param_u128")
export declare function env_shape_param_u128(
  name_ptr: usize,
  name_len: u32,
  output_ptr: usize
): i32;

/** The block the active shape was activated at, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_active_since")
export declare function env_shape_active_since(): i64;

/** The blocks spent in the named shape, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_time_in")
export declare function env_shape_time_in(
  name_ptr: usize,
  name_len: u32
): i64;

/** The last count changes of shape as JSON: its length, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_history")
export declare function env_shape_history(
  count: i32,
  output_ptr: usize
): i32;

/** Every parameter of the active shape as JSON: its length, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_params")
export declare function env_shape_params(
  output_ptr: usize
): i32;

/** One parameter of any type as JSON, {"type","value"}: its length, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_shape_param_raw")
export declare function env_shape_param_raw(
  name_ptr: usize,
  name_len: u32,
  output_ptr: usize
): i32;

// MISSION METRICS. What the node measured of the calling contract, and of no other. A share
// is in parts per million; -11 (InvalidState) is a metric the node has not measured.

/** The calls measured, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_mission_calls_total")
export declare function env_mission_calls_total(): i64;

/** The share of calls that failed, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_mission_error_rate")
export declare function env_mission_error_rate(): i64;

/** The average gas of a call, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_mission_gas_avg")
export declare function env_mission_gas_avg(): i64;

/** The share of measured blocks that hold a call, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_mission_uptime")
export declare function env_mission_uptime(): i64;

/** How far recent behaviour is from the baseline, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_mission_anomaly_score")
export declare function env_mission_anomaly_score(): i64;

/** The compliance with the named objective, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "env_mission_slo_status")
export declare function env_mission_slo_status(
  name_ptr: usize,
  name_len: u32
): i64;

// HISTORY. What the node recorded of the past. A closed block only: -11 (InvalidState) is a
// block that has not closed. -5 is a contract the caller may not read, or none.

/** What a key held at the end of a block: its length, -1 for nothing, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_temporal_state_at_block")
export declare function host_temporal_state_at_block(
  contract_ptr: usize,
  contract_len: u32,
  key_ptr: usize,
  key_len: u32,
  block_height: u64,
  output_ptr: usize,
  output_cap: u32
): i32;

/** The last changes of one of the contract's own keys, packed: their number, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_temporal_my_state_history")
export declare function host_temporal_my_state_history(
  key_ptr: usize,
  key_len: u32,
  max_entries: u32,
  output_ptr: usize,
  output_cap: u32
): i32;

/** The calls of the contract in its last blocks, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_temporal_my_call_count")
export declare function host_temporal_my_call_count(last_n_blocks: u64): i64;

/** The average gas of those calls, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_temporal_my_gas_trend")
export declare function host_temporal_my_gas_trend(last_n_blocks: u64): i64;

/** How many different callers made them, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_temporal_my_unique_callers")
export declare function host_temporal_my_unique_callers(last_n_blocks: u64): i64;

/** The gas those calls used in all, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_temporal_my_gas_total")
export declare function host_temporal_my_gas_total(last_n_blocks: u64): i64;

/** The last of those calls that failed, packed: its length, -1 when none did, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_temporal_my_last_error")
export declare function host_temporal_my_last_error(last_n_blocks: u64, output_ptr: usize, output_cap: u32): i32;

// ============================================================================
// What a contract reads of its surroundings
// ============================================================================

/** A data feed, packed: its length, -1 for one the node does not hold, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_sentient_feed")
export declare function host_sentient_feed(name_ptr: usize, name_len: u32, output_ptr: usize, output_cap: u32): i32;

/** The value that left the contract in its last blocks, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_sentient_my_value_outflow")
export declare function host_sentient_my_value_outflow(last_n_blocks: u64): i64;

/** Whether a contract is quarantined: 1, 0, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_sentient_is_quarantined")
export declare function host_sentient_is_quarantined(contract_ptr: usize, contract_len: u32): i32;

// ============================================================================
// A contract's confidential state
// ============================================================================

/** Who may read a storage key: 0 anyone, 1 its owner, 2 the contract's authority, 3 the contract alone, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_shadow_level")
export declare function host_shadow_level(key_ptr: usize, key_len: u32): i32;

/** Data sealed under the contract's own key: its length, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_shadow_encrypt")
export declare function host_shadow_encrypt(data_ptr: usize, data_len: u32, output_ptr: usize, output_cap: u32): i32;

/** Data this contract sealed, opened: its length, -1 for anything it did not seal, or a negative code. */
// @ts-ignore: decorator
@external("infrix", "host_shadow_decrypt")
export declare function host_shadow_decrypt(data_ptr: usize, data_len: u32, output_ptr: usize, output_cap: u32): i32;
