// what console.log says about functions and classes: their kind, their name, what they extend, when code that knows nothing has them.
// the program runs itself to read what it printed. line breaks are not compared
const { execFileSync } = require('node:child_process');
const later = x => process.argv.length > 99 ? null : x;

function print() {
  class A {} class B extends A { static n = 1; static get g() { return 1; } } class C extends B {}
  const async = async () => 1, hidden = function* () {};
  const show = (...args) => { console.log(...args); console.log('|'); };
  Object.defineProperty(hidden, 'secret', { value: 1, enumerable: false }); hidden.none = later(undefined);
  show(A, B, C, async, hidden, class {}, class extends A {});
  console.log(Map, Math.max, class extends Array {}, class More extends Map {}); console.log('|');
  console.dir(C); console.log('|');
  console.table([ { f: async, g: A } ]); console.log('|');

  // names given by bundlers
  const named = (target, value) => Object.defineProperty(target, 'name', { value, configurable: true });
  class _A { constructor(x) { this.x = x; } } named(_A, 'A');
  class _D extends _A { static { named(this, 'D'); } }
  const _f = () => 1, _g = named(() => 2, 'g'); named(_f, 'f');
  console.log(_A, _D, _f, _g, new _A(1), new _D(2)); console.log('|');
  for (const v of later([ _A, _D, _f, _g, new _A(1), new _D(2) ])) { console.log(v); console.log('|'); }
  class Own { static name = 'own'; }
  console.log(Own); console.log('|');
}

if (process.argv.includes('print')) print();
else {
  const said = execFileSync(process.execPath, [ process.argv[1], 'print' ], { encoding: 'utf8' }).split('|\n').map(x => x.replace(/\s+/g, ' ').trim());
  said.pop();
  const want = [
    '[class A] [class B extends A] { n: 1 } [class C extends B] [AsyncFunction: async] [GeneratorFunction: hidden] { none: undefined } [class (anonymous)] [class (anonymous) extends A]',
    '[Function: Map] [Function: max] [class (anonymous) extends Array] [class More extends Map]',
    '[class C extends B]',
    '┌─────────┬────────────────────────┬───────────┐ │ (index) │ f │ g │ ├─────────┼────────────────────────┼───────────┤ │ 0 │ [AsyncFunction: async] │ [class A] │ └─────────┴────────────────────────┴───────────┘',
    '[class A] [class D extends A] [Function: f] [Function: g] A { x: 1 } D { x: 2 }',
    '[class A]',
    '[class D extends A]',
    '[Function: f]',
    '[Function: g]',
    'A { x: 1 }',
    'D { x: 2 }',
    "[class own] { name: 'own' }"
  ];
  let wrong = '';
  want.forEach((x, k) => { if (said[k] !== x) wrong += `\n${k}: ${said[k]}\n  instead of ${x}`; });
  if (wrong || said.length !== want.length) throw new Error(`${said.length} texts${wrong}`);
}
