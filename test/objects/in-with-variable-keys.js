// `key in object` where only the running program knows the key
const run = process.argv.length > 0;
let count = 0;
const is = (what, got, want) => {
  count++;
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const has = (o, k) => k in o;
const err = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const cut = s => ('#' + s).slice(1);
const sym = Symbol('s');

class Up { get got() { throw new Error('ran'); } method() {} static made() {} }
class Down extends Up { field = 1; #own = 2; static is(o) { return #own in o; } }
const many = () => { const o = {}; for (let i = 0; i < 40; i++) o['k' + i] = i; delete o.k3; return o; };
const cases = [
  [ 'plain', () => ({ a: 1, u: undefined, 7: 1 }), { a: 1, u: 1, 7: 1, '7': 1, '07': 0, b: 0, toString: 1, constructor: 1, __proto__: 1, hasOwnProperty: 1 } ],
  [ 'empty', () => ({}), { a: 0, 0: 0, length: 0, valueOf: 1 } ],
  [ 'null as prototype', () => Object.assign(Object.create(null), { a: 1 }), { a: 1, toString: 0, __proto__: 0 } ],
  [ 'dictionary', many, { k0: 1, k3: 0, k39: 1, k40: 0, toString: 1, 3: 0 } ],
  [ 'inherited', () => Object.assign(Object.create({ up: 1, both: 2 }), { both: 3, own: 4 }), { up: 1, both: 1, own: 1, no: 0 } ],
  [ 'inherited dictionary', () => Object.create(many()), { k0: 1, k3: 0, k39: 1, no: 0, isPrototypeOf: 1 } ],
  [ 'instance', () => new Down(), { got: 1, method: 1, field: 1, made: 0, own: 0, '#own': 0 } ],
  [ 'class', () => Down, { made: 1, is: 1, prototype: 1, name: 1, length: 1, call: 1, field: 0 } ],
  [ 'accessors', () => ({ get g() { throw new Error('ran'); }, set s(v) {} }), { g: 1, s: 1, t: 0 } ],
  [ 'hidden', () => Object.defineProperty({}, 'h', { value: 1 }), { h: 1, i: 0 } ],
  [ 'array', () => [ 1, , 3 ], { 0: 1, 1: 0, 2: 1, 3: 0, '-1': 0, '1.5': 0, length: 1, push: 1, more: 0 } ],
  [ 'array with more', () => Object.assign([ 1 ], { more: 1 }), { 0: 1, 1: 0, more: 1, less: 0 } ],
  [ 'bytes', () => new Uint8Array(2), { 0: 1, 1: 1, 2: 0, '-0': 0, '1.5': 0, length: 1, set: 1, 'x': 0 } ],
  [ 'text', () => new String('ab'), { 0: 1, 1: 1, 2: 0, length: 1, slice: 1, x: 0 } ],
  [ 'function', () => function f() {}, { name: 1, length: 1, prototype: 1, apply: 1, x: 0 } ],
  [ 'arrow', () => () => 1, { name: 1, length: 1, prototype: 0, x: 0 } ],
  [ 'map', () => new Map([ [ 'a', 1 ] ]), { a: 0, size: 1, get: 1 } ],
  [ 'regexp', () => /a/g, { lastIndex: 1, source: 1, a: 0 } ],
  [ 'error', () => new Error('m'), { message: 1, cause: 0, stack: 1, name: 1 } ],
  [ 'proxy', () => new Proxy({ a: 1 }, { has: (t, k) => k === 'magic' || k in t }), { a: 1, magic: 1, b: 0, toString: 1 } ],
  [ 'proxy without traps', () => new Proxy({ a: 1 }, {}), { a: 1, magic: 0, toString: 1 } ],
  [ 'below a proxy', () => Object.assign(Object.create(new Proxy({ a: 1 }, { has: (t, k) => k === 'magic' || k in t })), { own: 1 }), { own: 1, a: 1, magic: 1, b: 0 } ],
  [ 'global', () => globalThis, { Object: 1, undefined: 1, nope: 0 } ]
];

for (const [ name, make, keys ] of cases) {
  const o = run ? make() : {};
  // again for what is remembered, with the key itself, with another text of the same, before and after a write
  for (let i = 0; i < 4; i++) for (const k in keys) {
    is(name + ' ' + k, has(o, k), keys[k] === 1);
    is(name + ' ' + k + ', cut', has(o, cut(k)), keys[k] === 1);
    if (String(+k) === k) is(name + ' ' + k + ', number', has(o, +k), keys[k] === 1);
  }
  is(name + ' symbol', has(o, sym), false);
  if (name === 'global') continue;
  o[sym] = 1;
  is(name + ' symbol then', has(o, sym), true);
  is(name + ' other symbol', has(o, Symbol('s')), false);
}

// keys that come and go, in the object and above it
{
  const up = { base: 1 }, o = Object.create(up), names = Array.from({ length: 60 }, (_, i) => 'n' + i % 30);
  const own = new Set(), above = new Set([ 'base' ]);
  let seed = 7;
  for (let i = 0; i < 4000; i++) {
    seed = seed * 16807 % 2147483647;
    const k = seed % 5 ? names[seed % 30] : cut(names[seed % 30]), there = seed % 3 ? o : up, set = seed % 3 ? own : above;
    if (seed % 11 === 0) { there[k] = i; set.add(k); }
    if (seed % 13 === 0) { delete there[k]; set.delete(k); }
    is('step ' + i, has(o, k), own.has(k) || above.has(k));
    is('step ' + i + ', above', has(up, k), above.has(k));
    is('step ' + i + ', own', Object.hasOwn(o, k), own.has(k));
  }
  is('nothing yet', has(o, 'zz') || has({}, 'zz'), false);
  Object.prototype.zz = 1;
  is('for all', has(o, 'zz') && has({}, 'zz') && has([], 'zz') && has(() => 1, 'zz'), true);
  delete Object.prototype.zz;
  is('no more', has(o, 'zz') || has({}, 'zz') || has([], 'zz'), false);
  Object.setPrototypeOf(o, { other: 1 });
  is('another prototype', has(o, 'other') && !has(o, 'base'), true);
  Object.setPrototypeOf(o, null);
  is('no prototype', has(o, 'other') || has(o, 'toString'), false);
}

// what isn't an object, what a key becomes, what runs first
{
  for (const x of [ null, undefined, 5, 'text', true, 5n, sym ]) for (const k of [ 'a', 'length', 0, sym ]) is('in a primitive', err(() => has(x, k)), 'TypeError');
  const log = [], key = name => ({ toString() { log.push(name); return name; } });
  is('object as key', has({ a: 1 }, key('a')) && !has({ a: 1 }, key('b')) && has([ 1 ], key('0')) && log.join() === 'a,b,0', true);
  is('no key', err(() => has({}, { toString: null, valueOf: null })), 'TypeError');
  is('its own error', err(() => has({}, { toString() { throw new RangeError(); } })), 'RangeError');
  is('nothing asked', err(() => has(null, key('c'))) + log.length, 'TypeError3');
  is('texts of values', [ null, undefined, true, 1.5, -0, 1e21, NaN, 10n ].map(k => has({ null: 1, undefined: 1, true: 1, '1.5': 1, 0: 1, '1e+21': 1, NaN: 1, 10: 1 }, k)).join(), 'true,true,true,true,true,true,true,true');
  const order = [], first = () => { order.push('key'); return 'a'; }, second = () => { order.push('object'); return { a: 1 }; };
  is('order', (first() in second()) + order.join(), 'truekey,object');
  is('private', Down.is(new Down()) && !Down.is({}), true);
  is('keys of proxies', (() => { const got = [], p = new Proxy({}, { has(t, k) { got.push(typeof k); return false; } }); has(p, 1); has(p, sym); has(p, 'a'); has(Object.create(p), 2); return got.join(); })(), 'string,symbol,string,string');
  // goes round forever
  const p = new Proxy({}, { has: (t, k) => k in p }), q = Object.create(new Proxy({}, { has: (t, k) => k in q }));
  is('round', err(() => has(p, 'a')) + err(() => has(q, 'a')), 'RangeErrorRangeError');
}
if (count < 13000) throw new Error('only ' + count);
