// x.set(y, at) of an x nothing is known about, mostly for a few bytes
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const kind = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];

const one = (x, y) => any(x).set(y);
const two = (x, y, at) => any(x).set(y, at);
const given = (x, y, at) => { const r = any(x).set(y, at); return r === undefined ? 'nothing' : r; };

// every length around the ones that are copied in place, at every offset
for (let n = 0; n <= 20; n++) {
  const from = Uint8Array.from({ length: n }, (_, i) => i + 1);
  for (let at = 0; at <= 24 - n; at++) {
    const to = new Uint8Array(24).fill(200);
    two(to, from, at);
    for (let i = 0; i < 24; i++) eq(to[i], i < at || i >= at + n ? 200 : i - at + 1, `${n} bytes at ${at}, byte ${i}`);
  }
  const to = new Uint8Array(24).fill(200);
  one(to, from);
  eq(to[n], n < 24 ? 200 : undefined, `${n} bytes, behind`);
  if (n) eq(to[n - 1], n, `${n} bytes, last`);
  eq(kind(() => two(to, from, 25 - n)), 'RangeError', `${n} bytes, one too far`);
  eq(kind(() => two(new Uint8Array(n), from, 0)), 'undefined', `${n} bytes, just enough room`);
  if (n) eq(kind(() => one(new Uint8Array(n - 1), from)), 'RangeError', `${n} bytes, one too few`);
}

// offsets of all kinds
const three = new Uint8Array([ 7, 8, 9 ]);
const at = [ undefined, null, 0, -0, 1, 1.9, -0.5, NaN, true, '2', '', 'x', [ 1 ], { valueOf: () => 2 }, 5, 6, -1, Infinity, -Infinity, 2 ** 32, 2 ** 32 + 1, 2 ** 53, 1n, Symbol('s') ];
const expected = [
  '7,8,9,0,0,0,0,0', '7,8,9,0,0,0,0,0', '7,8,9,0,0,0,0,0', '7,8,9,0,0,0,0,0', '0,7,8,9,0,0,0,0', '0,7,8,9,0,0,0,0', '7,8,9,0,0,0,0,0',
  '7,8,9,0,0,0,0,0', '0,7,8,9,0,0,0,0', '0,0,7,8,9,0,0,0', '7,8,9,0,0,0,0,0', '7,8,9,0,0,0,0,0', '0,7,8,9,0,0,0,0', '0,0,7,8,9,0,0,0',
  '0,0,0,0,0,7,8,9', 'RangeError', 'RangeError', 'RangeError', 'RangeError', 'RangeError', 'RangeError', 'RangeError', 'TypeError', 'TypeError'
];
at.forEach((x, i) => {
  const to = new Uint8Array(8);
  eq(kind(() => { two(to, three, x); return to; }), expected[i], 'offset ' + String(typeof x === 'object' ? i : x));
  if (expected[i].endsWith('Error')) eq(to.join(), '0,0,0,0,0,0,0,0', 'nothing written, offset ' + i);
});

// source and target in one buffer
for (const [ from, to ] of [ [ 0, 3 ], [ 3, 0 ], [ 0, 1 ], [ 1, 0 ], [ 2, 2 ], [ 0, 9 ] ]) for (const n of [ 1, 2, 3, 4, 7, 8, 9, 15, 16, 17 ]) {
  const all = Uint8Array.from({ length: 32 }, (_, i) => i), expect = Array.from(all);
  const moved = expect.slice(from, from + n);
  for (let i = 0; i < n; i++) expect[to + i] = moved[i];
  two(all.subarray(to), all.subarray(from, from + n), 0);
  eq(all.join(), expect.join(), `${n} bytes from ${from} to ${to}`);
}

// other sources and targets
const into = (to, from, at) => kind(() => { two(to, from, at); return to; });
eq(into(new Uint8Array(4), [ 1, 300, -1 ], 1), '0,1,44,255', 'from an array');
eq(into(new Uint8Array(4), 'abc', 1), '0,0,0,0', 'from a text that is no number');
eq(into(new Uint8Array(4), '12', 1), '0,1,2,0', 'from a text');
eq(into(new Uint8Array(4), { length: 2, 0: 5, 1: 6 }, 1), '0,5,6,0', 'from an object');
eq(into(new Uint8Array(4), 5, 1), '0,0,0,0', 'from a number');
eq(into(new Uint8Array(4), null, 1), 'TypeError', 'from null');
eq(into(new Uint8Array(4), undefined, 1), 'TypeError', 'from undefined');
eq(into(new Uint8Array(4), new Int16Array([ 257, -2 ]), 1), '0,1,254,0', 'from Int16Array');
eq(into(new Uint8Array(4), new Uint8ClampedArray([ 9, 10 ]), 2), '0,0,9,10', 'from Uint8ClampedArray');
eq(into(new Uint8ClampedArray(4), three, 1), '0,7,8,9', 'to Uint8ClampedArray');
eq(into(new Int8Array(4), new Uint8Array([ 255, 1 ]), 1), '0,-1,1,0', 'to Int8Array');
eq(into(new Uint16Array(4), three, 1), '0,7,8,9', 'to Uint16Array');
eq(into(new Float64Array(4), three, 1), '0,7,8,9', 'to Float64Array');
eq(into(new BigInt64Array(4), three, 1), 'TypeError', 'to BigInt64Array');
const node = Buffer.alloc(4);
two(node, three, 1);
eq(Array.from(node).join(), '0,7,8,9', 'to a Buffer');
eq(given(new Uint8Array(4), three, 1), 'nothing', 'value of a short set');
eq(given(new Uint8Array(40), new Uint8Array(20), 1), 'nothing', 'value of a long set');

// views that change their length
const grows = new ArrayBuffer(4, { maxByteLength: 16 }), whole = new Uint8Array(grows), tail = new Uint8Array(grows, 2);
eq(into(whole, three, 1), '0,7,8,9', 'changing view');
eq(into(whole, three, 2), 'RangeError', 'changing view, too far');
grows.resize(8);
eq(into(whole, three, 5), '0,7,8,9,0,7,8,9', 'changing view after growing');
eq(into(new Uint8Array(8), tail, 1), '0,8,9,0,7,8,9,0', 'from a changing view');
grows.resize(3);
eq(into(new Uint8Array(4), tail, 1), '0,8,0,0', 'from a changing view after shrinking');

// views with properties, classes, and objects that have a set of their own
const named = new Uint8Array(4);
named.note = 'x';
eq(into(named, three, 1), '0,7,8,9', 'view with a property');
const own = new Uint8Array(4), calls = [];
own.set = function (x, at) { calls.push(this === own, x === three, at); return 'own'; };
eq(given(own, three, 1), 'own', 'view with its own set');
eq(calls.join() + '|' + own.join(), 'true,true,1|0,0,0,0', 'its own set was called');
class Bytes extends Uint8Array { }
eq(into(new Bytes(4), three, 1), '0,7,8,9', 'class made from Uint8Array');
class Loud extends Uint8Array { set(x, at) { super.set(x, at); return 'loud'; } }
const loud = new Loud(4);
eq(given(loud, three, 1) + loud.join(), 'loud0,7,8,9', 'class with its own set');
const map = new Map(), weak = new WeakMap(), key = {};
eq(given(map, 'k', 1) === map, true, 'Map gives itself');
eq(map.get('k'), 1, 'Map');
eq(given(weak, key, 2) === weak, true, 'WeakMap gives itself');
eq(weak.get(key), 2, 'WeakMap');
eq(given({ set: (a, b) => a + b }, 3, 4), 7, 'object');
class Store { #all = {}; set(k, v) { this.#all[k] = v; return Object.keys(this.#all).length; } }
eq(given(new Store(), 'a', 1), 1, 'class');
eq(given(new Proxy({}, { get: (_, name) => (...x) => name + x.length }), 1, 2), 'set2', 'Proxy');
for (const x of [ undefined, null, 1, 'text', true, [], {}, new Set(), new ArrayBuffer(4) ]) eq(kind(() => two(x, three, 1)), 'TypeError', 'no set: ' + String(x));
// what is in brackets runs before the missing method is noticed
const order = [];
eq(kind(() => any({}).set((order.push('a'), three), (order.push('b'), 1))), 'TypeError', 'no set, arguments');
eq(order.join(), 'a,b', 'arguments ran');

// more or fewer arguments
eq(kind(() => any(new Uint8Array(2)).set()), 'TypeError', 'no arguments');
const more = new Uint8Array(4);
any(more).set(three, 1, 5);
eq(more.join(), '0,7,8,9', 'three arguments');
const list = [ three, 1 ], spread = new Uint8Array(4);
any(spread).set(...list);
eq(spread.join(), '0,7,8,9', 'spread');

// frozen by its own rules: bytes stay writable
const sealed = Object.preventExtensions(new Uint8Array(4));
eq(into(sealed, three, 1), '0,7,8,9', 'not extensible');
eq(new Uint8Array(4).set.length + Uint8Array.prototype.set.name, '1set', 'the method itself');
