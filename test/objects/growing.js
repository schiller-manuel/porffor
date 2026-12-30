// objects that get more keys than they have room for keep their values, types and order
const check = (name, actual, expected) => {
  if (actual !== expected) throw new Error(`${name}: ${actual} instead of ${expected}`);
};

const starts = [
  () => ({}),
  () => ({ a0: value(0) }),
  () => ({ a0: value(0), a1: value(1) }),
  () => ({ a0: value(0), a1: value(1), a2: value(2) }),
  () => ({ a0: value(0), a1: value(1), a2: value(2), a3: value(3), a4: value(4) }),
  () => ({ a0: value(0), a1: value(1), a2: value(2), a3: value(3), a4: value(4), a5: value(5), a6: value(6), a7: value(7) }),
  () => ({ a0: value(0), a1: value(1), a2: value(2), a3: value(3), a4: value(4), a5: value(5), a6: value(6), a7: value(7), a8: value(8) })
];
const shared = { shared: true };
function value(i) {
  switch (i % 7) {
    case 0: return i + 0.5;
    case 1: return 'value ' + i;
    case 2: return { i };
    case 3: return i % 2 === 0;
    case 4: return undefined;
    case 5: return null;
    default: return shared;
  }
}
const same = (name, actual, i) => {
  const expected = value(i);
  if (i % 7 === 2) check(name, actual.i, i);
    else check(name, actual, expected);
};

// every number of keys, from every start, with names known only at run time
for (let s = 0; s < starts.length; s++) {
  for (let n = 0; n <= 80; n++) {
    const o = starts[s]();
    const first = Object.keys(o).length;
    for (let i = first; i < n; i++) o['a' + i] = value(i);
    const count = n > first ? n : first;
    check('keys', Object.keys(o).join(), Array.from({ length: count }, (_, i) => 'a' + i).join());
    for (let i = 0; i < count; i++) same(`start ${s}, ${n} keys, a${i}`, o['a' + i], i);
  }
}

// the same with static names, where the sites cache the added keys
function build(i) {
  const o = {};
  o.a = i;
  o.b = 'b' + i;
  o.c = { i };
  o.d = i % 2 === 0;
  o.e = [ i ];
  o.f = undefined;
  o.g = null;
  o.h = i + 0.5;
  o.i = { i: i + 1 };
  o.j = -i;
  return o;
}
function matches(o, i) {
  return o.a === i && o.b === 'b' + i && o.c.i === i && o.d === (i % 2 === 0) && o.e[0] === i && o.f === undefined &&
    o.g === null && o.h === i + 0.5 && o.i.i === i + 1 && o.j === -i && Object.keys(o).join() === 'a,b,c,d,e,f,g,h,i,j';
}
// enough of them stay alive for collections between and during the moves
const kept = [];
for (let i = 0; i < 60000; i++) {
  const o = build(i);
  if (i % 3 === 0) kept.push(o);
}
for (let i = 0; i < kept.length; i++) if (!matches(kept[i], i * 3)) throw new Error('object ' + i * 3 + ': ' + JSON.stringify(kept[i]));

// accessors move with the values
const calls = [];
for (let n = 0; n < 12; n++) {
  let stored = 0;
  const o = { get x() { return stored; }, set x(v) { calls.push(v); stored = v * 2; } };
  for (let i = 0; i < n; i++) o['k' + i] = i;
  o.x = n;
  check('getter', o.x, n * 2);
  for (let i = 0; i < n; i++) check('next to an accessor', o['k' + i], i);
}
check('setter calls', calls.join(), '0,1,2,3,4,5,6,7,8,9,10,11');

// objects without any room, whose first values take a block as large as theirs: a collection must not lose it
{
  const none = {}, more = { first: 1.5, second: 'text' };
  const kept = [];
  for (let i = 0; i < 2000; i++) kept.push({ ...none, ...more });
  let garbage = 0;
  for (let i = 0; i < 300000; i++) garbage += [ i, i + 1, { i } ].length;
  for (const o of kept) check('without room', `${o.first} ${o.second} of ${garbage}`, '1.5 text of 900000');
}

// some end where others with the same first keys go on
{
  const copy = (o, wanted) => {
    const c = {};
    for (const k in o) if (wanted(k)) c[k] = o[k];
    return c;
  };
  const name = (i, j) => (j < 5 ? 'start' : 'kind' + i % 3 + ' ') + j, cell = (i, j) => j % 3 ? i + j : 'text ' + i + ' ' + j;
  const kept = [];
  for (let i = 0; i < 4000; i++) {
    const n = [ 1, 3, 70, 8, 9, 0, 33, 2, 64, 65, 17 ][i % 11], o = {};
    for (let j = 0; j < n; j++) o[name(i, j)] = cell(i, j);
    const all = copy(o, () => true), even = copy(o, k => k.at(-1) % 2 === 0);
    all.more = i;
    even['more'.slice(i % 4)] = -i;
    kept.push([ n, o, all, even ]);
  }
  kept.forEach(([ n, o, all, even ], i) => {
    const keys = Array.from({ length: n }, (_, j) => name(i, j)), half = keys.filter((_, j) => j % 2 === 0), last = 'more'.slice(i % 4);
    check('keys', Object.keys(o).join(), keys.join());
    check('keys of the copy', Object.keys(all).join(), [ ...keys, 'more' ].join());
    check('keys of half a copy', Object.keys(even).join(), [ ...half, last ].join());
    for (let j = 0; j < n; j++) {
      check('value', o[keys[j]], cell(i, j));
      check('value in the copy', all[keys[j]], cell(i, j));
      check('value in half a copy', even[keys[j]], j % 2 ? undefined : cell(i, j));
    }
    check('added', all.more, i);
    check('added', even[last], -i);
  });
}

// what is up the prototype chain gets setters and read-only properties meanwhile
{
  const seen = [], names = Array.from({ length: 30 }, (_, i) => 'k' + i);
  for (let round = 0; round < 30; round++) {
    const base = {}, o = Object.setPrototypeOf({}, base);
    names.forEach((k, i) => {
      if (i === round) Object.defineProperty(base, k, { set(v) { seen.push(v); }, configurable: true });
      if (i === round + 1) Object.defineProperty(base, k, { value: 'fixed', writable: false });
      o[k] = i;
    });
    check('without those of the prototype', Object.keys(o).join(), names.filter((_, i) => i !== round && i !== round + 1).join());
    check('values', Object.values(o).join(), names.map((_, i) => i).filter(i => i !== round && i !== round + 1).join());
  }
  check('setters', seen.join(), names.map((_, i) => i).join());
}
