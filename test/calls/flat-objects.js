// top-level objects whose properties are only used by name become variables (compiler/flatten.js), and nothing may tell:
// all objects here do, flat-escapes.js has some that must not
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const throws = (name, fn, type) => {
  try { fn(); } catch (e) {
    if (!(e instanceof type)) failed.push(`${name}: ${e}`);
    return;
  }
  failed.push(`${name}: nothing thrown`);
};

// constants, set where the object is made and later
var Direction = {};
Direction.NONE = 0;
Direction.FORWARD = 1;
Direction.BACKWARD = -1;
const Kind = { TEXT: 'text', LIST: 'list', NOTHING: null, MISSING: undefined, ON: true };
const isForward = x => x === Direction.FORWARD;
const kindOf = x => {
  switch (typeof x === 'string' ? Kind.TEXT : Kind.LIST) {
    case Kind.TEXT: return 1;
    case Kind.LIST: return 2;
  }
};
same('constants', [ isForward(1), isForward(-1), Direction.BACKWARD, Direction.NONE, Direction.OTHER === undefined ], [ true, false, -1, 0, true ]);
same('texts', [ kindOf('x'), kindOf([]), Kind.NOTHING, Kind.MISSING === undefined, Kind.ON, `${Kind.TEXT}!`, Kind.TEXT + Kind.LIST ], [ 1, 2, null, true, true, 'text!', 'textlist' ]);

// everything that writes
const counts = { a: 0, b: 0, c: '', d: null, list: [], n: 5 };
counts.a++;
++counts.a;
counts.b = counts.a-- + 10;
counts.c += counts.a;
counts.d ??= 'set';
counts.d ??= 'again';
counts.e ||= 7;
counts.e &&= 8;
counts.f = counts.g = counts.a;
counts.list.push(counts.n);
counts['n'] = 6;
[ counts.h, counts.i = 3 ] = [ 1 ];
({ x: counts.j, y: counts.k = 'default' } = { x: 'x' });
for (counts.l of [ 1, 2 ]) counts.m = (counts.m ?? 0) + counts.l;
for (counts.o in { key: 1 });
[ ...counts.p ] = 'ab';
same('writes', [ counts.a, counts.b, counts.c, counts.d, counts.e, counts.f, counts.g, counts.list, counts.n, counts.h, counts.i, counts.j, counts.k, counts.l, counts.m, counts.o, counts.p ],
  [ 1, 12, '1', 'set', 8, 1, 1, [ 5 ], 6, 1, 3, 'x', 'default', 2, 3, 'key', [ 'a', 'b' ] ]);
same('values of writes', [ counts.q = 4, counts.q += 1, counts.q++, counts.q--, --counts.q, typeof counts.q, typeof counts.none ], [ 4, 5, 5, 6, 4, 'number', 'undefined' ]);

// methods: this is the object
const account = {
  sum: 10, step: 5,
  add(by) { this.sum += by; return this.sum; },
  next() { return this.add(this.step) + this.add(1); },
  arrow: x => typeof x,
  later() { return () => ++this.sum; },
  inner: function named(n) { return n > 0 ? named(n - 1) + 1 : 0; },
  args() { return arguments.length + (() => arguments[0])(); }
};
same('methods', [ account.next(), account.later()(), account.sum, account.arrow('s'), account.inner(3), account.args(5, 6) ], [ 31, 17, 17, 'string', 3, 7 ]);
account.step = 100;
same('changed', [ account.next(), account.sum ], [ 235, 118 ]);

// methods stored later, replaced, one of several, taken away
var tools = tools || {};
tools.name = 'tools:';
tools.f = function (x) { return this.name + x; };
same('stored', tools.f(1), 'tools:1');
tools.f = function (x) { return this.name + x * 2; };
same('replaced', tools.f(1), 'tools:2');
tools.g = Math.abs(-1) > 0 ? x => x + 1 : x => x + 2;
tools.set = function () { tools.h = x => x * 3; };
tools.h = x => x;
same('one of several', tools.g(1) + tools.h(2), 4);
tools.set();
same('set in a function', tools.h(2), 6);
tools.f = null;
throws('taken away', () => tools.f(1), TypeError);
throws('never there', () => tools.nothing(1), TypeError);
throws('no function', () => tools.name(1), TypeError);
throws('of undefined', () => tools.nothing.more, TypeError);

// namespaces with classes in them
if (typeof Shapes == 'undefined') var Shapes = {};
if (typeof Shapes.Round == 'undefined') Shapes.Round = {};
Shapes.Round.Circle = function (r) { this.r = r; Shapes.made++; };
Shapes.Round.Circle.prototype.area = function () { return this.r * this.r * Shapes.PI; };
Shapes.Round.Circle.prototype.grown = function (by) { return new Shapes.Round.Circle(this.r + by); };
Shapes.PI = 3;
Shapes.made = 0;
Shapes.Square = class Square {
  static made = 0;
  constructor(a) { this.a = a; Shapes.Square.made++; }
  area() { return this.a * this.a; }
};
Shapes.Cube = class extends Shapes.Square { area() { return super.area() * 6; } };
const circle = new Shapes.Round.Circle(2);
same('namespaces', [ circle.area(), circle.grown(1).area(), Shapes.made, new Shapes.Square(3).area(), new Shapes.Cube(2).area(), Shapes.Square.made ], [ 12, 27, 2, 9, 24, 2 ]);
same('instances', [ circle instanceof Shapes.Round.Circle, circle instanceof Shapes.Square, new Shapes.Cube(1) instanceof Shapes.Square ], [ true, false, true ]);
const Names = { method() {}, arrow: () => {}, own: function own() {}, expression: function () {}, Class: class {}, Own: class Own {}, 'a b': () => {} };
Names.later = function () {};
Names.Later = class {};
same('names', [ Shapes.Round.Circle.name, Shapes.Square.name, Shapes.Cube.name, Names.method.name, Names.arrow.name, Names.own.name, Names.expression.name, Names.Class.name, Names.Own.name, Names['a b'].name, Names.later.name, Names.Later.name ],
  [ '', 'Square', '', 'method', 'arrow', 'own', 'expression', 'Class', 'Own', 'a b', '', '' ]);
throws('a method is no constructor', () => new Names.method(), TypeError);
throws('an arrow is no constructor', () => new Names.arrow(), TypeError);
throws('a class is only made', () => Names.Class(), TypeError);
same('functions as values', [ [ 3, 1 ].map(Names.arrow).length, Names.method === Names.method, Names.arrow === Names.expression, typeof Names.Class ], [ 2, true, false, 'function' ]);

// functions that make functions
const Class = { create() { return function () { this.initialize.apply(this, arguments); }; } };
const Models = {};
Models.Point = Class.create();
Models.Point.prototype = { initialize(x, y) { this.x = x; this.y = y; }, sum() { return this.x + this.y; } };
Models.Line = Class.create();
Models.Line.prototype = { initialize(a) { this.a = a; }, sum() { return this.a.sum() * 2; } };
same('factories', [ new Models.Line(new Models.Point(1, 2)).sum(), Models.Point === Models.Line, new Models.Point(1, 1) instanceof Models.Line, Models.Point.name ], [ 6, false, false, '' ]);

// one name, several things
const shadowed = { a: 1, f: () => 'outer' };
const inside = [];
(function (shadowed) { inside.push(shadowed.a); shadowed.a = 5; })({ a: 'argument' });
(function () { var shadowed = { a: 'var' }; inside.push(shadowed.a); })();
{ let shadowed = { a: 'let', f: () => 'inner' }; inside.push(shadowed.a, shadowed.f()); shadowed.a = 6; }
for (const shadowed of [ { a: 'of' } ]) inside.push(shadowed.a);
try { throw { a: 'thrown' }; } catch (shadowed) { inside.push(shadowed.a); }
inside.push((shadowed => shadowed.a)({ a: 'arrow' }), (({ shadowed }) => shadowed.a)({ shadowed: { a: 'pattern' } }), (function shadowed() { return typeof shadowed.a; })());
switch (1) { case 1: let shadowed = { a: 'case' }; inside.push(shadowed.a); }
{ class shadowed { static a = 'class'; } inside.push(shadowed.a); }
same('shadowed', inside, [ 'argument', 'var', 'let', 'inner', 'of', 'thrown', 'arrow', 'pattern', 'undefined', 'case', 'class' ]);
same('outer one', [ shadowed.a, shadowed.f() ], [ 1, 'outer' ]);

// names in c
let X_a = 'X_a', X_b_a = 'X_b_a', X$a = 'X$a';
const X = { a: 1, b: { a: 2 }, 'a-b': 4, 'ü': 5, '1x': 6, ' ': 7, class: 8, a$b: 9, '\n': 12, '"': 13, '\\': 15, '*/': 18, a_b: 20, '😀': 23, int: 25 };
const raise = () => { X.a++; X.b.a++; X['a-b']++; X['ü']++; X['1x']++; X[' ']++; X.class++; X.a$b++; X['\n']++; X['"']++; X['\\']++; X['*/']++; X.a_b++; X['😀']++; X.int++; X_a += '!'; X_b_a += '!'; X$a += '!'; };
raise();
same('names in c', [ X.a, X.b.a, X['a-b'], X['ü'], X['1x'], X[' '], X.class, X.a$b, X['\n'], X['"'], X['\\'], X['*/'], X.a_b, X['😀'], X.int, X_a, X_b_a, X$a ],
  [ 2, 3, 5, 6, 7, 8, 9, 10, 13, 14, 16, 19, 21, 24, 26, 'X_a!', 'X_b_a!', 'X$a!' ]);

// closures keep the one variable, recursion through it
const state = { n: 0, fib: n => n < 2 ? n : state.fib(n - 1) + state.fib(n - 2) };
const up = [ 1, 2, 3 ].map(x => () => state.n += x);
for (const f of up) f();
same('closures', [ state.n, state.fib(15) ], [ 6, 610 ]);
// types change
const any = { v: 1, f: () => 1 };
const seen = [];
for (const x of [ 1.5, 'text', null, undefined, true, [ 1 ], 10n ]) { any.v = x; seen.push(typeof any.v); any.f = x === null ? () => 'null' : () => typeof x; seen.push(any.f()); }
same('types', seen, [ 'number', 'number', 'string', 'string', 'object', 'null', 'undefined', 'undefined', 'boolean', 'boolean', 'object', 'object', 'bigint', 'bigint' ]);
// generators and async methods
const flows = {
  n: 2,
  *each(k) { for (let i = 0; i < k; i++) yield i * this.n; },
  async wait() { await null; return this.n; },
  async *both() { yield await this.wait(); yield* this.each(2); }
};
same('generators', [ ...flows.each(3) ], [ 0, 2, 4 ]);
(async () => {
  const list = [ await flows.wait() ];
  for await (const x of flows.both()) list.push(x);
  same('async', list, [ 2, 2, 0, 2 ]);
  if (failed.length > 0) {
    console.log(failed.join('\n'));
    process.exit(1);
  }
})().catch(e => { console.log(e); process.exit(1); });
