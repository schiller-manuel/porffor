'use strict';
// o[k] of typed arrays and strings behind names of unknown type: every kind of element, in every state of its buffer, with keys that are no index
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const show = x => typeof x === 'bigint' ? `${x}n` : typeof x === 'string' ? `'${x}'` : Object.is(x, -0) ? '-0' : String(x);
const attempt = f => { try { return show(f()); } catch (e) { return e.name; } };

const kinds = [ Uint8ClampedArray, Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float16Array, Float32Array, Float64Array, BigUint64Array, BigInt64Array ];
const states = {
  plain: K => fill(new K(3)),
  part: K => fill(new K(new ArrayBuffer(64), 8, 3)),
  growing: K => { const o = fill(new K(new ArrayBuffer(K.BYTES_PER_ELEMENT * 3, { maxByteLength: 64 }))); o.buffer.resize(K.BYTES_PER_ELEMENT * 4); return o; },
  shortened: K => { const o = fill(new K(new ArrayBuffer(64, { maxByteLength: 64 }), 8, 3)); o.buffer.resize(16); return o; },
  detached: K => { const o = fill(new K(3)); o.buffer.transfer(); return o; }
};
const fill = o => { const big = typeof o[0] === 'bigint'; for (let i = 0; i < 3; i++) o[i] = big ? BigInt(i + 5) : i + 5; return o; };
if (new ArrayBuffer(8).transferToImmutable) states.fixed = K => { const o = fill(new K(3)); return new K(o.buffer.transferToImmutable()); };

const keys = [ 0, 2, 3, -0, -1, 0.5, NaN, 2 ** 31, 2 ** 32, '1', '-0', 'x', true ];
const values = [ 1, 300, -1.5, -0, NaN, 2 ** 32 + 7, 1e300, '7', null, undefined, true, { valueOf: () => 9 }, 3n, 2n ** 70n, Symbol() ];
// Reflect.set gives false instead of an error for values that are no BigInts
const toBig = v => { const x = v !== null && typeof v === 'object' ? v.valueOf() : v; if (x == null || typeof x === 'number' || typeof x === 'symbol') throw new TypeError('no BigInt'); return BigInt(x); };
const write = (o, k, v) => {
  if (o.constructor.name.includes('Big') && k !== 'x' && k !== true) toBig(v);
  if (!Reflect.set(o, k, v, o)) throw new TypeError('not writable');
  return v;
};
const change = f => (o, k, v) => write(o, k, f(Reflect.get(o, k), v));
const number = x => typeof x === 'bigint' ? x : Number(x), one = x => typeof x === 'bigint' ? 1n : 1;
const forms = [
  [ 'get', (o, k) => o[k], (o, k) => Reflect.get(o, k) ],
  [ 'get in a loop', (o, k) => { let r; for (let i = 0; i < 2; i++) r = o[k]; return r; }, (o, k) => Reflect.get(o, k) ],
  [ 'set', (o, k, v) => o[k] = v, write ],
  [ 'set in a loop', (o, k, v) => { for (let i = 0; i < 2; i++) o[k] = v; return v; }, write ],
  [ '+=', (o, k, v) => o[k] += v, change((x, v) => x + v) ],
  [ '+=, unused', (o, k, v) => { o[k] += v; return v; }, (o, k, v) => { change((x, v) => x + v)(o, k, v); return v; } ],
  [ '*=', (o, k, v) => o[k] *= v, change((x, v) => x * v) ],
  [ '|= in a loop', (o, k, v) => { for (let i = 0; i < 2; i++) o[k] |= v; return v; }, (o, k, v) => { for (let i = 0; i < 2; i++) change((x, v) => x | v)(o, k, v); return v; } ],
  [ '-= 1', (o, k) => o[k] -= 1, change(x => x - 1) ],
  [ 'x++', (o, k) => o[k]++, (o, k) => { const old = number(Reflect.get(o, k)); write(o, k, old + one(old)); return old; } ],
  [ '--x', (o, k) => --o[k], change(x => number(x) - one(number(x))) ],
  [ 'x-- in a loop', (o, k) => { for (let i = 0; i < 2; i++) o[k]--; }, (o, k) => { for (let i = 0; i < 2; i++) change(x => number(x) - one(number(x)))(o, k); } ]
];
for (const K of kinds) for (const state in states) for (const k of keys) for (const [ name, form, general ] of forms) for (const v of form.length < 3 ? [ 0 ] : values) {
  const a = states[state](K), b = states[state](K);
  const what = `${name} of ${K.name}, ${state}, ${show(k)}, ${String(v)}`;
  same(what, attempt(() => form(a, k, v)), attempt(() => general(b, k, v)));
  same(what + ', afterwards', Object.keys(a).map(x => `${x}: ${show(a[x])}`).join(), Object.keys(b).map(x => `${x}: ${show(b[x])}`).join());
}

// NaNs whose bits look like other values
const get = (o, k) => o[k], add = (o, k, v) => o[k] += v, bump = (o, k) => { o[k]++; return o[k]; };
for (const [ Bits, K, all ] of [ [ BigUint64Array, Float64Array, 2n ** 64n - 1n ], [ Uint32Array, Float32Array, 2 ** 32 - 1 ], [ Uint16Array, Float16Array, 2 ** 16 - 1 ] ]) {
  const odd = new K(new Bits([ all, all, all ]).buffer);
  for (const [ what, got ] of [ [ 'read', get(odd, 0) ], [ '+=', add(odd, 0, 1) ], [ '++', bump(odd, 1) ], [ 'in a list', [ get(odd, 2) ][0] ] ]) {
    same(`${what} of an odd NaN`, got, NaN);
    same(`${what} of an odd NaN, its type`, typeof got, 'number');
  }
}

// characters
const half = 'ab', texts = [ 'abc', 'aéc', 'a€c', half + String.fromCharCode(99), `${half}€`, '', 'x'.repeat(300) ];
const char = (s, k) => s[k], chars = (s, k) => { let r = ''; for (let i = 0; i < 2; i++) r += s[k]; return r; };
for (const s of texts) for (const k of [ ...keys, 299, 'length' ]) {
  const want = Object.is(k, -0) ? s.charAt(0) || undefined : Reflect.get(Object(s), k);
  same(`character ${show(k)} of ${s}`, char(s, k), want);
  same(`character ${show(k)} of ${s} in a loop`, chars(s, k), `${want}${want}`);
}
same('writing a character', attempt(() => { const s = [ 'abc' ][0]; return s[outer(0)] = 'x'; }), 'TypeError');
function outer(x) { return x; }

// types told apart by one jump, large BigInts have a tag of their own
const name = x => { switch (typeof x) { case 'bigint': return 'big'; case 'string': return 'text'; case 'object': return 'object'; case 'boolean': return 'truth'; case 'symbol': return 'symbol'; case 'function': return 'function'; case 'undefined': return 'none'; default: return 'number'; } };
const text = x => `${x.toString()} ${x[0]} ${x.length}`;
for (const [ x, want, more ] of [ [ 5n, 'big', '5 undefined undefined' ], [ -5n, 'big', '-5 undefined undefined' ], [ 2n ** 80n, 'big', '1208925819614629174706176 undefined undefined' ], [ 'é', 'text', 'é é 1' ],
  [ '€', 'text', '€ € 1' ], [ true, 'truth', 'true undefined undefined' ], [ 1.5, 'number', '1.5 undefined undefined' ], [ NaN, 'number', 'NaN undefined undefined' ], [ [ 7 ], 'object', '7 7 1' ],
  [ new Uint8Array(1), 'object', '0 0 1' ], [ /a/, 'object', '/a/ undefined undefined' ], [ { length: 2, 0: 'y', toString: () => 'x' }, 'object', 'x y 2' ] ]) {
  same(`type of ${more}`, name(x), want);
  same(`methods of ${more}`, text(x), more);
}
same('type of undefined', name(undefined), 'none');
same('type of null', name(null), 'object');
same('type of a function', name(outer), 'function');
console.log('ok');
