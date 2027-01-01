// one site that adds a key to objects of many shapes: what one of them learned holds for all,
// until something up the prototype chain changes or the object itself takes no more keys
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const throwsType = fn => {
  try { fn(); } catch (e) { return e instanceof TypeError; }
  return false;
};
const keysOf = o => Object.keys(o).join();

// seven shapes: other keys, other order, other prototypes, none at all
const plain = { greet() { return 'hi'; } }, other = { x: 1 };
const makers = [
  () => ({}),
  () => ({ a: 1 }),
  () => ({ b: 1, a: 2 }),
  () => { const o = Object.create(plain); o.a = 1; return o; },
  () => { const o = Object.create(other); o.a = 1; return o; },
  () => { const o = Object.create(null); o.a = 1; return o; },
  () => { const o = { a: 1 }; for (let i = 0; i < 9; i++) o['k' + i] = i; return o; }
];
const all = (set, name, before = () => {}) => {
  for (let round = 0; round < 4; round++) {
    for (const make of makers) {
      const o = make(), had = keysOf(o);
      before(o);
      set(o, round);
      check(name, o[name], round);
      check(name + ' keys', keysOf(o), had ? `${had},${name}` : name);
      set(o, 'again');
      check(name + ' again', `${o[name]} ${keysOf(o)}`, `again ${had ? `${had},${name}` : name}`);
      const d = Object.getOwnPropertyDescriptor(o, name);
      check(name + ' attributes', d.writable && d.enumerable && d.configurable, true);
    }
  }
};

all((o, v) => { o.p1 = v; }, 'p1');

// the same key from another site
all((o, v) => { o.p1 = v; }, 'p1');

// deep in branches, where the site is a smaller one
const deep = (o, v, a = 1, b = 2, c = 3, d = 4, e = 5, f = 6) => {
  if (a) { if (b) { if (c) { if (d) { if (e) { if (f) { o.p2 = v; o.deep = [ o.p2 ]; } } } } } }
};
for (let round = 0; round < 4; round++) for (const make of makers) {
  const o = make(), had = keysOf(o);
  deep(o, round);
  check('deep', `${o.p2} ${o.deep[0]} ${keysOf(o)}`, `${round} ${round} ${had ? had + ',' : ''}p2,deep`);
}
check('deep on a frozen object', throwsType(() => deep(Object.freeze({ a: 1 }), 1)), true);
check('deep on a string', throwsType(() => deep('text', 1)), true);
check('deep on undefined', throwsType(() => deep(undefined, 1)), true);

// a setter, a key that can't be written, on the prototype of one of them
{
  const set = (o, v) => { o.p3 = v; };
  all(set, 'p3');
  const got = [];
  Object.defineProperty(plain, 'p3', { set(v) { got.push(v); }, configurable: true });
  for (let round = 0; round < 3; round++) for (const make of makers) {
    const o = make();
    set(o, round);
    check('setter below', Object.hasOwn(o, 'p3'), Object.getPrototypeOf(o) !== plain);
  }
  check('setter', got.join(), '0,1,2');
  delete plain.p3;
  all(set, 'p3');
  Object.defineProperty(other, 'p3', { value: 'fixed', writable: false, configurable: true });
  for (let round = 0; round < 3; round++) for (const make of makers) {
    const o = make(), fixed = Object.getPrototypeOf(o) === other;
    check('read-only below', throwsType(() => set(o, round)), fixed);
    check('read-only value', o.p3, fixed ? 'fixed' : round);
  }
  delete other.p3;
  all(set, 'p3');
}

// a setter for all of them that have Object.prototype
{
  const set = (o, v) => { o.p4 = v; };
  all(set, 'p4');
  let got = 0;
  Object.defineProperty(Object.prototype, 'p4', { set() { got++; }, configurable: true });
  // what holds for an object without a prototype doesn't for one with the same keys
  for (let round = 0; round < 3; round++) for (const make of [ makers[5], ...makers ]) {
    const o = make();
    set(o, 1);
    check('setter on Object.prototype', Object.hasOwn(o, 'p4'), Object.getPrototypeOf(o) === null);
  }
  check('setter on Object.prototype ran', got, 3 * (makers.length - 1));
  delete Object.prototype.p4;
  all(set, 'p4');
}

// another prototype than the one it was learned with, a new one behind it, one with a proxy
{
  const set = (o, v) => { o.p5 = v; };
  all(set, 'p5');
  let got = '';
  const listens = { set p5(v) { got += v; } };
  for (const make of makers) {
    const o = make();
    Object.setPrototypeOf(o, listens);
    set(o, 'a');
    check('prototype with a setter', Object.hasOwn(o, 'p5'), false);
  }
  check('its calls', got, 'a'.repeat(makers.length));
  got = '';
  Object.setPrototypeOf(plain, listens);
  for (const make of makers) set(make(), 'b');
  check('setter behind the prototype', got, 'b');
  Object.setPrototypeOf(plain, new Proxy({}, { set(t, key, v, receiver) { got += key + v; return Reflect.set(t, key, v, receiver); } }));
  got = '';
  for (const make of makers) set(make(), 'c');
  check('proxy behind the prototype', got, 'a1p5c');
  Object.setPrototypeOf(plain, Object.prototype);
  all(set, 'p5');
}

// objects that take no more keys
{
  const set = (o, v) => { o.p6 = v; };
  all(set, 'p6');
  for (const close of [ Object.freeze, Object.seal, Object.preventExtensions ]) for (const make of makers) {
    const o = close(make()), had = keysOf(o);
    check('closed', throwsType(() => set(o, 1)), true);
    check('closed keys', keysOf(o), had);
  }
  all(set, 'p6');
}

// a key that was deleted comes last again, objects that keep their keys themselves
{
  const set = (o, v) => { o.p7 = v; };
  all(set, 'p7');
  all(set, 'p7', o => { o.gone = 1; delete o.gone; });
  for (const make of makers) {
    const o = make();
    set(o, 1);
    o.last = 1;
    delete o.p7;
    set(o, 2);
    check('added again', keysOf(o).endsWith('last,p7') && o.p7, 2);
  }
  for (let round = 0; round < 3; round++) for (const make of makers) {
    const o = make();
    for (let i = 0; i < 1100; i++) o['many' + i] = i;
    set(o, round);
    check('many keys', keysOf(o).endsWith('many1099,p7') && o.p7, round);
    check('many keys kept', o.many0 + o.many1099, 1099);
  }
}

// no room left in some: they grow, and the values stay
{
  const set = (o, v) => { o.p8 = v; };
  for (let n = 0; n < 20; n++) {
    for (let round = 0; round < 3; round++) for (const make of makers) {
      const o = make();
      for (let i = 0; i < n; i++) o['r' + i] = { i };
      set(o, { n });
      check('grown', o.p8.n, n);
      for (let i = 0; i < n; i++) check('kept', o['r' + i].i, i);
    }
  }
}

// receivers that are no plain objects
{
  const set = (o, v) => { o.p9 = v; return o.p9; };
  all(set, 'p9');
  class Item {}
  for (let round = 0; round < 4; round++) for (const o of [ [], () => {}, function () {}, new Map(), new Item(), /x/, new Date(0), new Error('x') ]) {
    check('other receiver', set(o, round), round);
    check('other receiver, own', Object.hasOwn(o, 'p9'), true);
  }
  for (const value of [ 1, true, 'text' ]) check('primitive', set.call(null, Object(value), 5), 5);
}

// constructors that share a base: its fields come after others
function Base(strength) { this.strength = strength; this.next = null; }
function Left(v) { this.left = v; Base.call(this, v); }
function Right(v) { this.right = v; this.more = 1; Base.call(this, v); }
function Both(v) { Left.call(this, v); this.right = v; Base.call(this, v + 1); }
function None(v) { Base.call(this, v); this.after = v; }
for (let i = 0; i < 8; i++) {
  check('left', JSON.stringify(new Left(i)), `{"left":${i},"strength":${i},"next":null}`);
  check('right', JSON.stringify(new Right(i)), `{"right":${i},"more":1,"strength":${i},"next":null}`);
  check('both', JSON.stringify(new Both(i)), `{"left":${i},"strength":${i + 1},"next":null,"right":${i}}`);
  check('none', JSON.stringify(new None(i)), `{"strength":${i},"next":null,"after":${i}}`);
  const o = {};
  for (let j = 0; j < i; j++) o['s' + j] = j;
  Base.call(o, i);
  check('other object', o.strength + Object.keys(o).length, i + i + 2);
}
Object.defineProperty(Right.prototype, 'strength', { set(v) { this.weak = v; } });
check('setter for a shared field', JSON.stringify(new Right(3)), '{"right":3,"more":1,"weak":3,"next":null}');
check('not for others', JSON.stringify(new Left(3)), '{"left":3,"strength":3,"next":null}');
