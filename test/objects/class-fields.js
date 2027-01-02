// class fields are defined by the constructor's own code, neighbouring ones with one check of the object
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
function throws(name, type, fn) {
  try { fn(); } catch (e) { check(name, e instanceof type, true); return; }
  throw new Error(name + ': did not throw');
}
const show = o => Object.keys(o).map(k => k + '=' + String(o[k])).join();
const flags = (o, k) => { const d = Object.getOwnPropertyDescriptor(o, k); return [ 'value' in d, d.writable, d.enumerable, d.configurable ].join(); };

let log = '';
const note = (x, v) => { log += x; return v; };

// values: constant, missing, closure, collection, call, own this, names
class Values {
  n = 1; s = 'text'; none; nil = null; big = 2n;
  arrow = () => this.n; fn = function () { return this.n; }; cls = class { static s = 1; };
  map = new Map(); list = []; object = { a: 1 };
  called = note('called;', 5); after = note('after;', 6); self = this; double = this.n * 2;
  constructor(x) { this.x = x; note('body;'); }
}
const values = [];
for (let i = 0; i < 100; i++) {
  log = '';
  const v = new Values(i);
  check('evaluation order', log, 'called;after;body;');
  check('keys', Object.keys(v).join(), 'n,s,none,nil,big,arrow,fn,cls,map,list,object,called,after,self,double,x');
  check('values', [ v.n, v.s, v.none, v.nil, v.big, v.called, v.after, v.double, v.x ].join(), '1,text,,,2,5,6,2,' + i);
  check('undefined field', v.none, undefined);
  check('null field', v.nil, null);
  check('this', v.self === v && v.arrow() === 1 && v.fn() === 1, true);
  check('names', v.arrow.name + v.fn.name + v.cls.name, 'arrowfncls');
  check('field flags', flags(v, 'n') + flags(v, 'called'), 'true,true,true,truetrue,true,true,true');
  v.map.set(i, i); v.list.push(i); v.object.a = i;
  values.push(v);
}
for (let i = 0; i < 100; i++) check('own collections', values[i].map.size + values[i].list.length + values[i].object.a, i + 2);

// declared, then set by the constructor
class Declared { a; b; c = 3; constructor(a, b) { this.b = b; this.a = a; this.d = this.c; this.c = 4; } }
for (let i = 0; i < 100; i++) check('declared and set', show(new Declared(i, 'b' + i)), 'a=' + i + ',b=b' + i + ',c=4,d=3');
class Typed { x; y; constructor(x, y) { this.x = x; this.y = y; } }
for (let i = 0; i < 100; i++) check('all set', show(new Typed([ i ], { toString: () => 'y' + i })), 'x=' + i + ',y=y' + i);

// a value can see the fields before it, and leak this
let leaked = null;
const leak = (o, v) => { leaked = o; return v; };
class Leaks { a = 1; b = leak(this, 2); c = show(leaked); d = (leaked.extra = 1, 4); e = show(leaked); }
for (let i = 0; i < 100; i++) check('leaked this', show(new Leaks()), 'a=1,b=2,c=a=1,b=2,extra=1,d=4,e=a=1,b=2,c=a=1,b=2,extra=1,d=4');
class Closure { h = () => { this.late = 1; }; a = 1; b = (this.h(), 2); c = 3; }
for (let i = 0; i < 100; i++) check('closure in a field', Object.keys(new Closure()).join(), 'h,a,late,b,c');
class Params { a = 1; b = 2; constructor(x = this.early = 1) { this.x = x; } }
for (let i = 0; i < 100; i++) check('set by a parameter', Object.keys(new Params()).sort().map(k => k + new Params()[k]).join(), 'a1,b2,early1,x1');

// a later value reassigns a variable an earlier one read
let g = 0;
const bump = () => { g = 100; return 1; };
class Order { a = g; b = (g = g + 1, 2); c = g; d = g++; e = g; f = bump(); h = g; }
for (let i = 0; i < 100; i++) { g = i; check('reassigned variable', Object.values(new Order()).join(), [ i, 2, i + 1, i + 1, i + 2, 1, 100 ].join()); }
function captured(n) {
  let x = n;
  class Captured { a = x; b = (x = 'changed', 2); c = x; f = () => x; }
  const o = new Captured();
  return [ o.a, o.b, o.c, o.f() ].join();
}
for (let i = 0; i < 100; i++) check('reassigned captured variable', captured(i), i + ',2,changed,changed');

// a value that throws
let fail = false;
class Throws { a = 1; b = (() => { if (fail) throw new RangeError('b'); return 2; })(); c = 3; }
for (let i = 0; i < 100; i++) {
  fail = i % 3 === 0;
  if (fail) throws('throwing value', RangeError, () => new Throws());
    else check('not throwing', show(new Throws()), 'a=1,b=2,c=3');
}

// names: twice, strings, numbers, computed, special
let computed = 0;
class Names { a = 1; b = 2; a = 3; 'b c' = 4; 7 = 5; ['k' + ++computed] = 6; length = 8; ['__proto__'] = 9; constructor(x) { this.x = x; } }
for (let i = 0; i < 100; i++) check('names', show(new Names(i)), '7=5,a=3,b=2,b c=4,k1=6,length=8,__proto__=9,x=' + i);
check('computed once', computed, 1);
class Proto { __proto__ = null; a = 1; }
check('__proto__ field', Object.getPrototypeOf(new Proto()) === Proto.prototype && Object.hasOwn(new Proto(), '__proto__'), true);

// many
class Many {
  a0 = 0; a1 = 1; a2 = 2; a3 = 3; a4 = 4; a5 = 5; a6 = 6; a7 = 7; a8 = 8; a9 = 9; b0 = 10; b1 = 11; b2 = 12; b3 = 13; b4 = 14; b5 = 15; b6 = 16; b7 = 17;
  b8 = 18; b9 = 19; c0 = 20; c1 = 21; c2 = 22; c3 = 23; c4 = 24; c5 = 25; c6 = 26; c7 = 27; c8 = 28; c9 = 29; d0 = 30; d1 = 31; d2 = 32; d3 = 33; d4 = 34;
  constructor(x) { this.x = x; this.a9 = 'nine'; this.d4 = this.d3; }
}
for (let i = 0; i < 100; i++) {
  const m = new Many(i), keys = Object.keys(m);
  check('many keys', keys.length + keys[0] + keys[8] + keys[31] + keys[34] + keys[35], '36a0a8d1d4x');
  check('many values', keys.map(k => m[k]).join(), '0,1,2,3,4,5,6,7,8,nine,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,33,' + i);
}

// private, static, accessor and methods between
class Mixed {
  a = 1; #p = 2; b = this.#p + 1; static s = note('static;', 7); #m() { return this.#p; } c = this.#m(); d = 5; e = note('e;', 6);
  get g() { return this.#p; } method() { return this.a; } #q = this.d; f = this.#q;
  constructor(x) { this.x = x; this.#p = x; }
}
for (let i = 0; i < 100; i++) {
  log = '';
  const m = new Mixed(i);
  check('mixed', show(m) + m.g + m.method() + log, 'a=1,b=3,c=2,d=5,e=6,f=5,x=' + i + i + '1e;');
}
check('static', Mixed.s, 7);

// defined, whatever is inherited: setters, read-only, proxies
let calls = 0;
class Setter { set a(v) { calls++; } get b() { return 'inherited'; } a = 1; b = 2; constructor() { this.c = 3; this.a = 4; } }
for (let i = 0; i < 100; i++) check('over accessors', show(new Setter()), 'a=4,b=2,c=3');
class ReadOnly { a = 1; b = 2; constructor() { this.c = 3; } }
Object.defineProperty(ReadOnly.prototype, 'a', { value: 0 });
for (let i = 0; i < 100; i++) check('over read-only', show(new ReadOnly()), 'a=1,b=2,c=3');
Object.defineProperty(ReadOnly.prototype, 'c', { value: 0 });
throws('write over read-only', TypeError, () => new ReadOnly());
class Later { a = 1; b = 2; constructor() { this.a = 3; this.c = 3; } }
for (let i = 0; i < 50; i++) check('before a setter', show(new Later()), 'a=3,b=2,c=3');
Object.defineProperty(Later.prototype, 'a', { set() { calls++; }, configurable: true });
for (let i = 0; i < 50; i++) check('setter on a field', show(new Later()), 'a=3,b=2,c=3');
Object.defineProperty(Later.prototype, 'c', { set(v) { calls += v; }, configurable: true });
check('no setter ran', calls, 0);
for (let i = 0; i < 50; i++) check('setter on a write', show(new Later()), 'a=3,b=2');
check('setter ran', calls, 150);
class Trapped { a = 1; b = 2; }
Object.setPrototypeOf(Trapped.prototype, new Proxy({}, { set() { calls++; return true; }, defineProperty() { calls++; return true; }, has() { calls++; return false; } }));
for (let i = 0; i < 50; i++) check('proxy inherited', show(new Trapped()), 'a=1,b=2');
check('no trap ran', calls, 150);

// after super(): order, own constructor, default one, other results of the parent
class Base { base = note('base;', 1); constructor(x) { note('Base;'); this.x = x; } }
class Derived extends Base { a = note('a;', this.base + 1); b = this.x; constructor(x) { note('before;'); super(x); note('after;'); this.c = this.b; } }
class Default extends Base { a = note('a;', 2); b = this.x; }
class DefaultTwice extends Default { c = 3; x = 'again'; }
for (let i = 0; i < 100; i++) {
  log = '';
  check('derived', show(new Derived(i)), 'base=1,x=' + i + ',a=2,b=' + i + ',c=' + i);
  check('derived order', log, 'before;base;Base;a;after;');
  check('default', show(new Default(i)), 'base=1,x=' + i + ',a=2,b=' + i);
  check('default twice', show(new DefaultTwice(i)), 'base=1,x=again,a=2,b=' + i + ',c=3');
}
class Branch extends Base { a = 1; b = 2; constructor(x) { if (x % 2) super('odd'); else { super('even'); } this.c = 3; } }
class Conditional extends Base { a = 1; constructor(x) { let o = null; try { o = super(x); } finally { this.c = o === this; } } }
class Return extends Base { a = 1; constructor(x) { if (x === 3) return { other: 1 }; super(x); return; } }
for (let i = 0; i < 100; i++) {
  check('super in a branch', show(new Branch(i)), 'base=1,x=' + (i % 2 ? 'odd' : 'even') + ',a=1,b=2,c=3');
  check('super in try', show(new Conditional(i)), 'base=1,x=' + i + ',a=1,c=true');
  check('return before super', show(new Return(i)), i === 3 ? 'other=1' : 'base=1,x=' + i + ',a=1');
}

let result;
class Gives { constructor() { return result; } }
class Stamps extends Gives { a = 1; b = 2; constructor() { super(); this.c = 3; } }
class Defines extends Gives { a = 1; b = 2; }
const stamp = (name, o, expected, C = Stamps) => { result = o; check(name, show(new C()), expected); };
for (let i = 0; i < 50; i++) {
  stamp('returned new object', {}, 'a=1,b=2,c=3');
  stamp('returned same fields', { c: 0, b: 0, a: 0 }, 'c=3,b=2,a=1');
  stamp('returned some fields', { b: 0 }, 'b=2,a=1,c=3');
  stamp('returned nothing', undefined, 'a=1,b=2,c=3');
  stamp('returned array', [ 5 ], '0=5,a=1,b=2,c=3');
  stamp('returned function', () => {}, 'a=1,b=2,c=3');
  stamp('returned accessor', { get a() { return 0; }, set a(v) { calls++; } }, 'a=1,b=2,c=3');
  const readOnly = Object.defineProperty({}, 'b', { value: 0, configurable: true });
  stamp('returned read-only', readOnly, 'b=2,a=1,c=3');
  check('made a normal field', flags(readOnly, 'b'), 'true,true,true,true');
  stamp('returned dictionary', Object.create(null), 'a=1,b=2', Defines);
  for (const f of [ Object.freeze, Object.seal, Object.preventExtensions ]) {
    result = f({});
    throws('returned fixed object', TypeError, () => new Stamps());
    throws('returned fixed object to fields', TypeError, () => new Defines());
    check('fixed object unchanged', Object.keys(result).length, 0);
  }
  result = Object.preventExtensions({ a: 0, b: 0 });
  check('fields of a fixed object', show(new Defines()), 'a=1,b=2');
  result = Object.freeze({ a: 0, b: 0 });
  throws('frozen fields', TypeError, () => new Defines());
}
check('no setter ran on returned objects', calls, 150);

// one base class, more subclasses than its constructor remembers
class Shared { a = 1; b = []; constructor(id) { this.id = id; } }
const subclasses = [ Shared ];
for (let i = 0; i < 20; i++) subclasses.push(class extends Shared { own = i; constructor(id) { super(id); this['x' + i] = 1; this.last = id; } });
for (let i = 0; i < 2000; i++) {
  const k = i % 7 === 0 ? 0 : i % subclasses.length, o = new subclasses[k](i);
  check('subclasses', show(o), k === 0 ? 'a=1,b=,id=' + i : 'a=1,b=,id=' + i + ',own=' + (k - 1) + ',x' + (k - 1) + '=1,last=' + i);
}

// called without new, wrong this
throws('without new', TypeError, () => Shared());
throws('call', TypeError, () => Shared.call({}));
check('Reflect.construct', show(Reflect.construct(Shared, [ 1 ], Object)) + (Object.getPrototypeOf(Reflect.construct(Shared, [ 1 ], Object)) === Object.prototype), 'a=1,b=,id=1true');

// references in fields survive collections
let old = null;
class Link { next; data = { v: 0 }; constructor(next) { this.next = next; this.data.v = next ? next.data.v + 1 : 0; } }
for (let i = 0; i < 20000; i++) { old = new Link(i % 1000 === 0 ? null : old); new Array(50).fill(i); }
let length = 0;
for (let x = old; x; x = x.next, length++) check('kept', x.data.v, 999 - length);
check('chain', length, 1000);
