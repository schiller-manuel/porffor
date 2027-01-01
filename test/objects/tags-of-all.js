// What Object.prototype.toString says of all the language has, in a program that names neither the symbol for it nor the
// prototypes these get it from. Once about values known while compiling, once about the same ones behind a proxy.
const hide = x => new Proxy({ x }, {}).x;
const toString = Object.prototype.toString;
class Mine {}
class MyMap extends Map {}
class MyList extends Array {}
class MyError extends RangeError {}
class MyPromise extends Promise {}
function* counts() { yield 1; }
async function* later() { yield 1; }

const known = [
  toString.call(undefined), toString.call(null), toString.call(true), toString.call(5), toString.call('a'), toString.call('\u4e00'), toString.call(Symbol('s')), toString.call(5n),
  toString.call({}), toString.call([]), toString.call(new Mine()), toString.call(new Date(0)), toString.call(/x/), toString.call(new Error('e')), toString.call(new MyError('e')),
  toString.call(() => {}), toString.call(Mine), toString.call(async () => {}), toString.call(counts), toString.call(later),
  toString.call(new Map()), toString.call(new Set()), toString.call(new WeakMap()), toString.call(new WeakSet()), toString.call(new MyMap()), toString.call(new MyList()),
  toString.call(Promise.resolve()), toString.call(MyPromise.resolve()), toString.call(new ArrayBuffer(1)), toString.call(new DataView(new ArrayBuffer(1))), toString.call(new Uint8Array(1))
].map(x => x.slice(8, -1)).join(' ');
const wantKnown = 'Undefined Null Boolean Number String String Symbol BigInt Object Array Object Date RegExp Error Error Function Function AsyncFunction GeneratorFunction AsyncGeneratorFunction '
  + 'Map Set WeakMap WeakSet Map Array Promise Promise ArrayBuffer DataView Uint8Array';
if (known !== wantKnown) throw new Error(`${known}\ninstead of\n${wantKnown}`);

const buffer = new ArrayBuffer(16);
const kinds = [
  [ 'Undefined', undefined ], [ 'Null', null ], [ 'Boolean', true ], [ 'Number', 5 ], [ 'Number', -0.5 ], [ 'String', 'a' ], [ 'String', '\u4e00' ], [ 'Symbol', Symbol('s') ], [ 'BigInt', 5n ],
  [ 'Boolean', Object(true) ], [ 'Number', Object(5) ], [ 'String', Object('a') ], [ 'Symbol', Object(Symbol('s')) ], [ 'BigInt', Object(5n) ],
  [ 'Object', {} ], [ 'Object', Object.create(null) ], [ 'Object', new Mine() ], [ 'Object', Object.create([]) ], [ 'Array', [ 1 ] ], [ 'Array', Object.freeze([ 1 ]) ], [ 'Array', new MyList() ],
  [ 'Date', new Date(0) ], [ 'RegExp', /x/ ], [ 'Error', new Error('e') ], [ 'Error', new MyError('e') ], [ 'Error', new AggregateError([]) ],
  [ 'Function', () => {} ], [ 'Function', function () {} ], [ 'Function', Mine ], [ 'Function', Math.max ], [ 'Function', { a() {} }.a ], [ 'Function', function () {}.bind() ],
  [ 'AsyncFunction', async () => {} ], [ 'AsyncFunction', { async a() {} }.a ], [ 'GeneratorFunction', counts ], [ 'AsyncGeneratorFunction', later ],
  [ 'Generator', counts() ], [ 'AsyncGenerator', later() ], [ 'Promise', Promise.resolve() ], [ 'Promise', MyPromise.resolve() ],
  [ 'Map', new Map() ], [ 'Map', new MyMap([ [ 1, 2 ] ]) ], [ 'Set', new Set() ], [ 'WeakMap', new WeakMap() ], [ 'WeakSet', new WeakSet() ], [ 'WeakRef', new WeakRef({}) ],
  [ 'FinalizationRegistry', new FinalizationRegistry(() => {}) ], [ 'DisposableStack', new DisposableStack() ], [ 'AsyncDisposableStack', new AsyncDisposableStack() ],
  [ 'Map Iterator', new Map().keys() ], [ 'Set Iterator', new Set().values() ], [ 'Array Iterator', [].entries() ], [ 'RegExp String Iterator', 'a'.matchAll(/a/g) ], [ 'Iterator Helper', [].values().map(x => x) ],
  [ 'ArrayBuffer', buffer ], [ 'SharedArrayBuffer', new SharedArrayBuffer(8) ], [ 'DataView', new DataView(buffer) ], [ 'Int8Array', new Int8Array(buffer) ], [ 'Uint8Array', new Uint8Array(buffer) ],
  [ 'Uint8ClampedArray', new Uint8ClampedArray(buffer) ], [ 'Int16Array', new Int16Array(buffer) ], [ 'Uint16Array', new Uint16Array(buffer) ], [ 'Int32Array', new Int32Array(buffer) ], [ 'Uint32Array', new Uint32Array(buffer) ],
  [ 'Float32Array', new Float32Array(buffer) ], [ 'Float64Array', new Float64Array(buffer) ], [ 'BigInt64Array', new BigInt64Array(buffer) ], [ 'BigUint64Array', new BigUint64Array(buffer) ],
  [ 'Math', Math ], [ 'JSON', JSON ], [ 'Reflect', Reflect ], [ 'Atomics', Atomics ],
  [ 'Object', new Proxy({}, {}) ], [ 'Array', new Proxy([], {}) ], [ 'Function', new Proxy(Mine, {}) ], [ 'Map', new Proxy(new Map(), {}) ], [ 'Object', new Proxy(new Date(0), {}) ]
];
for (let round = 0; round < 2; round++) for (const [ want, x ] of hide(kinds)) {
  const got = toString.call(x);
  if (got !== `[object ${want}]`) throw new Error(`${got} instead of ${want}, round ${round}`);
  // those that have no toString of their own
  if (/^(Map|Set|Weak|Promise|ArrayBuffer|Shared|DataView|Final|Disposable|Async|Generator$|Math|JSON|Reflect|Atomics)/.test(want) && typeof x === 'object' && (`${x}` !== got || x + '' !== got || x.toLocaleString() !== got || [ x ].join() !== got))
    throw new Error(`${x} as a text instead of ${got}`);
}
console.log('ok');
