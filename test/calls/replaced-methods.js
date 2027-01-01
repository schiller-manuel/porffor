// a call site that saw a shape calls the method it inherits without looking it up, until something replaces the method
'use strict';
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const throws = (fn, what) => {
  try { fn(); } catch (e) {
    if (e instanceof TypeError) return;
    throw new Error(what + ': threw ' + e);
  }
  throw new Error(what + ': did not throw');
};

const one = function (x) { return 'one' + this.id + x; };
const two = function (x) { return 'two' + this.id + x; };
const three = function (x, y) { return 'three' + this.id + x + y; };
const names = { m: null };
names.m = one;
names.m = two;
names.m = three;

// both kinds of sites: with an argument that can come before the lookup, and with one that has to come after it
const early = (o, x) => o.m(x);
const late = o => o.m(o.x);
const both = o => early(o, 7) + ' ' + late(o);

class Fields {
  constructor(f) {
    this.m = f;
    this.last = 1;
  }
}
function Assigns(f) {
  this.first = 0;
  this.m = f;
  this.last = 1;
}
function BetweenSetters(f) {
  this.before = 1;
  this.m = f;
  this.run = both;
  this.after = 2;
}
// only the second object of a plain prototype gets a shape
const child = p => (Object.create(p), Object.create(p));
const describe = (p, f) => Object.hasOwn(p, 'm') ? { value: f } : { value: f, writable: true, configurable: true };
const superSet = { set(f) { super.m = f; } }.set;

const ways = {
  assign(p, f) { p.m = f; },
  computed(p, f, k) { p[k] = f; },
  joinedKey(p, f) { p[[ '', '' ].join('m')] = f; },
  objectAssign(p, f) { Object.assign(p, { m: f }); },
  spreadAssign(p, f) { Object.assign(p, { other: 1, ...{ m: f } }); },
  defineValue(p, f) { Object.defineProperty(p, 'm', describe(p, f)); },
  defineAll(p, f) { Object.defineProperties(p, { m: { value: f, writable: true, configurable: true } }); },
  reflectSet(p, f) { check(Reflect.set(p, 'm', f), true, 'Reflect.set'); },
  reflectDefine(p, f) { check(Reflect.defineProperty(p, 'm', describe(p, f)), true, 'Reflect.defineProperty'); },
  objectPattern(p, f) { ({ f: p.m } = { f }); },
  arrayPattern(p, f) { [ p.m ] = [ f ]; },
  restPattern(p, f, k) { [ , ...[ p[k] ] ] = [ 0, f ]; },
  logical(p, f) { p.m &&= f; },
  forOf(p, f) { for (p.m of [ null, f ]); },
  byConstructor(p, f) { Assigns.call(p, f); },
  bySuper(p, f) { superSet.call(p, f); },
  deleted(p, f) { delete p.m; p.m = f; },
  getter(p, f) {
    Object.defineProperty(p, 'm', { get() { return f; }, configurable: true });
    both(Object.create(p));
    delete p.m;
    p.m = f;
  }
};

class Empty { }
const prototypes = {
  literal: () => ({ m: one }),
  created: () => Object.assign(Object.create({ m: three }), { m: one }),
  ofFunction() {
    function F() { }
    F.prototype.m = one;
    F.prototype.n = 1;
    return F.prototype;
  },
  ofClass() {
    class C {
      m(x) { return 'one' + this.id + x; }
      n() { }
    }
    return C.prototype;
  },
  ofFields: () => new Fields(one),
  dictionary() {
    const p = { a: 1, b: 2, c: 3 };
    delete p.a;
    p.m = one;
    return p;
  },
  big() {
    const p = {};
    for (let i = 0; i < 100; i++) p['k' + i] = i;
    p.m = one;
    return p;
  }
};

for (const kind in prototypes) for (const way in ways) {
  const what = kind + ', ' + way, replace = ways[way];
  const p = prototypes[kind](), middle = Object.create(p);
  const o = child(p), first = Object.create(middle), low = Object.create(middle);
  o.id = 1; o.x = 'x';
  first.id = low.id = 2; first.x = low.x = 'y'; first.z = low.z = 0;
  const calls = () => {
    const got = both(low);
    check(both(first), got, what + ' without a shape');
    return both(o) + got;
  };

  for (let i = 0; i < 3; i++) check(calls(), 'one17 one1xone27 one2y', what);
  // each write site runs often enough to know where the value is
  for (let i = 0; i < 4; i++) {
    replace(p, two, 'm');
    check(calls(), 'two17 two1xtwo27 two2y', what + ' two');
    replace(p, one, 'm');
    check(calls(), 'one17 one1xone27 one2y', what + ' one');
    check(calls(), 'one17 one1xone27 one2y', what + ' one again');
  }

  // the prototype between gets its own, then others
  for (let i = 0; i < 2; i++) {
    replace(middle, two, 'm');
    middle.m ??= two;
    check(calls(), 'one17 one1xtwo27 two2y', what + ' between');
    replace(p, three, 'm');
    check(calls(), 'three17undefined three1xundefinedtwo27 two2y', what + ' both');
    delete middle.m;
    check(both(low), 'three27undefined three2yundefined', what + ' deleted');
    replace(p, one, 'm');
    check(calls(), 'one17 one1xone27 one2y', what + ' back');
  }

  // the object's own
  replace(o, two, 'm');
  o.m ??= two;
  check(calls(), 'two17 two1xone27 one2y', what + ' own');
  delete o.m;
  check(both(o), 'one17 one1x', what + ' own deleted');

  // what is no function
  for (const value of [ undefined, null, 5, 'm', {}, Symbol('m') ]) {
    p.m = value;
    throws(() => early(o, 1), what + ' early ' + typeof value);
    throws(() => late(low), what + ' late ' + typeof value);
    p.m = one;
    check(calls(), 'one17 one1xone27 one2y', what + ' after ' + typeof value);
  }

  // other prototypes
  Object.setPrototypeOf(middle, { m: two });
  check(calls(), 'one17 one1xtwo27 two2y', what + ' setPrototypeOf');
  middle.__proto__ = p;
  check(both(low), 'one27 one2y', what + ' __proto__');
  Object.setPrototypeOf(o, { m: three });
  check(both(o), 'three17undefined three1xundefined', what + ' other prototype');
  Object.setPrototypeOf(o, null);
  throws(() => early(o, 1), what + ' no prototype');
}

// calls while a constructor's fields are being written: a setter runs between them
{
  let ran = '';
  const p = { m: one, before: 0, after: 0, set run(f) { ran += f(o) + ';'; } };
  const o = child(p);
  o.id = 3; o.x = 'x';
  for (let i = 0; i < 4; i++) {
    both(o);
    BetweenSetters.call(p, i % 2 ? one : two);
    check(both(o), i % 2 ? 'one37 one3x' : 'two37 two3x', 'fields ' + i);
  }
  check(ran, 'two37 two3x;one37 one3x;two37 two3x;one37 one3x;', 'between fields');
}

// replaced while the arguments run: the method found before is called
{
  const p = { m: one }, o = child(p);
  o.id = 4; o.x = 'x';
  const replacing = f => { p.m = f; return 'r'; };
  for (let i = 0; i < 4; i++) {
    check(o.m(replacing(two)), 'one4r', 'replaced by an argument');
    check(o.m(replacing(null)), 'two4r', 'removed by an argument');
    p.m = one;
    check(both(o), 'one47 one4x', 'after arguments');
  }
  let reads = 0;
  Object.defineProperty(o, 'x', { get() { reads++; p.m = reads % 2 ? two : one; return 'g'; } });
  check(late(o) + late(o) + late(o), 'one4gtwo4gone4g', 'replaced by a getter');
}

// a getter gives another method each time
{
  let count = 0;
  const p = { get m() { return count++ % 2 ? two : one; } }, o = child(p);
  o.id = 5; o.x = 'x';
  for (let i = 0; i < 3; i++) check(both(o), 'one57 two5x', 'getter');
  Object.defineProperty(p, 'm', { value: three, writable: true });
  check(both(o), 'three57undefined three5xundefined', 'getter replaced');
}

// frozen prototypes keep their methods
{
  const p = Object.freeze({ m: one }), o = child(p);
  o.id = 6; o.x = 'x';
  for (let i = 0; i < 3; i++) check(both(o), 'one67 one6x', 'frozen');
  throws(() => { p.m = two; }, 'write to frozen');
  throws(() => { o.m = two; }, 'write below frozen');
  check(both(o), 'one67 one6x', 'still frozen');
}

// methods every object has
{
  const o = { id: 7, x: 'x' };
  throws(() => early(o, 1), 'not there yet');
  for (const f of [ one, two, one ]) {
    Object.prototype.m = f;
    check(both(o), f === one ? 'one77 one7x' : 'two77 two7x', 'on Object.prototype');
    check(both(o), f === one ? 'one77 one7x' : 'two77 two7x', 'on Object.prototype');
  }
  check(early({ id: 8 }, 1), 'one81', 'other shape');
  delete Object.prototype.m;
  throws(() => early(o, 1), 'gone again');
}
