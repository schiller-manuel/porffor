// properties of functions and classes, written in place, also from another module
import { Counter, Special, plain, read, write, tally, count } from './static-fields-module.js';
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const throws = (f, type) => { try { f(); } catch (e) { return e instanceof type; } return false; };
const readHere = o => o.count, writeHere = (o, v) => { o.count = v; }, addHere = (o, v) => { o.count += v; };

{
  // one field from both modules
  for (let i = 1; i < 50; i++) {
    check(Counter.add(1), i * 5 - 4, 'method');
    writeHere(Counter, read(Counter) + 1);
    addHere(Counter, 1);
    write(Counter, readHere(Counter) + 1);
    Counter.count++;
    check(readHere(Counter), i * 5, 'here');
    check(read(Counter), i * 5, 'there');
    check(Counter.last, 1, 'last');
    check(plain(), i * 2 - 1, 'function');
    plain.calls += 1;
    check(Counter.hide(2), i * 2, 'private');
  }
  Counter.twice = 10;
  check(Counter.count, 5, 'setter');
  Counter.twice += 2;
  check(Counter.count, 6, 'setter');
}

{
  // a subclass reads its parent's field until it has its own
  for (let i = 0; i < 3; i++) check(read(Special) + readHere(Special), 12, 'inherited');
  Counter.count = 7;
  check(read(Special), 7, 'inherited');
  addHere(Special, 1);
  check(read(Special), 8, 'own');
  check(readHere(Special), 8, 'own');
  check(read(Counter), 7, 'the parent');
  check(Special.add(2), 10, 'own');
  check(Counter.count, 7, 'the parent');
  Special.twice = 40;
  check(Special.count, 20, 'inherited setter');
  delete Special.count;
  check(read(Special), 7, 'inherited again');
  writeHere(Special, 1);
  check(readHere(Special), 1, 'own again');
}

{
  // methods of functions that objects and classes inherit from: calls run the one that is there now
  const one = () => 1, two = () => 2, call = o => o.run(), put = (F, f) => { F.run = f; }, names = [ 'run' ];
  const base = () => {}, objects = [ 0, 1, 2 ].map(() => Object.create(base));
  class A { static run() { return 1; } }
  class B extends A {}
  base.run = one;
  for (const F of [ base, A ]) for (let i = 0; i < 6; i++) {
    const heirs = F === A ? [ B, class extends B {}, Object.create(B), Object.create(A) ] : objects;
    for (const o of heirs) check(call(o) + call(o), 2, 'inherited');
    if (i % 2) put(F, two); else F[names[0]] = two;
    for (const o of heirs) check(call(o) + call(o), 4, 'replaced');
    if (i % 3) put(F, one); else F.run = one;
    for (const o of heirs) check(call(o), 1, 'and back');
    put(F, null);
    for (const o of heirs) check(throws(() => call(o), TypeError), true, 'removed');
    put(F, one);
  }
}

{
  // values of all types in one field, kept alive
  const f = function () {}, write = (o, v) => { o.value = v; }, values = [ 1, 'text', null, undefined, true, 2n, { a: 1 }, [ 1 ], Symbol('s'), f, -0, NaN ];
  for (let i = 0; i < 3; i++) for (const v of values) {
    write(f, v);
    check(f.value, v, 'value');
  }
  let junk = 0;
  for (let i = 0; i < 200000; i++) {
    if (i % 50000 === 0) write(f, { i });
    junk += [ i ].length;
    if (i % 50000 === 49999) check(f.value.i, i - 49999, 'kept alive');
  }
  check(junk, 200000, 'junk');
}

{
  // built-in properties: read-only ones, prototype
  const f = function (a, b) {}, setName = (o, v) => { o.name = v; }, setLength = (o, v) => { o.length = v; };
  for (let i = 0; i < 3; i++) {
    check(throws(() => setName(f, 'x'), TypeError), true, 'name');
    check(throws(() => setLength(f, 5), TypeError), true, 'length');
    check(f.name + f.length, 'f2', 'read-only');
  }
  Object.defineProperty(f, 'name', { writable: true });
  setName(f, 'x');
  check(f.name, 'x', 'made writable');
  const o = { name: 1, length: 2 };
  setName(o, 'n');
  setLength(o, 'l');
  check(o.name + o.length, 'nl', 'object');

  const setPrototype = (F, p) => { F.prototype = p; }, make = F => new F();
  function A() { this.own = 1; }
  function B() { this.own = 2; }
  for (let i = 0; i < 5; i++) {
    const p = { i };
    setPrototype(A, p);
    setPrototype(B, p);
    check(Object.getPrototypeOf(make(A)), p, 'prototype');
    check(make(B).i, i, 'prototype');
    check(make(A) instanceof A && make(A) instanceof B, true, 'prototype');
    check(make(A).own + make(B).own, 3, 'prototype');
  }
  setPrototype(A, 5);
  check(Object.getPrototypeOf(make(A)), Object.prototype, 'no object as prototype');
  class C {}
  check(throws(() => setPrototype(C, {}), TypeError), true, 'prototype of a class');
}

{
  // frozen, sealed, turned into accessors, deleted, many
  const f = () => {}, g = () => {}, set = (o, v) => { o.x = v; };
  set(f, 1);
  set(g, 2);
  set(f, 3);
  check(f.x * 10 + g.x, 32, 'two functions');
  Object.freeze(f);
  check(throws(() => set(f, 4), TypeError), true, 'frozen');
  check(f.x, 3, 'frozen');
  let stored;
  Object.defineProperty(g, 'x', { get: () => 'got', set(v) { stored = v; }, configurable: true });
  set(g, 5);
  check(stored + g.x, '5got', 'accessor');
  delete g.x;
  set(g, 6);
  check(g.x, 6, 'again');
  const many = () => {};
  for (let i = 0; i < 100; i++) many['p' + i] = i;
  const setP5 = v => { many.p5 = v; }, readP5 = () => many.p5;
  for (let i = 0; i < 5; i++) {
    setP5(i);
    check(readP5(), i, 'many');
    check(many['p' + 5], i, 'many');
  }
  check(Object.keys(many).length, 100, 'many');
}

{
  // a setter for functions that comes later
  const f = () => {}, set = v => { f.late = v; }, log = [];
  Object.defineProperty(Function.prototype, 'late', { set(v) { log.push(v); }, configurable: true });
  for (let i = 0; i < 3; i++) set(i);
  check(log.join(), '0,1,2', 'setter');
  delete Function.prototype.late;
  set(9);
  check(f.late, 9, 'own');
  check(log.length, 3, 'own');
}

{
  // a table of names filled by another module
  const words = 'a b c a b a key other key __proto a'.split(' ');
  for (let i = 0; i < 40; i++) for (const w of words) count(w);
  for (const w of words) tally[w]++;
  check(JSON.stringify(tally), '{"a":164,"b":82,"c":41,"key":82,"other":41,"__proto":41}', 'tally');
  delete tally.b;
  count('b');
  check(Object.keys(tally).join() + tally.b, 'a,c,key,other,__proto,b1', 'tally');
}
