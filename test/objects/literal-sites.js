// a site of an object literal remembers what its objects look like: none may show in the next one
import assert from 'node:assert';
import { make, empty } from './modules/literals.js';

const pair = (a, b) => ({ a, b });
const bare = () => ({});
const inner = n => ({ n, next: n > 0 ? inner(n - 1) : null });
const twice = v => ({ a: 1, b: v, a: 2 });
const computed = (k, v) => ({ first: 0, [k]: v, last: 1 });
const quoted = v => ({ 'a-b': v, 7: v, 'x': v });
const named = () => ({ f() { return this.v; }, g: () => 1, v: 3 });
const proto = p => ({ __proto__: p, own: 1 });
const plain = __proto__ => ({ __proto__, own: 1 });
const accessors = v => ({ v, get double() { return this.v * 2; }, set double(x) { this.v = x / 2; } });
const spreadFirst = o => ({ ...o, z: 1 });
const spreadLast = o => ({ z: 1, ...o });
const wide = v => ({ a: v, b: v, c: v, d: v, e: v, f: v, g: v, h: v, i: v, j: v, k: v, l: v, m: v, n: v, o: v, p: v, q: v, r: v, s: v, t: v });
const later = v => {
  const o = { a: v };
  o.b = v + 1;
  o.c = v + 2;
  o.d = v + 3;
  o.e = v + 4;
  return o;
};

const keys = o => Object.keys(o).join();
const seen = [];
for (let i = 0; i < 6; i++) {
  const o = pair(i, `b${i}`);
  assert.deepEqual(o, { a: i, b: `b${i}` });
  assert.equal(Object.getPrototypeOf(o), Object.prototype);
  assert.ok(Object.isExtensible(o));
  assert.equal(keys(o), 'a,b');
  seen.push(o);

  // what happens to one object doesn't happen to the others of its site
  if (i === 0) for (let j = 0; j < 40; j++) o['k' + j] = j;
  if (i === 1) Object.freeze(o);
  if (i === 2) Object.setPrototypeOf(o, { c: 'inherited' });
  if (i === 3) delete o.a;
  if (i === 4) {
    Object.defineProperty(o, 'a', { get: () => 'got' });
    assert.equal(Object.create(o).a, 'got');
  }

  const e = bare(), other = bare();
  assert.equal(keys(e), '');
  e[`only${i}`] = i;
  e.more = e;
  assert.equal(keys(e), `only${i},more`);
  assert.equal(keys(other), '');

  assert.equal(JSON.stringify(inner(3)), '{"n":3,"next":{"n":2,"next":{"n":1,"next":{"n":0,"next":null}}}}');
  assert.deepEqual(twice(i), { a: 2, b: i });
  assert.equal(keys(twice(i)), 'a,b');
  assert.equal(keys(computed('k' + i % 2, i)), `first,k${i % 2},last`);
  assert.deepEqual(computed('last', i), { first: 0, last: 1 });
  assert.deepEqual(computed(Symbol.iterator, i)[Symbol.iterator], i);
  assert.equal(keys(quoted(i)), '7,a-b,x');
  assert.equal(named().f(), 3);
  assert.notEqual(named().g, named().g);

  assert.equal(proto(null).toString, undefined);
  assert.equal(proto({ up: i }).up, i);
  assert.equal(Object.getPrototypeOf(proto(5)), Object.prototype);
  assert.equal(Object.getPrototypeOf(plain({ up: i })), Object.prototype);
  assert.equal(plain(i).__proto__, i);

  const acc = accessors(i);
  acc.double = 10;
  assert.equal(acc.v, 5);
  assert.equal(accessors(i).double, i * 2);

  assert.deepEqual(spreadFirst({ q: i }), { q: i, z: 1 });
  assert.deepEqual(spreadLast({ q: i, z: 2 }), { z: 2, q: i });
  assert.equal(Object.values(wide(i)).join(), Array(20).fill(i).join());
  assert.deepEqual(later(i), { a: i, b: i + 1, c: i + 2, d: i + 3, e: i + 4 });
  assert.deepEqual(make(i), { x: i, y: [ i ] });
  assert.equal(keys(empty()), '');
  empty().left = 1;
}
assert.equal(seen[0].k39, 39);
assert.ok(Object.isFrozen(seen[1]));
assert.equal(seen[2].c, 'inherited');
assert.equal(keys(seen[3]), 'b');
assert.equal(seen[4].a, 'got');
assert.equal(keys(seen[5]), 'a,b');

// a value that throws leaves nothing behind
const risky = (a, f) => ({ a, b: f(), c: 1 });
for (let i = 0; i < 4; i++) {
  assert.throws(() => risky(i, () => { throw new Error('no'); }), Error);
  assert.deepEqual(risky(i, () => i), { a: i, b: i, c: 1 });
}

// values made while others wait for their object
const deep = n => ({ list: Array.from({ length: n }, (_, i) => pair(i, { i })), text: 'n' + n, again: n > 1 ? deep(n >> 1) : bare() });
const count = o => o.list.reduce((sum, x) => sum + x.a + x.b.i, 0) + (o.again.list ? count(o.again) : 0);
for (let i = 0; i < 50; i++) assert.equal(count(deep(64)), 5334);

// many at once keep their own values
const all = [];
for (let i = 0; i < 5000; i++) all.push(pair(i, bare()), later(i));
for (let i = 0; i < 5000; i++) {
  all[i * 2].b.i = i;
  assert.equal(all[i * 2].a, i);
  assert.equal(all[i * 2 + 1].e, i + 4);
}
assert.equal(all[9998].b.i, 4999);
assert.equal(all[0].b.i, 0);

// all objects get a new key from their prototype
Object.prototype.shared = 'all';
assert.equal(pair(1, 2).shared, 'all');
assert.equal(bare().shared, 'all');
delete Object.prototype.shared;
assert.equal(bare().shared, undefined);
