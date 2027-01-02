// new typed arrays from lengths, buffers, views and everything else, and the getters of the result
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};
const text = x => Array.from(x).join();
const types = [ Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array ];
if (typeof Float16Array !== 'undefined') types.push(Float16Array);

// memory that was used before
const dirt = () => { for (let i = 0; i < 40; i++) new Uint8Array(1 << i % 12).fill(255); };

for (const T of types) {
  const size = T.BYTES_PER_ELEMENT, big = T === BigInt64Array || T === BigUint64Array, zero = big ? 0n : 0, five = big ? 5n : 5;

  for (const [ n, length ] of [ [ 0, 0 ], [ -0, 0 ], [ 1, 1 ], [ 3.7, 3 ], [ -0.5, 0 ], [ NaN, 0 ], [ undefined, 0 ], [ null, 0 ], [ '5', 5 ], [ 'x', 0 ], [ true, 1 ], [ 100, 100 ], [ 5000, 5000 ] ]) {
    dirt();
    const x = new T(n);
    eq(x.length, length, T.name + ' of ' + n);
    eq(x.byteLength, length * size, T.name + ' of ' + n + ', byteLength');
    eq(x.byteOffset, 0, T.name + ' of ' + n + ', byteOffset');
    eq(x.buffer.byteLength, length * size, T.name + ' of ' + n + ', buffer');
    eq(x.buffer.resizable, false, T.name + ' of ' + n + ', resizable');
    for (let i = 0; i < length; i++) eq(x[i], zero, T.name + ' of ' + n + ', at ' + i);
    eq(Object.getPrototypeOf(x), T.prototype, T.name + ' prototype');
    if (length) { x[length - 1] = five; eq(x[length - 1], five, T.name + ' written'); }
  }
  for (const n of [ -1, -1.5, -Infinity, Infinity, 2 ** 53, 1e300 ]) throws(() => new T(n), RangeError, T.name + ' of ' + n);
  throws(() => new T(Symbol()), TypeError, T.name + ' of a symbol');
  throws(() => new T(1n), TypeError, T.name + ' of a bigint');
  throws(() => T(1), TypeError, T.name + ' without new');

  // on a buffer
  const buffer = new ArrayBuffer(size * 4);
  for (const [ offset, length, at, n ] of [
    [ undefined, undefined, 0, 4 ], [ 0, undefined, 0, 4 ], [ size, undefined, size, 3 ], [ size * 4, undefined, size * 4, 0 ], [ size, 2, size, 2 ], [ size, 2.9, size, 2 ],
    [ size, 0, size, 0 ], [ size * 4, 0, size * 4, 0 ], [ '0', '3', 0, 3 ], [ null, null, 0, 0 ], [ -0.5, -0.5, 0, 0 ], [ NaN, NaN, 0, 0 ], [ size + 0.5, 1, size, 1 ],
    [ { valueOf() { return size; } }, { valueOf() { return 1; } }, size, 1 ]
  ]) {
    const x = new T(buffer, offset, length), what = T.name + ' at ' + String(offset) + ', ' + String(length);
    eq(x.byteOffset, at, what + ', byteOffset');
    eq(x.length, n, what + ', length');
    eq(x.byteLength, n * size, what + ', byteLength');
    eq(x.buffer, buffer, what + ', buffer');
  }
  for (const [ offset, length ] of [ [ size * 5 ], [ size * 4, 1 ], [ 0, 5 ], [ size, 4 ], [ -1 ], [ -size ], [ 0, -1 ], [ Infinity ], [ 0, Infinity ], [ 0, 2 ** 32 ], [ 2 ** 32 ], [ 2 ** 53 ] ])
    throws(() => new T(buffer, offset, length), RangeError, T.name + ' outside, ' + offset + ', ' + length);
  if (size > 1) {
    throws(() => new T(buffer, 1), RangeError, T.name + ' at an odd offset');
    throws(() => new T(buffer, 1, 1), RangeError, T.name + ' at an odd offset');
    throws(() => new T(new ArrayBuffer(size + 1)), RangeError, T.name + ' on an odd buffer');
    eq(new T(new ArrayBuffer(size * 2 + 1), size, 1).length, 1, T.name + ' in an odd buffer');
  }

  // a copy of a view
  const from = new T(6).fill(five).subarray(1, 5);
  from[0] = big ? 7n : 7;
  const copy = new T(from);
  from[1] = zero;
  eq(text(copy), '7,5,5,5', T.name + ' copied');
  eq(copy.buffer.byteLength, size * 4, T.name + ' copied, buffer');
  eq(copy.byteOffset, 0, T.name + ' copied, byteOffset');
  eq(new T(new T(0)).length, 0, T.name + ' copied, empty');
  eq(text(new T([ five, five ])), '5,5', T.name + ' of an array');
  eq(text(new T(new Set([ five ]))), '5', T.name + ' of a set');
  eq(text(new T({ length: 2, 0: five, 1: five })), '5,5', T.name + ' of an object');
  throws(() => new T({ length: 2 ** 53 }), RangeError, T.name + ' of a long object');
}

eq(text(new Uint8Array(new Uint16Array([ 1, 257 ]))), '1,1', 'bytes of words');
eq(text(new Float64Array(new Int8Array([ 1, -1 ]))), '1,-1', 'doubles of signed bytes');
throws(() => new Uint8Array(new BigInt64Array(1)), TypeError, 'bytes of bigints');
throws(() => new BigInt64Array(new Uint8Array(1)), TypeError, 'bigints of bytes');
const grows = new ArrayBuffer(4, { maxByteLength: 8 }), tracking = new Uint8Array(grows);
tracking[1] = 3;
const fixed = new Uint8Array(tracking);
grows.resize(8);
eq(text(fixed), '0,3,0,0', 'copy of a view that grows');
eq(tracking.length, 8, 'view that grows');

// order of conversions, and errors of the first before the second
let log = '';
const say = (name, value) => ({ valueOf() { log += name; return value; } });
new Uint16Array(new ArrayBuffer(8), say('a', 2), say('b', 1));
throws(() => new Uint16Array(new ArrayBuffer(8), say('c', 1), say('d', 1)), RangeError, 'odd');
eq(log, 'abc', 'order');

// the prototype comes from new.target
class Sub extends Uint8Array { constructor(n) { super(n); this.extra = n; } }
const sub = new Sub(3);
eq(sub.extra + ' ' + sub.length + ' ' + (sub instanceof Sub), '3 3 true', 'subclass');
function Target() {}
Target.prototype = { mine: 1 };
const made = Reflect.construct(Uint8Array, [ 4 ], Target);
eq(made.mine, 1, 'new.target');
const { get: length } = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'length');
eq(length.call(made), 4, 'new.target, length');

// the getters on anything
const above = Object.getPrototypeOf(Uint8Array.prototype), view = new Uint16Array(new ArrayBuffer(10), 2, 3);
for (const [ name, value ] of [ [ 'length', 3 ], [ 'byteLength', 6 ], [ 'byteOffset', 2 ], [ 'buffer', view.buffer ] ]) {
  const { get } = Object.getOwnPropertyDescriptor(above, name);
  eq(get.call(view), value, name);
  eq(Reflect.get(above, name, view), value, name + ' with a receiver');
  for (const x of [ {}, [], null, undefined, 0, 1.5, NaN, -1, 'abc', true, 1n, Symbol(), above, Object.create(view), new DataView(new ArrayBuffer(4)), new ArrayBuffer(4), () => {} ])
    throws(() => get.call(x), TypeError, name + ' of ' + typeof x);
  throws(() => above[name], TypeError, name + ' of the prototype');
}
const any = x => x.byteLength + ',' + x.byteOffset;
for (let i = 0; i < 3; i++) eq([ view, new DataView(view.buffer, 4), new ArrayBuffer(3), { byteLength: 1, byteOffset: 2 }, [], 'abc' ].map(any).join(' '), '6,2 6,4 3,undefined 1,2 undefined,undefined undefined,undefined', 'any');

// a new buffer is clean
for (let i = 0; i < 20; i++) {
  dirt();
  for (const n of [ 0, 1, 8, 100, 9000 ]) for (const x of new Uint8Array(new ArrayBuffer(n))) eq(x, 0, 'buffer of ' + n);
  const x = new Uint8Array(new ArrayBuffer(3, { maxByteLength: 5000 }));
  x.buffer.resize(5000);
  for (const y of x) eq(y, 0, 'buffer that grew');
}

console.log('ok');
