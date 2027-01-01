// `new` caches the object header per constructor, changes to `prototype` have to be seen
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const throws = (fn, type, what) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof type) return;
    throw new Error(what + ': threw ' + e);
  }
  throw new Error(what + ': did not throw');
};
const protoOf = Object.getPrototypeOf;

// known constructor, replaced prototype
function Point(x) { this.x = x; }
const makePoint = x => new Point(x);
for (let i = 0; i < 5; i++) check(protoOf(makePoint(i)), Point.prototype, 'first prototype');
const second = { kind: 'second' };
Point.prototype = second;
for (let i = 0; i < 5; i++) {
  const p = makePoint(i);
  check(protoOf(p), second, 'replaced prototype');
  check(p.kind + p.x, 'second' + i, 'property of the replaced prototype');
}
for (const value of [ 5, 'text', undefined, null, true, Symbol('s') ]) {
  Point.prototype = value;
  for (let i = 0; i < 3; i++) check(protoOf(makePoint(i)), Object.prototype, 'non-object prototype');
}
for (const value of [ [ 1 ], function () {}, new Map(), /x/, Object.create(null) ]) {
  Point.prototype = value;
  for (let i = 0; i < 3; i++) check(protoOf(makePoint(i)), value, 'exotic prototype');
}
Point.prototype = second;
check(makePoint(1).kind, 'second', 'back to an earlier prototype');
Object.defineProperty(Point, 'prototype', { writable: false });
for (let i = 0; i < 3; i++) check(protoOf(makePoint(i)), second, 'read-only prototype');
Object.freeze(Point);
for (let i = 0; i < 3; i++) check(protoOf(makePoint(i)), second, 'frozen constructor');

// own properties next to prototype
function Tagged() { this.a = 1; }
const makeTagged = () => new Tagged();
makeTagged();
Tagged.count = 1;
for (let i = 0; i < 3; i++) check(protoOf(makeTagged()), Tagged.prototype, 'constructor with own properties');
delete Tagged.name;
for (let i = 0; i < 3; i++) check(protoOf(makeTagged()), Tagged.prototype, 'constructor without a name');
Tagged.prototype = second;
for (let i = 0; i < 3; i++) check(protoOf(makeTagged()), second, 'replaced prototype without a name');

// unknown callees through one site
const make = (C, ...args) => args.length === 0 ? new C() : new C(args[0]);
class A { constructor() { this.a = 1; } }
class B extends A { constructor() { super(); this.b = 2; } }
class Holder { static make() { return new this(); } }
class SubHolder extends Holder {}
function Plain() { this.p = 1; }
for (let i = 0; i < 20; i++) {
  check(protoOf(make(A)), A.prototype, 'class');
  check(protoOf(make(B)), B.prototype, 'derived class');
  check(make(B).a + make(B).b, 3, 'derived fields');
  check(protoOf(make(Plain)), Plain.prototype, 'function');
  check(protoOf(Holder.make()), Holder.prototype, 'new this');
  check(protoOf(SubHolder.make()), SubHolder.prototype, 'new this in a subclass');
}

// not constructors, even with a constructor's prototype
const arrow = () => 1;
const method = { m() {} }.m;
function* generator() { yield 1; }
async function asynchronous() {}
Object.setPrototypeOf(generator, protoOf(Plain));
generator.prototype = Plain.prototype;
for (const f of [ arrow, method, generator, asynchronous, 1, null, undefined, 'x', {}, Math.max ]) throws(() => make(f), TypeError, 'not a constructor');
check(protoOf(make(Plain)), Plain.prototype, 'constructor after throwing');

// bound functions have no prototype property of their own
const Bound = Plain.bind(null);
check('prototype' in Bound, false, 'bound function without prototype');
for (let i = 0; i < 3; i++) check(protoOf(make(Bound)), Plain.prototype, 'bound function');
Bound.prototype = second;
for (let i = 0; i < 3; i++) check(protoOf(make(Bound)), Plain.prototype, 'bound function with a prototype property');

// new.target from Reflect.construct
class Other {}
for (let i = 0; i < 5; i++) {
  const x = Reflect.construct(A, [], Other);
  check(protoOf(x), Other.prototype, 'Reflect.construct prototype');
  check(x.a, 1, 'Reflect.construct field');
  check(protoOf(Reflect.construct(A, [])), A.prototype, 'Reflect.construct without newTarget');
  check(protoOf(make(A)), A.prototype, 'new next to Reflect.construct');
}

// a property in the place `prototype` has in other functions
const shared = { shared: true }, own = { own: true };
const targets = [];
for (let i = 0; i < 300; i++) {
  const f = function () {};
  f.prototype = shared;
  targets.push([ f, shared ]);
}
for (let i = 0; i < 300; i++) {
  const bound = Plain.bind(null);
  bound.first = shared;
  bound.prototype = own;
  targets.push([ bound, own ]);
}
for (let r = 0; r < 2; r++) for (const [ f, proto ] of targets) check(protoOf(Reflect.construct(A, [], f)), proto, 'prototype of a bound newTarget');

// constructors created over and over, their records and prototypes get collected
let sum = 0;
for (let i = 0; i < 100000; i++) {
  class Local { constructor(v) { this.v = v; } get twice() { return this.v * 2 + i; } }
  function Inner(v) { this.v = v; }
  Inner.prototype.thrice = i;
  const a = new Local(i), b = new Inner(i), c = make(Local, 3), d = make(Inner, 4);
  if (a.twice !== i * 3 || b.thrice !== i || c.twice !== 6 + i || d.thrice !== i || d.v !== 4) throw new Error('local constructor ' + i);
  if (!(a instanceof Local) || !(b instanceof Inner) || a instanceof Inner) throw new Error('local instanceof ' + i);
  sum += a.v + b.v;
}
check(sum, 9999900000, 'sum');

// a class in a function called again is another class
const mixin = Base => class extends Base { constructor() { super(); this.mixed = 1; } };
const M1 = mixin(A), M2 = mixin(Other);
for (let i = 0; i < 10; i++) {
  check(protoOf(make(M1)), M1.prototype, 'first mixin');
  check(protoOf(make(M2)), M2.prototype, 'second mixin');
  check('a' in make(M1), true, 'first mixin field');
  check('a' in make(M2), false, 'second mixin field');
}

// the prototype of a class stays, whatever happens to its other properties
class Fixed { constructor(x) { this.x = x; } get double() { return this.x * 2; } }
const makeFixed = x => new Fixed(x);
const fixedProto = Fixed.prototype;
const checkFixed = what => {
  for (let i = 0; i < 3; i++) {
    const f = makeFixed(i);
    check(protoOf(f), fixedProto, what);
    check(f.double, i * 2, what);
  }
};
checkFixed('class');
check(Reflect.set(Fixed, 'prototype', second), false, 'set the prototype of a class');
throws(() => Object.defineProperty(Fixed, 'prototype', { value: second }), TypeError, 'define the prototype of a class');
throws(() => { 'use strict'; delete Fixed.prototype; }, TypeError, 'delete the prototype of a class');
checkFixed('class after trying to replace its prototype');
Fixed.count = 1;
checkFixed('class with a new static property');
delete Fixed.name;
checkFixed('class without a name');
for (let i = 0; i < 70; i++) Fixed['s' + i] = i;
checkFixed('class with many static properties');
for (let i = 0; i < 70; i++) delete Fixed['s' + i];
checkFixed('class without them');
Object.setPrototypeOf(fixedProto, second);
check(makeFixed(1).kind, 'second', 'inherited from a changed chain');
Object.setPrototypeOf(Fixed, null);
checkFixed('class that inherits nothing');

// one statement that makes another class each time
const made = [];
for (let i = 0; i < 6; i++) {
  class Again { constructor() { this.i = i; } }
  made.push(Again);
  for (let j = 0; j < 3; j++) {
    const a = new Again();
    check(protoOf(a), Again.prototype, 'class made in a loop');
    check(a.i, i, 'field of a class made in a loop');
  }
}
for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) check(protoOf(new made[i]()), made[i].prototype, 'class made in a loop, later');

// many alive, so that new blocks come from all over the heap
class Node3 { constructor(v, next) { this.v = v; this.next = next; this.w = v + 1; } }
const lists = [];
for (let r = 0; r < 60; r++) {
  let list = null;
  for (let i = 0; i < 20000; i++) {
    const n = new Node3(i, list);
    if (i % 3 === r % 3) list = n;
  }
  lists[r % 7] = list;
}
for (const list of lists) {
  let count = 0;
  for (let n = list; n; n = n.next, count++) if (n.w !== n.v + 1 || protoOf(n) !== Node3.prototype) throw new Error('kept object');
  if (count < 6666 || count > 6667) throw new Error('kept objects: ' + count);
}

// objects of one constructor stay independent when they grow
function Grow(n) { for (let i = 0; i < n; i++) this['k' + i] = i; }
for (const n of [ 0, 1, 2, 4, 5, 8, 9, 16, 17, 100, 1200 ]) for (let r = 0; r < 3; r++) {
  const g = new Grow(n);
  check(Object.keys(g).length, n, 'number of keys');
  if (n > 0) check(g['k' + (n - 1)], n - 1, 'last key');
}
