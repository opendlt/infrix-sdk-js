// Copyright 2026 The Infrix Authors
// Use of this source code is governed by an MIT-style license.

// THE CALLER'S SIDE OF A PRIVATE CONTRACT CALL (infrix-core 2c-28fe, KNOWN-LIMITS L3509). The node publishes an X25519 call key per contract and
// vault epoch (the shadow.callKey read, GET /v4/shadow/call-key). sealCall seals a call's pre-encoded arguments to it under a fresh ephemeral X25519
// key: the AES-256-GCM key is HKDF-SHA256 over the agreed secret (salt SHA-256(contractUrl + "#call-epoch=" + epoch), info "infrix:shadow:v1"),
// and the additional data binds the contract URL, the function, the epoch and a fresh call nonce, so the node opens the envelope only for that call,
// only once, and only at that epoch. Submit the envelope as a CONTRACT_CALL's customParams.sealedArgs; the node opens it inside its governed call path
// only, and the call's record, audit entries, outcome and proofs carry the envelope, never the arguments. The call's return comes back sealed to the
// same agreed key: openReturn opens it.

import { x25519 } from '@noble/curves/ed25519';
import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils';

/** The node's call key, as shadow.callKey answers it. */
export interface CallKey {
  contractUrl: string;
  epoch: number;
  curve: string;
  /** The X25519 public key, hex. */
  publicKey: string;
}

/** A sealed call's envelope (a CONTRACT_CALL's sealedArgs): byte fields are base64, as the node reads them. */
export interface CallEnvelope {
  contractUrl: string;
  function: string;
  encrypted: true;
  arguments: string;
  nonce: string;
  epoch: number;
  callNonce: string;
  ephemeralKey: string;
}

/** A sealed return (the call's return data, as the node answers it). */
export interface ReturnEnvelope {
  contractUrl: string;
  function: string;
  encrypted: boolean;
  returnData: string;
  nonce: string;
  epoch: number;
  callNonce: string;
}

/** What sealCall answers: the envelope to submit, and the agreed key the sealed return opens under (keep it private). */
export interface SealedCall {
  envelope: CallEnvelope;
  key: Uint8Array;
}

function b64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}

function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function epochHex(epoch: number): string {
  if (!Number.isSafeInteger(epoch) || epoch < 0) throw new Error(`sealed call: epoch must be a non-negative integer, got ${epoch}`);
  return BigInt(epoch).toString(16).padStart(16, '0');
}

/** The additional data of a sealed call ("call") or of its sealed return ("return"). */
function aad(domain: 'call' | 'return', contractUrl: string, fn: string, epoch: number, callNonce: string): Uint8Array {
  return utf8ToBytes([`infrix:shadow:${domain}:v1`, contractUrl, fn, epochHex(epoch), callNonce].join('\u0000'));
}

/** callContractKey is the AES-256 key a call to contractUrl at epoch is sealed under: HKDF over the agreed secret bound to the contract and epoch. */
export function callContractKey(shared: Uint8Array, contractUrl: string, epoch: number): Uint8Array {
  const salt = sha256(utf8ToBytes(`${contractUrl}#call-epoch=${epoch}`));
  return hkdf(sha256, shared, salt, utf8ToBytes('infrix:shadow:v1'), 32);
}

function subtle(): SubtleCrypto {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (!c || !c.subtle) throw new Error('sealed call: WebCrypto (globalThis.crypto.subtle) is required for AES-GCM');
  return c.subtle;
}

async function gcm(op: 'encrypt' | 'decrypt', key: Uint8Array, nonce: Uint8Array, data: Uint8Array, ad: Uint8Array): Promise<Uint8Array> {
  // copies over plain ArrayBuffers: WebCrypto takes no view over a SharedArrayBuffer
  const own = (b: Uint8Array): Uint8Array<ArrayBuffer> => Uint8Array.from(b);
  const k = await subtle().importKey('raw', own(key), { name: 'AES-GCM' }, false, [op]);
  const params = { name: 'AES-GCM', iv: own(nonce), additionalData: own(ad), tagLength: 128 };
  const out = op === 'encrypt' ? await subtle().encrypt(params, k, own(data)) : await subtle().decrypt(params, k, own(data));
  return new Uint8Array(out);
}

/**
 * sealCall seals `args` (the call's pre-encoded argument bytes) for `contractUrl`.`fn` to the node's call key, under a fresh ephemeral key and a
 * fresh call nonce. Read the call key with shadow.callKey first; after the contract's authority rotates (shadow.rotate) read it again: an envelope
 * sealed under the old epoch is refused by name.
 */
export async function sealCall(callKey: CallKey, fn: string, args: Uint8Array): Promise<SealedCall> {
  if (callKey.curve !== 'X25519') throw new Error(`sealed call: the node's call key is on ${callKey.curve}, not X25519`);
  if (!callKey.contractUrl || !fn) throw new Error('sealed call: the contract and the function are required');
  const nodePub = hexToBytes(callKey.publicKey.replace(/^0x/, ''));
  const eph = x25519.utils.randomPrivateKey();
  const shared = x25519.getSharedSecret(eph, nodePub);
  const key = callContractKey(shared, callKey.contractUrl, callKey.epoch);
  const callNonce = bytesToHex(randomBytes(16));
  const nonce = randomBytes(12);
  const sealed = await gcm('encrypt', key, nonce, args, aad('call', callKey.contractUrl, fn, callKey.epoch, callNonce));
  return {
    envelope: {
      contractUrl: callKey.contractUrl,
      function: fn,
      encrypted: true,
      arguments: b64(sealed),
      nonce: b64(nonce),
      epoch: callKey.epoch,
      callNonce,
      ephemeralKey: b64(x25519.getPublicKey(eph)),
    },
    key,
  };
}

/** openReturn opens a sealed call's return with the key sealCall answered. An unsealed return is refused: there is no plaintext fallback. */
export async function openReturn(key: Uint8Array, ret: ReturnEnvelope | string | Uint8Array): Promise<Uint8Array> {
  const env: ReturnEnvelope =
    typeof ret === 'string' ? JSON.parse(ret) : ret instanceof Uint8Array ? JSON.parse(new TextDecoder().decode(ret)) : ret;
  if (!env.encrypted) throw new Error('sealed call: the return is not sealed');
  return gcm('decrypt', key, unb64(env.nonce), unb64(env.returnData), aad('return', env.contractUrl, env.function, env.epoch, env.callNonce));
}

/** openSealedCall is the node's side, for tests and verifiers holding the node's call key: it opens an envelope under the X25519 private key. */
export async function openSealedCall(nodePrivateKey: Uint8Array, env: CallEnvelope): Promise<{ args: Uint8Array; key: Uint8Array }> {
  const shared = x25519.getSharedSecret(nodePrivateKey, unb64(env.ephemeralKey));
  const key = callContractKey(shared, env.contractUrl, env.epoch);
  const args = await gcm('decrypt', key, unb64(env.nonce), unb64(env.arguments), aad('call', env.contractUrl, env.function, env.epoch, env.callNonce));
  return { args, key };
}

/** sealReturn is the node's side of the return (for tests): it seals data to the call's agreed key, bound to the call. */
export async function sealReturn(key: Uint8Array, env: CallEnvelope, data: Uint8Array): Promise<ReturnEnvelope> {
  const nonce = randomBytes(12);
  const sealed = await gcm('encrypt', key, nonce, data, aad('return', env.contractUrl, env.function, env.epoch, env.callNonce));
  return {
    contractUrl: env.contractUrl,
    function: env.function,
    encrypted: true,
    returnData: b64(sealed),
    nonce: b64(nonce),
    epoch: env.epoch,
    callNonce: env.callNonce,
  };
}
