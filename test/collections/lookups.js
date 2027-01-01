// lookups and changes of maps and sets are written into the code that asks for them
function check(actual, expected, what) {
  if (!Object.is(actual, expected)) throw new Error(`${what}: got ${String(actual)}, expected ${String(expected)}`);
}
const throws = (f, name, what) => {
  let e = null;
  try { f(); } catch (x) { e = x; }
  check(e?.constructor.name, name, what);
};

// not known when compiling
const n = process.argv.length, zero = n - n, nan = zero / zero, symbol = Symbol('s'), object = { n };
const text = 'abcdefghijklmnopqrstuvwxyz'.slice(zero), wide = '\u2713' + text;

// the same key, as a constant and in all the ways it can be stored
for (const others of [ 0, 5, 7, 40, 700 ]) {
  const map = new Map(), set = new Set(), at = `next to ${others}: `;
  const fill = () => { for (let i = 0; i < others; i++) map.set(`other ${i}`, i).set(i + 1000, i), set.add(`other ${i}`).add(i + 1000); };
  fill();
  const one = (what, has, get, put, drop) => {
    check(has(), false, at + what + ' before');
    check(get(), undefined, at + what + ' no value');
    check(put(1), map, at + what + ' gives the map');
    check(has(), true, at + what + ' after');
    check(get(), 1, at + what + ' value');
    put(2);
    check(get(), 2, at + what + ' next value');
    check(map.size, others * 2 + 1, at + what + ' size');
    check(set.size, others * 2 + 1, at + what + ' size of the set');
    check(drop(), true, at + what + ' delete');
    check(drop(), false, at + what + ' delete again');
    check(has(), false, at + what + ' at the end');
    check(map.size + set.size, others * 4, at + what + ' size at the end');
  };
  one('no text', () => map.has('') && set.has(text.slice(26)), () => map.get(''), v => (set.add(''), map.set(text.slice(26), v)), () => map.delete('') && set.delete(''));
  one('a letter', () => map.has('c') && set.has(text[2]), () => map.get(text[2]), v => (set.add(text[2]), map.set('c', v)), () => map.delete(text[2]) && set.delete('c'));
  one('eight letters', () => map.has('abcdefgh') && set.has(text.slice(0, 8)), () => map.get(wide.slice(1, 9)), v => (set.add('abcdefgh'), map.set(text.slice(0, 8), v)), () => map.delete('abcdefgh') && set.delete('abcdefgh'));
  one('all letters', () => map.has('abcdefghijklmnopqrstuvwxyz') && set.has(text), () => map.get(wide.slice(1)), v => (set.add(wide.slice(1)), map.set(text, v)), () => map.delete(text) && set.delete(text));
  one('a sign', () => map.has('\u2713') && set.has(wide[0]), () => map.get(wide[0]), v => (set.add('\u2713'), map.set(wide[0], v)), () => map.delete('\u2713') && set.delete('\u2713'));
  one('signs', () => map.has('\u2713abcdefghijklmnopqrstuvwxyz') && set.has(wide), () => map.get('\u2713' + text), v => (set.add(wide), map.set(wide, v)), () => map.delete(wide) && set.delete(wide));
  one('zero', () => map.has(0) && set.has(zero), () => map.get(-zero), v => (set.add(-0), map.set(-0, v)), () => map.delete(zero) && set.delete(0));
  one('an integer', () => map.has(7) && set.has(zero + 7), () => map.get(zero + 7), v => (set.add(7), map.set(zero + 7, v)), () => map.delete((zero + 14) / 2) && set.delete(7));
  one('a fraction', () => map.has(.5) && set.has((zero + 1) / 2), () => map.get(.5), v => (set.add(.5), map.set((zero + 1) / 2, v)), () => map.delete(.5) && set.delete(.5));
  one('large', () => map.has(2 ** 31) && set.has((zero + 2) ** 31), () => map.get(2147483648), v => (set.add(2 ** 31), map.set((zero + 2) ** 31, v)), () => map.delete(2 ** 31) && set.delete(2 ** 31));
  one('negative', () => map.has(-1) && set.has(zero - 1), () => map.get(~zero), v => (set.add(-1), map.set(zero - 1, v)), () => map.delete(-1) && set.delete(-1));
  one('NaN', () => map.has(NaN) && set.has(nan), () => map.get(-nan), v => (set.add(nan), map.set(NaN, v)), () => map.delete(nan) && set.delete(NaN));
  one('undefined', () => map.has(undefined) && set.has(), () => map.get(), v => (set.add(), map.set(undefined, v)), () => map.delete() && set.delete(undefined));
  one('null', () => map.has(null) && set.has(null), () => map.get(null), v => (set.add(null), map.set(null, v)), () => map.delete(null) && set.delete(null));
  one('true', () => map.has(true) && set.has(zero === 0), () => map.get(n > 0), v => (set.add(true), map.set(zero === 0, v)), () => map.delete(true) && set.delete(n > 0));
  one('false', () => map.has(false) && set.has(zero > 0), () => map.get(n < 0), v => (set.add(false), map.set(zero > 0, v)), () => map.delete(false) && set.delete(n < 0));
  one('a symbol', () => map.has(symbol) && set.has(symbol), () => map.get(symbol), v => (set.add(symbol), map.set(symbol, v)), () => map.delete(symbol) && set.delete(symbol));
  one('an object', () => map.has(object) && set.has(object), () => map.get(object), v => (set.add(object), map.set(object, v)), () => map.delete(object) && set.delete(object));
  one('a function', () => map.has(check) && set.has(check), () => map.get(check), v => (set.add(check), map.set(check, v)), () => map.delete(check) && set.delete(check));
  one('a BigInt', () => map.has(5n) && set.has(BigInt(zero + 5)), () => map.get(BigInt(zero + 5)), v => (set.add(5n), map.set(BigInt(zero + 5), v)), () => map.delete(5n) && set.delete(5n));
  one('a large BigInt', () => map.has(1n << 90n) && set.has(BigInt(zero + 1) << 90n), () => map.get(BigInt(zero + 2) << 89n), v => (set.add(1n << 90n), map.set(BigInt(zero + 1) << 90n, v)), () => map.delete(1n << 90n) && set.delete(1n << 90n));
  // undefined and an absent value are the same only for get
  map.set('k', undefined);
  check(map.get('k'), undefined, at + 'undefined');
  check(map.has('k'), true, at + 'has undefined');
  map.clear(); set.clear();
  check(map.has('k') || map.has('other 1') || set.has('other 1') || set.has(1001), false, at + 'after clear');
  check(map.size + set.size, 0, at + 'size after clear');
  fill();
  check(map.size + set.size, others * 4, at + 'filled again');
}

// values that look like the end of something
const values = [ 0, zero, -0, -zero, nan, undefined, null, zero > 0, '', 0n ];
const kept = new Map(), numbers = new Map(), weak = new WeakMap(), keys = [];
for (let i = 0; i < values.length; i++) {
  keys.push({ i });
  kept.set(i, values[i]);
  weak.set(keys[i], values[i]);
}
for (let i = 0; i < 20; i++) numbers.set(i, i % 3 ? i % 3 - 1 : -zero);
let at = 0;
for (const v of kept.values()) check(v, values[at++], `value ${at} in a loop`);
check(at, values.length, 'values in a loop');
at = 0;
kept.forEach((v, k) => { check(k, at, 'key in forEach'); check(v, values[at++], `value ${at} in forEach`); });
check(at, values.length, 'values in forEach');
[ ...kept.values() ].forEach((v, i) => check(v, values[i], `value ${i} in a list`));
[ ...kept ].forEach((e, i) => check(e[1], values[i], `value ${i} in pairs`));
Array.from(new Map(kept).values()).forEach((v, i) => check(v, values[i], `value ${i} in a copy`));
for (let i = 0; i < values.length; i++) {
  check(kept.get(i), values[i], `value ${i}`);
  check(weak.get(keys[i]), values[i], `weak value ${i}`);
  check(weak.has(keys[i]), true, `weak key ${i}`);
}
at = 0;
for (const [ k, v ] of numbers) check(v, k % 3 ? k % 3 - 1 : -0, `number ${k}`), at++;
check(at, 20, 'numbers');
check(Object.is([ ...new Set([ -zero ]) ][0], 0), true, '-0 in a set');
check(Object.is([ ...new Map([ [ -zero, -zero ] ]) ][0][1], -0), true, '-0 as a value');

// the receiver isn't known, or is none
const own = { size: 3, has: k => `own has ${k}`, get(k) { return this.size + k; }, set: (k, v) => k + v, delete: () => 'own delete' };
for (const [ x, i ] of [ [ new Map([ [ 1, 'one' ] ]), 0 ], [ own, 1 ] ]) {
  check(x.has(1), [ true, 'own has 1' ][i], 'unknown has');
  check(x.get(1), [ 'one', 4 ][i], 'unknown get');
  check(x.set(2, 3), i ? 5 : x, 'unknown set');
  check(x.size, i ? 3 : 2, 'unknown size');
  check(x.delete(1), [ true, 'own delete' ][i], 'unknown delete');
  check(x.size, i ? 3 : 1, 'unknown size after delete');
}
const map = new Map([ [ 'a', 1 ], [ 'b', 2 ] ]), set = new Set([ 'a' ]);
check(Map.prototype.get.call(map, 'b'), 2, 'get through call');
check(Map.prototype.has.apply(map, [ 'c' ]), false, 'has through apply');
check(Reflect.apply(Set.prototype.has, set, [ 'a' ]), true, 'has through Reflect.apply');
check([ 'a', 'b', 'c' ].map(map.get, map).join(), '1,2,', 'get as a callback');
check([ 'a', 'b' ].filter(set.has, set).join(), 'a', 'has as a callback');
check(Object.getOwnPropertyDescriptor(Map.prototype, 'size').get.call(map), 2, 'size through the getter');
for (const x of [ set, {}, new WeakMap(), null, undefined, 1, 'a' ]) {
  throws(() => Map.prototype.get.call(x, 'a'), 'TypeError', 'get of another thing');
  throws(() => Map.prototype.set.call(x, 'a', 1), 'TypeError', 'set of another thing');
  throws(() => Object.getOwnPropertyDescriptor(Map.prototype, 'size').get.call(x), 'TypeError', 'size of another thing');
}
throws(() => Set.prototype.has.call(map, 'a'), 'TypeError', 'has of a map');
throws(() => new WeakMap().set('a', 1), 'TypeError', 'a text in a weak map');
throws(() => new WeakSet().add(n), 'TypeError', 'a number in a weak set');
check(new WeakMap().get('a'), undefined, 'a text is in no weak map');
check(new WeakSet().has(n) || new WeakMap().delete(n), false, 'a number is in no weak set');

// everything is evaluated once and in order, also when there is no map
let order = '';
const say = (what, x) => (order += what, x);
say('m', map).set(say('k', 'z'), say('v', 5));
check(say('m', map).get(say('k', 'z')) + say('+', 1), 6, 'value');
say('m', map).delete(say('k', 'z'), say('x', 0));
check(order, 'mkvmk+mkx', 'order');
order = '';
const none = n > 1000 ? map : null;
throws(() => none.get(say('k', 1)), 'TypeError', 'get of null');
check(order, '', 'nothing is evaluated for null');

// a value that changes the map it goes into
map.set('c', (map.delete('a'), map.set('d', 4), map.size));
check([ ...map ].join(' '), 'b,2 d,4 c,2', 'changed by the value');
check(map.set('e', map.get('e') ?? map.size).get('e'), 3, 'the size before');

// subclasses, and methods of its own
class Counter extends Map {
  asked = 0;
  get(k) { this.asked++; return super.get(k) ?? 0; }
  add(k) { return this.set(k, this.get(k) + 1); }
}
const counter = new Counter([ [ 'x', 4 ] ]);
for (const c of 'xyzzy') counter.add(c);
check([ ...counter ].join(' '), 'x,5 y,2 z,2', 'subclass');
check(counter.asked, 5, 'own get');
check(counter.size, 3, 'inherited size');
check(Map.prototype.get.call(counter, 'q'), undefined, 'the inherited get');
const special = new Map([ [ 1, 1 ] ]);
special.get = k => `special ${k}`;
check(special.get(1), 'special 1', 'own property');
check(special.has(1), true, 'the others stay');
delete special.get;
check(special.get(1), 1, 'own property deleted');

console.log('ok');
