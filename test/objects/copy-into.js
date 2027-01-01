// a site that copies into objects remembers what the target becomes: it has to notice when that is no longer so
import assert from 'node:assert';
import { assignTo, spreadAfter } from './modules/copies.js';

const assign = (target, source) => Object.assign(target, source);
const spread = (a, b) => ({ x: 1, ...a, ...b });
const keys = o => Object.keys(o).join();

// the same shapes over and over, then others in between
for (let i = 0; i < 60; i++) {
  assert.deepEqual(spread({ a: i }, { b: `s${i}` }), { x: 1, a: i, b: `s${i}` });
  assert.deepEqual(spread({ a: i, x: 2 }, { a: 3 }), { x: 2, a: 3 });
  assert.deepEqual(spread({ a: i }, null), { x: 1, a: i });
  assert.deepEqual(spread({ [`k${i}`]: i }, { b: 2 }), { x: 1, [`k${i}`]: i, b: 2 });
  assert.deepEqual(assign({ a: 1, b: 2, c: 3 }, { b: i, a: `q${i}` }), { a: `q${i}`, b: i, c: 3 });
  assert.deepEqual(assign({ a: 1 }, { b: i }), { a: 1, b: i });
  assert.deepEqual(assign({}, { b: i, a: 1 }), { b: i, a: 1 });
  assert.equal(keys(assign({ a: 1 }, { c: i, b: i })), 'a,c,b');
  assert.deepEqual(assignTo({ a: 1 }, { b: i }), { a: 1, b: i });
  assert.deepEqual(spreadAfter({ b: i }), { a: 0, b: i });
}

// onto itself
for (let i = 0; i < 4; i++) {
  const o = { a: i, b: [ i ] };
  assert.equal(assign(o, o), o);
  assert.deepEqual(o, { a: i, b: [ i ] });
}

// targets with the same keys that must not be written
for (let i = 0; i < 4; i++) {
  const frozen = Object.freeze({ a: 1 });
  assert.throws(() => assign(frozen, { a: 2 }), TypeError);
  assert.equal(frozen.a, 1);
  const closed = Object.preventExtensions({ a: 1 });
  assert.throws(() => assign(closed, { b: 2 }), TypeError);
  assert.equal(assign(closed, { a: 2 }).a, 2);
  assert.equal(keys(closed), 'a');
  const fixed = Object.defineProperty({ a: 1 }, 'a', { writable: false });
  assert.throws(() => assign(fixed, { a: 2 }), TypeError);
  assert.equal(fixed.a, 1);
  // a spread defines, whatever was there
  assert.equal(({ get a() { return 1; }, ...{ a: 2 } }).a, 2);
}

// setters of the target and getters of the source run each time
let set = 0, got = 0;
for (let i = 0; i < 4; i++) {
  const target = { set a(v) { set += v; } };
  assign(target, { a: 1 });
  assert.equal(target.a, undefined);
  const copy = assign({ b: 0 }, { get a() { return ++got; } });
  assert.equal(Object.getOwnPropertyDescriptor(copy, 'a').value, i + 1);
  assert.equal(got, i + 1);
}
assert.equal(set, 4);

// a setter that turns up on the prototype later
class Base {}
class Point extends Base {
  constructor() { super(); this.x = 1; }
}
for (let i = 0; i < 4; i++) assert.equal(keys(assign(new Point(), { y: i })), 'x,y');
let caught = 0;
Object.defineProperty(Base.prototype, 'y', { set(v) { caught += v; }, configurable: true });
for (let i = 0; i < 4; i++) assert.equal(keys(assign(new Point(), { y: 1 })), 'x');
assert.equal(caught, 4);
delete Base.prototype.y;
assert.equal(keys(assign(new Point(), { y: 1 })), 'x,y');
Object.defineProperty(Object.prototype, 'q', { set(v) { caught += v; }, configurable: true });
assert.equal(keys(assign({}, { q: 1 })), '');
// but not for a spread
assert.equal(keys({ a: 1, ...{ q: 1 } }), 'a,q');
delete Object.prototype.q;
assert.equal(caught, 5);
assert.equal(keys(assign({}, { q: 1 })), 'q');

// a target with another prototype than the last ones
for (const proto of [ null, { inherited: 1 }, Point.prototype, null ]) {
  const o = assign(Object.create(proto), { a: 1 });
  assert.equal(Object.getPrototypeOf(o), proto);
  assert.equal(o.a, 1);
}

// symbols, keys that aren't enumerable, __proto__ as a key
const tag = Symbol('tag');
for (let i = 0; i < 4; i++) {
  const source = Object.defineProperty({ a: i, [tag]: i }, 'hidden', { value: 1, enumerable: false });
  const o = assign({ z: 0 }, source);
  assert.equal(o[tag], i);
  assert.equal('hidden' in o, false);
  assert.deepEqual(Object.getOwnPropertyDescriptor(o, 'a'), { value: i, writable: true, enumerable: true, configurable: true });
  const proto = { up: i };
  const changed = assign({ z: 0 }, JSON.parse('{"__proto__":{"up":1}}'));
  assert.equal(changed.up, 1);
  assert.equal(keys(changed), 'z');
  assert.equal(({ z: 0, ...JSON.parse('{"__proto__":{"up":1}}') }).up, undefined);
  assert.equal(({ z: 0, ...{ __proto__: proto } }).up, undefined);
}

// private names stay behind
class Secret {
  #hidden = 1;
  shown = 2;
  static read(o) { return #hidden in o; }
}
for (let i = 0; i < 4; i++) {
  const o = assign({ a: 0 }, new Secret());
  assert.equal(keys(o), 'a,shown');
  assert.equal(Secret.read(o), false);
}

// targets and sources that keep their values elsewhere, or grew into dictionaries
const grown = (n, v) => {
  const o = {};
  for (let i = 0; i < n; i++) o[`p${i}`] = v + i;
  return o;
};
for (const n of [ 3, 5, 9, 17, 40, 70 ]) {
  for (let i = 0; i < 5; i++) {
    const target = grown(n, 0), source = grown(n, i);
    assign(target, source);
    assert.equal(Object.values(target).join(), Object.values(source).join());
    assign(target, { p0: 'first', more: i });
    assert.equal(target.p0, 'first');
    assert.equal(target.more, i);
    assert.equal(Object.keys(target).length, n + 1);
    const both = assign({ p0: 0, p1: 0 }, source);
    assert.equal(Object.values(both).join(), Object.values(source).join());
  }
}
const removed = grown(6, 0);
delete removed.p2;
assert.equal(keys(assign({ a: 1 }, removed)), 'a,p0,p1,p3,p4,p5');

// what is no object
assert.deepEqual(assign({ a: 1 }, 'xy'), { 0: 'x', 1: 'y', a: 1 });
assert.deepEqual(assign({ a: 1 }, [ 5 ]), { 0: 5, a: 1 });
assert.deepEqual(assign([ 1, 2 ], { 1: 3 }), [ 1, 3 ]);
// fields of a literal are set without an object for it, the length of an array is no field
const resize = (list, n) => Object.assign(list, { length: n }), mixed = list => Object.assign(list, { a: 1, length: 2, b: 2 });
for (let i = 0; i < 4; i++) {
  assert.equal(resize([ 1, 2 ], 50 + i).length, 50 + i);
  assert.deepEqual(resize([ 1, 2, 3 ], 1), [ 1 ]);
  assert.deepEqual({ ...mixed([ 1, 2, 3 ]) }, { 0: 1, 1: 2, a: 1, b: 2 });
  assert.equal(keys(resize({ a: 1 }, i)), 'a,length');
  assert.throws(() => resize([ 1 ], -1), RangeError);
  assert.throws(() => resize('abc', 1), TypeError);
}
assert.equal(assign(() => 1, { a: 1 }).a, 1);
assert.deepEqual(assign({ a: 1 }, undefined), { a: 1 });
assert.deepEqual(assign({ a: 1 }, 5), { a: 1 });
const f = function() {};
f.own = 1;
assert.deepEqual(assign({ a: 1 }, f), { a: 1, own: 1 });

// new objects in old targets
const olds = Array.from({ length: 300 }, () => ({ a: null, b: null }));
for (let round = 0; round < 20; round++) {
  for (let i = 0; i < olds.length; i++) assign(olds[i], { a: [ round, i ], b: `t${round + i}` });
}
for (let i = 0; i < olds.length; i++) assert.deepEqual(olds[i], { a: [ 19, i ], b: `t${19 + i}` });
