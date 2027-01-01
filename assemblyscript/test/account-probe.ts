// Test-only entry point (never published). It drives the real Storage, Env, L0 and
// Governance wrappers over the host's frame, account, queued-write and query imports
// with byte strings the JS test writes into linear memory (see crypto-probe.ts).
import { Calls, Crypto, Env, Events, L0, Mission, Sentient, Shadow, Shapes, Storage, Temporal } from "../assembly/sdk";
import { Governance } from "../assembly/governance";
import { Address, Hash, U256 } from "../assembly/types";

const scratch = new ArrayBuffer(70000);

/** Address of the scratch buffer: the inputs, each a u32 length and its bytes. */
export function scratchPtr(): usize {
  return changetype<usize>(scratch);
}

function bytes(b: Uint8Array | null): i64 {
  if (b === null) return -1;
  memory.copy(changetype<usize>(scratch), b.dataStart, b.length);
  return b.length;
}

function text(s: string | null): i64 {
  return s === null ? -1 : bytes(Uint8Array.wrap(String.UTF8.encode(s)));
}

/** Run wrapper op over the count inputs and numbers x, y, z. Bytes and text are left at scratch[0] and their length answered; null is -1. */
export function run(op: i32, count: i32, x: i64, y: i64, z: i64): i64 {
  const a: Uint8Array[] = [];
  let at = changetype<usize>(scratch);
  for (let i = 0; i < count; i++) {
    const b = new Uint8Array(load<i32>(at));
    memory.copy(b.dataStart, at + 4, b.length);
    at += 4 + b.length;
    a.push(b);
  }
  const s: string[] = [];
  const u: Address[] = [];
  for (let i = 0; i < count; i++) {
    s.push(String.UTF8.decode(a[i].buffer));
    u.push(Address.fromString(s[i]));
  }
  switch (op) {
    case 0: return bytes(Storage.mappingSlot(a[0], a[1]));
    case 1: return bytes(Storage.arraySlot(a[0], x));
    case 2: return Env.gasLimit();
    case 3: return Env.gasUsed();
    case 4: return Env.callDepth();
    case 5: return Env.isReadOnly() ? 1 : 0;
    case 6: return Env.isGoverned() ? 1 : 0;
    case 7: return text(Env.txInfoJson());
    case 8: return text(Env.callInfoJson());
    case 9: {
      const h = Env.codeHash(u[0]);
      return h === null ? -1 : bytes(h.toBytes());
    }
    case 10: return Env.codeSize(u[0]);
    case 11: return text(L0.accountRecordJson(u[0]));
    case 12: return text(L0.keyPageSignersJson(u[0]));
    case 13: return text(L0.dataRangeJson(u[0], x, y));
    case 14: return L0.contractIsAuthority(u[0]) ? 1 : 0;
    case 15: return L0.queueDataAccount(u[0], u.slice(1));
    case 16: return L0.queueTokenAccount(u[0], u[1], u.slice(2));
    case 17: return L0.queueData(u[0], a.slice(2), s[1], x != 0);
    case 18: return L0.queueDataTo(u[0], u[1], a.slice(2));
    case 19: {
      const lite = L0.queueLiteDataAccount(a);
      return lite === null ? -1 : text(lite.toString());
    }
    case 20: return L0.queueAddAuthority(u[0], u[1]);
    case 21: return L0.queueRemoveAuthority(u[0], u[1]);
    case 22: return L0.queueAddKey(u[0], Hash.fromBytes(a[1]), u[2]);
    case 23: return L0.queueRemoveKey(u[0], Hash.fromBytes(a[1]));
    case 24: return L0.queueSetKeyDelegate(u[0], Hash.fromBytes(a[1]), u[2]);
    case 25: return L0.queuePageThresholds(u[0], x, y, z);
    case 26: return bytes(Governance.queryObjects(s[0], s[1]));
    case 27: return bytes(Governance.capabilityGrants(s[0]));
    case 28: return Governance.approvalsSatisfied() ? 1 : 0;
    case 29: return L0.checkAuthority(u[0], u[1]) ? 1 : 0;
    case 30: {
      const acc = L0.getAccount(u[0]);
      return acc === null ? -1 : text(`${acc.accountType} ${acc.creditBalance} ${acc.dataEntryCount} ${acc.balance.toBeBytes()[31]}`);
    }
    case 31: return bytes(L0.getData(u[0], Hash.fromBytes(a[1])));
    case 32: {
      const auth = L0.getAuthority(u[0]);
      return auth === null ? -1 : text(`${auth.keyBook.toString()} ${auth.threshold} ${auth.signers}`);
    }
    case 33: return L0.createAccount(u[0], <u8>x);
    case 34: return L0.burnCredits(u[0], x);
    case 35: return bytes(Calls.delegateCall(u[0], a[1]));
    case 36: return text(Governance.credentialStatus(s[0]));
    case 37: return text(Governance.verifyCredentialJson(s[0], s[1]));
    case 39: return text(Shapes.current());
    case 40: return Shapes.paramU64(s[0]);
    case 41: return Shapes.paramI64(s[0]);
    case 42: return Shapes.paramBool(s[0]) ? 1 : 0;
    case 43: return text(Shapes.paramString(s[0]));
    case 44: return bytes(Shapes.paramBytes(s[0]));
    case 45: return bytes(Shapes.paramU128(s[0]).toBeBytes());
    case 46: return Shapes.activeSince();
    case 47: return Shapes.timeIn(s[0]);
    case 48: return text(Shapes.historyJson(<i32>x));
    case 38: return Crypto.zkpVerify(s[0]) ? 1 : 0;
    case 49: return text(L0.mint(u[0], u[1], U256.fromBeBytes(a[2])));
    case 50: return text(L0.burn(u[0], U256.fromBeBytes(a[1])));
    case 51: return text(L0.addCredits(u[0], u[1], x));
    case 52: return L0.getCredits(u[0]);
    case 53: {
      const d = L0.getDelegates(u[0]);
      if (d === null) return -1;
      const names: string[] = [];
      for (let i = 0; i < d.length; i++) names.push(d[i].toString());
      return text(names.join(" "));
    }
    case 54: return L0.appendData(u[0], a[1]);
    case 55: return Mission.callsTotal();
    case 56: return Mission.errorRate();
    case 57: return Mission.gasAvg();
    case 58: return Mission.uptime();
    case 59: return Mission.anomalyScore();
    case 60: return Mission.sloStatus(s[0]);
    case 61: return bytes(Temporal.stateAtBlock(u[0], a[1], x));
    case 62: {
      let out = "";
      const changes = Temporal.myStateHistory(a[0], <u32>x);
      for (let i = 0; i < changes.length; i++) {
        const o = changes[i].oldValue;
        const n = changes[i].newValue;
        out += changes[i].block.toString() + ":" + (o === null ? "none" : "'" + String.UTF8.decode(o.buffer) + "'") + ">" +
          (n === null ? "none" : "'" + String.UTF8.decode(n.buffer) + "'") + ";";
      }
      return text(out);
    }
    case 63: return Temporal.myCallCount(x);
    case 64: return Temporal.myGasTrend(x);
    case 65: return Temporal.myUniqueCallers(x);
    case 66: return text(Temporal.scheduleAt(x, s[0], y == 0 ? [] : [<u64>y, u64.MAX_VALUE]));
    case 67: return text(Temporal.scheduleRecurring(x, s[0], [], <u32>y));
    case 68: return text(Temporal.cancelSchedule(s[0]));
    case 69: return text(Events.subscribe(s[0], s[1], s[2]));
    case 70: return text(Events.unsubscribe(s[0]));
    case 71: return Temporal.myGasTotal(x);
    case 72: {
      const e = Temporal.myLastError(x);
      return text(e === null ? null : e.block.toString() + " " + e.message);
    }
    case 73: {
      const f = Sentient.feed(s[0]);
      return text(f === null ? null : [f.value.toString(), f.confidence.toString(), f.updatedAt.toString(), f.unit, f.source].join(" "));
    }
    case 74: return Sentient.myValueOutflow(x);
    case 75: return Sentient.isQuarantined(u[0]) ? 1 : 0;
    case 76: return Shadow.level(s[0]);
    case 77: return bytes(Shadow.encrypt(a[0]));
    case 78: return bytes(Shadow.decrypt(a[0]));
    case 79: {
      const v = Shadow.read(s[0]);
      return text(v === null ? null : [String.UTF8.decode(v.data.buffer), (<i32>v.level).toString(), v.decrypted.toString()].join(" "));
    }
    case 80: { Shadow.set(s[0], a[1]); return bytes(Shadow.get(s[0])); }
    case 81: { const h = Env.blockHash(x); return bytes(h === null ? null : h.toBytes()); }
    case 82: { const h = Env.prevBlockHash(); return bytes(h === null ? null : h.toBytes()); }
    case 83: return bytes(Env.randomSeed());
    case 84: return <i64>Env.blockGasLimit();
    case 85: return text(Env.blockProposer().toString());
    case 86: return text(Env.chainId());
    case 87: return text(Env.blockInfoJson());
    case 88: { Env.logAt(<u32>x, s[0]); return 0; }
    case 89: { Env.panic(s[0]); return 0; }
    case 90: { if (x == 0) throw new Error(s[0]); return a[<i32>x].length; }
    case 91: return bytes(Env.txData());
    case 92: return bytes(Calls.returnData());
    case 93: return Env.txNonce();
    case 94: return Env.gasPrice();
    case 95: return Env.blockTimeNanos();
    case 96: { Env.log(s[0]); return 0; }
    case 97: return text(Shapes.paramJson(s[0]));
    case 98: return text(Shapes.paramsJson());
    case 99: return text(Shapes.paramU64Array(s[0]).join(" "));
    case 100: {
      const d = Crypto.disclosedMessages(s[0]);
      if (d === null) return -1;
      const said: string[] = [d.hidden.toString(), d.message(0) === null ? "kept" : "shown"];
      for (let i = 0; i < d.indices.length; i++) said.push(d.indices[i].toString() + "=" + d.message(d.indices[i])![31].toString());
      return text(said.join(" "));
    }
  }
  return -2;
}
