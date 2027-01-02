// Map, Set, WeakMap and WeakSet share a hash table written in c
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

let seed = 12345;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };

const wide = '\u2713';
const narrowed = s => (wide + s).slice(1); // stored with two bytes per character, equal to s
const objects = [], symbols = [], functions = [ () => 1, function f() {}, class A {}, Math.max ];
for (let i = 0; i < 50; i++) objects.push({ i }), symbols.push(Symbol('s' + i));

const randomKey = range => {
  const k = random(range);
  switch (random(13)) {
    case 0: return k;
    case 1: return -k;
    case 2: return k + 0.5;
    case 3: return k * 4294967296;
    case 4: return 'k' + k;
    case 5: return 'a longer key that takes several steps ' + k;
    case 6: return wide + k;
    case 7: return narrowed('k' + k);
    case 8: return objects[k % 50];
    case 9: return symbols[k % 50];
    case 10: return BigInt(k) - 20n;
    case 11: return (BigInt(k) << 70n) * (k & 1 ? 1n : -1n);
    default: return [ true, false, undefined, null, NaN, Infinity, 0, -0, '', ...functions ][k % 13];
  }
};

// random operations, compared with a list
const compare = (range, steps) => {
  const map = new Map(), set = new Set(), list = [];
  for (let s = 0; s < steps; s++) {
    const k = randomKey(range), op = random(8), step = ' at step ' + s + ' of ' + range;
    const at = list.findIndex(e => e[0] === k || (k !== k && e[0] !== e[0]));
    if (op < 4) {
      check('set returns the map' + step, map.set(k, s), map);
      set.add(k);
      if (at < 0) list.push([ k === 0 ? 0 : k, s ]);
        else list[at][1] = s;
    } else if (op === 7) {
      check('map delete' + step, map.delete(k), at >= 0);
      check('set delete' + step, set.delete(k), at >= 0);
      if (at >= 0) list.splice(at, 1);
    } else {
      check('get' + step, map.get(k), at < 0 ? undefined : list[at][1]);
      check('has' + step, map.has(k) && set.has(k), at >= 0);
    }
    check('sizes' + step, map.size + ' ' + set.size, list.length + ' ' + list.length);
  }

  let i = 0;
  for (const [ k, v ] of map) check('key ' + i, k, list[i][0]), check('value ' + i, v, list[i++][1]);
  i = 0;
  for (const k of set) check('entry ' + i, k, list[i++][0]);
  check('entries', i, list.length);
};
compare(3, 2000);
compare(20, 5000);
compare(300, 8000);
compare(100000, 4000);

// zeros
check('-0 becomes 0 in maps', new Map([ [ -0, 1 ] ]).keys().next().value, 0);
check('-0 becomes 0 in sets', [ ...new Set([ -0 ]) ][0], 0);
check('get(-0)', new Map([ [ 0, 'z' ] ]).get(-0), 'z');

// equal content, stored differently
for (let n = 0; n < 40; n++) {
  const s = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJ'.slice(0, n);
  check('two bytes per character, length ' + n, new Map([ [ s, n ] ]).get(narrowed(s)), n);
  check('one byte per character, length ' + n, new Map([ [ narrowed(s), n ] ]).get(s), n);
  check('longer than ' + n, new Set([ s ]).has(s + ' '), false);
}
check('negative BigInt', new Map([ [ -5n, 1 ] ]).get(2n - 7n), 1);
check('shrunk BigInt', new Set([ 5n ]).has((5n << 80n) >> 80n), true);
check('BigInt and number', new Set([ 5n, '5' ]).has(5), false);

// many keys of one kind, which a weak hash would put into the same places
const kinds = {
  integers: i => i, 'multiples of 1024': i => i * 1024, 'multiples of 2 ** 40': i => i * 2 ** 40, fractions: i => i / 7, tiny: i => i * 1e-300,
  'short strings': i => i.toString(36), 'long strings': i => 'prefix/that/is/shared/' + i + '/suffix', 'wide strings': i => wide + i,
  objects: i => ({ i }), BigInts: i => BigInt(i) * 10n ** 20n
};
for (const kind in kinds) {
  const keys = [], map = new Map();
  for (let i = 0; i < 5000; i++) keys.push(kinds[kind](i));
  for (let i = 0; i < 5000; i++) map.set(keys[i], i);
  for (let i = 0; i < 5000; i += 3) check('delete ' + kind, map.delete(keys[i]), true);
  for (let i = 0; i < 5000; i += 6) map.set(keys[i], -i);
  for (let i = 0; i < 5000; i++) check(kind + ' ' + i, map.get(keys[i]), i % 3 ? i : i % 6 ? undefined : -i);
}

// changes while iterating
const m = new Map([ [ 1, 'a' ], [ 2, 'b' ], [ 3, 'c' ] ]), seen = [];
for (const [ k, v ] of m) {
  seen.push(k + v);
  if (k < 20) m.set(k + 10, v + k);
  if (k % 2) m.delete(k);
  if (seen.length === 5) for (let i = 100; i < 160; i++) m.set(i, '.'); // grows
  if (seen.length === 7) for (let i = 101; i < 160; i++) m.delete(i); // shrinks
  if (seen.length === 8) m.set(500, 'last');
}
check('map changed while iterating', seen.join(), '1a,2b,3c,11a1,12b2,13c3,21a111,22b212,100.,23c313,500last');
const s = new Set([ 1, 2, 3 ]), order = [];
s.forEach(x => { order.push(x); if (x < 30) s.add(x + 7); if (x === 8) s.delete(9); if (x === 15) { s.clear(); s.add(99); } });
check('set changed in forEach', order.join(), '1,2,3,8,10,15,99');

// a queue: every entry leaves again, so the table is cleaned up many times
const queue = new Map();
let total = 0;
for (let i = 0; i < 30000; i++) {
  queue.set('q' + i, i);
  if (queue.size > 100) { const k = queue.keys().next().value; total += queue.get(k); queue.delete(k); }
}
check('queue', [ queue.size, total, queue.keys().next().value ].join(), [ 100, 29899 * 29900 / 2, 'q29900' ].join());

// weak containers, with enough garbage for many collections
const weak = new WeakMap(), weakSet = new WeakSet(), kept = [];
for (let i = 0; i < 40000; i++) {
  const key = { i, pad: [ i, i + 1 ] };
  weak.set(key, { i });
  weakSet.add(key);
  if (i % 50 === 0) kept.push(key);
  if (i % 4000 === 3999) for (const k of kept) {
    check('weak value ' + k.i, weak.get(k).i, k.i);
    check('weak key ' + k.i, weakSet.has(k), true);
  }
}
for (const k of kept) check('weak delete', weak.delete(k) && !weak.has(k) && weakSet.has(k), true);
check('unknown key', weak.has({}) || weakSet.has({}), false);

// every NaN is the same key, whatever its bits are
const nans = [ NaN, -NaN, 0 / 0, Infinity - Infinity, Math.sqrt(-1), Number('x'), -undefined ];
for (const bits of [ 0xfff8000000000001n, 0x7ff0000000000001n, 0xffffffffffffffffn ]) nans.push(new Float64Array(new BigUint64Array([ bits ]).buffer)[0]);
for (const a of nans) for (const last of nans) {
  const m = new Map([ [ a, 1 ] ]), s = new Set([ a ]);
  for (const b of nans) check('NaN key', m.get(b) === 1 && m.has(b) && s.has(b), true);
  for (const b of nans) { m.set(b, 2); s.add(b); }
  check('NaN keys', `${m.size} ${s.size} ${[ ...m ].join()} ${[ ...s ].join()}`, '1 1 NaN,2 NaN');
  check('delete NaN', m.delete(last) && s.delete(last), true);
  for (const b of nans) check('deleted NaN', m.has(b) || s.has(b) || m.delete(b) || s.delete(b), false);
}

console.log('ok');
