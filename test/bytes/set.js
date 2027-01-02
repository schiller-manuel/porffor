// set between views: overlaps, offsets, other types, all other sources
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const throws = (f, type, what) => {
  try { f(); } catch (e) { eq(e instanceof type, true, what + ' (' + e + ')'); return; }
  throw new Error(what + ': did not throw');
};

// against a plain array that is moved by hand
const move = (size, from, to, n, T) => {
  const x = new T(size), y = [];
  for (let i = 0; i < size; i++) { x[i] = i * 3 + 1; y[i] = x[i]; }
  x.set(x.subarray(from, from + n), to);
  const kept = y.slice(from, from + n);
  for (let i = 0; i < n; i++) y[to + i] = kept[i];
  for (let i = 0; i < size; i++) eq(x[i], y[i], T.name + ' ' + from + ' to ' + to + ', ' + n + ' long, at ' + i);
};
for (const T of [ Uint8Array, Uint8ClampedArray, Int16Array, Float32Array, Float64Array ])
  for (const n of [ 0, 1, 2, 3, 4, 5, 7, 8, 9, 12, 15, 16, 17, 24, 31, 33, 64, 65 ])
    for (const [ from, to ] of [ [ 0, 0 ], [ 0, 1 ], [ 1, 0 ], [ 3, 8 ], [ 8, 3 ], [ 0, 15 ], [ 15, 0 ], [ 2, 18 ], [ 0, 66 ], [ 66, 1 ] ]) move(140, from, to, n, T);

const text = x => Array.from(x).join();
const target = () => new Uint8Array(6);
const three = new Uint8Array([ 1, 2, 3 ]);
for (const [ at, out ] of [
  [ undefined, '1,2,3,0,0,0' ], [ 0, '1,2,3,0,0,0' ], [ -0, '1,2,3,0,0,0' ], [ 1, '0,1,2,3,0,0' ], [ 2.9, '0,0,1,2,3,0' ], [ 3, '0,0,0,1,2,3' ], [ 3.9, '0,0,0,1,2,3' ],
  [ -0.5, '1,2,3,0,0,0' ], [ NaN, '1,2,3,0,0,0' ], [ null, '1,2,3,0,0,0' ], [ '2', '0,0,1,2,3,0' ], [ 'x', '1,2,3,0,0,0' ], [ true, '0,1,2,3,0,0' ], [ [ 1 ], '0,1,2,3,0,0' ],
  [ { valueOf() { return 1; } }, '0,1,2,3,0,0' ]
]) {
  const x = target();
  eq(x.set(three, at), undefined, 'result of set');
  eq(text(x), out, 'offset ' + String(at));
  const y = target();
  y.set([ 1, 2, 3 ], at);
  eq(text(y), out, 'array at offset ' + String(at));
}
for (const at of [ 4, 3 + 1e-9 + 1, 1e10, 2 ** 32, Infinity, -1, -1.5, -Infinity, -(2 ** 32) ]) {
  const x = target();
  throws(() => x.set(three, at), RangeError, 'offset ' + at);
  throws(() => x.set([ 1, 2, 3 ], at), RangeError, 'array at offset ' + at);
  eq(text(x), '0,0,0,0,0,0', 'nothing written at ' + at);
}
throws(() => target().set(three, Symbol()), TypeError, 'symbol as offset');
throws(() => target().set(three, 1n), TypeError, 'bigint as offset');
throws(() => target().set(new Uint8Array(7)), RangeError, 'too long');
target().set(new Uint8Array(0), 6);
throws(() => target().set(new Uint8Array(0), 7), RangeError, 'nothing, after the end');

// of another type
const from = (T, ...values) => new T(values);
const into = (T, x, at) => { const y = new T(5); y.set(x, at); return text(y); };
eq(into(Uint8Array, from(Uint16Array, 1, 258, 65535), 1), '0,1,2,255,0', 'words to bytes');
eq(into(Uint8ClampedArray, from(Uint16Array, 1, 258, 65535), 1), '0,1,255,255,0', 'words to clamped bytes');
eq(into(Uint8ClampedArray, from(Int8Array, 1, -2, 127)), '1,0,127,0,0', 'signed to clamped bytes');
eq(into(Uint8Array, from(Uint8ClampedArray, 1, 200, 255), 2), '0,0,1,200,255', 'clamped to bytes');
eq(into(Int8Array, from(Uint8Array, 1, 200, 255), 2), '0,0,1,-56,-1', 'bytes to signed');
eq(into(Uint32Array, from(Int32Array, -1, 5)), '4294967295,5,0,0,0', 'signed to unsigned');
eq(into(Float32Array, from(Float64Array, 0.5, NaN, 1e300)), '0.5,NaN,Infinity,0,0', 'doubles to floats');
eq(into(Uint8Array, from(Float64Array, 1.9, -1.9, 300)), '1,255,44,0,0', 'doubles to bytes');
eq(into(BigInt64Array, from(BigUint64Array, 2n ** 64n - 1n, 3n), 3), '0,0,0,-1,3', 'bigints');
throws(() => from(Uint8Array, 1).set(from(BigInt64Array, 1n)), TypeError, 'bigints to bytes');
throws(() => from(BigInt64Array, 1n).set(from(Uint8Array, 1)), TypeError, 'bytes to bigints');

// of another type in the same buffer
const buffer = new ArrayBuffer(16), bytes = new Uint8Array(buffer), words = new Uint16Array(buffer);
for (let i = 0; i < 16; i++) bytes[i] = i + 1;
words.set(bytes.subarray(0, 8));
eq(text(words), '1,2,3,4,5,6,7,8', 'bytes to words in place');
for (let i = 0; i < 16; i++) bytes[i] = i + 1;
bytes.set(words.subarray(2, 6), 3);
eq(text(bytes), '1,2,3,5,7,9,11,8,9,10,11,12,13,14,15,16', 'words to bytes in place');

// everything else
const x = target();
x.set('123', 1);
eq(text(x), '0,1,2,3,0,0', 'text');
x.set(5);
x.set(true);
x.set({});
x.set({ length: 2, 0: 9, 1: '8' }, 4);
eq(text(x), '0,1,2,3,9,8', 'objects');
x.set([ , 7 ]);
eq(text(x), '0,7,2,3,9,8', 'hole');
throws(() => x.set(null), TypeError, 'null');
throws(() => x.set(undefined), TypeError, 'undefined');
let log = '';
const said = { get length() { log += 'l'; return 2; }, get 0() { log += '0'; return { valueOf() { log += 'v'; return 4; } }; }, get 1() { log += '1'; return 5; } };
x.set(said, { valueOf() { log += 'o'; return 2; } });
eq(log, 'ol0v1', 'order of set');
eq(text(x), '0,7,4,5,9,8', 'getters');

// set looks at the views, not at their properties
class Odd extends Uint8Array {
  get length() { throw new Error('length was read'); }
  get [Symbol.iterator]() { throw new Error('iterator was read'); }
}
Object.defineProperty(Odd.prototype, 'constructor', { get() { throw new Error('constructor was read'); } });
const odd = new Odd(2);
odd[1] = 6;
x.set(odd, 4);
eq(text(x), '0,7,4,5,0,6', 'from a subclass');
odd.set(new Uint8Array([ 3 ]), 1);
eq(odd[1], 3, 'to a subclass');
Object.setPrototypeOf(three, null);
x.set(three);
eq(text(x), '1,2,3,5,0,6', 'without prototype');
for (const y of [ {}, [], undefined, null, 5, Object.create(Uint8Array.prototype), new DataView(buffer) ])
  throws(() => Uint8Array.prototype.set.call(y, three), TypeError, 'set of ' + typeof y);

// a set of its own
const mine = new Uint8Array(3);
mine.set = function (a, b) { return a + b; };
eq(mine.set(1, 2), 3, 'own set');

console.log('ok');
