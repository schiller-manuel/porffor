// subarray and slice of every element type: positions, the buffer, what is copied, the order of conversions
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};

const types = [ Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array ];
if (typeof Float16Array !== 'undefined') types.push(Float16Array);
const isBig = T => T === BigInt64Array || T === BigUint64Array;

const index = (v, len) => {
  const n = Math.trunc(Number(v)) || 0;
  return n < 0 ? Math.max(n + len, 0) : Math.min(n, len);
};

const places = [
  undefined, 0, -0, 1, 2.9, -0.5, -0.999, -1, -1.5, -3, 5, 8, 9, -8, -9, 1e10, -1e10, 2 ** 31, 2 ** 32, 2 ** 32 + 2, -(2 ** 31), -(2 ** 32) - 1,
  NaN, Infinity, -Infinity, null, '2', '-1', 'x', true, { valueOf() { return 3; } }, [ 4 ]
];

for (const T of types) {
  const size = T.BYTES_PER_ELEMENT, make = isBig(T) ? BigInt : Number;
  const buffer = new ArrayBuffer(size * 12);
  const all = new T(buffer), view = new T(buffer, size * 2, 8);
  for (let i = 0; i < 12; i++) all[i] = make(i + 10);

  for (const from of places) for (const to of places) {
    const what = T.name + ' from ' + String(from) + ' to ' + String(to);
    const lo = index(from, 8), hi = to === undefined ? 8 : index(to, 8), n = Math.max(hi - lo, 0);

    const sub = view.subarray(from, to);
    eq(sub.length, n, 'subarray length, ' + what);
    eq(sub.byteLength, n * size, 'subarray byteLength, ' + what);
    eq(sub.byteOffset, size * (2 + lo), 'subarray byteOffset, ' + what);
    eq(sub.buffer, buffer, 'subarray buffer, ' + what);
    eq(sub.constructor, T, 'subarray constructor, ' + what);
    for (let i = 0; i < n; i++) eq(sub[i], view[lo + i], 'subarray element, ' + what);
    eq(sub[n], undefined, 'after subarray, ' + what);

    const copy = view.slice(from, to);
    eq(copy.length, n, 'slice length, ' + what);
    eq(copy.byteOffset, 0, 'slice byteOffset, ' + what);
    eq(copy.buffer === buffer, false, 'slice buffer, ' + what);
    eq(copy.buffer.byteLength, n * size, 'slice buffer length, ' + what);
    eq(Object.getPrototypeOf(copy), T.prototype, 'slice prototype, ' + what);
    for (let i = 0; i < n; i++) eq(copy[i], view[lo + i], 'slice element, ' + what);
  }

  eq(view.subarray().length, 8, T.name + ' without arguments');
  eq(view.slice(3).length, 5, T.name + ' one argument');
  eq(view.subarray(2).subarray(3).subarray(1, 2)[0], make(18), T.name + ' three times');

  // one memory for subarray, two for slice
  const sub = view.subarray(1, 3), copy = view.slice(1, 3);
  view[1] = make(99);
  eq(sub[0], make(99), T.name + ' written through');
  eq(copy[0], make(13), T.name + ' not written through');
  sub[1] = make(98);
  eq(all[4], make(98), T.name + ' written back');
}

// longer than what is copied in place
const long = new Uint8Array(3000);
for (let i = 0; i < 3000; i++) long[i] = i * 7;
for (const n of [ 1, 2, 3, 4, 7, 8, 9, 15, 16, 17, 31, 32, 33, 64, 100, 1000, 2000 ]) {
  const part = long.slice(5, 5 + n);
  eq(part.length, n, 'length of ' + n);
  for (let i = 0; i < n; i++) eq(part[i], (i + 5) * 7 & 255, 'byte ' + i + ' of ' + n);
}

// conversions happen in order and before anything is looked at
let log = '';
const say = (name, value) => ({ valueOf() { log += name; return value; } });
eq(long.subarray(say('a', 1), say('b', 4)).length, 3, 'converted');
eq(long.slice(say('c', 1), say('d', 4)).length, 3, 'converted');
eq(log, 'abcd', 'order of conversions');
throws(() => long.subarray(Symbol()), TypeError, 'symbol as start');
throws(() => long.subarray(0, 1n), TypeError, 'bigint as end');
throws(() => long.slice(Symbol()), TypeError, 'symbol as start of slice');

for (const x of [ {}, [], null, undefined, 5, 'abc', new ArrayBuffer(8), new DataView(new ArrayBuffer(8)), Object.create(Uint8Array.prototype) ]) {
  throws(() => Uint8Array.prototype.subarray.call(x, 0, 1), TypeError, 'subarray of ' + typeof x);
  throws(() => Uint8Array.prototype.slice.call(x, 0, 1), TypeError, 'slice of ' + typeof x);
}

console.log('ok');
