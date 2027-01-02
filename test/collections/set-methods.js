// union, intersection and the others compared with lists, for members of all kinds, small and large sets, with deleted members in between
const assert = (ok, what) => { if (!ok) throw new Error(what); };
let seed = 20250117;
const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };
const things = [], marks = [];
for (let i = 0; i < 400; i++) { things.push({ i }); marks.push(Symbol('mark ' + i)); }

// the same number gives the same member, texts and large integers are made anew each time
const kinds = {
  integers: i => i === 0 ? -0 : i,
  numbers: i => i === 0 ? NaN : i % 3 === 0 ? i / 8 : i % 3 === 1 ? -i : i * 2 ** 40,
  texts: i => 'key' + i,
  long: i => 'a somewhat longer key with the number ' + i,
  wide: i => '\u03b1\u03b2' + i,
  bigints: i => i % 2 === 0 ? BigInt(i) : BigInt(i) << 70n,
  objects: i => things[i % 400],
  symbols: i => marks[i % 400],
  mixed: i => [ i, String(i), BigInt(i), things[i % 400], '\u20ac' + i, i % 2 === 0, i % 4 === 0 ? null : undefined, marks[i % 400], i + .5, 'another long text that ends in ' + i ][i % 10]
};
const same = (x, y) => x === y || x !== x && y !== y;
const holds = (list, x) => list.some(y => same(x, y));
const without = (list, others) => list.filter(x => !holds(others, x));
const within = (list, others) => list.filter(x => holds(others, x));
const model = {
  union: (a, b) => [ ...a, ...without(b, a) ],
  intersection: (a, b) => a.length <= b.length ? within(a, b) : within(b, a),
  difference: (a, b) => without(a, b),
  symmetricDifference: (a, b) => [ ...without(a, b), ...without(b, a) ],
  isSubsetOf: (a, b) => without(a, b).length === 0,
  isSupersetOf: (a, b) => without(b, a).length === 0,
  isDisjointFrom: (a, b) => within(a, b).length === 0
};
const methods = {
  union: (a, b) => a.union(b), intersection: (a, b) => a.intersection(b), difference: (a, b) => a.difference(b), symmetricDifference: (a, b) => a.symmetricDifference(b),
  isSubsetOf: (a, b) => a.isSubsetOf(b), isSupersetOf: (a, b) => a.isSupersetOf(b), isDisjointFrom: (a, b) => a.isDisjointFrom(b)
};
const show = x => typeof x === 'object' && x !== null ? 'object ' + x.i : typeof x === 'bigint' ? x + 'n' : String(x);
const check = (set, list, what) => {
  assert(set.size === list.length, `${what}: ${set.size} members instead of ${list.length}`);
  let k = 0;
  for (const x of set) {
    assert(same(x, list[k]) && !Object.is(x, -0), `${what}: ${show(x)} at ${k}, not ${show(list[k])}`);
    k++;
  }
  assert(k === list.length, `${what}: only ${k} of ${list.length}`);
  for (const x of list) assert(set.has(x), `${what}: ${show(x)} isn't found`);
};

// some members out of a number of them, a part of them deleted again, some of these added once more
const make = (n, of, member, deletes) => {
  const set = new Set(), list = [];
  const drop = x => { if (set.delete(x)) list.splice(list.findIndex(y => same(x, y)), 1); };
  const put = x => { if (!holds(list, x)) list.push(x === 0 ? 0 : x); set.add(x); };
  for (let i = 0; i < n; i++) put(member(rnd(of)));
  if (deletes) {
    for (let i = rnd(n + 1); i > 0; i--) drop(member(rnd(of)));
    for (let i = rnd(4); i > 0; i--) put(member(rnd(of)));
    if (rnd(4) === 0) for (let i = 0; i < of; i++) if (rnd(8) !== 0) drop(member(i));
  }
  return { set, list };
};

const compare = (a, b, how, what) => {
  for (const name in methods) {
    const got = methods[name](a.set, how(b)), want = model[name](a.list, b.list);
    if (typeof want === 'boolean') { assert(got === want, `${what} ${name}: ${got}`); continue; }
    check(got, want, `${what} ${name}`);
    // it can be used like any other one, the others don't change with it
    if (want.length > 0) { const x = want[rnd(want.length)]; assert(got.delete(x) && !got.has(x), `${what} ${name}: can't delete`); got.add(x); }
    for (let i = 0; i < 9; i++) got.add('new ' + i);
    assert(got.size === want.length + 9 && got.has('new 8'), `${what} ${name}: can't add`);
  }
  check(a.set, a.list, what + ' first');
  check(b.set, b.list, what + ' second');
};
const direct = b => b.set, asMap = b => new Map(b.list.map((x, i) => [ x, i ]));
const like = b => ({ size: b.list.length, has: x => holds(b.list, x), keys: () => b.list[Symbol.iterator]() });

const sizes = JSON.parse('[[0,0],[0,5],[3,0],[1,1],[4,4],[6,6],[7,3],[10,10],[12,20],[24,8],[30,30],[48,48],[49,49],[60,5],[5,60],[70,70],[130,100],[300,40]]');
for (const kind in kinds) for (const [ n, m ] of sizes) for (let round = 0; round < 3; round++) {
  const of = Math.max(2, Math.floor((n + m) * [ .6, 1, 3 ][round])), what = `${kind} ${n} ${m} ${round}`;
  const a = make(n, of, kinds[kind], round !== 1), b = make(m, of, kinds[kind], round === 2);
  compare(a, b, direct, what);
  if (n + m < 80) { compare(a, b, asMap, what + ' map'); compare(a, b, like, what + ' like'); }
}

// with itself
for (const kind in kinds) for (const n of [ 0, 1, 6, 9, 50, 100 ]) {
  const a = make(n, n + 2, kinds[kind], true), { set } = a;
  check(set.union(set), a.list, 'union with itself');
  check(set.intersection(set), a.list, 'intersection with itself');
  assert(set.difference(set).size === 0 && set.symmetricDifference(set).size === 0, 'difference to itself');
  assert(set.isSubsetOf(set) && set.isSupersetOf(set) && set.isDisjointFrom(set) === (a.list.length === 0), 'compared with itself');
  assert(set.union(set) !== set, 'another one');
}

// large ones, members that stay the same object
const range = (from, to) => { const s = new Set(); for (let i = from; i < to; i++) s.add(i); return s; };
const [ low, mid, high ] = JSON.parse('[0,20000,30000]');
const a = range(low, mid), b = range(mid / 2, high);
assert(a.union(b).size === high && a.intersection(b).size === mid / 2 && a.difference(b).size === mid / 2 && a.symmetricDifference(b).size === high - mid / 2, 'large ones');
let last = -1;
for (const x of a.union(b)) { assert(x === last + 1, 'the order of a large one'); last = x; }
assert(!a.isSubsetOf(b) && a.isSupersetOf(range(5, 900)) && range(5, 900).isSubsetOf(a) && a.isDisjointFrom(range(mid, high)), 'large ones compared');
// much smaller ones taken away
const few = new Set([ 5, 19999, 7, -1, 25000 ]);
assert(a.difference(few).size === mid - 3 && a.symmetricDifference(few).size === mid - 1, 'a few taken away');
assert([ ...a.symmetricDifference(few) ].slice(-3).join() === '19998,-1,25000', 'a few exchanged');
for (const x of [ 5, 7, 19999 ]) assert(!a.difference(few).has(x) && a.has(x), 'taken away');

console.log('ok');
