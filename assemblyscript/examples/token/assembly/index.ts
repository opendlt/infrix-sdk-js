import {
  ABI, ACU20, Address, Contract, Crypto, Env, ErrorCode, Events, Storage, StorageMap,
  U256, Utils, abiAlloc, abiFree,
} from "@infrix/sdk";

const SUPPLY = U256.fromString("1000000000000000000000000");

const balances = new StorageMap("balances_");

class Token extends Contract {
  dispatch(selector: u32, data: Uint8Array): Uint8Array {
    switch (selector) {
      case 0: // the constructor
        return this.init();
      case ACU20.TOTAL_SUPPLY_SELECTOR:
        return ABI.encodeU256(this.totalSupply());
      case ACU20.BALANCE_OF_SELECTOR:
        return ABI.encodeU256(this.balanceOf(ABI.decodeAddress(data)));
      case ACU20.TRANSFER_SELECTOR: {
        const to = ABI.decodeAddress(data);
        // an address takes one byte more than its URL
        return this.transfer(to, ABI.decodeU256(data, 1 + to.length));
      }
      default:
        return this.refuse(ErrorCode.UNKNOWN_FUNCTION);
    }
  }

  /** Runs once, at deployment, and takes no arguments: the deployer holds the supply. */
  init(): Uint8Array {
    this.requireNotInitialized();
    this.markInitialized();
    Storage.setU256("supply", SUPPLY);
    balances.setU256(Env.caller().toBytes(), SUPPLY);
    return new Uint8Array(0);
  }

  totalSupply(): U256 {
    const supply = Storage.getU256("supply");
    return supply === null ? U256.zero() : supply;
  }

  balanceOf(owner: Address): U256 {
    const balance = balances.getU256(owner.toBytes());
    return balance === null ? U256.zero() : balance;
  }

  transfer(to: Address, amount: U256): Uint8Array {
    this.requireInitialized();
    if (to.isEmpty()) return this.refuse(ErrorCode.ZERO_ADDRESS);
    const from = Env.caller();
    if (this.balanceOf(from).lt(amount)) return this.refuse(ErrorCode.INSUFFICIENT_BALANCE);
    balances.setU256(from.toBytes(), this.balanceOf(from).sub(amount));
    balances.setU256(to.toBytes(), Utils.safeAdd(this.balanceOf(to), amount));
    Events.emitIndexed2(ACU20.TRANSFER_EVENT, Crypto.hashAddress(from), Crypto.hashAddress(to), ABI.encodeU256(amount));
    return ABI.encodeBool(true);
  }
}

const contract = new Token();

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
