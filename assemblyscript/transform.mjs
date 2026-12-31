// Compiler transform for Infrix contracts: writes the contract's schema and manifest into
// the module, where the node reads them. Add it to asconfig.json:
//
//   "options": { "transform": ["@infrix/sdk/transform"] }
//
// It reads contract.json from the folder the compiler runs in:
//
//   { "schema":   { "name": ..., "functions": [ { "name", "mutability", "params", "returns" } ] },
//     "manifest": { "required_capabilities": [ "storage:read", ... ] } }
//
// The schema gives each argument's type, so the node encodes a call the way the contract
// decodes it. The manifest declares every capability the contract uses: without one it
// runs with none it did not declare, and a host function it calls is refused.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Transform } from 'assemblyscript/transform';

const MUTABILITIES = ['init', 'mutable', 'view', 'payable'];

/** The two sections contract.json describes; throws on a contract the node could not call. */
export function contractSections(text) {
  const { schema, manifest } = JSON.parse(text);
  if (!schema?.name) throw new Error('contract.json: schema.name is required');
  if (!Array.isArray(schema.functions) || schema.functions.length === 0) throw new Error('contract.json: schema.functions is required');
  for (const f of schema.functions) {
    if (!f.name) throw new Error('contract.json: a function has no name');
    if (!MUTABILITIES.includes(f.mutability)) throw new Error(`contract.json: ${f.name}: mutability must be one of ${MUTABILITIES.join(', ')}`);
    if (f.mutability === 'init' && f.params?.length > 0) throw new Error(`contract.json: ${f.name}: a deployment passes the constructor no arguments`);
    for (const p of [...(f.params ?? []), ...(f.returns ?? [])]) if (!p.name || !p.type) throw new Error(`contract.json: ${f.name}: every parameter and return needs a name and a type`);
  }
  if (!Array.isArray(manifest?.required_capabilities)) throw new Error('contract.json: manifest.required_capabilities is required');
  return {
    'infrix:schema': JSON.stringify({ schema_version: 1, ...schema, functions: schema.functions.map((f) => ({ ...f, params: f.params ?? [], returns: f.returns ?? [] })) }),
    'infrix:manifest': JSON.stringify({ schema_version: 1, contract_name: schema.name, ...manifest }),
  };
}

/** The exports the node calls a contract through. */
const ENTRY_POINTS = ['__alloc', '__free', '__infrix_call'];
const START = 'infrix_start';

export default class InfrixContract extends Transform {
  afterInitialize(program) {
    program.options.exportStart = START;
  }

  afterCompile(module) {
    const path = resolve(this.baseDir, 'contract.json');
    const sections = contractSections(readFileSync(path, 'utf8'));
    for (const [name, json] of Object.entries(sections)) module.addCustomSection(name, new TextEncoder().encode(json));
    this.startOnFirstCall(module);
  }

  /**
   * The compiler puts a contract's top-level code ("const balances = new StorageMap(...)")
   * in a function that runs as the module is loaded, and the node refuses a module that
   * has one: nothing may run outside a call. Run it at the first call instead.
   */
  startOnFirstCall(module) {
    const { binaryen } = this;
    const exported = (name) => {
      const ref = module.getExport(name);
      return ref ? binaryen.getExportInfo(ref).value : null;
    };
    const missing = ENTRY_POINTS.filter((name) => !exported(name));
    if (missing.length > 0) throw new Error(`the contract does not export ${missing.join(', ')}: see examples/token in @infrix/sdk`);
    const start = exported(START);
    if (!start) return; // no top-level code
    module.removeExport(START);
    const started = '~infrix_started';
    module.addGlobal(started, binaryen.i32, true, module.i32.const(0));
    for (const name of ENTRY_POINTS) {
      const f = module.getFunction(exported(name));
      const { body, results } = binaryen.getFunctionInfo(f);
      const boot = module.if(
        module.i32.eqz(module.global.get(started, binaryen.i32)),
        module.block(null, [module.global.set(started, module.i32.const(1)), module.call(start, [], binaryen.none)])
      );
      binaryen.Function.setBody(f, module.block(null, [boot, body], results));
    }
  }
}
