// Test-only entry point (never published). It drives the real U256, ABI, Storage,
// Env, Utils and Contract helpers with values the JS test writes (see account-probe.ts).
import { ACU20, ACU721, Contract } from "../assembly/index";
import { ABI, Env, Storage, StorageMap, Utils } from "../assembly/sdk";
import { Address, Hash, U256 } from "../assembly/types";

class Probe extends Contract {
  dispatch(selector: u32, data: Uint8Array): Uint8Array {
    return data;
  }
}

const scratch = new ArrayBuffer(70000);

export function scratchPtr(): usize {
  return changetype<usize>(scratch);
}

function bytes(b: Uint8Array | null): i32 {
  if (b === null) return -1;
  memory.copy(changetype<usize>(scratch), b.dataStart, b.length);
  return b.length;
}

function text(s: string | null): i32 {
  return s === null ? -1 : bytes(Uint8Array.wrap(String.UTF8.encode(s)));
}

function wide(v: U256 | null): i32 {
  return v === null ? -1 : bytes(v.toBeBytes());
}

/** Run op over the count inputs at scratch, each a u32 length and its bytes. */
export function run(op: i32, count: i32, x: i32): i32 {
  const a: Uint8Array[] = [];
  let at = changetype<usize>(scratch);
  for (let i = 0; i < count; i++) {
    const b = new Uint8Array(load<i32>(at));
    memory.copy(b.dataStart, at + 4, b.length);
    at += 4 + b.length;
    a.push(b);
  }
  const s: string[] = [];
  for (let i = 0; i < count; i++) s.push(String.UTF8.decode(a[i].buffer));
  const map = new StorageMap("m_");
  const contract = new Probe();
  if (op < 20) {
    const p = U256.fromBeBytes(a[0]);
    const q = count > 1 ? U256.fromBeBytes(a[1]) : U256.zero();
    switch (op) {
      case 0: return wide(p.mul(q));
      case 1: return wide(p.div(q));
      case 2: return wide(p.mod(q));
      case 3: return wide(p.mulU64(q.toU64()));
      case 4: return text(p.toString());
      case 5: return text(p.toHex());
      case 6: return wide(Utils.safeMul(p, q));
      case 7: return wide(Utils.safeDiv(p, q));
      case 8: return wide(Utils.checkedAdd(p, q));
      case 9: return wide(Utils.checkedSub(p, q));
      case 10: return text(Hash.fromBytes(a[0]).toHex());
    }
  }
  switch (op) {
    case 20: return wide(U256.fromString(s[0]));
    case 21: return <i32>Utils.functionSelector(s[0]);
    // encode what decodes, so one vector holds both directions
    case 30: return bytes(ABI.encodeU32(ABI.decodeU32(a[0], x)));
    case 31: return bytes(ABI.encodeU64(ABI.decodeU64(a[0], x)));
    case 32: return bytes(ABI.encodeU256(ABI.decodeU256(a[0], x)));
    case 33: return bytes(ABI.encodeBool(ABI.decodeBool(a[0], x)));
    case 34: return bytes(ABI.encodeAddress(ABI.decodeAddress(a[0], x)));
    case 35: return bytes(ABI.encodeBytes(ABI.decodeBytes(a[0], x)));
    case 36: return bytes(ABI.encodeString(ABI.decodeString(a[0], x)));
    case 37: return bytes(ABI.encodePacked(a));
    // the values themselves
    case 40: return bytes(ABI.encodeU32(<u32>U64.parseInt(s[0])));
    case 41: return bytes(ABI.encodeU64(U64.parseInt(s[0])));
    case 42: return bytes(ABI.encodeU256(U256.fromString(s[0])));
    case 43: return bytes(ABI.encodeBool(s[0] == "true"));
    case 44: return bytes(ABI.encodeAddress(Address.fromString(s[0])));
    case 45: return bytes(ABI.encodeBytes(a[0]));
    case 46: return bytes(ABI.encodeString(s[0]));
    case 50: Storage.setBytes(s[0], a[1]); return bytes(Storage.getBytes(s[0]));
    case 51: Storage.setBool(s[0], x != 0); return Storage.getBool(s[0]) ? 1 : 0;
    case 52: Storage.setAddress(s[0], Address.fromString(s[1])); return text(Storage.getAddress(s[0])!.toString());
    case 53: return Storage.size(s[0]);
    case 54: return Storage.getBool(s[0]) || Storage.getAddress(s[0]) !== null ? 1 : 0;
    case 55: map.setString(a[0], s[1]); return text(map.getString(a[0]));
    case 56: map.setAddress(a[0], Address.fromString(s[1])); return text(map.getAddress(a[0])!.toString());
    case 57: return map.getString(a[0]) === null && map.getAddress(a[0]) === null ? 1 : 0;
    case 60: return text(Env.origin().toString());
    case 61: return contract.isInitialized() ? 1 : 0;
    case 62: contract.markInitialized(); return 0;
    case 63: contract.requireInitialized(); return 0;
    case 64: contract.requireNotInitialized(); return 0;
    case 65: contract.onlyOwner(); return 0;
    case 70: return ACU20.TRANSFER_SELECTOR;
    case 71: return ACU721.OWNER_OF_SELECTOR;
  }
  return -2;
}
