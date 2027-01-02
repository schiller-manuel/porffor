// keys on arrays that are neither an index nor length are looked up once per shape: every way they can change has to show
import assert from 'node:assert';
import { tagOf, lastOf, hasTag } from './modules/arrays.js';

const tag = o => o.$$tag;
const index = o => o.index;
const groups = o => o.groups;
const last = o => o.last;
const call = o => o.shout();
const has = o => '$$tag' in o;
const len = o => o['length'];
const first = o => o['0'];
const each = (f, ...list) => list.map(o => f(o)).join();

for (let i = 0; i < 4; i++) {
  assert.equal(each(tag, [], [ 1 ], [ 1, , 3 ], {}, { $$tag: 1 }, tag, 'ab', 5), ',,,,1,,,');
  assert.equal(tagOf([]), undefined);
  assert.equal(each(has, [], {}, { $$tag: 1 }), 'false,false,true');
}

// own keys, seen by one array only
const own = [ 1, 2 ], other = [ 1, 2 ];
own.$$tag = 'own';
for (let i = 0; i < 4; i++) {
  assert.equal(each(tag, own, other, []), 'own,,');
  assert.equal(tagOf(own), 'own');
  own.$$tag = 'own' + i;
  assert.equal(tag(own), 'own' + i);
  own.$$tag = 'own';
}
assert.equal(has(own) && !has(other), true);
other.first = 1;
other.$$tag = 'second';
assert.equal(each(tag, own, other), 'own,second');
delete own.$$tag;
assert.equal(each(tag, own, other), ',second');
own.$$tag = null;
assert.equal(tag(own), null);
delete own.$$tag;

// what the array itself knows
for (let i = 0; i < 4; i++) {
  const o = [ 'a', 'b' ];
  assert.equal(each(len, o, own, [], { length: 7 }), '2,2,0,7');
  assert.equal(each(first, o, [], { 0: 'x' }), 'a,,x');
  o.name = 'n';
  o.push('c');
  assert.equal(each(len, o), '3');
  o.length = 1;
  assert.equal(each(len, o), '1');
  o[0] = 'z';
  assert.equal(each(first, o), 'z');
}

// what exec returns
for (let i = 0; i < 4; i++) {
  const m = /b(?<c>c)?/.exec('abc'.slice(0, 3 - i % 2)), n = /x/.exec('__x');
  assert.equal(each(index, m, n, { index: 9 }, []), '1,2,9,');
  assert.equal(groups(m).c, i % 2 ? undefined : 'c');
  assert.equal(groups(n), undefined);
  assert.equal(tag(m), undefined);
  m.index = 5;
  assert.equal(each(index, m, n), '5,2');
  Object.defineProperty(n, 'index', { get: () => 'got' });
  assert.equal(each(index, n), 'got');
}

// prototypes that change
Array.prototype.$$tag = 'array';
assert.equal(each(tag, [], own, other, {}), 'array,array,second,');
assert.equal(tagOf([]), 'array');
Array.prototype.$$tag = 'changed';
assert.equal(each(tag, [], own, other, {}), 'changed,changed,second,');
delete Array.prototype.$$tag;
Object.prototype.$$tag = 'object';
assert.equal(each(tag, [], own, other, {}), 'object,object,second,object');
Object.defineProperty(Array.prototype, '$$tag', { get() { return 'got ' + this.length; }, configurable: true });
assert.equal(each(tag, [], own, other, {}), 'got 0,got 2,second,object');
assert.equal(each(tag, [ 1 ], [ 1, 2, 3 ]), 'got 1,got 3');
delete Array.prototype.$$tag;
delete Object.prototype.$$tag;
assert.equal(each(tag, [], own, other, {}), ',,second,');
assert.equal(hasTag([]), false);
Array.prototype.$$tag = undefined;
assert.equal(hasTag([]), true);
assert.equal(tag([]), undefined);
delete Array.prototype.$$tag;
assert.equal(hasTag([]), false);

// arrays with a prototype of their own
class List extends Array {
  get last() { return this[this.length - 1]; }
  shout() { return this.join('!') + '!'; }
}
Array.prototype.shout = function () { return 'plain' + this.length; };
for (let i = 0; i < 4; i++) {
  const l = new List(1, 2, i), plain = [ 1, 2, i ];
  assert.equal(each(last, l, plain, { last: 'x' }), `${i},,x`);
  assert.equal(lastOf(l), i);
  assert.equal(each(call, l, plain), `1!2!${i}!,plain3`);
  l.own = i;
  assert.equal(each(last, l, plain), `${i},`);
  assert.equal(each(call, l, plain), `1!2!${i}!,plain3`);
}
List.prototype.shout = () => 'new';
assert.equal(each(call, List.from([ 1 ]), [ 1 ]), 'new,plain1');
delete List.prototype.shout;
assert.equal(each(call, List.from([ 1 ]), [ 1 ]), 'plain1,plain1');
delete Array.prototype.shout;
assert.throws(() => call([ 1 ]), TypeError);

const moved = [ 1 ], bare = [ 1 ];
assert.equal(each(tag, moved, bare), ',');
Object.setPrototypeOf(moved, { $$tag: 'moved' });
Object.setPrototypeOf(bare, null);
for (let i = 0; i < 4; i++) assert.equal(each(tag, moved, bare, [ 1 ]), 'moved,,');
Object.getPrototypeOf(moved).$$tag = 'changed';
assert.equal(each(tag, moved, bare, [ 1 ]), 'changed,,');
Object.setPrototypeOf(moved, Array.prototype);
assert.equal(each(tag, moved, bare, [ 1 ]), ',,');
const over = [ 1 ];
Object.setPrototypeOf(over, new Proxy({}, { get: (t, k) => 'trap ' + String(k) }));
for (let i = 0; i < 4; i++) assert.equal(each(tag, over, [ 1 ]), 'trap $$tag,');

// so many own keys that they have no shape
const wide = [ 0 ];
for (let i = 0; i < 100; i++) wide['k' + i] = i;
const k50 = o => o.k50;
for (let i = 0; i < 4; i++) {
  assert.equal(each(k50, wide, [ 0 ]), '50,');
  assert.equal(each(tag, wide, [ 0 ]), ',');
}
Array.prototype.$$tag = 'wide';
assert.equal(each(tag, wide, [ 0 ]), 'wide,wide');
delete Array.prototype.$$tag;
assert.equal(each(tag, wide, [ 0 ]), ',');

const frozen = Object.freeze([ 1 ]);
for (let i = 0; i < 4; i++) assert.equal(each(tag, frozen, Object.freeze([])), ',');
assert.equal(Object.keys(own).join(), '0,1');
assert.equal(JSON.stringify([ own, moved, frozen ]), '[[1,2],[1],[1]]');
console.log('ok');
