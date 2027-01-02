// what console.log says about functions and classes: their kind, their name, what they extend and their properties.
// the program runs itself to read what it printed. line breaks are not compared
const { execFileSync } = require('node:child_process');
const later = x => process.argv.length > 99 ? null : x;

function print() {
  class A {} class B extends A { static n = 1; m() {} } class C extends B {} class N extends null {}
  const Named = class {}, async = async () => 1, plain = function () {};
  function* steps() {}
  const { m } = { async *m() {} };
  plain.extra = 'x';
  console.log(A, B, C, N, Named); console.log('|');
  console.log(async, steps, m, plain, () => 1, B.prototype.m); console.log('|');
  console.log(class {}, class extends A {}, async () => 1, function* () {}, async function* () {}); console.log('|');
  console.log({ a: async, b: B, c: [ steps, A, () => 1 ], d: { m } }); console.log('|');
  console.log([ A, C, async ]); console.log('|');
  for (const f of later([ A, B, C, Named, async, steps, m, plain ])) { console.log(f); console.log('|'); }

  // each function shows its own properties
  const make = k => { const f = () => k; f.extra = k; f.list = [ k, { k } ]; return f; };
  for (const k of later([ 1, 2 ])) { console.log(make(k)); console.log('|'); }
  console.log(later({ f: make(5) })); console.log('|');
  function Old() { this.a = 1; } Old.create = () => new Old(); Old.count = later(3);
  console.log(Old, new Old(), { Old }); console.log('|');
  class Q extends B { static q = [ 1, { a: 2 } ]; static { this.z = later('text'); } #p = 1; static #s = 2; static get() { return Q.#s; } }
  console.log(Q); console.log('|');

  // classes made by the same code extend different ones
  class P1 {} class P2 {}
  const mix = Base => class extends Base { m() {} }, M1 = mix(P1), M2 = mix(P2);
  console.log(M1, M2, mix(mix(P1))); console.log('|');
  for (const M of later([ M1, M2 ])) { console.log(M); console.log('|'); }

  // names given by bundlers
  const named = (target, value) => Object.defineProperty(target, 'name', { value, configurable: true });
  class _A { constructor(x) { this.x = x; } } named(_A, 'A');
  class _D extends _A { static { named(this, 'D'); } }
  const kinds = [], kind = k => { class K { constructor(x) { this.k = x; } } named(K, 'K' + k); return K; };
  for (let k = 0; k < later(3); k++) { const K = kind(k); kinds.push(new K(k)); }
  console.log(_A, _D, new _A(later(1)), new _D(later(2))); console.log('|');
  console.log(kinds); console.log('|');
}

if (process.argv.includes('print')) print();
else {
  const said = execFileSync(process.execPath, [ process.argv[1], 'print' ], { encoding: 'utf8' }).split('|\n').map(x => x.replace(/\s+/g, ' ').trim());
  said.pop();
  const want = [
    '[class A] [class B extends A] { n: 1 } [class C extends B] [class N] [class Named]',
    "[AsyncFunction: async] [GeneratorFunction: steps] [AsyncGeneratorFunction: m] [Function: plain] { extra: 'x' } [Function (anonymous)] [Function: m]",
    '[class (anonymous)] [class (anonymous) extends A] [AsyncFunction (anonymous)] [GeneratorFunction (anonymous)] [AsyncGeneratorFunction (anonymous)]',
    '{ a: [AsyncFunction: async], b: [class B extends A] { n: 1 }, c: [ [GeneratorFunction: steps], [class A], [Function (anonymous)] ], d: { m: [AsyncGeneratorFunction: m] } }',
    '[ [class A], [class C extends B], [AsyncFunction: async] ]',
    '[class A]',
    '[class B extends A] { n: 1 }',
    '[class C extends B]',
    '[class Named]',
    '[AsyncFunction: async]',
    '[GeneratorFunction: steps]',
    '[AsyncGeneratorFunction: m]',
    "[Function: plain] { extra: 'x' }",
    '[Function: f] { extra: 1, list: [ 1, { k: 1 } ] }',
    '[Function: f] { extra: 2, list: [ 2, { k: 2 } ] }',
    '{ f: [Function: f] { extra: 5, list: [ 5, [Object] ] } }',
    '[Function: Old] { create: [Function (anonymous)], count: 3 } Old { a: 1 } { Old: [Function: Old] { create: [Function (anonymous)], count: 3 } }',
    "[class Q extends B] { q: [ 1, { a: 2 } ], z: 'text' }",
    '[class (anonymous) extends P1] [class (anonymous) extends P2] [class (anonymous)]',
    '[class (anonymous) extends P1]',
    '[class (anonymous) extends P2]',
    '[class A] [class D extends A] A { x: 1 } D { x: 2 }',
    '[ K0 { k: 0 }, K1 { k: 1 }, K2 { k: 2 } ]'
  ];
  let wrong = '';
  want.forEach((x, k) => { if (said[k] !== x) wrong += `\n${k}: ${said[k]}\n  instead of ${x}`; });
  if (wrong || said.length !== want.length) throw new Error(`${said.length} texts${wrong}`);
}
