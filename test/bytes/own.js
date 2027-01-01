// own properties and prototypes of typed arrays, on one view while all others of its type stay as they are
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};
const keysOf = x => Reflect.ownKeys(x).map(String).join();
const kinds = [ Uint8ClampedArray, Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array ];

// every way to make a view gives one without own properties, however many others have some
const makers = {
  length: K => new K(3),
  empty: K => new K(0),
  buffer: K => new K(new ArrayBuffer(K.BYTES_PER_ELEMENT * 3)),
  part: K => new K(new ArrayBuffer(K.BYTES_PER_ELEMENT * 6), K.BYTES_PER_ELEMENT * 2, 3),
  shared: K => new K(new SharedArrayBuffer(K.BYTES_PER_ELEMENT * 3)),
  tracking: K => new K(new ArrayBuffer(K.BYTES_PER_ELEMENT * 3, { maxByteLength: 64 })),
  fixed: K => new K(new ArrayBuffer(K.BYTES_PER_ELEMENT * 3, { maxByteLength: 64 }), 0, 3),
  copy: K => new K(new K(3)),
  other: K => new K(new (K === BigInt64Array ? BigUint64Array : K === BigUint64Array ? BigInt64Array : Int32Array)(3)),
  array: K => new K([ new K(1)[0], new K(1)[0], new K(1)[0] ]),
  iterable: K => new K(new Set([ new K(1)[0] ])),
  subarray: K => new K(5).subarray(1, 4),
  slice: K => new K(5).slice(1, 4),
  map: K => new K(3).map(x => x),
  filter: K => new K(3).filter(() => true),
  of: K => K.of(new K(1)[0]),
  from: K => K.from([ new K(1)[0] ]),
  reversed: K => new K(3).toReversed(),
  sorted: K => new K(3).toSorted(),
  with: K => new K(3).with(1, new K(1)[0])
};
const indexes = n => Array.from({ length: n }, (_, i) => i).join();
const untouched = (K, what) => {
  for (const how in makers) {
    const x = makers[how](K), at = K.name + ' ' + how + ', ' + what;
    eq(keysOf(x), indexes(x.length), at + ', keys');
    eq(x.note, undefined, at + ', note');
    eq(Object.getPrototypeOf(x), K.prototype, at + ', prototype');
    eq(x.constructor, K, at + ', constructor');
    eq(Object.isExtensible(x), true, at + ', extensible');
    eq(x instanceof K, true, at + ', instanceof');
  }
};

const mark = Symbol('mark');
for (const K of kinds) {
  untouched(K, 'before');
  for (const how in makers) {
    const x = makers[how](K), y = makers[how](K), at = K.name + ' ' + how, n = x.length, size = x.byteLength, start = x.byteOffset;
    x.note = how;
    x[mark] = 1;
    Object.defineProperty(x, 'hidden', { value: 2, configurable: true });
    Object.defineProperty(x, 'twice', { get() { return this.length * 2; }, enumerable: true, configurable: true });
    eq(x.note + x[mark] + x.hidden + x.twice, how + 12 + n * 2, at + ', own values');
    eq(keysOf(x), (n ? indexes(n) + ',' : '') + 'note,hidden,twice,Symbol(mark)', at + ', own keys');
    eq(Object.keys(x).slice(n).join(), 'note,twice', at + ', enumerable');
    eq([ x.length, x.byteLength, x.byteOffset ].join(), [ n, size, start ].join(), at + ', sizes');
    eq(delete x.note, true, at + ', delete');
    eq('note' in x, false, at + ', deleted');
    eq(x.hidden, 2, at + ', others kept');
    eq(keysOf(y), indexes(n), at + ', other view');

    // methods still find what they need, and results are plain again
    eq(keysOf(x.subarray(0)), indexes(n), at + ', subarray');
    eq(keysOf(x.slice()), indexes(n), at + ', slice');
    x.set(y);
    y.set(x);
    eq(x.join(), y.join(), at + ', set');

    const proto = { hello() { return 'hello ' + this.length; }, __proto__: K.prototype };
    Object.setPrototypeOf(y, proto);
    eq(y.hello(), 'hello ' + n, at + ', new prototype');
    eq(y instanceof K, true, at + ', instanceof with a new prototype');
    eq(y.subarray(0).hello, undefined, at + ', its subarray');
    Object.setPrototypeOf(y, null);
    eq(y instanceof K, false, at + ', instanceof without a prototype');
    eq(y.subarray, undefined, at + ', no methods');
    eq(Object.getPrototypeOf(x), K.prototype, at + ', prototype of the first');
    Object.setPrototypeOf(y, K.prototype);
    eq(y.subarray(0).length, n, at + ', prototype again');
  }
  untouched(K, 'after');
}

// extensible, sealed, frozen
const closed = Object.preventExtensions(new Uint8Array(2));
eq(Object.isExtensible(closed), false, 'preventExtensions');
throws(() => { 'use strict'; Object.defineProperty(closed, 'x', { value: 1 }); }, TypeError, 'define on it');
throws(() => Object.setPrototypeOf(closed, null), TypeError, 'prototype of it');
closed[1] = 7;
eq(closed.join(), '0,7', 'elements of it');
eq(Object.isFrozen(Object.freeze(new Uint8Array(0))), true, 'freeze an empty one');
eq(Object.isExtensible(new Uint8Array(0)), true, 'others stay extensible');

// own methods win on their view only
const bytes = new Uint8Array([ 1, 2, 3, 9 ]), odd = new Uint8Array([ 5, 6, 7, 9 ]);
const use = x => [ x.byteLength, x.byteOffset, x.subarray(1).join(), x.slice(2).join(), x.set([ 9 ], 3), x.indexOf(9) ].join(' ');
for (let i = 0; i < 3; i++) eq(use(bytes) + ' | ' + use(odd), '4 0 2,3,9 3,9  3 | 4 0 6,7,9 7,9  3', 'the usual ones');
odd.subarray = n => [ 'own', n ];
odd.slice = function (n) { return [ this === odd, n ]; };
odd.set = () => 'own set';
for (let i = 0; i < 3; i++) eq(use(bytes) + ' | ' + use(odd), '4 0 2,3,9 3,9  3 | 4 0 own,1 true,2 own set 3', 'own ones');
odd.constructor = { [Symbol.species]: Uint16Array };
delete odd.slice;
for (let i = 0; i < 3; i++) {
  eq(odd.slice(1) instanceof Uint16Array, true, 'own constructor');
  eq(bytes.slice(1) instanceof Uint8Array, true, 'constructor of another');
}

// subclasses, with private fields
class Named extends Uint8Array {
  #name;
  constructor(name, ...args) { super(...args); this.#name = name; this.size = this.length; }
  static get [Symbol.species]() { return Uint8Array; }
  get name() { return this.#name; }
  rename(name) { this.#name = name; return this; }
}
const named = Array.from({ length: 50 }, (_, i) => new Named('n' + i, i % 5));
named.forEach((x, i) => {
  eq(x.name + ' ' + x.size + ' ' + keysOf(x), 'n' + i + ' ' + i % 5 + ' ' + (i % 5 ? indexes(i % 5) + ',' : '') + 'size', 'subclass ' + i);
  eq(x.rename('m' + i).name, 'm' + i, 'subclass, private field');
  eq(x instanceof Named && x instanceof Uint8Array && !(x.subarray(0) instanceof Named), true, 'subclass, instanceof');
});

// as keys
const weak = new WeakMap(), seen = new WeakSet(), map = new Map();
const keys = [ bytes, new Uint8Array(0), new Float64Array(2), new Uint8Array(new ArrayBuffer(4, { maxByteLength: 8 })), Buffer.from('key'), named[3] ];
keys.forEach((k, i) => { weak.set(k, i); seen.add(k); map.set(k, i); });
keys.forEach((k, i) => eq([ weak.get(k), seen.has(k), map.get(k) ].join(), [ i, true, i ].join(), 'key ' + i));
eq(weak.has(new Uint8Array(0)), false, 'another key');

// a view keeps its properties without its buffer, and when the buffer shrinks
const gone = new Uint8Array([ 1, 2 ]);
gone.note = 'kept';
gone.buffer.transfer();
eq(gone.note + gone.byteLength, 'kept0', 'detached');
gone.more = 'too';
eq(gone.note + gone.more, 'kepttoo', 'detached, one more');
const later = new Uint8Array(2);
later.buffer.transfer();
later.note = 'late';
eq(later.note + later.byteLength, 'late0', 'first property after detaching');
const store = new ArrayBuffer(8, { maxByteLength: 16 }), all = new Uint8Array(store), some = new Uint8Array(store, 2, 4);
all.note = 'all';
some.note = 'some';
store.resize(4);
eq(all.note + all.length + some.note + some.length, 'all4some0', 'shrunk');
store.resize(16);
eq(all.note + all.length + some.note + some.length, 'all16some4', 'grown');

// copies don't have them
const cloned = structuredClone(Object.assign(new Uint8Array([ 1, 2 ]), { note: 1 }));
eq(keysOf(cloned), '0,1', 'structuredClone');
eq(JSON.stringify(Object.assign(new Uint8Array([ 1, 2 ]), { note: 1 })), '{"0":1,"1":2,"note":1}', 'JSON');

// Buffers are Uint8Arrays with another prototype
for (let i = 0; i < 40; i++) {
  const b = [ Buffer.from('text ' + i), Buffer.alloc(i), Buffer.from([ i, 1 ]), Buffer.from(new ArrayBuffer(i)), Buffer.from('ab').subarray(1), Buffer.concat([ Buffer.from('a'), Buffer.from('b') ]) ][i % 6];
  eq(Buffer.isBuffer(b) && Object.getPrototypeOf(b) === Buffer.prototype && b instanceof Uint8Array, true, 'Buffer ' + i);
  eq(b.note, undefined, 'Buffer without note');
  b.note = i;
  eq(b.note + b.toString('latin1').length, i + b.length, 'Buffer with note');
  eq(b.subarray(0).note, undefined, 'its subarray');
  eq(Object.getPrototypeOf(new Uint8Array(2)), Uint8Array.prototype, 'plain ones');
  eq(Buffer.isBuffer(new TextEncoder().encode('ab')), false, 'encoded ones');
}

// old views get their properties late, these live as long as the view
const old = [];
for (let i = 0; i < 1500; i++) old.push(i % 3 ? new Uint8Array(i % 7) : i % 2 ? Buffer.from('b' + i) : new Float32Array(new ArrayBuffer(16), 4, 2));
let waste = 0;
const churn = () => { for (let i = 0; i < 60000; i++) waste += [ i, { i } ].length + new Uint8Array(24).length; };
churn();
old.forEach((x, i) => { if (i % 4 !== 1) x.data = { i, text: 'value ' + i }; });
churn();
old.forEach((x, i) => { if (i % 4 === 2) x.data.next = [ i, 'late ' + i ]; });
churn();
old.forEach((x, i) => {
  if (i % 4 === 1) { eq(x.data, undefined, 'old view without data'); return; }
  eq(x.data.i + x.data.text, i + 'value ' + i, 'old view');
  if (i % 4 === 2) eq(x.data.next.join(), i + ',late ' + i, 'old view, later');
  if (i % 3 === 0 && i % 2) eq(x.toString(), 'b' + i, 'old Buffer');
});
eq(waste, 60000 * 3 * 26, 'waste');

console.log('ok');
