// a constructor that calls a method before anything else lets that method create the object, nothing must be able to tell
const same = (actual, expected, what) => {
  if (!Object.is(actual, expected)) throw new Error(`${what}: ${String(actual)} instead of ${String(expected)}`);
};
const throws = (fn, type, what) => {
  try { fn(); } catch (e) {
    if (!(e instanceof type)) throw new Error(`${what}: threw ${e}`);
    return;
  }
  throw new Error(`${what}: did not throw`);
};
const show = o => JSON.stringify(o) + Object.keys(o).length;
const protoOf = Object.getPrototypeOf;
// every check runs with an empty cache, a filled one, and after it was used
const often = fn => { for (let i = 0; i < 6; i++) fn(i); };

class Point {
  constructor(x, y) { this.init(x, y); }
  init(x, y) { this.x = x; this.y = y; }
}
often(i => {
  const p = new Point(i, 'b');
  same(show(p), `{"x":${i},"y":"b"}2`, 'fields');
  same(protoOf(p), Point.prototype, 'prototype');
  same(p instanceof Point && p.constructor === Point, true, 'constructor');
  p.z = i;
  p.w = 1;
  same(show(p), `{"x":${i},"y":"b","z":${i},"w":1}4`, 'more fields');
  same(p.init(3, 4), undefined, 'the method again');
  same(show(p), `{"x":3,"y":4,"z":${i},"w":1}4`, 'its fields again');
  const o = { y: 1 };
  same(Point.prototype.init.call(o, i, i), undefined, 'the method on another object');
  same(show(o), `{"y":${i},"x":${i}}2`, 'fields of another object');
  same(protoOf(o), Object.prototype, 'prototype of another object');
});

// all arguments handed on
const create = () => function () { this.initialize.apply(this, arguments); };
const Vector = create();
Vector.prototype = {
  initialize: function (x, y, z) { if (!x) x = 0; this.x = x; this.y = y ? y : 0; this.z = z || 0; },
  sum() { return this.x + this.y + this.z; }
};
const Named = create();
Named.prototype = { initialize(name) { this.name = name; this.count = arguments.length; } };
often(i => {
  same(new Vector(1, i, 2).sum(), 3 + i, 'applied');
  same(show(new Vector), '{"x":0,"y":0,"z":0}3', 'no arguments');
  same(show(new Vector(1, 2, 3, 4, 5, 6, 7, i)), '{"x":1,"y":2,"z":3}3', 'many arguments');
  same(show(new Named('n', i)), '{"name":"n","count":2}2', 'arguments of the method');
  same(show(new Named(...[ i, 1, 2, 3, 4, 5, 6 ])), `{"name":${i},"count":7}2`, 'spread arguments');
});
function Changed() { arguments[0]++; arguments[1] = 9; this.init.apply(this, arguments); }
Changed.prototype.init = function (a, b) { this.a = a; this.b = b; };
often(i => same(show(new Changed(i, 1)), `{"a":${i + 1},"b":9}2`, 'changed arguments'));

// what follows the call
const seen = [];
function Follows(a) {
  this.init(a);
  if (this.a > 2) this.big = true;
  seen.push(this);
  this.get = () => this;
  this.own = function () { return this.a; };
}
Follows.prototype.init = function (a) { this.a = a; };
often(i => {
  const f = new Follows(i);
  same(f, seen[i], 'the object in the constructor');
  same(f.get(), f, 'the object in an arrow function');
  same(f.own(), i, 'the object in a function');
  same(Object.keys(f).join(), i > 2 ? 'a,big,get,own' : 'a,get,own', 'keys');
});

// what the method does besides
class Does {
  constructor(what, a) { this.init(what, a); }
  init(what, a) {
    this.what = what;
    if (what === 'return') return;
    if (what === 'value') return a;
    if (what === 'object') return { other: a };
    if (what === 'this') return this;
    if (what === 'throw') throw new RangeError(a);
    if (what === 'finally') try { return a; } finally { this.b = a; }
    if (what === 'catch') try { this.b = a; null.x; } catch (e) { this.c = e instanceof TypeError; }
    if (what === 'arrow') this.f = () => this;
    if (what === 'loop') for (let i = 0; i < 3; i++) this['k' + i] = a;
    if (what === 'freeze') Object.freeze(this);
    if (what === 'delete') delete this.what;
    if (what === 'nested') this.b = new Does('value', a);
    if (what === 'again') this.init('loop', a);
    this.end = a;
  }
}
const results = {
  return: '{"what":"return"}1', value: '{"what":"value"}1', object: '{"what":"object"}1', this: '{"what":"this"}1', finally: '{"what":"finally","b":7}2',
  catch: '{"what":"catch","b":7,"c":true,"end":7}4', arrow: '{"what":"arrow","end":7}3', loop: '{"what":"loop","k0":7,"k1":7,"k2":7,"end":7}5', freeze: '{"what":"freeze"}1',
  delete: '{"end":7}1', nested: '{"what":"nested","b":{"what":"value"},"end":7}3', again: '{"what":"loop","k0":7,"k1":7,"k2":7,"end":7}5'
};
often(() => {
  for (const what in results) {
    if (what === 'freeze') { throws(() => new Does(what, 7), TypeError, 'frozen'); continue; }
    const d = new Does(what, 7);
    same(show(d), results[what], what);
    same(protoOf(d), Does.prototype, what + ': prototype');
    if (d.f) same(d.f(), d, 'arrow function of the method');
  }
  throws(() => new Does('throw', 1), RangeError, 'the method throws');
  const d = new Does('x', 1);
  same(d.init('value', 5), 5, 'value of the method');
  same(d.init('this', 5), d, 'this of the method');
  same(d.init('finally', 6), 6, 'value through finally');
  same(d.init('object', 5).other, 5, 'object of the method');
});

// the method is found each time
function Found(a) { this.setup(a); }
const first = function (a) { this.a = a; }, second = function (b) { this.b = b; this.a = 1; };
Found.prototype.setup = first;
const makeFound = a => new Found(a);
often(i => same(show(makeFound(i)), `{"a":${i}}1`, 'first method'));
Found.prototype.setup = second;
often(i => same(show(makeFound(i)), `{"b":${i},"a":1}2`, 'replaced method'));
often(i => {
  Found.prototype.setup = i & 1 ? first : second;
  same(show(makeFound(i)), i & 1 ? `{"a":${i}}1` : `{"b":${i},"a":1}2`, 'method replaced each time');
});
let at = null;
Object.defineProperty(Found.prototype, 'setup', { configurable: true, get() { at = this; return first; } });
often(i => {
  const f = makeFound(i);
  same(show(f), `{"a":${i}}1`, 'method from a getter');
  same(at, f, 'this of the getter');
});
Object.defineProperty(Found.prototype, 'setup', { configurable: true, writable: true, value: first });
often(i => same(show(makeFound(i)), `{"a":${i}}1`, 'method instead of a getter'));
delete Found.prototype.setup;
often(() => throws(() => makeFound(1), TypeError, 'no method'));
Object.prototype.setup = second;
often(i => same(show(makeFound(i)), `{"b":${i},"a":1}2`, 'inherited method'));
Found.prototype.setup = first;
often(i => same(show(makeFound(i)), `{"a":${i}}1`, 'method before an inherited one'));
delete Object.prototype.setup;
Found.prototype.setup = { call() {} };
often(() => throws(() => makeFound(1), TypeError, 'no function'));
Found.prototype.setup = Math.abs;
often(i => same(show(makeFound(i)), '{}0', 'builtin function'));
Found.prototype.setup = (a => { at = a; });
often(i => { same(show(makeFound(i)), '{}0', 'arrow function'); same(at, i, 'argument of the arrow function'); });
Found.prototype.setup = first.bind(seen);
often(i => { same(show(makeFound(i)), '{}0', 'bound function'); same(seen.a, i, 'its object'); });
Found.prototype.setup = new Proxy(second, {});
often(i => same(show(makeFound(i)), `{"b":${i},"a":1}2`, 'proxy of a function'));

// so is the prototype
Found.prototype = { setup: first, one: 1 };
often(i => same(makeFound(i).one + makeFound(i).a, 1 + i, 'replaced prototype'));
Found.prototype = { setup: second };
often(i => same(show(makeFound(i)), `{"b":${i},"a":1}2`, 'prototype with another method'));
Found.prototype = {};
often(() => throws(() => makeFound(1), TypeError, 'prototype without the method'));
Found.prototype = 5;
often(() => throws(() => makeFound(1), TypeError, 'no prototype'));
Found.prototype = Object.assign([], { setup: first });
often(i => { const f = makeFound(i); same(protoOf(f), Found.prototype, 'array as prototype'); same(f.a, i, 'its method'); });
Found.prototype = new Proxy({ setup: first }, {});
often(i => { const f = makeFound(i); same(protoOf(f), Found.prototype, 'proxy as prototype'); same(f.a, i, 'its method'); });
Found.prototype = { setup: first };
often(i => same(show(makeFound(i)), `{"a":${i}}1`, 'plain prototype again'));

// setters, read-only and own properties
class Guarded { constructor(a) { this.init(a); } init(a) { this.a = a; this.b = 2; } }
const makeGuarded = a => new Guarded(a);
often(i => same(show(makeGuarded(i)), `{"a":${i},"b":2}2`, 'before the setter'));
Object.defineProperty(Guarded.prototype, 'a', { configurable: true, set(v) { at = [ this, v ]; } });
often(i => { const g = makeGuarded(i); same(show(g), '{"b":2}1', 'setter'); same(at[0], g, 'this of the setter'); same(at[1], i, 'value of the setter'); });
Object.defineProperty(Guarded.prototype, 'a', { configurable: true, value: 1, writable: false });
often(i => throws(() => makeGuarded(i), TypeError, 'read-only property'));
delete Guarded.prototype.a;
often(i => same(show(makeGuarded(i)), `{"a":${i},"b":2}2`, 'after the setter'));

// constructors with one prototype, methods in several, methods that are constructors
function Left(a) { this.start(a); this.side = 'left'; }
function Right(a) { this.start(a); this.side = 'right'; }
function Start(a) { this.a = a; this.started = true; }
Left.prototype.start = Start;
Right.prototype = Left.prototype;
often(i => {
  same(show(new Left(i)), `{"a":${i},"started":true,"side":"left"}3`, 'left');
  same(show(new Right(i)), `{"a":${i},"started":true,"side":"right"}3`, 'right');
  const s = new Start(i);
  same(show(s) + (protoOf(s) === Start.prototype), `{"a":${i},"started":true}2true`, 'the method as a constructor');
});

class Base { constructor(a) { this.init(a); } init(a) { this.a = a; this.b = 1; } }
class Same extends Base {}
class More extends Base { constructor(a) { super(a); this.c = 2; } init(a) { super.init(a); this.m = a; } }
class Other extends Base { init(a) { this.z = a; } }
class Fields extends Base { own = this.a; }
function Old(a) { Base.prototype.init.call(this, a); }
Old.prototype = Object.create(Base.prototype);
class With { f = 1; constructor(a) { this.init(a); } init(a) { this.a = a; } }
const Without = function () {};
Without.prototype.init = 5;
const classes = [ [ Base, '{"a":4,"b":1}2' ], [ Same, '{"a":4,"b":1}2' ], [ More, '{"a":4,"b":1,"m":4,"c":2}4' ], [ Other, '{"z":4}1' ], [ Fields, '{"a":4,"b":1,"own":4}3' ], [ Old, '{"a":4,"b":1}2' ], [ With, '{"f":1,"a":4}2' ] ];
often(() => {
  for (const [ C, want ] of classes) for (let i = 0; i < 3; i++) {
    const c = new C(4);
    same(show(c), want, C.name);
    same(protoOf(c), C.prototype, C.name + ': prototype');
    if (C !== Old) same(show(Reflect.construct(C, [ 4 ])), want, C.name + ' with Reflect.construct');
  }
  const o = Reflect.construct(Base, [ 5 ], Other);
  same(show(o) + (protoOf(o) === Other.prototype), '{"z":5}1true', 'another new.target');
  throws(() => Reflect.construct(Base, [ 5 ], Without), TypeError, 'new.target without the method');
});

// without new
throws(() => Point(1, 2), TypeError, 'class without new');
const sloppy = new Function('a', 'this.setup(a);'), strict = new Function('a', '"use strict"; this.setup(a);');
sloppy.prototype.setup = strict.prototype.setup = new Function('a', 'this.sloppyField = a;');
globalThis.setup = function (a) { at = [ this, a ]; };
often(i => {
  same(new sloppy(i).sloppyField + new strict(i).sloppyField, 2 * i, 'functions with new');
  sloppy(i);
  same(at[0], globalThis, 'sloppy this');
  same(at[1], i, 'argument without new');
  throws(() => strict(i), TypeError, 'strict function without new');
  const o = { setup: first };
  sloppy.call(o, i);
  same(show(o), `{"a":${i}}2`, 'called on an object');
});
delete globalThis.setup;
const setup = sloppy.prototype.setup;
setup(5);
same(globalThis.sloppyField, 5, 'the method on nothing');
delete globalThis.sloppyField;
throws(() => { const { init } = Point.prototype; init(1, 2); }, TypeError, 'a class method on nothing');

// arguments that run code
let count = 0;
class Counts { constructor(a) { this.init(count++, a + 1, [ a ]); } init(a, b, c) { this.a = a; this.b = b; this.c = c; } }
function Swaps(a) { this.init((Swaps.prototype.init = second, a)); }
often(i => {
  same(show(new Counts({ valueOf() { return count * 10; } })), `{"a":${i},"b":${i * 10 + 11},"c":[{}]}3`, 'arguments that run code');
  Swaps.prototype.init = first;
  same(show(new Swaps(i)), `{"a":${i}}1`, 'method replaced by an argument');
  same(show(new Swaps(i)), `{"b":${i},"a":1}2`, 'the method after it');
});

// not run at once
class Later { constructor(a) { this.init(a); } async init(a) { this.a = a; await 1; this.b = 1; } }
class Never { constructor(a) { this.init(a); } *init(a) { this.a = a; } }
often(i => { same(show(new Later(i)), `{"a":${i}}1`, 'async method'); same(show(new Never(i)), '{}0', 'generator method'); });

// many objects, with collections in between
class Tree { constructor(depth) { this.init(depth); } init(depth) { this.depth = depth; this.left = depth > 0 ? new Tree(depth - 1) : null; this.right = depth > 0 ? new Tree(depth - 1) : null; } }
const count1 = t => t === null ? 0 : 1 + count1(t.left) + count1(t.right);
const kept = [];
let sum = 0;
for (let i = 0; i < 150000; i++) {
  const v = new Vector(i, { i }, [ i ]);
  if (i % 100 === 0) kept.push(v);
  sum += v.x;
}
same(sum, 11249925000, 'sum');
for (let i = 0; i < kept.length; i++) same(kept[i].y.i + kept[i].z[0] + kept[i].x, 300 * i, 'kept objects');
for (let i = 0; i < 8; i++) same(count1(new Tree(i)), 2 ** (i + 1) - 1, 'trees');

// a constructor for each turn
for (let i = 0; i < 3000; i++) {
  class Local { constructor(v) { this.init(v); } init(v) { this.v = v; this.i = i; } }
  const Made = create();
  Made.prototype.initialize = i & 1 ? function (v) { this.v = v; } : function (v) { this.w = v; };
  const a = new Local(2), b = new Local(3), c = new Made(4);
  if (a.v + b.v !== 5 || a.i !== i || (i & 1 ? c.v : c.w) !== 4 || !(a instanceof Local) || protoOf(c) !== Made.prototype) throw new Error('local constructor ' + i);
}
console.log('ok');
