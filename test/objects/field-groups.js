// neighbouring this.a = x; this.b = y writes are cached together
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
function throws(name, type, fn) {
  try { fn(); } catch (e) { check(name, e instanceof type, true); return; }
  throw new Error(name + ': did not throw');
}
const show = o => Object.keys(o).map(k => k + '=' + String(o[k])).join();

// plain, with every kind of value
class Kinds { constructor(a, b) { this.a = a; this.b = b; this.c = null; this.d = undefined; this.e = 'text'; this.f = [ a ]; this.g = { b }; this.h = !a; this.i = () => a; } }
for (let i = 0; i < 100; i++) {
  const k = new Kinds(i, 'b' + i);
  check('kinds', show(k).slice(0, 40), ('a=' + i + ',b=b' + i + ',c=null,d=undefined,e=text,f=' + i + ',g=[object Object]').slice(0, 40));
  check('kinds array', k.f[0], i);
  check('kinds object', k.g.b, 'b' + i);
  check('kinds not', k.h, !i);
  check('kinds function', k.i(), i);
}

// more fields than one group of types, and than one group of writes
function Wide(n) {
  this.a0 = n; this.a1 = n + 1; this.a2 = n + 2; this.a3 = n + 3; this.a4 = n + 4; this.a5 = n + 5; this.a6 = n + 6; this.a7 = n + 7; this.a8 = 'x'; this.a9 = true;
  this.b0 = n; this.b1 = n + 1; this.b2 = n + 2; this.b3 = n + 3; this.b4 = n + 4; this.b5 = n + 5; this.b6 = n + 6; this.b7 = n + 7; this.b8 = 'y'; this.b9 = false;
  this.c0 = n; this.c1 = n + 1; this.c2 = n + 2; this.c3 = n + 3; this.c4 = n + 4; this.c5 = n + 5; this.c6 = n + 6; this.c7 = n + 7; this.c8 = 'z'; this.c9 = null;
  this.d0 = n; this.d1 = n + 1; this.d2 = n + 2; this.d3 = n + 3;
}
for (let i = 0; i < 100; i++) {
  const w = new Wide(i), keys = Object.keys(w);
  check('wide count', keys.length, 34);
  for (let j = 0; j < 34; j++) {
    const key = 'abcd'[Math.floor(j / 10)] + (j % 10);
    check('wide order', keys[j], key);
    check('wide ' + key, w[key], j % 10 < 8 ? i + (j % 10) : [ 'x', true, 'y', false, 'z', null ][Math.floor(j / 10) * 2 + (j % 10) - 8]);
  }
}

// repeated keys, chains, sequences
let order = '';
const note = x => { order += x; return x; };
function Repeat(x) { this.a = x; this.b = 1; this.a = 2; this.c = this.d = x; this.e = 5, this.f = x, this.a = 3; }
for (let i = 0; i < 100; i++) check('repeat', show(new Repeat(i)), 'a=3,b=1,d=' + i + ',c=' + i + ',e=5,f=' + i);
function Order() { this.a = note('1'); this.b = note('2'), this.c = this.d = note('3'); }
for (let i = 0; i < 100; i++) new Order();
check('order', order, '123'.repeat(100));

// a value that reads a field set just before
function Reads(x) { this.a = x; this.b = this.a + 1; this.c = this.b * 2; this.d = x; this.e = Object.keys(this).length; this.f = 'a' in this; }
for (let i = 0; i < 100; i++) check('reads', show(new Reads(i)), 'a=' + i + ',b=' + (i + 1) + ',c=' + (i + 1) * 2 + ',d=' + i + ',e=4,f=true');

// this seen by others halfway, which may add, delete or freeze
let seen = null;
function Leaks(x, f) { this.a = x; this.b = x; f(this); this.c = x; this.d = x; }
for (let i = 0; i < 100; i++) {
  check('leaks', show(new Leaks(i, o => { seen = Object.keys(o).length; })), 'a=' + i + ',b=' + i + ',c=' + i + ',d=' + i);
  check('leaks seen', seen, 2);
}
check('leaks add', show(new Leaks(1, o => { o.z = 9; })), 'a=1,b=1,z=9,c=1,d=1');
check('leaks delete', show(new Leaks(1, o => { delete o.a; })), 'b=1,c=1,d=1');
check('leaks frozen', show(new Leaks(1, o => Object.freeze(o))), 'a=1,b=1');
check('leaks sealed', show(new Leaks(1, o => Object.seal(o))), 'a=1,b=1');
check('leaks prevented', show(new Leaks(1, o => Object.preventExtensions(o))), 'a=1,b=1');
check('leaks read-only', show(new Leaks(1, o => Object.defineProperty(o, 'c', { value: 7, enumerable: true }))), 'a=1,b=1,c=7,d=1');
class StrictLeaks { constructor(x, f) { this.a = x; this.b = x; f(this); this.c = x; this.d = x; } }
for (let i = 0; i < 100; i++) new StrictLeaks(i, () => {});
throws('strict frozen', TypeError, () => new StrictLeaks(1, o => Object.freeze(o)));
throws('strict read-only', TypeError, () => new StrictLeaks(1, o => Object.defineProperty(o, 'd', { value: 7 })));

// updates in place, in another order and with other fields around
class Box { constructor() { this.a = 0; this.b = 0; this.c = 0; } set(x, y) { this.c = x; this.a = y; } }
const box = new Box(), late = new Box(), small = { set: Box.prototype.set };
late.d = 4;
for (let i = 0; i < 100; i++) {
  box.set(i, 'a' + i);
  check('update', show(box), 'a=a' + i + ',b=0,c=' + i);
  late.set(i, null);
  check('update other shape', show(late), 'a=null,b=0,c=' + i + ',d=4');
  small.set({}, i);
  check('update own order', Object.keys(small).join(), 'set,c,a');
}
Object.freeze(box);
throws('update frozen', TypeError, () => box.set(1, 2));
check('update frozen kept', show(box), 'a=a99,b=0,c=99');
Object.defineProperty(late, 'a', { get: () => 'got', set(v) { seen = v; }, enumerable: true });
late.set(5, 6);
check('update accessor', seen + show(late), '6a=got,b=0,c=5,d=4');

// more layouts at one place than it remembers
class Base { constructor(x) { this.p = x; this.q = -x; } }
const kinds = [];
for (let i = 0; i < 12; i++) kinds.push(class extends Base { constructor(x) { super(x); this['k' + i] = i; this.r = x; this.s = x; } });
for (let i = 0; i < 1200; i++) check('many layouts', show(new kinds[i % 12](i)), 'p=' + i + ',q=' + -i + ',k' + i % 12 + '=' + i % 12 + ',r=' + i + ',s=' + i);

// objects made while a garbage collection can happen between the writes
class Tree { constructor(depth) { this.left = depth > 0 ? new Tree(depth - 1) : null; this.right = depth > 0 ? new Tree(depth - 1) : null; this.text = 'd' + depth; this.list = [ depth ]; } }
const kept = [];
for (let i = 0; i < 200; i++) kept.push(new Tree(8));
const count = t => t === null ? 0 : (check('tree text', t.text, 'd' + t.list[0]), 1 + count(t.left) + count(t.right));
for (let i = 0; i < 200; i += 40) check('tree', count(kept[i]), 511);

// old objects given young values
class Holder { constructor() { this.a = null; this.b = null; } fill(i) { this.a = [ i ]; this.b = { i }; } }
const holders = [];
for (let i = 0; i < 1000; i++) holders.push(new Holder());
for (let round = 0; round < 20; round++) {
  for (let i = 0; i < 1000; i++) holders[i].fill(i + round);
  for (let i = 0; i < 20000; i++) kept[i % 100] = { i, s: 's' + i };
}
for (let i = 0; i < 1000; i++) check('holder', holders[i].a[0] + holders[i].b.i, (i + 19) * 2);

// and only one of several fields
class Turns { constructor() { this.fill(0, 0, 0, 0); } fill(a, b, c, d) { this.a = a; this.b = b; this.c = c; this.d = d; } }
const turns = [];
for (let i = 0; i < 1000; i++) turns.push(new Turns());
for (let round = 0; round < 20; round++) {
  for (let i = 0; i < 1000; i++) {
    const at = (i + round) % 4, young = i % 3 ? [ i ] : 'n' + i;
    turns[i].fill(at === 0 ? young : i, at === 1 ? young : null, at === 2 ? young : true, at === 3 ? young : undefined);
  }
  for (let i = 0; i < 20000; i++) kept[i % 100] = { i, s: 's' + i };
  for (let i = 0; i < 1000; i++) check('one young field', String(turns[i]['abcd'[(i + round) % 4]]), i % 3 ? String(i) : 'n' + i);
}

// one that is old before its fields are set, and two fields with the same young value
// (collections only skip old objects with more than 8 MB alive)
const ballast = [];
for (let i = 0; i < 300000; i++) ballast.push({ i, next: null });
const make = i => { let last; for (let j = 0; j < 20000; j++) last = { j, k: [ j ] }; return { i, last: last.j }; };
class Shared { constructor(i) { this.a = this.b = make(i); this.b = 1; } }
const shared = [];
for (let i = 0; i < 300; i++) shared.push(new Shared(i));
for (let i = 0; i < 50; i++) make(i);
for (let i = 0; i < 300; i++) check('shared value', shared[i].a.i + ',' + shared[i].a.last, i + ',19999');

// functions called without an object
function set(x) { 'use strict'; this.a = x; this.b = x; }
for (const x of [ undefined, null ]) throws('no object', TypeError, () => set.call(x, 1));
throws('primitive', TypeError, () => set.call('text', 1));
function sloppy(x) { this.a = x; this.b = x; return this; }
for (const x of [ 1, 'text', true ]) check('boxed', typeof sloppy.call(x, 1), 'object');
const array = [], fn = function () {}, map = new Map();
for (let i = 0; i < 50; i++) for (const x of [ array, fn, map ]) { set.call(x, i); check('other objects', x.a + x.b, i * 2); }
check('array', array.length, 0);

// length, __proto__ and symbols keep their own rules
class List extends Array { constructor(n) { super(); this.first = n; this.length = n; this.last = n; } }
for (let i = 0; i < 50; i++) check('length', new List(i).length, i);
const parent = { inherited: 1 };
function Proto() { this.a = 1; this.__proto__ = parent; this.b = 2; }
for (let i = 0; i < 50; i++) { const o = new Proto(); check('proto', show(o) + o.inherited, 'a=1,b=21'); }
