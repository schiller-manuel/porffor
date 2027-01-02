// a constructor can create its object together with the first fields it sets, nothing must be able to tell
const same = (actual, expected, what) => {
  if (actual !== expected) throw new Error(`${what}: ${String(actual)} instead of ${String(expected)}`);
};
const throws = (fn, type, what) => {
  try { fn(); } catch (e) {
    if (!(e instanceof type)) throw new Error(`${what}: threw ${e}`);
    return;
  }
  throw new Error(`${what}: did not throw`);
};
const show = o => JSON.stringify(o) + Object.keys(o).length;

// every check runs with an empty cache, a filled one, and after it was used
const often = fn => { for (let i = 0; i < 6; i++) fn(i); };

class Point { constructor(x, y) { this.x = x; this.y = y; } sum() { return this.x + this.y; } }
often(i => {
  const p = new Point(i, 'b');
  same(show(p), `{"x":${i},"y":"b"}2`, 'fields');
  same(p.sum(), i + 'b', 'method');
  same(Object.getPrototypeOf(p), Point.prototype, 'prototype');
  same(p instanceof Point && p.constructor === Point, true, 'constructor');
  p.z = i;
  p.w = 1;
  same(show(p), `{"x":${i},"y":"b","z":${i},"w":1}4`, 'more fields');
});
same(new (class { constructor(x) { this.x = x; } })(3).x, 3, 'anonymous class');

function Plain(x, y) { this.x = x; this.y = y; }
Plain.prototype.sum = function () { return this.x + this.y; };
often(i => {
  same(new Plain(i, 2).sum(), i + 2, 'function');
  same(show(new Plain()), '{}2', 'function without arguments');
});

// the constructor without new
throws(() => Point(1, 2), TypeError, 'class without new');
throws(() => Point.call({}, 1, 2), TypeError, 'class with call');
often(i => {
  const o = {};
  same(Plain.call(o, i, 2), undefined, 'call');
  same(show(o), `{"x":${i},"y":2}2`, 'call on an object');
  same(Object.getPrototypeOf(o), Object.prototype, 'call keeps the prototype');
});

const Sloppy = new Function('x', 'this.sloppyField = x; return this;');
same(Sloppy(5), globalThis, 'sloppy this');
same(globalThis.sloppyField, 5, 'sloppy field');
delete globalThis.sloppyField;

const strict = (() => {
  'use strict';
  function Strict(x) { this.x = x; }
  return Strict;
})();
often(i => {
  same(new strict(i).x, i, 'strict function');
  throws(() => strict(i), TypeError, 'strict function without new');
  throws(() => strict.call(undefined, i), TypeError, 'strict function on undefined');
  throws(() => strict.call(null, i), TypeError, 'strict function on null');
});

// statements and values that run code before the object exists
let log = '';
const say = x => { log += x; return x; };
class Late {
  constructor(a) {
    let b = say('b');
    if (a) b += say('c');
    for (let i = 0; i < 2; i++) b += i;
    this.a = say('d');
    this.b = b;
  }
}
often(i => {
  log = '';
  same(show(new Late(i & 1)), i & 1 ? '{"a":"d","b":"bc01"}2' : '{"a":"d","b":"b01"}2', 'statements before');
  same(log, i & 1 ? 'bcd' : 'bd', 'order');
});

class Early { constructor(a) { if (a) return; this.a = 1; this.b = 2; } }
class Other { constructor(a) { if (a) return { other: a }; this.a = 1; this.b = 2; } }
class Nested { constructor(a) { for (const x of [ a ]) { if (x) return; } this.a = 1; } }
class After { constructor(a) { this.a = a; if (a) return; this.b = 2; } }
class Primitive { constructor(a) { const f = () => { return 3; }; this.a = f(); this.b = a; } }
function EarlyF(a) { if (a) return; this.a = 1; this.b = 2; }
function OtherF(a) { this.a = a; if (a) return { other: a }; return 5; }
often(i => {
  const a = i & 1;
  same(show(new Early(a)), a ? '{}0' : '{"a":1,"b":2}2', 'early return');
  same(new Early(a) instanceof Early, true, 'early return, prototype');
  same(show(new Other(a)), a ? '{"other":1}1' : '{"a":1,"b":2}2', 'own object');
  same(show(new Nested(a)), a ? '{}0' : '{"a":1}1', 'nested return');
  same(show(new After(a)), a ? '{"a":1}1' : '{"a":0,"b":2}2', 'return after');
  same(show(new Primitive(a)), `{"a":3,"b":${a}}2`, 'return in a function');
  same(show(new EarlyF(a)), a ? '{}0' : '{"a":1,"b":2}2', 'early return of a function');
  same(show(new OtherF(a)), a ? '{"other":1}1' : '{"a":0}1', 'own object of a function');
});

class Throws { constructor(a) { this.a = 1; this.b = a.b; } }
often(i => {
  throws(() => new Throws(null), TypeError, 'throw in a value');
  same(show(new Throws({ b: i })), `{"a":1,"b":${i}}2`, 'after a throw');
});

// values that make more objects of the same kind
class Tree {
  constructor(depth) {
    this.left = depth ? new Tree(depth - 1) : null;
    this.right = depth ? new Tree(depth - 1) : null;
    this.depth = depth;
  }
  count() { return 1 + (this.left ? this.left.count() + this.right.count() : 0); }
}
same(new Tree(9).count(), 1023, 'tree');
function List(n) { this.next = n ? new List(n - 1) : null; this.n = n; }
let list = new List(50), length = 0;
for (; list; list = list.next) { same(list.n, 50 - length, 'list'); length++; }
same(length, 51, 'list length');

// this before, in and after the values
class Self { constructor(a) { this.self = this; this.a = a; } }
class Keys { constructor(a) { this.keys = Object.keys(this).length; this.a = a; } }
class Later { constructor(a) { this.a = a; this.get = () => this.a; this.self = this; } }
class Param { constructor(a, me = this) { this.a = a; this.me = me; } }
class Arrow { constructor(a) { const get = () => this.a; this.a = a; this.now = get(); this.get = get; } }
class Shared { constructor(a) { this.a = a; const f = () => this; this.same = f() === this; this.f = f; } }
function ArrowF(a) { this.a = a; this.get = () => this.a; }
often(i => {
  const s = new Self(i);
  same(s.self === s && s.a, i, 'this as value');
  same(new Keys(i).keys, 0, 'keys of this');
  const l = new Later(i);
  same(l.get() === i && l.self === l, true, 'arrow after');
  l.a = 'new';
  same(l.get(), 'new', 'arrow sees changes');
  const p = new Param(i);
  same(p.me === p && p.a, i, 'this as default');
  const a = new Arrow(i);
  same(a.now === i && a.get(), i, 'arrow before');
  a.a = 'new';
  same(a.get(), 'new', 'arrow before sees changes');
  const h = new Shared(i);
  same(h.same && h.f() === h, true, 'arrow returns this');
  const f = new ArrowF(i);
  f.a = 'f';
  same(f.get(), 'f', 'arrow in a function');
});

// class fields
class Fields { a = 1; b = 'two'; c = []; }
class FieldsBody { a = 1; constructor(b) { this.b = b; this.c = this.a + b; } }
class FieldsThis { a = 1; b = this.a + 1; }
const fieldKey = 'key';
class FieldsKey { [fieldKey] = 1; b = 2; constructor(c) { this.c = c; } }
class FieldsPrivate { #p = 4; a = 1; constructor(b) { this.b = b; } get p() { return this.#p; } }
class FieldsMethod { a = 1; get = () => this.a; constructor(b) { this.b = b; } }
often(i => {
  same(show(new Fields()), '{"a":1,"b":"two","c":[]}3', 'class fields');
  same(new Fields().c === new Fields().c, false, 'own value each');
  same(show(new FieldsBody(i)), `{"a":1,"b":${i},"c":${i + 1}}3`, 'fields and a body');
  same(show(new FieldsThis()), '{"a":1,"b":2}2', 'fields using this');
  same(show(new FieldsKey(i)), `{"key":1,"b":2,"c":${i}}3`, 'computed field');
  const p = new FieldsPrivate(i);
  same(p.p === 4 && show(p), `{"a":1,"b":${i}}2`, 'private field');
  const m = new FieldsMethod(i);
  m.a = 7;
  same(m.get(), 7, 'arrow field');
});

// other ways to make them
class Sub extends Point { constructor(x) { super(x, 2); this.z = 3; } }
class SubDefault extends Point {}
function Parent(x) { this.x = x; }
class SubFunction extends Parent { constructor(x) { super(x); this.y = 1; } }
function Child(x) { Plain.call(this, x, 1); this.z = 2; }
Child.prototype = Object.create(Plain.prototype);
const make = (F, ...args) => new F(...args);
often(i => {
  same(show(new Sub(i)), `{"x":${i},"y":2,"z":3}3`, 'subclass');
  same(Object.getPrototypeOf(new Sub(i)), Sub.prototype, 'subclass prototype');
  same(show(new SubDefault(i, 1)), `{"x":${i},"y":1}2`, 'default constructor');
  same(Object.getPrototypeOf(new SubDefault(i, 1)), SubDefault.prototype, 'default constructor prototype');
  same(show(new SubFunction(i)), `{"x":${i},"y":1}2`, 'function as parent');
  same(new Child(i).sum(), i + 1, 'parent with call');
  same(show(make(Point, i, 1)), `{"x":${i},"y":1}2`, 'unknown callee');
  same(show(make(Plain, i, 1)), `{"x":${i},"y":1}2`, 'unknown function');
  const r = Reflect.construct(Point, [ i, 1 ], Tree);
  same(show(r), `{"x":${i},"y":1}2`, 'Reflect.construct');
  same(Object.getPrototypeOf(r), Tree.prototype, 'new.target');
  same(Object.getPrototypeOf(Reflect.construct(Plain, [ i, 1 ], Tree)), Tree.prototype, 'new.target of a function');
  const bound = Plain.bind(null, i);
  same(show(new bound(4)), `{"x":${i},"y":4}2`, 'bound');
});

class Target { constructor(a) { this.name = new.target.name; this.a = a; } }
class SubTarget extends Target {}
often(i => {
  same(new Target(i).name, 'Target', 'new.target');
  same(new SubTarget(i).name, 'SubTarget', 'new.target of a subclass');
});

// a class and a function per evaluation, each with its own prototype
const kinds = [];
for (let i = 0; i < 5; i++) {
  class Local { constructor(a) { this.a = a; this.i = i; } who() { return i; } }
  function LocalF(a) { this.a = a; this.i = i; }
  LocalF.prototype.who = () => i;
  kinds.push([ Local, LocalF, new Local(1), new LocalF(1), new Local(2), new LocalF(2) ]);
}
for (let i = 0; i < 5; i++) for (let j = 2; j < 6; j++) {
  same(kinds[i][j].who(), i, 'class in a loop');
  same(kinds[i][j].i, i, 'variable of the loop');
  same(kinds[i][j] instanceof kinds[i][j & 1], true, 'own prototype');
}
for (const [ F ] of kinds) for (let i = 0; i < 3; i++) same(new F(i).constructor, F, 'mixed classes');

// the prototype of a function is replaced, also by its own values
function Swap(x) { this.x = x; }
const first = Swap.prototype, second = { second: true };
often(i => {
  Swap.prototype = i & 1 ? second : first;
  for (let j = 0; j < 4; j++) same(Object.getPrototypeOf(new Swap(j)), i & 1 ? second : first, 'replaced prototype');
});
Swap.prototype = 5;
for (let j = 0; j < 4; j++) same(Object.getPrototypeOf(new Swap(j)), Object.prototype, 'prototype is no object');

function Swapping(next) { this.x = 1; this.y = (Swapping.prototype = next, 2); }
for (let j = 0; j < 5; j++) {
  const before = Swapping.prototype, next = { j };
  const o = new Swapping(next);
  same(Object.getPrototypeOf(o), before, 'prototype replaced in a value');
  same(Object.getPrototypeOf(new Swapping(next)), next, 'the next one has the new prototype');
}
function Reads(x) { this.x = x; this.p = Object.getPrototypeOf(this) === Reads.prototype; }
often(i => same(new Reads(i).p, true, 'reads its prototype'));

// prototypes that come and go, their memory is used again
function Temp(x) { this.x = x; this.y = 1; }
let sum = 0;
for (let i = 0; i < 3000; i++) {
  Temp.prototype = i % 3 ? { get() { return this.x; } } : { get() { return this.x; }, set y(v) { sum += v; } };
  for (let j = 0; j < 3; j++) {
    const o = new Temp(i + j);
    same(o.get(), i + j, 'temporary prototype');
    same(Object.keys(o).length, i % 3 ? 2 : 1, 'setter of a temporary prototype');
  }
}
same(sum, 3000, 'temporary setters');

// changes on the chain after the cache is filled
class Chain { constructor(x) { this.x = x; this.y = 2; } }
function ChainF(x) { 'use strict'; this.x = x; this.y = 2; }
class ChainSub extends ChainF {}
const changeChain = (create, proto) => {
  for (let i = 0; i < 5; i++) create(i);
  let set = [];
  Object.defineProperty(proto, 'x', { set(v) { set.push(v, Object.keys(this).length); }, configurable: true });
  for (let i = 0; i < 4; i++) same(show(create(i)), '{"y":2}1', 'setter on the prototype');
  same(set.join(), '0,0,1,0,2,0,3,0', 'setter calls');
  delete proto.x;
  for (let i = 0; i < 4; i++) same(show(create(i)), `{"x":${i},"y":2}2`, 'setter removed');
  Object.defineProperty(proto, 'y', { value: 1, writable: false, configurable: true });
  for (let i = 0; i < 4; i++) throws(() => create(i), TypeError, 'read-only on the prototype');
  delete proto.y;
  for (let i = 0; i < 4; i++) same(show(create(i)), `{"x":${i},"y":2}2`, 'read-only removed');
  const parent = { set y(v) { set.push(v); } };
  Object.setPrototypeOf(proto, parent);
  set = [];
  for (let i = 0; i < 4; i++) same(show(create(i)), `{"x":${i}}1`, 'setter on a new parent');
  same(set.join(), '2,2,2,2', 'setter calls on a new parent');
  Object.defineProperty(parent, 'y', { value: 0, writable: true });
  for (let i = 0; i < 4; i++) same(show(create(i)), `{"x":${i},"y":2}2`, 'setter of the parent replaced');
};
changeChain(x => new Chain(x), Chain.prototype);
changeChain(x => new ChainF(x), ChainF.prototype);
changeChain(x => new ChainSub(x), ChainSub.prototype);

class Own { a = 1; b = 2; }
for (let i = 0; i < 4; i++) new Own();
Object.defineProperty(Own.prototype, 'a', { set() { throw new Error('fields are defined'); } });
for (let i = 0; i < 4; i++) same(show(new Own()), '{"a":1,"b":2}2', 'fields ignore setters');

// objects that grow, the cache learns their size
class Grows { constructor(n) { this.a = n; for (let i = 0; i < n; i++) this['k' + i] = i; } }
for (const n of [ 0, 1, 9, 3, 14, 2, 30, 0, 5 ]) for (let i = 0; i < 3; i++) {
  const o = new Grows(n);
  same(Object.keys(o).length, n + 1, 'grown object');
  same(o.a, n, 'first field of a grown object');
  if (n) same(o['k' + (n - 1)], n - 1, 'last field of a grown object');
}

class Wide {
  constructor(i) {
    this.a = i; this.b = i + 1; this.c = i + 2; this.d = i + 3; this.e = i + 4; this.f = '' + i;
    this.g = i + 6; this.h = i + 7; this.i = i + 8; this.j = null; this.k = [ i ]; this.l = true;
  }
}
often(i => same(show(new Wide(i)), `{"a":${i},"b":${i + 1},"c":${i + 2},"d":${i + 3},"e":${i + 4},"f":"${i}","g":${i + 6},"h":${i + 7},"i":${i + 8},"j":null,"k":[${i}],"l":true}12`, 'many fields'));

// generators, async functions and frozen objects
class Frozen { constructor(x) { this.x = x; Object.freeze(this); } }
class Sealed { constructor(x) { Object.preventExtensions(this); this.x = x; } }
const several = function* (n) { for (let i = 0; i < n; i++) yield new Point(i, yield i); };
often(i => {
  const f = new Frozen(i);
  same(Object.isFrozen(f) && f.x, i, 'frozen');
  throws(() => new Sealed(i), TypeError, 'not extensible');
  const g = several(1);
  g.next();
  same(show(g.next('sent').value), '{"x":0,"y":"sent"}2', 'in a generator');
});

// one site that calls functions which create their object and ones that can't. many of them share a prototype
const callees = [], shared = { shared: true };
for (let i = 0; i < 150; i++) {
  const Makes = function (x) { this.x = x; this.i = i; };
  const Waits = function (x) { const y = x + 0; this.x = y; this.i = i; };
  class Makes2 { constructor(x) { this.x = x; this.i = i; } }
  if (i % 3) Makes.prototype = Waits.prototype = i % 3 === 1 ? shared : Plain.prototype;
  callees.push(Makes, Waits, Makes2);
}
new callees[0](1); new callees[1](1);
for (let round = 0; round < 4; round++) callees.forEach((F, k) => {
  const o = make(F, round);
  same(show(o), `{"x":${round},"i":${k / 3 | 0}}2`, 'one site for all');
  same(Object.getPrototypeOf(o), F.prototype, 'one site for all, prototype');
});

// many live objects with references
const live = [];
for (let round = 0; round < 6; round++) {
  for (let i = 0; i < 60000; i++) live[i] = i % 3 ? new Point({ i }, 'v' + i) : new Plain([ i ], new Point(i, null));
  for (let i = 0; i < 60000; i += 7) {
    const o = live[i];
    same(i % 3 ? o.x.i : o.x[0], i, 'live object');
    same(i % 3 ? o.y : o.y.x, i % 3 ? 'v' + i : i, 'live value');
  }
}
