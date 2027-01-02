// String.fromCharCode with the codes of arrays, typed arrays and arguments
const cut = String(Date.now()).slice(99); // empty, but not known while compiling
const num = x => Number(cut + x);
const fail = [];
const units = s => { const r = []; for (let i = 0; i < s.length; i++) r.push(s.charCodeAt(i)); return r; };
// the codes one after the other, and how long the text is
const same = (what, got, want) => {
  const a = units(got), k = a.findIndex((x, i) => x !== want[i]);
  if ((a.length !== want.length || k >= 0) && fail.length < 20) fail.push(`${what}: ${a.length} codes, not ${want.length}, from ${k} on ${a.slice(k, k + 9)}, not ${want.slice(k, k + 9)}`);
};
const thrown = f => { try { f(); } catch (e) { return e.name; } return 'nothing'; };
const code = x => (x = Math.trunc(x), Number.isFinite(x) ? (x % 65536 + 65536) % 65536 : 0);

// arrays of each kind, of each length. all texts are kept and looked at later: nothing may write into its neighbour
const kept = [];
const keep = (what, got, want) => { kept.push([ what, got, want.map(code) ]); };
const ints = (list, what) => {
  const whole = list.map(x => x | 0);
  keep('whole numbers' + what, String.fromCharCode(...whole), whole);
  keep('whole numbers, apply' + what, String.fromCharCode.apply(null, whole), whole);
};
const numbers = (list, what) => {
  keep('numbers' + what, String.fromCharCode(...list), list);
  keep('numbers, apply' + what, String.fromCharCode.apply(String, list), list);
  keep('numbers after others' + what, String.fromCharCode(66, 300, ...list), [ 66, 300, ...list ]);
  keep('numbers, twice' + what, String.fromCharCode(...list, ...list), [ ...list, ...list ]);
};
const lengths = [ 0, 1, 2, 3, 7, 8, 9, 15, 16, 17, 31, 32, 33, 63, 64, 65, 123, 124, 125, 126, 127, 250, 251, 252, 253, 254, 260, 500, 511, 512, 2045, 2046, 4094, 4095, 5000, 8187, 8188, 8189, 20000 ].map(num);
// only bytes, and with one that isn't at the start, in the middle, at the end
const places = n => [ [ -1, 0 ], [ 0, 256 ], [ n >> 1, 0x2603 ], [ n - 1, 0xffff ], [ n - 1, 65536 * 3 + 7 ], [ n >> 1, -1 ] ].filter(([ k ], i) => !i || n && k < n && (n < 300 || i < 4));
for (const n of lengths) for (const [ k, c ] of places(n)) {
  const list = Array.from({ length: n }, (_, i) => i === k ? c : i * 7 & 255), what = ` ${n} ${k} ${c}`;
  ints(list, what);
  numbers(list, what);
  numbers(list.map((x, i) => i === n >> 2 ? x + 0.75 : x), what + ' with a fraction');
}
// a boolean in a list takes one byte
const flags = (n, every) => { const r = []; for (let i = 0; i < n; i++) r.push(i % every === 0); return r; };
const holes = (n, every) => { const r = []; for (let i = 0; i <= n; i++) r.push(i < n ? i % every === 0 : undefined); return r; };
for (const n of [ 1, 5, 16, 40, 300 ].map(num)) {
  const want = Array.from({ length: n }, (_, i) => i % 3 ? 0 : 1);
  keep(n + ' booleans', String.fromCharCode(...flags(n, num(3))), want);
  keep(n + ' booleans, apply', String.fromCharCode.apply(null, flags(n, num(3))), want);
  keep(n + ' booleans, and none', String.fromCharCode(...holes(n, num(3))), [ ...want, NaN ]);
}
const odd = [ 65.99, -0.5, NaN, Infinity, -Infinity, -0, 2 ** 31, 2 ** 32 + 67, -(2 ** 31) - 1, 2 ** 53, 1e300, -1e22, 65535.5, 255.5, 256.5 ].map(num);
numbers(odd, ' at the limits');
ints(odd, ' at the limits');
// whole numbers of which some need more than 32 bits
const steps = (n, by) => { const r = []; for (let i = 0; i < n; i++) r.push((i & 1023) * (by | 0) + 65); return r; };
const maybe = (n, by) => { const r = []; for (let i = 0; i <= n; i++) r.push(i < n ? (i & 1023) * (by | 0) + 65 : undefined); return r; };
for (const n of [ 1, 9, 40, 300 ].map(num)) for (const by of [ 1, 7, 100003, 2 ** 31 - 1 ].map(num)) {
  const want = Array.from({ length: n }, (_, i) => i * by + 65), what = `${n} steps of ${by}`;
  keep(what, String.fromCharCode(...steps(n, by)), want);
  keep(what + ', apply', String.fromCharCode.apply(null, steps(n, by)), want);
  keep(what + ', and none', String.fromCharCode(...maybe(n, by)), [ ...want, NaN ]);
}

// typed arrays: all of it, a part, one on a buffer others use
const KINDS = { Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Int32Array, Uint32Array, Float32Array, Float64Array };
const u8 = (b, l) => [ String.fromCharCode(...new Uint8Array(l)), String.fromCharCode.apply(null, new Uint8Array(l)), String.fromCharCode(...new Uint8Array(l).subarray(1)), String.fromCharCode.apply(null, new Uint8Array(b)) ];
const i8 = (b, l) => [ String.fromCharCode(...new Int8Array(l)), String.fromCharCode.apply(null, new Int8Array(l)), String.fromCharCode(...new Int8Array(l).subarray(1)), String.fromCharCode.apply(null, new Int8Array(b)) ];
const c8 = (b, l) => [ String.fromCharCode(...new Uint8ClampedArray(l)), String.fromCharCode.apply(null, new Uint8ClampedArray(l)), String.fromCharCode(...new Uint8ClampedArray(l).subarray(1)), String.fromCharCode.apply(null, new Uint8ClampedArray(b)) ];
const u16 = (b, l) => [ String.fromCharCode(...new Uint16Array(l)), String.fromCharCode.apply(null, new Uint16Array(l)), String.fromCharCode(...new Uint16Array(l).subarray(1)), String.fromCharCode.apply(null, new Uint16Array(b)) ];
const i16 = (b, l) => [ String.fromCharCode(...new Int16Array(l)), String.fromCharCode.apply(null, new Int16Array(l)), String.fromCharCode(...new Int16Array(l).subarray(1)), String.fromCharCode.apply(null, new Int16Array(b)) ];
const i32 = (b, l) => [ String.fromCharCode(...new Int32Array(l)), String.fromCharCode.apply(null, new Int32Array(l)), String.fromCharCode(...new Int32Array(l).subarray(1)), String.fromCharCode.apply(null, new Int32Array(b)) ];
const u32 = (b, l) => [ String.fromCharCode(...new Uint32Array(l)), String.fromCharCode.apply(null, new Uint32Array(l)), String.fromCharCode(...new Uint32Array(l).subarray(1)), String.fromCharCode.apply(null, new Uint32Array(b)) ];
const f32 = (b, l) => [ String.fromCharCode(...new Float32Array(l)), String.fromCharCode.apply(null, new Float32Array(l)), String.fromCharCode(...new Float32Array(l).subarray(1)), String.fromCharCode.apply(null, new Float32Array(b)) ];
const f64 = (b, l) => [ String.fromCharCode(...new Float64Array(l)), String.fromCharCode.apply(null, new Float64Array(l)), String.fromCharCode(...new Float64Array(l).subarray(1)), String.fromCharCode.apply(null, new Float64Array(b)) ];
const made = { Uint8Array: u8, Int8Array: i8, Uint8ClampedArray: c8, Uint16Array: u16, Int16Array: i16, Int32Array: i32, Uint32Array: u32, Float32Array: f32, Float64Array: f64 };
const listOf = x => { const r = []; for (let i = 0; i < x.length; i++) r.push(x[i]); return r; };
for (const n of [ 0, 1, 2, 15, 16, 17, 64, 252, 253, 254, 255, 300, 5000, 9000 ].map(num)) for (const big of [ 0, 1 ]) {
  const list = Array.from({ length: n }, (_, i) => big && i === n - 1 ? -12345.5 : i * 11 & 127), bytes = new Uint8Array(n * 8).fill(67).buffer;
  for (const k in made) {
    const all = new KINDS[k](list), got = made[k](bytes, list), what = ` ${n} ${big}`;
    keep(k + what, got[0], listOf(all));
    keep(k + ', apply' + what, got[1], listOf(all));
    keep(k + ', a part' + what, got[2], listOf(all).slice(1));
    keep(k + ', on a buffer' + what, got[3], listOf(new KINDS[k](bytes)));
  }
}
const after = (l, a) => String.fromCharCode(a, 0x2604, ...new Uint16Array(l));
for (const l of [ [], [ 65 ], [ 65, 66, 67 ] ].map(l => l.map(num))) keep('units after other codes', after(l, num(67)), [ 67, 0x2604, ...l ]);
// one of several kinds, and after other codes
const either = [ [ 65, 66 ], [ 65, 0x2603 ], [ 65.5, 66.5 ], [ -1, 300 ] ].map(l => l.map(num)).flatMap(l => [ l, new Uint8Array(l), new Uint16Array(l), new Float64Array(l), new Int32Array(l) ]), views = either.filter(x => !Array.isArray(x)), bytes = views.filter(x => x instanceof Uint8Array);
for (const x of either) keep('any of them', String.fromCharCode(...x) + String.fromCharCode.apply(null, x), [ ...listOf(x), ...listOf(x) ]);
for (const x of views) keep('any typed array', String.fromCharCode(...x) + String.fromCharCode.apply(null, x), [ ...listOf(x), ...listOf(x) ]);
for (const x of bytes) keep('after other codes', String.fromCharCode(num(67), 0x2604, ...x) + String.fromCharCode(num(67), ...x), [ 67, 0x2604, ...listOf(x), 67, ...listOf(x) ]);
for (const [ what, got, want ] of kept) same(what, got, want);

// not only numbers, in order, and what is read of a list that is changed meanwhile
const order = [], value = (name, x, f) => ({ valueOf() { order.push(name); f?.(); return x; } });
const mixed = [ '65' + cut, null, undefined, num(1) > 0, value('a', 66), , value('b', 0x2603), 67.5, [ 68 ], value('c', '69') ];
same('mixed', String.fromCharCode(...mixed), [ 65, 0, 0, 1, 66, 0, 0x2603, 67, 68, 69 ]);
same('mixed, apply', String.fromCharCode.apply(null, mixed), [ 65, 0, 0, 1, 66, 0, 0x2603, 67, 68, 69 ]);
same('their order', order.join(''), units('abcabc'));
const changed = [ 65, value('d', 66, () => { changed.length = 2; changed.push(90, 90, 90, 90, 90); }), 67, 300 ];
same('a list that is changed', String.fromCharCode(...changed), [ 65, 66, 67, 300 ]);
changed[1] = value('e', 66, () => { changed.length = 1; });
changed.length = 3; changed[2] = 0x2603;
same('a list that is changed, apply', String.fromCharCode.apply(null, changed), [ 65, 66, 0x2603 ]);
if (thrown(() => String.fromCharCode(...[ 65, num(1) > 0 ? Symbol('s') : 66 ])) !== 'TypeError') fail.push('a symbol is no number');
if (thrown(() => String.fromCharCode.apply(null, [ 65, num(1) > 0 ? 66n : 66 ])) !== 'TypeError') fail.push('a BigInt is no number');
if (thrown(() => String.fromCharCode(...new BigInt64Array(num(2)))) !== 'TypeError') fail.push('spread BigInts are no numbers');
if (thrown(() => String.fromCharCode.apply(null, new BigUint64Array(num(2)))) !== 'TypeError') fail.push('BigInts given to apply are no numbers');
same('none of them', String.fromCharCode(...new BigInt64Array(num(0))) + String.fromCharCode.apply(null, new BigUint64Array(num(0))), []);

// what else apply takes
same('nothing', String.fromCharCode.apply(null), []);
same('null', String.fromCharCode.apply(null, null), []);
same('undefined', String.fromCharCode.apply(null, num(1) > 0 ? undefined : [ 65 ]), []);
same('what is like a list', String.fromCharCode.apply(null, { length: num(3), 0: 65, 2: 0x2603, 3: 9 }), [ 65, 0, 0x2603 ]);
if (thrown(() => String.fromCharCode.apply(null, 'text' + cut)) !== 'TypeError') fail.push('a text is no list');
const walks = new Uint8Array([ 65, 66, 67 ]);
walks[Symbol.iterator] = function* () { yield 70; yield 0x2603; };
same('a typed array with an iterator', String.fromCharCode(...walks), [ 70, 0x2603 ]);
same('which apply does not ask', String.fromCharCode.apply(null, walks), [ 65, 66, 67 ]);

// arguments
function given() { return String.fromCharCode.apply(String, arguments); }
function spread() { return String.fromCharCode(...arguments); }
function rest(a, ...list) { return String.fromCharCode(a, ...list) + String.fromCharCode.apply(null, list); }
same('arguments', given(num(65), num(66)), [ 65, 66 ]);
same('no arguments', given(), []);
same('other arguments', given(num(65), '66' + cut, num(0x2603), null), [ 65, 66, 0x2603, 0 ]);
same('spread arguments', spread(num(65.5), num(0x436), num(66)), [ 65, 0x436, 66 ]);
same('the rest of them', rest(num(65), num(66), num(0x436)), [ 65, 66, 0x436, 66, 0x436 ]);
same('no rest', rest(num(65)), [ 65 ]);
same('from a list', given(...[ 65, 66, 67, 0x2603 ].map(num)), [ 65, 66, 67, 0x2603 ]);
// of a function that is called by code that doesn't know it
function applied() { return String.fromCharCode.apply(String, arguments); }
function spreads() { return String.fromCharCode(...arguments); }
const unknown = JSON.parse('{}' + cut);
unknown.applied = applied;
unknown.spreads = spreads;
for (const name of [ 'applied', 'spreads' ]) {
  const f = unknown[name + cut];
  same(name + ', nothing', f(), []);
  same(name + ', one', f(num(65)), [ 65 ]);
  same(name + ', bytes', f(num(65), num(66), '67' + cut), [ 65, 66, 67 ]);
  same(name + ', wider ones', f(num(65), num(0x2603), num(66), num(67), num(68)), [ 65, 0x2603, 66, 67, 68 ]);
}

// a buffer that shrinks, and one that is gone
const room = new ArrayBuffer(8, { maxByteLength: 16 }), view = new Uint8Array(room).fill(65), fixed = new Uint8Array(room, 2, 4);
same('before', String.fromCharCode(...view) + String.fromCharCode.apply(null, fixed), Array(12).fill(65));
room.resize(10);
same('longer', String.fromCharCode(...view) + String.fromCharCode.apply(null, view), [ 65, 65, 65, 65, 65, 65, 65, 65, 0, 0, 65, 65, 65, 65, 65, 65, 65, 65, 0, 0 ]);
room.resize(4);
same('shorter', String.fromCharCode(...view), [ 65, 65, 65, 65 ]);
same('out of its bounds', String.fromCharCode.apply(null, fixed), []);
if (thrown(() => String.fromCharCode(...fixed)) !== 'TypeError') fail.push('a typed array out of its bounds was iterated');
const resized = (n, spread) => {
  const buffer = new ArrayBuffer(8, { maxByteLength: 16 }), view = new Uint16Array(buffer, 2, 3);
  view[2] = 0x2603;
  buffer.resize(n);
  return spread ? String.fromCharCode(...view) : String.fromCharCode.apply(null, view);
};
same('still in its bounds', resized(num(12), true) + resized(num(8), false), [ 0, 0, 0x2603, 0, 0, 0x2603 ]);
same('no longer in its bounds', resized(num(7), false) + resized(num(0), false), []);
for (const n of [ 7, 0 ].map(num)) if (thrown(() => resized(n, true)) !== 'TypeError') fail.push(`a typed array out of the bounds of ${n} bytes was iterated`);
const moved = new Uint8Array([ 65, 66 ]);
structuredClone(moved.buffer, { transfer: [ moved.buffer ] });
same('gone', String.fromCharCode.apply(null, moved), []);
if (thrown(() => String.fromCharCode(...moved)) !== 'TypeError') fail.push('a typed array without a buffer was iterated');

if (fail.length) throw new Error(fail.join('\n'));
console.log('same');
