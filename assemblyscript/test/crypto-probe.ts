// Test-only entry point (never published: package.json "files" lists assembly/ and
// build/release.* only). It drives the real Crypto wrappers with byte strings the JS
// test writes into linear memory, so what the compiled AssemblyScript passes to the
// host, and how it reads the answer, can be inspected.
import { Crypto } from "../assembly/sdk";
import { Address } from "../assembly/types";

const scratch = new ArrayBuffer(65536);

/** Address of the scratch buffer: the inputs, each a u32 length and its bytes. */
export function scratchPtr(): usize {
  return changetype<usize>(scratch);
}

function answer(b: Uint8Array | null): i32 {
  if (b === null) return -1;
  memory.copy(changetype<usize>(scratch), b.dataStart, b.length);
  return b.length;
}

/**
 * Run wrapper op over the count inputs, with n where it takes a number. Answers the
 * length of the bytes left at scratch[0], -1 for null, or 0/1 for a verdict.
 */
export function run(op: i32, count: i32, n: i64): i32 {
  const a: Uint8Array[] = [];
  let at = changetype<usize>(scratch);
  for (let i = 0; i < count; i++) {
    const b = new Uint8Array(load<i32>(at));
    memory.copy(b.dataStart, at + 4, b.length);
    at += 4 + b.length;
    a.push(b);
  }
  switch (op) {
    case 0: return answer(Crypto.sha512(a[0]));
    case 1: return answer(Crypto.sha3_512(a[0]));
    case 2: return answer(Crypto.blake2b512(a[0]));
    case 3: return answer(Crypto.sha256Multi(a).toBytes());
    case 4: return answer(Crypto.keccak256Multi(a).toBytes());
    case 5: return answer(Crypto.hmacSha256(a[0], a[1]));
    case 6: return answer(Crypto.hkdfSha256(a[0], a[1], a[2], <i32>n));
    case 7: return Crypto.ed25519VerifyHash(a[0], a[1], a[2]) ? 1 : 0;
    case 8: return answer(Crypto.secp256k1Recover(a[0], a[1], <u8>n));
    case 9: return Crypto.bls12381Verify(a[0], a[1], a[2]) ? 1 : 0;
    case 10: return Crypto.bls12381VerifyAggregate(a.slice(1, 1 + <i32>n), a.slice(1 + <i32>n), a[0]) ? 1 : 0;
    case 11: return Crypto.merkleVerify(a[0], a[1], <u64>n, a.slice(2)) ? 1 : 0;
    case 12: return answer(Crypto.plasmaVerify(a[0], a[1]));
    case 13: return answer(Crypto.contractAddress(Address.fromString(String.UTF8.decode(a[0].buffer)), a[1]));
    case 14: return answer(Crypto.sha3_256(a[0]).toBytes());
    case 15: return answer(Crypto.blake2b256(a[0]).toBytes());
    case 16: return answer(Crypto.ripemd160(a[0]));
  }
  return -2;
}
