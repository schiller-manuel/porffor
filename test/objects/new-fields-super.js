// the constructor of a parent class can create the object of its subclasses together with the first fields it sets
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
const often = fn => { for (let i = 0; i < 6; i++) fn(i); };
const isA = (o, type, what) => same(Object.getPrototypeOf(o) === type.prototype && o.constructor === type && o instanceof type, true, what);

class Base { constructor(x, y) { this.x = x; this.y = y; } sum() { return this.x + this.y; } }
class Mid extends Base { constructor(x) { super(x, 1); this.m = x; } }
class Leaf extends Mid { constructor(x) { super(x * 2); this.l = x; } sum() { return super.sum() + this.l; } }
class Same extends Base {}
class Late extends Base { constructor(x) { const y = x + 1; super(y, y); } }
often(i => {
  const l = new Leaf(i), m = new Mid(i), s = new Same(i, 'b'), b = new Base(i, i), t = new Late(i);
  same(show(l), `{"x":${i * 2},"y":1,"m":${i * 2},"l":${i}}4`, 'three classes');
  same(l.sum(), i * 3 + 1, 'super method');
  same(show(m) + show(s) + show(b) + show(t), `{"x":${i},"y":1,"m":${i}}3{"x":${i},"y":"b"}2{"x":${i},"y":${i}}2{"x":${i + 1},"y":${i + 1}}2`, 'fields');
  isA(l, Leaf, 'leaf'); isA(m, Mid, 'mid'); isA(s, Same, 'same'); isA(b, Base, 'base'); isA(t, Late, 'late');
});

class WithFields extends Base { p = this.x; q = 'q'; constructor(x) { super(x, 0); this.r = this.p; } }
class FieldBase { a = 1; b = [ 2 ]; }
class FieldLeaf extends FieldBase { c = this.a + 2; b = 4; }
often(i => {
  same(show(new WithFields(i)), `{"x":${i},"y":0,"p":${i},"q":"q","r":${i}}5`, 'class fields');
  same(show(new FieldLeaf()), '{"a":1,"b":4,"c":3}3', 'class fields in both');
});

// many subclasses of one parent
const kinds = [
  class extends Base {}, class extends Base { constructor() { super(1, 1); this.a = 1; } }, class extends Base { constructor() { super(1, 1); this.b = 1; } },
  class extends Base { constructor() { super(1, 1); this.c = 1; } }, class extends Base { constructor() { super(1, 1); this.d = 1; } },
  class extends Base { constructor() { super(1, 1); this.e = 1; } }, class extends Base { constructor() { super(1, 1); this.f = 1; } },
  class extends Base { constructor() { super(1, 1); this.g = 1; } }, class extends Base { constructor() { super(1, 1); this.h = 1; } },
  class extends Base { constructor() { super(1, 1); this.i = 1; } }, class extends Base { constructor() { super(1, 1); this.j = 1; } }
];
often(i => kinds.forEach((K, k) => {
  const o = new K(1, 1);
  same(show(o), k ? `{"x":1,"y":1,"${'abcdefghij'[k - 1]}":1}3` : '{"x":1,"y":1}2', 'one of many');
  isA(o, K, 'one of many');
}));

// parents that are only known at runtime
const ns = { Base, Parent: class { constructor(v) { this.v = v; } } };
class FromMember extends ns.Parent { constructor(v) { super(v); this.w = v; } }
class FromCall extends (() => ns.Base)() { constructor(v) { super(v, v); } }
let Variable = class { constructor(v) { this.first = v; } };
class FromVariable extends Variable { constructor(v) { super(v); this.second = v; } }
class FromSpread extends Base { constructor(...args) { super(...args); this.n = args.length; } }
class FromMemberFields extends ns.Parent { u = this.v; }
often(i => {
  const m = new FromMember(i), c = new FromCall(i), v = new FromVariable(i), s = new FromSpread(i, 2, 3), f = new FromMemberFields(i);
  same(show(m) + show(c), `{"v":${i},"w":${i}}2{"x":${i},"y":${i}}2`, 'member and call');
  same(show(v) + show(s) + show(f), `{"first":${i},"second":${i}}2{"x":${i},"y":2,"n":3}3{"v":${i},"u":${i}}2`, 'variable, spread, fields');
  isA(m, FromMember, 'member'); isA(c, FromCall, 'call'); isA(v, FromVariable, 'variable'); isA(s, FromSpread, 'spread'); isA(f, FromMemberFields, 'member with fields');
});

// functions and builtins as parents
function Old(x) { this.old = x; }
Old.prototype.get = function () { return this.old; };
class FromOld extends Old { constructor(x) { super(x); this.now = x; } }
class MyError extends Error { constructor(m) { super(m); this.code = m.length; } }
class MyArray extends Array { constructor(...a) { super(...a); this.extra = a.length; } }
class MyMap extends Map { constructor() { super(); this.tag = 1; } }
class Nothing extends Object { constructor() { super(); this.n = 1; } }
often(i => {
  const o = new FromOld(i), e = new MyError('abc'), a = new MyArray(1, 2, i), m = new MyMap(), n = new Nothing();
  same(show(o) + o.get(), `{"old":${i},"now":${i}}2${i}`, 'function as parent');
  isA(o, FromOld, 'function as parent');
  same(e.message + e.code + (e instanceof MyError) + (e instanceof Error), 'abc3truetrue', 'error');
  same(a.length + a.join() + a.extra + (a instanceof MyArray) + Array.isArray(a), `31,2,${i}3truetrue`, 'array');
  m.set(i, 1);
  same(m.size + m.tag + '' + (m instanceof MyMap), '2true', 'map');
  same(show(n) + (n instanceof Nothing), '{"n":1}1true', 'object');
});
Old.prototype = { get() { return -1; } };
often(i => same(new FromOld(i).get(), i, 'replaced prototype of the parent function'));

// parents that return something else
const other = { other: 1 };
class Returns { constructor(x) { this.x = x; if (x % 2) return other; } }
class FromReturns extends Returns { constructor(x) { super(x); this.y = x; } }
class Known { constructor(x) { this.x = x; return { given: x }; } }
class FromKnown extends Known { z = 1; }
const cached = new Base(7, 7);
class Itself { constructor(x) { this.x = x; if (x === 3) return cached; } }
class FromItself extends Itself {}
often(i => {
  const o = new FromReturns(i);
  same(o === other, i % 2 === 1, 'returned object');
  same(o.y, i, 'field on it');
  if (i % 2 === 0) isA(o, FromReturns, 'not returned');
  same(show(new FromKnown(i)), `{"given":${i},"z":1}2`, 'always returns another');
  same(new FromItself(i) === cached, i === 3, 'returns an instance');
});
isA(cached, Base, 'its prototype stays');

// mixins, a class per call and per iteration
const Tagged = B => class extends B { constructor(...a) { super(...a); this.tag = 't'; } };
const Counted = B => class extends B { count = 1; };
class Mixed extends Tagged(Counted(Base)) { constructor(x) { super(x, 2); this.mixed = true; } }
class Mixed2 extends Counted(Tagged(ns.Parent)) {}
often(i => {
  const m = new Mixed(i), n = new Mixed2(i);
  same(show(m) + show(n), `{"x":${i},"y":2,"count":1,"tag":"t","mixed":true}5{"v":${i},"tag":"t","count":1}3`, 'mixins');
  isA(m, Mixed, 'mixin'); isA(n, Mixed2, 'second mixin');
});
const perIteration = [];
for (let i = 0; i < 4; i++) {
  class Local extends Base { constructor(x) { super(x, i); this.i = i; } who() { return i; } }
  class Alone { constructor(x) { this.x = x; this.i = i; } who() { return i; } }
  perIteration.push(Local, Alone);
}
const sameCode = [];
for (const v of [ 1, 2, 3 ]) sameCode.push(class { constructor(x) { this.x = x; this.v = 1; } });
for (const v of [ 1, 2, 3 ]) sameCode.push(class extends Base { constructor(x) { super(x, 0); this.v = 1; } });
often(i => {
  perIteration.forEach((K, k) => {
    const o = new K(i);
    same(o.x + ',' + o.i + ',' + o.who(), `${i},${k >> 1},${k >> 1}`, 'class per iteration');
    isA(o, K, 'class per iteration');
  });
  sameCode.forEach(K => isA(new K(i), K, 'same class evaluated again'));
});

// values that create an instance of another evaluation of the same class
const make = depth => {
  class Node {
    constructor(d) { this.d = d; this.next = d > 0 && depth > 0 ? new (make(depth - 1))(d - 1) : null; }
  }
  return Node;
};
often(i => {
  const N = make(3), o = new N(2);
  isA(o, N, 'outer evaluation');
  same(o.d + ',' + o.next.d + ',' + o.next.next.d + ',' + o.next.next.next, '2,1,0,null', 'nested evaluations');
  same(Object.getPrototypeOf(o.next) !== N.prototype, true, 'inner evaluation');
});

// the parent changes, before the first instance, afterwards and back
class One { constructor(x) { this.one = x; this.a = 1; } }
class Two { constructor(x) { this.two = x; this.b = 2; this.c = 3; } }
class Early extends One { constructor(x) { super(x); this.e = 1; } }
Object.setPrototypeOf(Early, Two);
class Changes extends One { constructor(x) { super(x); this.e = 1; } }
class Unknown extends ns.Parent { constructor(x) { super(x); this.e = 1; } }
class Plain extends One {}
const one = i => `{"one":${i},"a":1,"e":1}3`, two = i => `{"two":${i},"b":2,"c":3,"e":1}4`;
often(i => {
  same(show(new Early(i)), two(i), 'changed before the first instance');
  for (const [ P, text ] of [ [ One, one(i) ], [ Two, two(i) ], [ One, one(i) ] ]) {
    for (const C of [ Changes, Unknown, Plain ]) {
      if (C !== Unknown || i) Object.setPrototypeOf(C, P);
      for (let j = 0; j < 3; j++) {
        const o = new C(i);
        same(show(o), C === Unknown && !i ? '{"v":0,"e":1}2' : C === Plain ? text.replace(',"e":1', '').replace(/.$/, n => n - 1) : text, 'changed parent');
        isA(o, C, 'changed parent');
      }
    }
  }
});
Object.setPrototypeOf(Changes, null);
throws(() => new Changes(1), TypeError, 'no parent');
Object.setPrototypeOf(Changes, () => {});
throws(() => new Changes(1), TypeError, 'parent is no constructor');
Object.setPrototypeOf(Changes, new Proxy(One, {}));
often(i => same(show(new Changes(i)), one(i), 'proxy as parent'));
Object.setPrototypeOf(Changes, One.bind(null, 5));
often(i => { same(show(new Changes(i)), one(5), 'bound parent'); isA(new Changes(i), Changes, 'bound parent'); });

// two ways to call super(), only one of them has a parent that is known here
class Sites1 extends One { constructor(x, ...a) { if (x) super(x); else super(...a); this.e = 1; } }
class Sites2 extends One { constructor(x, ...a) { if (x) super(...a); else super(5); this.e = 1; } }
class Sites3 extends One { constructor(x, ...a) { if (x) super(...a); else super(5); this.e = 1; } }
Object.setPrototypeOf(Sites3, Two);
often(() => same(show(new Sites3(1, 2)), two(2), 'changed before the first instance'));
Object.setPrototypeOf(Sites3, One);
for (const [ P, text ] of [ [ One, one ], [ Two, two ], [ One, one ] ]) {
  for (const C of [ Sites1, Sites2, Sites3 ]) Object.setPrototypeOf(C, P);
  often(i => {
    same(show(new Sites1(i, 2)), text(i || 2), 'first site known');
    same(show(new Sites2(i, 2)) + show(new Sites3(i, 2)), text(i ? 2 : 5) + text(i ? 2 : 5), 'second site known');
  });
}

// super() in arrows
class Arrow extends Base { constructor(x) { const init = () => super(x, 1); init(); this.z = x; } }
class Either extends Base { constructor(x) { if (x % 2) super(x, 1); else (() => { super(x, 2); })(); this.z = x; } }
class Capture extends Base { constructor(x) { super(x, 1); this.get = () => this.x; this.z = x; } }
class Twice extends Base { constructor(x) { super(x, 1); super(x, 2); } }
class Never extends Base { constructor() { } }
class Before extends Base { constructor() { this.x = 1; super(1, 1); } }
class Argument extends Base { constructor(x) { super(this, x); } }
often(i => {
  same(show(new Arrow(i)), `{"x":${i},"y":1,"z":${i}}3`, 'super() in an arrow');
  same(show(new Either(i)), `{"x":${i},"y":${i % 2 ? 1 : 2},"z":${i}}3`, 'super() in either');
  isA(new Arrow(i), Arrow, 'super() in an arrow'); isA(new Either(i), Either, 'super() in either');
  same(new Capture(i).get(), i, 'this in an arrow');
  throws(() => new Twice(i), ReferenceError, 'super() twice');
  throws(() => new Never(), ReferenceError, 'no super()');
  throws(() => new Before(), ReferenceError, 'this before super()');
  throws(() => new Argument(i), ReferenceError, 'this as argument');
});

// objects that grow and many fields
class Big extends Base {
  constructor(x) {
    super(x, x);
    this.a = 1; this.b = 2; this.c = 3; this.d = 4; this.e = 5; this.f = 6; this.g = 7; this.h = 8; this.i = 9; this.j = 10;
    this.k = 11; this.l = 12; this.m = 13; this.n = 14; this.o = 15; this.p = 16; this.q = 17; this.r = 18; this.s = x;
  }
}
class Grows extends Base { constructor(n) { super(n, n); for (let i = 0; i < n; i++) this['k' + i] = i; } }
for (const n of [ 0, 9, 3, 30, 14, 0, 5 ]) for (let i = 0; i < 3; i++) {
  const b = new Big(n), g = new Grows(n);
  same(Object.keys(b).length + ',' + b.x + b.a + b.r + b.s, `21,${n}118${n}`, 'many fields');
  same(Object.keys(g).length + ',' + g.x + g.y, `${n + 2},${n}${n}`, 'grown object');
}

// other ways to make them
const bound = Leaf.bind(null, 4), make2 = K => new K(4), proxied = new Proxy(Mid, {});
const viaReflect = (C, args, target = C) => Reflect.construct(C, args, target);
often(i => {
  same(show(new bound()), '{"x":8,"y":1,"m":8,"l":4}4', 'bound');
  same(show(make2(Leaf)) + show(make2(Mid)) + show(make2(Base)), '{"x":8,"y":1,"m":8,"l":4}4{"x":4,"y":1,"m":4}3{"x":4}2', 'dynamic');
  same(show(new proxied(i)), `{"x":${i},"y":1,"m":${i}}3`, 'proxy');
  same(show(new Mid(...[ i ])) + show(new ns.Base(...[ i, 2 ])), `{"x":${i},"y":1,"m":${i}}3{"x":${i},"y":2}2`, 'spread arguments');
  const o = viaReflect(Mid, [ i ], Other), p = viaReflect(Base, [ i, 1 ], Leaf);
  same(show(o) + show(p), `{"x":${i},"y":1,"m":${i}}3{"x":${i},"y":1}2`, 'Reflect.construct');
  same(Object.getPrototypeOf(o) === Other.prototype && Object.getPrototypeOf(p) === Leaf.prototype, true, 'other new.target');
  isA(viaReflect(Mid, [ i ]), Mid, 'Reflect.construct with itself');
});
function Other() {}

// constructors that create each other, and themselves
class Tree { constructor(d) { this.left = d > 0 ? new Tree(d - 1) : null; this.right = d > 0 ? new Pair(d - 1) : null; } }
class Pair extends Tree { constructor(d) { super(d); this.pair = new Leaf(d); } }
const count = t => t ? 1 + count(t.left) + count(t.right) + (t.pair ? t.pair.sum() - 3 * t.pair.l : 0) : 0;
often(i => {
  same(count(new Tree(5)), 94, 'tree');
  isA(new Pair(1).left, Tree, 'left'); isA(new Pair(1).right, Pair, 'right');
});

// a class before its declaration
throws(() => new TooEarly(1), ReferenceError, 'before the declaration');
class TooEarly { constructor(x) { this.x = x; } }
throws(() => { new Inner(1); class Inner { constructor(x) { this.x = x; } } }, ReferenceError, 'before the declaration in a block');
same(new TooEarly(2).x, 2, 'after the declaration');

// many live objects
const live = [];
for (let round = 0; round < 5; round++) {
  for (let i = 0; i < 50000; i++) live[i] = i % 3 ? new Leaf(i) : new FromMember({ i });
  for (let i = 0; i < 50000; i += 7) same(i % 3 ? live[i].sum() : live[i].v.i + live[i].w.i, i % 3 ? i * 3 + 1 : i * 2, 'live object');
}
