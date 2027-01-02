// The examples of infrix-core's docs/as-api.md. Each region is one example of the page, which is rendered from this file: what the page
// shows is what the compiler accepted. `npm test` compiles it.

import {
  ABI, ACU20, AccountType, Address, Calls, Contract, Crypto, Disclosure, Env, ErrorCode, Events, Governance, Hash, L0,
  LogLevel, ReentrancyGuard, Shapes, Storage, StorageMap, Topic, U256, Utils, abiAlloc, abiFree,
} from "../assembly/index";

export function u256(bytes: Uint8Array): bool {
  // #region u256
  const a = U256.fromU64(1000);
  const b = U256.fromString("1000000000000000000");
  const c = U256.fromBeBytes(bytes); // 32 bytes, big-endian

  const sum = a.add(b); // wraps at 2^256: Utils.safeAdd fails the call instead
  const quotient = b.div(a);
  const enough = b.gte(a);

  const text: string = sum.toString(); // decimal
  const low: u64 = quotient.toU64();
  // #endregion
  return enough && text.length > 0 && low > 0 && !c.isZero();
}

export function hash(data: Uint8Array): bool {
  // #region hash
  const digest: Hash = Crypto.sha256(data);
  const hex: string = digest.toHex();
  const same: bool = digest.eq(Hash.fromBytes(digest.toBytes()));
  // #endregion
  return same && hex.length == 64;
}

export function address(): bool {
  // #region address
  const token = Address.fromString("acc://alice.acme/tokens");
  const identity: string = token.getAdi();
  const isIdentity: bool = token.isAdi();
  const missing: bool = Address.empty().isEmpty();
  // #endregion
  return missing && !isIdentity && identity.length > 0;
}

export function topic(digest: Hash): bool {
  // #region topic
  const signature = Topic.fromU32(ACU20.TRANSFER_EVENT);
  const indexed = Topic.fromHash(digest);
  // #endregion
  return !signature.isEmpty() && !indexed.isEmpty();
}

export function storage(owner: Address): u32 {
  // #region storage
  Storage.setU256("supply", U256.fromU64(1000));
  Storage.setAddress("owner", owner);
  Storage.setBool("open", true);

  const supply: U256 | null = Storage.getU256("supply"); // null when never set
  const open: bool = Storage.getBool("open");

  const known: bool = Storage.hasString("supply");
  const size: i32 = Storage.size("supply"); // -1 when there is no value
  Storage.removeString("supply");
  // #endregion
  return supply !== null && open && known ? size : 0;
}

// #region storage-map
const balances = new StorageMap("balances_");

function balanceOf(owner: Address): U256 {
  const balance = balances.getU256(owner.toBytes());
  return balance === null ? U256.zero() : balance;
}
// #endregion

export function env(): bool {
  // #region env
  const caller: Address = Env.caller(); // who called this contract: an identity, or another contract
  const origin: Address = Env.origin(); // who started the whole chain of calls
  const self: Address = Env.selfAddress();

  const height: u64 = Env.blockHeight();
  const last: Hash | null = Env.blockHash(height - 1); // one of the 256 blocks before this one, or null
  const left: u64 = Env.gasRemaining();

  Env.require(!caller.isEmpty(), ErrorCode.UNAUTHORIZED); // fails the call with that code
  Env.assert(left > 1000, "too little gas left"); // fails the call with that message
  Env.logAt(LogLevel.WARN, "running low"); // read in the contract's log, also when the call fails
  // #endregion
  return last !== null && !origin.eq(self);
}

export function l0(tokens: Address, data: Address, page: Address, to: Address): u32 {
  // #region l0
  const balance: U256 = L0.getBalance(tokens);
  const account = L0.getAccount(data);
  if (account !== null && account.accountType == AccountType.DATA_ACCOUNT) {
    const entries: u64 = account.dataEntryCount;
    Env.log(entries.toString());
  }
  const signers: string | null = L0.keyPageSignersJson(page);

  // carried out as the contract's own child intents, after this call has succeeded
  const queued: u32 = L0.queueData(data, [Uint8Array.wrap(String.UTF8.encode("entry"))]);
  const intent: string | null = L0.mint(tokens, to, U256.fromU64(5)); // the child intent's id
  // #endregion
  return signers === null || intent === null || balance.isZero() ? ErrorCode.INVALID_STATE : queued;
}

export function shapes(): u64 {
  // #region shapes
  const ratio: u64 = Shapes.paramU64("ltv_ratio");
  const shape: string = Shapes.current();
  // #endregion
  return shape.length > 0 ? ratio : 0;
}

export function governance(params: Uint8Array, credentialId: string): bool {
  // #region governance
  const intentId: string | null = Governance.submitIntent("CONTRACT_CALL", params);
  const verdict: string | null = Governance.verifyCredentialJson(credentialId, "kyc");
  const approved: bool = Governance.requireApproval("treasurer", 2);
  // #endregion
  return approved && intentId !== null && verdict !== null;
}

// #region events
function emitTransfer(from: Address, to: Address, amount: U256): void {
  Events.emitIndexed2(
    ACU20.TRANSFER_EVENT,
    Crypto.hashAddress(from),
    Crypto.hashAddress(to),
    ABI.encodeU256(amount)
  );
}

function emitNamed(name: string, data: Uint8Array): void {
  const topic = Topic.fromHash(Crypto.sha256(Uint8Array.wrap(String.UTF8.encode(name))));
  Events.emit([topic], data); // at most four topics
}
// #endregion

export function events(from: Address, to: Address, data: Uint8Array): void {
  emitTransfer(from, to, balanceOf(from));
  emitNamed("paid", data);
}

export function crypto(data: Uint8Array, signature: Uint8Array, publicKey: Uint8Array, digest: Uint8Array): bool {
  // #region crypto
  const hash: Hash = Crypto.keccak256(data);
  const joined: Hash = Crypto.sha256Multi([data, signature]); // the parts one after another
  const mac: Uint8Array = Crypto.hmacSha256(publicKey, data);

  const valid: bool = Crypto.ed25519Verify(data, signature, publicKey);
  // the 65-byte key that signed a 32-byte digest; null when no key did
  const signer: Uint8Array | null = Crypto.secp256k1Recover(digest, signature, 0);
  // #endregion
  return valid && signer !== null && mac.length == 32 && !hash.eq(joined);
}

export function disclosure(requestJson: string): u32 {
  // #region disclosure
  // the holder proves an issuer signed a document, and shows only the messages it chooses
  const shown: Disclosure | null = Crypto.disclosedMessages(requestJson);
  if (shown === null) return 0;
  const country: Uint8Array | null = shown.message(2); // null when the holder kept it back
  const keptBack: u32 = shown.hidden;
  // #endregion
  return country === null ? 0 : keptBack;
}

export function calls(token: Address, owner: Address): bool {
  // #region calls
  const input = Calls.buildCall(Utils.functionSelector("balance_of"), ABI.encodeAddress(owner));
  const answer: Uint8Array | null = Calls.call(token, input); // null when the other contract refused
  const balance = answer === null ? U256.zero() : ABI.decodeU256(answer);
  // #endregion
  return !balance.isZero();
}

export function abi(to: Address, amount: U256): bool {
  // #region abi
  const args = ABI.encodePacked([ABI.encodeAddress(to), ABI.encodeU256(amount)]);

  const recipient = ABI.decodeAddress(args);
  const value = ABI.decodeU256(args, 1 + recipient.length); // an address takes one byte more than its URL
  // #endregion
  return value.eq(amount);
}

export function math(a: U256, b: U256): bool {
  // #region math
  const sum: U256 = Utils.safeAdd(a, b); // fails the call on overflow
  const rest: U256 | null = Utils.checkedSub(a, b); // null when b is larger
  // #endregion
  return rest !== null && sum.gt(a);
}

// #region reentrancy
const guard = new ReentrancyGuard();

function payOut(to: Address, input: Uint8Array): bool {
  guard.enter(); // fails the call when it is already inside
  const paid = Calls.call(to, input) !== null;
  guard.exit();
  return paid;
}
// #endregion

export function reentrancy(to: Address, input: Uint8Array): bool {
  return payOut(to, input);
}

export function objects(fields: Uint8Array): bool {
  // #region objects
  const create: string | null = Governance.createObject("credential", fields); // the child intent's id, not the object's
  const state: string = create === null ? "" : Governance.getIntentStatus(create);

  const credential: Uint8Array | null = Governance.getObject("credential", "cred-001"); // JSON
  const revoke: string | null = Governance.transitionObject("credential", "cred-001", "revoked");
  // #endregion
  return state.length > 0 && credential !== null && revoke !== null;
}

export function checks(): bool {
  // #region checks
  if (!Governance.callerHasCapability("token:transfer")) return false;
  if (!Governance.hasRole("acc://alice.acme", "admin")) return false;

  const grant: string | null = Governance.grantCapability(
    "acc://bob.acme",
    "token:transfer,object:create",
    "acc://dex.acme/exchange", // the contract the grant is for
    "*", // any workflow stage
    "operational"
  );
  // #endregion
  return grant !== null;
}

export function answers(intentId: string): bool {
  // #region answers
  const approved: bool = Governance.requireApproval("treasurer", 2);
  const decision: Uint8Array | null = Governance.evaluatePolicy("token_transfer"); // JSON, for this contract's own scope
  const evidence: Uint8Array | null = Governance.getEvidence(intentId); // JSON
  // #endregion
  return approved && decision !== null && evidence !== null;
}

// #region contract
class Counter extends Contract {
  dispatch(selector: u32, data: Uint8Array): Uint8Array {
    if (selector == 0) { // the constructor
      this.requireNotInitialized();
      this.markInitialized();
      return new Uint8Array(0);
    }
    if (selector == Utils.functionSelector("add")) {
      this.onlyOwner();
      const count = Utils.safeAdd(this.count(), ABI.decodeU256(data));
      Storage.setU256("count", count);
      return ABI.encodeU256(count);
    }
    if (selector == Utils.functionSelector("count")) return ABI.encodeU256(this.count());
    return this.refuse(ErrorCode.UNKNOWN_FUNCTION);
  }

  count(): U256 {
    const count = Storage.getU256("count");
    return count === null ? U256.zero() : count;
  }
}

const contract = new Counter();

// The exports the node calls a contract through.
export function __alloc(size: i32): i32 {
  return abiAlloc(size);
}

export function __free(ptr: i32): void {
  abiFree(ptr);
}

export function __infrix_call(inPtr: i32, inLen: i32, outPtr: i32): i32 {
  return contract.serve(inPtr, inLen, outPtr);
}
// #endregion
