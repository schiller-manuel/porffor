// for...in over objects that change under it, against the rules: each key that is still there when its turn comes, in the
// order of the start, and what it is now
const same = (got, want, what) => {
  if (got.length !== want.length) throw new Error(`${what}: ${got.length} instead of ${want.length}`);
  for (let i = 0; i < want.length; i++) if (!Object.is(got[i], want[i])) throw new Error(`${what}: ${String(got[i])} at ${i} instead of ${String(want[i])}`);
};
const lost = o => { o.gone = 1; o.last = 1; delete o.gone; delete o.last; return o; };
const makes = [ () => ({}), () => lost({}), () => lost(Object.create(null)), () => Object.create(null), () => Object.create({ late: 'inherited' }) ];
const names = [ i => 'k' + i, i => i * 3, i => i % 2 ? 'k' + i : i * 3, i => (i * 7919) % 10007, i => '€' + i ];
const fill = (o, n, name) => { for (let i = 0; i < n; i++) o[name(i)] = i % 5 === 4 ? 'text ' + i : i; return o; };

// what happens to o at each key. every one is written for each way to read the value
const changes = {
  nothing() {},
  'write it'(o, k, i) { o[k] = 'new ' + i; },
  'write the next'(o, k, i, keys) { if (i + 1 < keys.length) o[keys[i + 1]] = i; },
  'delete it'(o, k) { delete o[k]; },
  'delete one before'(o, k, i, keys) { delete o[keys[i >> 1]]; },
  'delete one behind'(o, k, i, keys) { delete o[keys[i * 2 + 1]]; },
  'delete and add again'(o, k, i, keys) { const at = keys[i * 2 + 1]; if (at !== undefined && at in o) { delete o[at]; o[at] = 'again ' + i; } },
  'add others'(o, k, i) { o['other' + i] = i; o[100000 + i] = i; },
  'delete it, add another'(o, k, i) { delete o[k]; o['other' + i] = i; },
  'delete all others'(o, k, i, keys) { if (i === 1) for (const x of keys) if (x !== k) delete o[x]; },
  'become a getter'(o, k, i, keys) { const at = keys[i + 1]; if (at !== undefined && i % 3 === 0) Object.defineProperty(o, at, { get() { return 'got ' + at; }, enumerable: true, configurable: true }); },
  freeze(o, k, i) { if (i === 2) Object.freeze(o); }
};
// keys of a Map and what is read, in place of o
const expected = (n, name, change) => {
  const o = fill({}, n, name), keys = Object.keys(o), want = [];
  keys.forEach((k, i) => {
    const own = Object.getOwnPropertyDescriptor(o, k);
    if (!own) return;
    const before = o[k];
    want.push(k, before);
    change(o, k, want.length / 2 - 1, keys);
    want[want.length - 1] = [ before, o[k] ];
  });
  return want.flat();
};
for (const [ what, change ] of Object.entries(changes)) for (const n of [ 1, 3, 12, 20, 70, 300 ]) names.forEach((name, at) => {
  // counted by the keys the loop gets, which some leave out
  const want = expected(n, name, change);
  makes.forEach((make, m) => {
    if (m === 4 && what !== 'nothing') return;
    const o = fill(make(), n, name), keys = Object.keys(o), got = [];
    let i = 0;
    for (const k in o) {
      if (k === 'late') { got.push(got.length === n * 3 ? '' : 'too early'); break; }
      got.push(k, o[k]);
      change(o, k, i++, keys);
      got.push(o[k]);
    }
    if (m === 4) { if (n < 300 && got.pop() !== '') throw new Error('nothing inherited'); if (n === 300) got.pop(); }
    same(got, want, `${what}, ${n} keys of kind ${at} in object ${m}`);
  });
});

// the key of one object in others
for (const n of [ 3, 20, 70, 300 ]) for (const name of names) for (const make of makes.slice(0, 4)) {
  const o = fill(make(), n, name), copy = fill(make(), n, name), back = make(), half = make(), list = [], f = () => {};
  for (let i = n - 1; i >= 0; i--) back[name(i)] = i;
  for (let i = 0; i < n; i += 2) half[name(i)] = i;
  let count = 0, found = 0, absent = 0;
  for (const k in o) {
    if (o[k] !== copy[k]) throw new Error('another with the same keys: ' + k);
    if (name(back[k]) != k) throw new Error('the other way round: ' + k);
    if (k in half) found += Object.hasOwn(half, k) && half[k] === back[k]; else absent += half[k] === undefined && !Object.hasOwn(half, k);
    list[k] = f[k] = count;
    if (list[k] !== count || f[k] !== count) throw new Error('of an array: ' + k);
    back[k] = half[k] = count++;
    if (back[k] !== half[k]) throw new Error('written: ' + k);
  }
  same([ count, found, absent, Object.keys(half).length ], [ n, n + 1 >> 1, n >> 1, n ], n + ' keys in others');
  // loops in loops, over the same and over others
  if (n > 70) continue;
  let sum = 0;
  for (const a in o) { for (const b in o) if (a === b) sum += back[a] + back[b]; for (const b in half) if (a === b) sum++; }
  same([ sum ], [ n * (n - 1) + n ], 'loops in loops');
  // another object in its place
  let p = o, seen = 0;
  for (const k in p) { if (back[k] === undefined) throw new Error('gone'); p = seen++ % 2 ? half : lost({ [k]: 'own' }); if (p !== half && p[k] !== 'own') throw new Error('replaced: ' + k); }
  same([ seen ], [ n ], 'replaced');
}
// nothing to go through, and the key behind the loop
{
  let k = 'before';
  for (k in {}) throw new Error('empty');
  for (k in null) throw new Error('null');
  for (k in undefined) throw new Error('undefined');
  same([ k ], [ 'before' ], 'no key');
  const o = lost({ a: 1, b: 2 });
  for (k in o);
  same([ k, o[k] ], [ 'b', 2 ], 'the last key');
  for (k in o) if (o[k] === 1) break;
  same([ k, o[k] ], [ 'a', 1 ], 'left early');
  for (o.key in { x: 1, y: 2 }) if (o.key === 'x') o.x = o[o.key] === undefined;
  same([ o.key, o.x ], [ 'y', true ], 'a property as the key');
}
// asking o.hasOwnProperty(k) runs a getter that takes away the key
for (const n of [ 3, 300 ]) {
  const o = {}, out = [];
  for (let i = 0; i < n; i++) o['k' + i] = i;
  let left = 1;
  Object.defineProperty(o, 'hasOwnProperty', { get() { if (left-- === 0) delete this.k1; return Object.prototype.hasOwnProperty; } });
  for (const k in lost(o)) out.push(o.hasOwnProperty(k));
  same(out.slice(0, 3), [ true, false, true ], 'taken away, ' + n);
}
