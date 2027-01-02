// maps and sets made from lists and from each other have room for what comes and take what is simply there at once.
// How many entries the first blocks have room for: 6, 12, 24, 48
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`); };
const SIZES = JSON.parse('[0,1,5,6,7,11,12,13,23,24,25,47,48,49,50,96,97,193,700]');

// n: how many different ones the list begins with
const checkSet = (what, set, list, n, missing) => {
  same(what + ' size', set.size, n);
  let i = 0;
  for (const x of set) same(`${what} at ${i}`, x, list[i++]);
  same(what + ' end', i, n);
  for (i = 0; i < n; i++) same(`${what} has ${i}`, set.has(list[i]), true);
  same(what + ' has more', set.has(missing), false);
};
const checkMap = (what, map, pairs, n, missing) => {
  same(what + ' size', map.size, n);
  let i = 0;
  for (const [ k, v ] of map) { same(`${what} key ${i}`, k, pairs[i][0]); same(`${what} value ${i}`, v, pairs[pairs.length - n + i][1]); i++; }
  same(what + ' end', i, n);
  for (i = 0; i < n; i++) same(`${what} get ${i}`, map.get(pairs[i][0]), pairs[pairs.length - n + i][1]);
  same(what + ' has more', map.has(missing), false);
};

for (const n of SIZES) for (const times of JSON.parse('[1,2,5]')) {
  const what = `${n} * ${times}:`, ints = [], doubles = [], short = [], long = [], objects = [], mixed = [], pairs = [], named = [], own = [];
  for (let i = 0; i < n; i++) own.push({ i });
  for (let i = 0; i < n * times; i++) {
    const k = i % n;
    ints.push(k * 3 - 40);
    doubles.push(k / 4 + .1);
    short.push('k' + k);
    long.push('a longer name of a key ' + k);
    objects.push(own[k]);
    mixed.push(k % 4 === 0 ? k : k % 4 === 1 ? 'm' + k : k % 4 === 2 ? own[k] : k + .5);
    pairs.push([ k * 5, i ]);
    named.push([ 'n' + k, own[i % 7 % n] ]);
  }
  const set = new Set(ints), names = new Map(named), numbers = new Map(pairs);
  checkSet(what + ' ints', set, ints, n, 1);
  checkSet(what + ' doubles', new Set(doubles), doubles, n, .25);
  checkSet(what + ' short', new Set(short), short, n, 'k');
  checkSet(what + ' long', new Set(long), long, n, 'a longer name of a key');
  checkSet(what + ' objects', new Set(objects), objects, n, { i: 0 });
  checkSet(what + ' mixed', new Set(mixed), mixed, n, 'm0');
  checkMap(what + ' numbers', numbers, pairs, n, 1);
  checkMap(what + ' names', names, named, n, 'n');

  // copies stay on their own
  const copy = new Set(set), other = new Map(names), again = new Map(new Map(numbers));
  checkSet(what + ' copy', copy, ints, n, 1);
  checkMap(what + ' copy of a map', other, named, n, 'n');
  checkMap(what + ' copy of a copy', again, pairs, n, 1);
  for (let i = 0; i < 60; i++) copy.add(i * 3 + 1), other.set('more' + i, own[0]), again.set(i * 5 + 1, i);
  same(what + ' more', copy.size + ' ' + other.size + ' ' + again.size, `${n + 60} ${n + 60} ${n + 60}`);
  for (let i = 0; i < 60; i++) same(what + ' has more', copy.has(i * 3 + 1) && other.has('more' + i) && again.get(i * 5 + 1) === i, true);
  for (let i = 0; i < n; i++) same(what + ' deleted', copy.delete(ints[i]) && other.delete(named[i][0]) && !copy.has(ints[i]) && !other.has(named[i][0]), true);
  same(what + ' left', copy.size + ' ' + [ ...copy ][0] + ' ' + [ ...other.keys() ][59], '60 1 more59');
  checkSet(what + ' the first one', set, ints, n, 1);
  checkMap(what + ' the first map', names, named, n, 'n');
}

// of ones with gaps, with replaced lists of keys and with room for more
for (const n of SIZES) for (const step of JSON.parse('[1,2,3,20]')) {
  const what = `${n} / ${step}:`, set = new Set(), map = new Map(), left = [], pairs = [];
  for (let i = 0; i < n; i++) set.add('g' + i), map.set(i, 'v' + i);
  for (let i = 0; i < n; i++) if (i % step === 0) set.delete('g' + i), map.delete(i); else left.push('g' + i), pairs.push([ i, 'v' + i ]);
  checkSet(what + ' gaps', new Set(set), left, left.length, 'g0');
  checkMap(what + ' gaps in a map', new Map(map), pairs, pairs.length, 0);
  for (let i = 0; i < n; i++) set.add('h' + i), map.set(-1 - i, 'w' + i), left.push('h' + i), pairs.push([ -1 - i, 'w' + i ]);
  checkSet(what + ' after more', new Set(set), left, left.length, 'g0');
  checkMap(what + ' map after more', new Map(map), pairs, pairs.length, 0);
  set.clear();
  same(what + ' cleared', new Set(set).size, 0);
  set.add('last');
  checkSet(what + ' after clear', new Set(set), [ 'last' ], 1, 'g1');
}

// one place that takes several kinds
{
  const a = new Set([ 1, 2 ]), b = new Set([ 'x' ]), list = [ 3, 3, 4 ], seen = [];
  for (const k of JSON.parse('[0,1,2,3,4]')) seen.push([ ...new Set(k === 0 ? a : k === 1 ? list : k === 2 ? null : k === 3 ? undefined : b) ].join());
  for (const k of JSON.parse('[0,1]')) seen.push([ ...new Set(k ? a : b) ].join());
  for (const k of JSON.parse('[0,1]')) seen.push([ ...new Set(k ? a : undefined) ].join(), [ ...new Set(k ? 'aba' : list) ].join());
  same('several kinds', seen.join('|'), '1,2|3,4|||x|x|1,2||3,4|1,2|a,b');
  for (const f of [ () => new WeakSet(new WeakSet()), () => new WeakMap(new WeakMap()), () => new Map(a), () => new WeakSet(a) ]) {
    let error = null;
    try { f(); } catch (e) { error = e; }
    same('nothing for this', error instanceof TypeError, true);
  }
  same('a set of pairs', new Map(new Set([ [ 1, 'one' ], [ 2, 'two' ] ])).get(2), 'two');
  same('pairs of a map', [ ...new Set(new Map([ [ 1, 'one' ], [ 2, 'two' ] ])) ].join('|'), '1,one|2,two');
  same('what else is given', new Set(undefined, [ 1, 2, 3 ]).size + new Map(null, [ [ 1, 2 ] ]).size, 0);
  // changed while it is gone over
  const walked = [], fresh = new Set(a);
  for (const x of fresh) { walked.push(x); if (x < 9) fresh.add(x + 3); fresh.delete(x - 1); }
  same('walked', walked.join() + '|' + [ ...fresh ].join(), '1,2,4,5,7,8,10,11|2,5,8,11');
}

// known until other code gets hold of them
const lent = JSON.parse('[1]').map(() => ({ into: (s, x) => { s.add(x); return s; }, put: (m, k, v) => m.set(k, v) }))[0];
{
  const source = new Set([ 1, 2 ]), copy = new Set(source);
  lent.into(source, 'text');
  const later = new Set(source), mine = new Set([ 5 ]), theirs = new Set(mine);
  lent.into(theirs, 'text');
  same('of a lent one', [ ...copy ].join() + '|' + [ ...later ].join() + '|' + [ ...mine ].join() + '|' + [ ...theirs ].join(), '1,2|1,2,text|5|5,text');
  const map = new Map([ [ 'a', { n: 1 } ] ]), second = new Map(map);
  lent.put(second, 'b', { n: 2 });
  second.get('a').n++;
  same('the same values', map.get('a').n + ' ' + map.size + ' ' + second.get('b').n, '2 1 2');
}

// nothing about these is known
const made = JSON.parse('[1]').map(() => ({
  set: x => new Set(x), map: x => new Map(x), weakSet: x => new WeakSet(x), weakMap: x => new WeakMap(x), grow: (x, k, y) => { x[k] += y; }, list: () => [], text: (k, x) => k % 3 ? x : 'text ' + k
}))[0];
for (const n of SIZES) for (const times of JSON.parse('[1,3]')) {
  const what = `unknown ${n} * ${times}:`, list = made.list(), glued = made.list(), pairs = made.list(), keys = made.list();
  for (let i = 0; i < n; i++) keys.push({ i });
  for (let i = 0; i < n * times; i++) {
    const k = i % n;
    list.push(made.text(k, k * 1.5));
    glued.push('text ');
    made.grow(glued, i, 'and what is glued to it ' + k);
    pairs.push([ made.text(k, k), i ]);
  }
  const set = made.set(list), map = made.map(pairs);
  checkSet(what + ' set', set, list, n, 'text');
  checkSet(what + ' glued', made.set(glued), glued, n, 'text');
  checkMap(what + ' map', map, pairs, n, 'text');
  checkSet(what + ' copy', made.set(set), list, n, 'text');
  checkMap(what + ' copy of a map', made.map(map), pairs, n, 'text');
  checkSet(what + ' union', set.union(made.set([ list[0] ])), n ? list : [ undefined ], n || 1, 'text');
  for (let i = 0; i < n; i += 2) set.delete(list[i]), map.delete(pairs[i][0]);
  checkSet(what + ' gaps', made.set(set), list.slice(0, n).filter((x, i) => i % 2), n >> 1, 'text');
  same(what + ' gaps in a map', [ ...made.map(map).values() ].join(), pairs.slice(-n || pairs.length).filter((x, i) => i % 2).map(p => p[1]).join());
  same(what + ' without', set.symmetricDifference(made.set(list)).size, n - (n >> 1));
  const weak = made.weakSet(keys), weakMap = made.weakMap(keys.map(k => [ k, k.i ])), weakCopy = made.weakSet(made.set(keys));
  same(what + ' weak', keys.every(k => weak.has(k) && weakCopy.has(k) && weakMap.get(k) === k.i) && !weak.has({}) && !weakMap.has({}), true);
}

// long texts that grew where they are
{
  const list = made.list(), pairs = made.list(), long = 'and more of it '.repeat(80);
  for (let i = 0; i < 9; i++) {
    const text = 'text ' + i % 3 + ' ', pair = made.list();
    list.push(text); pair.push(text, text); pairs.push(pair);
    for (let k = 0; k < 2; k++) made.grow(list, i, long), made.grow(pair, 0, long), made.grow(pair, 1, long);
  }
  const set = made.set(list), map = made.map(pairs), want = [ 0, 1, 2 ].map(i => 'text ' + i + ' ' + long + long);
  for (const x of [ set, made.set(set), map.keys(), map.values(), made.map(map).values() ]) same('grown', [ ...x ].join(), want.join());
  same('found', want.every(x => set.has(x) && map.get(x) === x), true);
}

// every kind of value, and elements that aren't there
{
  const big = JSON.parse('["1180591620717411303424"]').map(BigInt)[0], sign = Symbol('s');
  const all = made.list();
  all.push(-0, 0, NaN, undefined, 0 / 0, null, false, '', '0', 1n, 1, big, 2n ** 70n, sign, sign, true, 1.5, null);
  all.length += 2; // two holes
  all.push(-0);
  same('every kind', [ ...made.set(all) ].map(x => typeof x + String(x)).join(),
    'number0,numberNaN,undefinedundefined,objectnull,booleanfalse,string,string0,bigint1,number1,bigint1180591620717411303424,symbolSymbol(s),booleantrue,number1.5');
  same('zero', Object.is([ ...made.set(all) ][0], 0), true);
  same('as keys', [ ...made.map([ ...all ].map((x, i) => [ x, i ])).values() ].join(), '20,4,19,17,6,7,8,9,10,12,14,15,16');
  same('pairs', [ ...made.map([ [ 1 ], [ , 2 ], [], [ 3, 4, 5 ], { 0: 6, 1: 7 }, new String('ab'), new Int8Array([ 8, 9 ]) ]) ].join('|'), '1,|,|3,4|6,7|a,b|8,9');
  const list = [ 1, 2, 3 ], pair = [ 'key', 'value' ], ran = [];
  Object.defineProperty(list, 1, { get() { ran.push('get'); list.push(4, 5); list[2] = 'set'; return 'got'; } });
  same('a getter', [ ...made.set(list) ].join(), '1,got,set,4,5');
  Object.defineProperty(pair, 1, { get() { ran.push('value'); rest.length = 3; return 'asked'; } });
  const first = [ , 'second' ];
  Object.defineProperty(first, 0, { get() { ran.push('key'); return 'first'; } });
  const rest = [ [ 1, 2 ], first, pair, [ 3, 4 ] ];
  same('getters of pairs', [ ...made.map(rest) ].join('|') + ran.join(), '1,2|first,second|key,askedget,key,value');
  for (const bad of [ [ 1 ], [ [ 1, 2 ], null ], [ [ 1, 2 ], , ], [ [ 1, 2 ], 'ab' ] ]) {
    let error = null;
    try { made.map(bad); } catch (e) { error = e; }
    same('no pairs', error instanceof TypeError, true);
  }
}

console.log('ok');
