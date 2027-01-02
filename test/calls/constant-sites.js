// X.m(), X.prototype.m(), X.prototype.m.call() and super.m() keep the function they found: until something changes it
'use strict';
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const fails = (f, what) => {
  for (let i = 0; i < 12; i++) {
    let error;
    try { f(); } catch (e) { error = e; }
    check(error?.constructor, TypeError, what + ', error');
  }
};
// a site is asked more often than it takes to know the function, before and after each change
const often = (f, want, what) => {
  for (let i = 0; i < 12; i++) check(f(), want, `${what} (${i})`);
};
// functions no call can be made for in advance
const made = [ 'one', 'two', 'three' ].map(x => ({ [x]: function (y) { return x + (this === undefined ? '' : this.id ?? '') + y; } })[x]);

// X.prototype.m(), the receiver is the prototype
{
  function Point() {}
  Point.prototype.id = 'P';
  Point.prototype.show = function (x) { return 'show' + this.id + x; };
  const other = { show(x) { return 'other' + this.id + x; } }.show;
  const site = () => Point.prototype.show(1), after = () => Point.prototype.show(String(2));
  const all = (want, what) => {
    often(site, want + 1, what);
    often(after, want + 2, what);
  };
  all('showP', 'first');
  Point.prototype.show = other;
  all('otherP', 'assigned');
  Point.prototype.show = made[0];
  all('oneP', 'assigned an unknown one');
  Point.prototype.show = made[1];
  all('twoP', 'and another');
  Object.defineProperty(Point.prototype, 'show', { value: other, configurable: true });
  all('otherP', 'defined');
  let asked = 0;
  Object.defineProperty(Point.prototype, 'show', { get() { asked++; return made[2]; }, configurable: true });
  all('threeP', 'getter');
  check(asked, 24, 'getter runs each time');
  delete Point.prototype.show;
  fails(site, 'deleted');
  Object.setPrototypeOf(Point.prototype, { show: other });
  all('otherP', 'inherited');
  Object.setPrototypeOf(Point.prototype, { show: made[0] });
  all('oneP', 'inherited from another');
  Object.getPrototypeOf(Point.prototype).show = made[1];
  all('twoP', 'replaced where it is inherited from');
  Point.prototype.show = made[2];
  all('threeP', 'own one before the inherited');
  delete Point.prototype.show;
  all('twoP', 'inherited again');
  Point.prototype = { id: 'Q', show: other };
  all('otherQ', 'another prototype');
  Point.prototype = { id: 'R', show: other };
  all('otherR', 'another prototype with the same function');
  Object.defineProperty(Point, 'prototype', { value: { id: 'S', show: other } });
  all('otherS', 'prototype defined');
  Point.prototype.id = 'T';
  all('otherT', 'a value of it changed');
}

// the same with call
{
  function Shape(id) { this.id = id; }
  Shape.prototype.area = function (a, b) { return this.id + a + b; };
  function Square(id) { Shape.call(this, id); }
  Square.prototype = Object.create(Shape.prototype);
  Square.prototype.area = function (a, b) { return 's' + Shape.prototype.area.call(this, a, b); };
  const s = new Square('x');
  const other = { area(a, b) { return 'o' + this.id + b + a; } }.area;
  often(() => s.area(1, 2), 'sx12', 'call');
  Shape.prototype.area = other;
  often(() => s.area(1, 2), 'sox21', 'call after assigning');
  Shape.prototype.area = made[0];
  often(() => s.area(1, 2), 'sonex1', 'call of an unknown one');
  Shape.prototype.area = 5;
  fails(() => s.area(1, 2), 'call of a number');
  Shape.prototype.area = undefined;
  fails(() => s.area(1, 2), 'call of undefined');
  let ran = 0;
  fails(() => Shape.prototype.area.call(s, ran++), 'call of undefined, before the arguments');
  check(ran, 0, 'arguments did not run');
  Shape.prototype.area = other;
  often(() => s.area(1, 2), 'sox21', 'call again');

  // what the arguments do comes too late
  const late = () => Shape.prototype.area.call(s, (Shape.prototype.area = made[1], 1), 2);
  for (let i = 0; i < 12; i++) {
    Shape.prototype.area = other;
    check(late(), 'ox21', 'replaced by an argument');
    check(Shape.prototype.area.call(s, 1, 2), 'twox1', 'after that');
  }
  const lateThis = () => Shape.prototype.area((Shape.prototype = { id: 'n', area: made[2] }, 1), 2);
  const first = Shape.prototype;
  first.id = 'f';
  first.area = other;
  for (let i = 0; i < 12; i++) {
    Shape.prototype = first;
    check(lateThis(), 'of21', 'prototype replaced by an argument');
    check(Shape.prototype.area(1), 'threen1', 'and after that');
  }
  Shape.prototype = first;

  // primitives and nothing as receivers
  const strict = { area(a) { return typeof this + a; } }.area;
  Shape.prototype.area = strict;
  const of = x => Shape.prototype.area.call(x, 1);
  for (let i = 0; i < 12; i++) {
    check(of(5), 'number1', 'number as receiver');
    check(of(undefined), 'undefined1', 'no receiver');
    check(of('a'), 'string1', 'string as receiver');
  }
  check(Shape.prototype.area.call(undefined, 1), 'undefined1', 'undefined as receiver');
}

// X is a variable
{
  class A { static who(x) { return 'A' + this.tag + x; } who(x) { return 'a' + x; } static tag = 1; }
  class B { static who(x) { return 'B' + this.tag + x; } who(x) { return 'b' + x; } static tag = 2; }
  class C extends B { static tag = 3; }
  const sites = X => X.who(1) + X.prototype.who(2) + X.prototype.who.call(X, 3);
  for (let i = 0; i < 30; i++) {
    check(sites(A), 'A11a2a3', 'first class');
    check(sites(B), 'B21b2b3', 'second class');
    if (i % 3 === 0) check(sites(C), 'B31b2b3', 'third class');
  }
  fails(() => sites(undefined), 'undefined');
  fails(() => sites(5), 'number');
  const proto = X => X.prototype.who(2);
  for (let i = 0; i < 12; i++) check(proto(A), 'a2', 'prototype');
  fails(() => proto(undefined), 'prototype of undefined');
  fails(() => proto(() => 0), 'arrow function');
  check(proto({ prototype: { who: () => 'own' } }), 'own', 'an object with a prototype');

  // from is a new class each time, the old ones are collected
  let text = '';
  const make = i => class { static id = i; static who(x) { return this.id + x; } who(x) { return 'i' + i + x; } };
  let sum = 0;
  for (let i = 0; i < 3000; i++) {
    const X = make(i);
    for (let j = 0; j < 3; j++) check(sites(X), `${i + 1}i${i}2i${i}3`, 'class of a loop');
    text = 'x' + i;
    sum += [ text, i, {} ].length;
  }
  check(sum, 9000, 'garbage');
}

// methods of functions
{
  class Base { static make(x) { return 'base' + this.id + x; } static id = 'B'; }
  class Sub extends Base { static id = 'S'; }
  const base = () => Base.make(1), sub = () => Sub.make(1), late = () => Sub.make(String(2));
  const all = (a, b, what) => {
    often(base, a + 1, what);
    often(sub, b + 1, what + ', inherited');
    often(late, b + 2, what + ', inherited');
  };
  const other = { make(x) { return 'other' + this.id + x; } }.make;
  all('baseB', 'baseS', 'statics');
  Base.make = other;
  all('otherB', 'otherS', 'statics replaced');
  Base.make = made[0];
  all('oneB', 'oneS', 'statics replaced by an unknown one');
  Sub.make = other;
  all('oneB', 'otherS', 'own one');
  delete Sub.make;
  all('oneB', 'oneS', 'own one deleted');
  Object.setPrototypeOf(Sub, { make: made[1] });
  all('oneB', 'twoS', 'another prototype');
  Object.setPrototypeOf(Sub, Base);
  Object.defineProperty(Base, 'make', { value: made[2], configurable: true, writable: true });
  all('threeB', 'threeS', 'defined');
  let asked = 0;
  Object.defineProperty(Sub, 'make', { get() { asked++; return other; }, configurable: true });
  all('threeB', 'otherS', 'getter');
  check(asked, 24, 'static getter runs each time');
  delete Sub.make;
  Base.make = null;
  fails(base, 'null');
  delete Base.make;
  fails(sub, 'deleted');
  Function.prototype.make = made[0];
  all('oneB', 'oneS', 'of all functions');
  Function.prototype.make = other;
  all('otherB', 'otherS', 'of all functions, replaced');
  delete Function.prototype.make;
  Object.prototype.make = made[1];
  all('twoB', 'twoS', 'of all objects');
  delete Object.prototype.make;
  fails(base, 'deleted there');

  // functions as tables
  function table(x) { return x; }
  table.run = function (x) { return 'run' + x; };
  const run = () => table.run(3);
  often(run, 'run3', 'table');
  for (let i = 0; i < 100; i++) {
    table['key' + i] = i;
    check(run(), 'run3', 'table that grows');
    if (i % 10 === 0) {
      table.run = made[i / 10 % 3];
      check(run(), made[i / 10 % 3].name + 3, 'table that changes');
      table.run = x => 'run' + x;
    }
  }
  for (let i = 0; i < 100; i++) {
    delete table['key' + i];
    check(run(), 'run3', 'table that shrinks');
  }
  Object.freeze(table);
  often(run, 'run3', 'frozen table');
}

// getters that change what they are asked for
{
  class G { static id = 'G'; id = 'g'; }
  const site = X => X.once(1);
  const found = function (x) { return 'found' + this.id + x; };
  let depth = 0;
  Object.defineProperty(G, 'once', { configurable: true, get() {
    // the same call for another function, then for this one
    const other = class { static id = 'O'; static once(x) { return 'other' + this.id + x; } };
    check(site(other), 'otherO1', 'in a getter');
    if (depth++ === 0) {
      Object.defineProperty(G, 'once', { value: made[0], configurable: true });
      check(site(G), 'oneG1', 'in a getter, defined');
    }
    return found;
  } });
  check(site(G), 'foundG1', 'what the getter gave');
  often(() => site(G), 'oneG1', 'what it left');

  // another prototype while the method is looked up in the old one
  function P() {}
  const old = P.prototype, next = { id: 'next', get: 1, once: made[1] };
  old.id = 'old';
  const proto = () => P.prototype.once(1);
  Object.defineProperty(old, 'once', { configurable: true, get() {
    P.prototype = next;
    check(proto(), 'twonext1', 'with the new prototype');
    return found;
  } });
  check(proto(), 'foundold1', 'the old prototype is the receiver');
  often(proto, 'twonext1', 'the new one after that');
}

// super
{
  class Animal {
    constructor(id) { this.id = id; this.made = this.name(0); }
    name(x) { return 'animal' + this.id + x; }
    far(x) { return 'far' + this.id + x; }
    static kind(x) { return 'kind' + this.label + x; }
    static label = 'A';
    get noise() { return 'noise' + this.id; }
    get say() { return x => 'say' + this.id + x; }
    later(x) { return 'later' + this.id + x; }
  }
  class Middle extends Animal { static label = 'M'; }
  class Dog extends Middle {
    field = super.name('field');
    static own = super.kind('own');
    static { this.block = super.kind('block'); }
    constructor(id) {
      super(id);
      this.first = super.name(1);
      this.arrow = (() => super.name(2))();
    }
    name(x) { return 'dog' + super.name(x); }
    static kind(x) { return 'dog' + super.kind(x); }
    arrows(x) { return [ 1, 2, 3 ].map(y => super.name(x + y)).join(); }
    call(x) { return super.name.call({ id: 'called' }, x); }
    apply(...list) { return super.name(...list); }
    get noise() { return super.noise + super.name(3); }
    say(x) { return super.say(x); }
    none() { return super.missing(1); }
    noneCalled() { return super.missing.call(this, 1); }
    async later(x) {
      const a = super.later(await x);
      const b = super.later((await null, await x));
      return a + b + super.later.call(this, await x);
    }
    *each(n) { for (let i = 0; i < n; i++) yield super.name(yield i); }
    computed(k, x) { return super[k](x); }
  }
  const d = new Dog('D');
  check(d.made, 'doganimalD0', 'in the constructor of the parent');
  check(d.first + d.arrow + d.field, 'animalD1animalD2animalDfield', 'in the constructor');
  check(Dog.own + Dog.block, 'kindMownkindMblock', 'static fields');
  const all = (want, what) => {
    often(() => d.name(5), 'dog' + want + 'D5', what);
    often(() => d.arrows(1), [ 2, 3, 4 ].map(x => want + 'D' + x).join(), what + ', arrows');
    often(() => d.call(6), want + 'called6', what + ', call');
    often(() => d.apply(7, 8), want + 'D7', what + ', list');
    often(() => d.noise, 'noiseD' + want + 'D3', what + ', getter');
    often(() => d.computed('name', 1), want + 'D1', what + ', computed');
    const it = d.each(3);
    check([ it.next(), it.next('a'), it.next('b'), it.next('c') ].map(x => x.value).join(), `0,${want}Da,1,${want}Dc`, what + ', generator');
  };
  all('animal', 'super');
  often(() => Dog.kind(1), 'dogkindundefined1'.replace('undefined', 'M'), 'static super');
  often(() => d.say(1), 'sayD1', 'getter for the method');
  fails(() => d.none(), 'missing');
  fails(() => d.noneCalled(), 'missing, with call');
  const other = { name(x) { return 'other' + this.id + x; } }.name;
  Animal.prototype.name = other;
  all('other', 'replaced');
  Animal.prototype.name = made[0];
  all('one', 'replaced by an unknown one');
  Middle.prototype.name = other;
  all('other', 'one in between');
  delete Middle.prototype.name;
  all('one', 'none in between');
  Object.setPrototypeOf(Middle.prototype, { __proto__: Animal.prototype, name: made[1] });
  all('two', 'another prototype in between');
  Object.setPrototypeOf(Dog.prototype, { __proto__: Animal.prototype, name: made[2] });
  all('three', 'another parent');
  Animal.kind = made[0];
  check(Dog.kind(1), 'dogone1', 'static super, replaced');
  Middle.kind = { kind(x) { return 'middle' + this.label + x; } }.kind;
  often(() => Dog.kind(1), 'dogmiddleM1', 'static super, in between');
  Object.setPrototypeOf(Dog, { kind: made[1], label: 'L' });
  often(() => Dog.kind(1), 'dogtwo1', 'static super, another parent');

  let done = '';
  const wait = async () => {
    for (let i = 0; i < 12; i++) check(await d.later(i), `laterD${i}`.repeat(3), 'async');
    const garbage = [];
    const slow = i => new Promise(r => {
      for (let j = 0; j < 2000; j++) garbage[j & 63] = [ 'text' + j, { j } ];
      Promise.resolve().then(() => r(i));
    });
    for (let i = 0; i < 12; i++) check(await d.later(slow(i)), `laterD${i}`.repeat(3), 'async, with garbage');
    done = 'done';
  };
  wait().then(() => check(done, 'done', 'async'), e => { console.log(e.message); process.exit(1); });
}

// this is not there yet, or no object
{
  class A { m() { return typeof this; } }
  class B extends A {
    constructor(early) {
      if (early) super.m();
      super();
      this.x = super.m();
    }
    m() { return super.m(); }
    call() { return super.m.call(this); }
  }
  for (let i = 0; i < 12; i++) {
    check(new B(false).x, 'object', 'after super()');
    let failed = false;
    try { new B(true); } catch (e) { failed = e instanceof ReferenceError; }
    check(failed, true, 'before super()');
    check(B.prototype.m.call(7), 'number', 'a number as this');
    check(B.prototype.call.call('a'), 'string', 'a string as this');
    check(B.prototype.m.call(undefined), 'undefined', 'no this');
  }
}

// one method for several classes
{
  const mixins = {
    count: B => class extends B { add(x) { return 'c' + super.add(x); } static of(x) { return 'C' + super.of(x); } },
    twice: B => class extends B { add(x) { return super.add(x) + super.add(x); } }
  };
  class A { constructor(id) { this.id = id; } add(x) { return 'a' + this.id + x; } static of(x) { return 'A' + x; } }
  class B { constructor(id) { this.id = id; } add(x) { return 'b' + this.id + x; } static of(x) { return 'B' + x; } }
  const one = mixins.count(A), two = mixins.count(B), three = mixins.count(mixins.twice(one)), four = mixins.twice(two);
  const objects = [ new one(1), new two(2), new three(3), new four(4) ];
  const wants = [ 'ca1x', 'cb2x', 'cca3xca3x', 'cb4xcb4x' ];
  for (let i = 0; i < 40; i++) for (let j = 0; j < 4; j++) check(objects[j].add('x'), wants[j], 'mixin ' + j);
  for (let i = 0; i < 40; i++) check([ one, two, three, four ].map(x => x.of(1)).join(), 'CA1,CB1,CCA1,CB1', 'static mixin');
  A.prototype.add = B.prototype.add;
  for (let i = 0; i < 40; i++) check(objects.map(x => x.add('y')).join(), 'cb1y,cb2y,ccb3ycb3y,cb4ycb4y', 'mixin, replaced');

  // classes that die, others get their place
  for (let i = 0; i < 2000; i++) {
    const base = class { add(x) { return i + x; } static of(x) { return i * x; } };
    const X = mixins.count(base), o = new X();
    for (let j = 0; j < 3; j++) check(o.add(j), 'c' + (i + j), 'class of a loop');
    check(X.of(2), 'C' + i * 2, 'static of a class of a loop');
  }
}

// only the call with super asked for these before
{
  class A { m(x) { return 'a' + x; } static m(x) { return 'A' + x; } }
  class B extends A { m(x) { return 'b' + super.m(x); } static m(x) { return 'B' + super.m(x); } }
  const { m } = B.prototype, { m: s } = B;
  often(() => m(1), 'ba1', 'method taken out');
  often(() => s(1), 'BA1', 'static taken out');
  Object.setPrototypeOf(B.prototype, { m: made[0] });
  often(() => m.call({ id: 2 }, 1), 'bone21', 'method taken out, another parent');
  Object.setPrototypeOf(B, { m: made[1] });
  often(() => s(1), 'Btwo1', 'static taken out, another parent');
}

// the prototype lives on without its class, and another class gets its place
{
  const site = X => X.prototype.add(1), kept = [], garbage = [];
  const round = i => {
    const X = class { add(x) { return i + x; } };
    delete X.prototype.constructor;
    kept.push(X.prototype);
    for (let j = 0; j < 80; j++) check(site(X), i + 1, 'class without its constructor');
  };
  for (let i = 0; i < 300; i++) {
    round(i);
    for (let j = 0; j < 2000; j++) garbage[j & 15] = { i, j };
  }
  check(kept[7].add(1), 8, 'kept');
}

// objects have super as well
{
  const base = { m(x) { return 'base' + this.id + x; } }, other = { m(x) { return 'other' + this.id + x; } };
  const o = { __proto__: base, id: 'o', m(x) { return 'o' + super.m(x); } };
  often(() => o.m(1), 'obaseo1', 'object');
  Object.setPrototypeOf(o, other);
  often(() => o.m(1), 'oothero1', 'object, another prototype');
}

// builtin ones
{
  class List extends Array {
    push(...x) { return super.push(...x) * 10; }
    join(x) { return '[' + super.join(x) + ']'; }
    static of(...x) { return super.of(...x).concat([ 'of' ]); }
    toString() { return 'List' + super.toString(); }
  }
  class Err extends Error {
    text() { return 'Err ' + super.toString(); }
    static captureStackTrace() { return 'own'; }
  }
  class Plain {
    toString() { return 'Plain' + super.toString(); }
    hasOwnProperty(x) { return !super.hasOwnProperty(x); }
    static toString() { return typeof super.toString(); }
  }
  class Table extends Map {
    get(k) { return super.get(k) ?? 'none'; }
    set(k, v) { return super.set(k, v + 1); }
  }
  for (let i = 0; i < 20; i++) {
    const l = new List();
    check(l.push(1, 2, 3), 30, 'super.push');
    check(l.join('-'), '[1-2-3]', 'super.join');
    check(List.of(1, 2).length, 3, 'super.of');
    check(List.from([ 1, 2, 3 ]).length, 3, 'inherited from');
    check(List.isArray([]), true, 'inherited isArray');
    check(new Err('x').text(), 'Err Error: x', 'super.toString of an error');
    check(Err.captureStackTrace(), 'own', 'own static');
    check(new Plain().toString(), 'Plain[object Object]', 'super.toString');
    check(Plain.toString(), 'string', 'static super.toString');
    check(new Plain().hasOwnProperty('x'), true, 'super.hasOwnProperty');
    const t = new Table();
    check(t.set('a', 1).get('a'), 2, 'super.set');
    check(t.get('b'), 'none', 'super.get');
    check(Array.prototype.join.call([ 1, 2 ], '+'), '1+2', 'builtin with call');
    check(Object.prototype.toString.call([]), '[object Array]', 'builtin toString with call');
  }
}

// a name builtins have, for own functions
{
  class Queue {
    static of(...x) { const q = new Queue(); for (const y of x) q.push(y); return q; }
    static keys(x) { return 'keys' + x; }
    list = [];
    push(x) { this.list.push(x); return this; }
    map(f) { return Queue.of(...this.list.map(f)); }
    join(x) { return 'q' + this.list.join(x); }
  }
  function Old() { this.list = [ 1, 2 ]; }
  Old.prototype.join = function (x) { return 'o' + Queue.prototype.join.call(this, x); };
  for (let i = 0; i < 20; i++) {
    check(Queue.of(1, 2, 3).map(x => x * 2).join(), 'q2,4,6', 'own of');
    check(Queue.keys(1), 'keys1', 'own keys');
    check(new Old().join('-'), 'oq1-2', 'own join');
  }
  Queue.prototype.join = Array.prototype.join;
  check(new Old().join('-'), 'o', 'builtin join for an object without length');
  Queue.of = Array.of;
  for (let i = 0; i < 12; i++) check(Queue.of(1, 2).length, 2, 'builtin of');
}

// many arguments, and other numbers of them
{
  class A { m(a, b, c, d, e, f, g, h, i, j) { return [ a, b, c, d, e, f, g, h, i, j, arguments.length ].join(''); } }
  class B extends A {
    all() { return super.m(1, 2, 3, 4, 5, 6, 7, 8, 9, 0); }
    none() { return super.m(); }
    more() { return super.m(1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2); }
    list(x) { return super.m(...x) + super.m(1, ...x) + A.prototype.m(...x) + A.prototype.m.call(this, ...x); }
  }
  const b = new B();
  for (let i = 0; i < 12; i++) {
    check(b.all(), '123456789010', 'ten arguments');
    check(b.none(), '0', 'none');
    check(b.more(), '123456789012', 'twelve');
    check(b.list([ 1, 2 ]), '122' + '1123' + '122' + '122', 'lists');
  }
}

// functions replaced at a place that knows where they are stored
{
  class A { static m() { return 'a'; } static twice() { return this.m() + this.m(); } }
  class B extends A {}
  function Plain() {}
  Plain.prototype.m = () => 'p';
  const put = (of, f) => { of.m = f; };
  const swap = (of, proto) => { of.prototype = proto; };
  const made = [ 0, 1, 2 ].map(i => () => 'made' + i), protos = made.map(m => ({ m }));
  const sites = [ () => A.m(), () => A.m.call(A), () => B.m(), () => A.twice() ];
  for (let i = 0; i < 90; i++) {
    put(A, made[i % 3]);
    const now = 'made' + i % 3;
    check(sites[0](), now, 'replaced static');
    check(sites[1](), now, 'replaced static with call');
    check(sites[2](), now, 'replaced inherited static');
    check(sites[3](), now + now, 'replaced static through this');
    A['m'] = made[(i + 1) % 3];
    check(sites[0](), 'made' + (i + 1) % 3, 'replaced static, own site');
    Object.assign(A, { m: made[i % 3] });
    check(sites[2](), now, 'replaced static by assign');
    swap(Plain, protos[i % 3]);
    check(Plain.prototype.m(), now, 'replaced prototype');
    put(Plain.prototype, made[(i + 1) % 3]);
    check(Plain.prototype.m(), 'made' + (i + 1) % 3, 'replaced method');
    Object.assign(Plain.prototype, { m: made[i % 3] });
    check(Plain.prototype.m(), now, 'replaced method by assign');
  }
}
