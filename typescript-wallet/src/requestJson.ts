/**
 * A REQUEST CARRIES THE NUMBERS ITS CALLER WROTE. A JavaScript number holds every whole number up to 2^53 - 1. Past it
 * the last digits are already others before anything is sent: 9007199254740993 in source is 9007199254740992. So a
 * whole number past 2^53 - 1 is taken as a bigint, and is sent, and signed, by its digits; as a number it is refused by
 * name. The node reads a whole number of 64 bits to its last digit; a wider one is stated as text.
 *
 * Everything else is written as JSON.stringify writes it. This file is the same in the client (typescript/src) and in
 * the wallet (typescript-wallet/src), which is its own package.
 */
export function requestJSON(value: unknown): string {
  return write(value, '', false) ?? 'null';
}

/** sortedJSON is requestJSON with every object's members in the order of their names' UTF-16 code units. */
export function sortedJSON(value: unknown): string {
  return write(value, '', true) ?? 'null';
}

function write(value: unknown, name: string, sorted: boolean): string | undefined {
  let v = value;
  const own = (v as { toJSON?: unknown } | null | undefined)?.toJSON;
  if (typeof own === 'function') v = own.call(v, name);
  if (v instanceof Number || v instanceof String || v instanceof Boolean) v = v.valueOf();
  if (typeof v === 'bigint') return wholeNumber(v);
  if (typeof v === 'number') return number(v);
  if (v === null || typeof v !== 'object') return JSON.stringify(v); // undefined for what JSON leaves out
  if (Array.isArray(v)) return '[' + v.map((e, i) => write(e, String(i), sorted) ?? 'null').join(',') + ']';
  const members = Object.entries(v as Record<string, unknown>);
  if (sorted) members.sort(([a], [b]) => (a < b ? -1 : 1));
  const written: string[] = [];
  for (const [k, member] of members) {
    const text = write(member, k, sorted);
    if (text !== undefined) written.push(JSON.stringify(k) + ':' + text);
  }
  return '{' + written.join(',') + '}';
}

function wholeNumber(v: bigint): string {
  if (BigInt.asUintN(64, v) !== v && BigInt.asIntN(64, v) !== v) {
    throw new Error(`the whole number ${v} is wider than 64 bits: state it as text`);
  }
  return v.toString();
}

function number(v: number): string {
  if (!Number.isFinite(v)) throw new Error(`a JSON number cannot be ${v}`);
  if (Number.isInteger(v) && !Number.isSafeInteger(v)) {
    throw new Error(`the number ${v} is past 2^53 - 1, where a JavaScript number may not be the one that was written: state it as a bigint`);
  }
  return JSON.stringify(v);
}
