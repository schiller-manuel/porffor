// writes checked at the site: every object has to end up as without a cache
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const throws = (f, what) => {
  let threw = false;
  try { f(); } catch (e) { threw = e instanceof TypeError; }
  check(threw, true, what + ' throws');
};

// many shapes at one site, the key is on the object, its prototype or nowhere
{
  function Base() {}
  Base.prototype.v = 'base';
  const set = (o, v) => { o.v = v; };
  const all = [];
  for (let i = 0; i < 400; i++) {
    const kind = i % 4;
    const o = kind === 1 ? new Base() : {};
    o['k' + i] = i;
    if (kind === 2) o.w = 1;
    if (kind === 0 || kind === 2) o.v = 0;
    all.push({ o, i, n: Object.keys(o).length + (kind === 1 || kind === 3), last: undefined });
  }
  let seed = 1;
  for (let i = 0; i < 40000; i++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const e = all[Math.floor(seed / 65536) % all.length];
    set(e.o, i);
    e.last = i;
  }
  for (const { o, i, n, last } of all) if (last !== undefined) {
    check(o.v, last, 'many shapes');
    check(o['k' + i], i, 'key next to it');
    check(Object.keys(o).length, n, 'number of keys');
  }
  check(Base.prototype.v, 'base', 'prototype untouched');
}

// one function reads, writes and updates a key
{
  const use = (o, n) => {
    o.v = n;
    o.v += 1;
    o.v++;
    const r = o.v = o.v * 2;
    o.w = o.v = r + 1;
    return o.v;
  };
  for (let i = 0; i < 60; i++) {
    const o = i % 3 === 0 ? { v: 0 } : i % 3 === 1 ? { a: 1 } : { w: 1, v: 'x' };
    check(use(o, i), (i + 2) * 2 + 1, 'update');
    check(o.w, o.v, 'chained assignment');
  }
}

// a value of each type
{
  const set = (o, v) => o.v = v;
  const values = [ 1, -0, NaN, 'text', 'té', true, false, null, undefined, 10n, Symbol.iterator, [ 1 ], { a: 1 }, () => 1, /a/, new Map() ];
  const o = { u: 1, v: 0, w: 2 };
  for (let i = 0; i < 4; i++) for (const v of values) {
    check(Object.is(set(o, v), v), true, 'value of the assignment');
    check(Object.is(o.v, v), true, 'value ' + typeof v);
    check(o.u + o.w, 3, 'neighbours');
  }
}

// read-only, frozen, sealed and closed objects
{
  const sloppy = (o, v) => { o.v = v; };
  const strict = (o, v) => { 'use strict'; o.v = v; };
  const make = [
    [ () => Object.freeze({ v: 1 }), 1, true ],
    [ () => Object.freeze({ a: 1 }), undefined, true ],
    [ () => Object.seal({ v: 1 }), 2, false ],
    [ () => Object.preventExtensions({ v: 1 }), 2, false ],
    [ () => Object.preventExtensions({ a: 1 }), undefined, true ],
    [ () => Object.defineProperty({}, 'v', { value: 1, configurable: true }), 1, true ],
    [ () => Object.create(Object.freeze({ v: 1 })), 1, true ],
    [ () => Object.create({ v: 1 }), 2, false ],
    [ () => ({ v: 1 }), 2, false ],
    [ () => ({}), 2, false ]
  ];
  for (let i = 0; i < 40; i++) {
    const [ f, want, fails ] = make[i % make.length];
    const a = f(), b = f();
    sloppy(a, 2);
    check(a.v, want, 'sloppy ' + i % make.length);
    if (fails) throws(() => strict(b, 2), 'strict ' + i % make.length);
      else strict(b, 2);
    check(b.v, want, 'strict ' + i % make.length);
  }

  // frozen after the site cached its shape
  const o = { v: 1 }, p = { v: 1 };
  for (let i = 0; i < 20; i++) { sloppy(o, i); strict(p, i); }
  Object.freeze(o);
  sloppy(o, 'no');
  check(o.v, 19, 'frozen later');
  Object.defineProperty(p, 'v', { writable: false });
  throws(() => strict(p, 'no'), 'read-only later');
  check(p.v, 19, 'read-only later');
}

// setters: inherited, own, missing, replaced and removed
{
  let log = [];
  class Base { constructor() { this._s = 0; } get s() { return this._s; } set s(v) { this._s = v; log.push('base'); } get only() { return 1; } }
  class Derived extends Base { constructor() { super(); this.d = 1; } }
  const set = (o, v) => o.s = v;
  const b = new Base(), d = new Derived(), plain = { s: 0 };
  for (let i = 1; i < 30; i++) {
    check(set(b, i), i, 'value of a setter assignment');
    set(d, i * 2);
    set(plain, i * 3);
    check(b.s + d.s + plain.s, i * 6, 'inherited setter');
  }
  check(log.length, 58, 'setter calls');

  const own = { get s() { return this.t; }, set s(v) { this.t = v + '!'; } };
  for (let i = 0; i < 20; i++) set(own, i);
  check(own.s, '19!', 'own setter');

  Object.defineProperty(Base.prototype, 's', { set(v) { this._s = -v; }, configurable: true });
  set(b, 5); set(d, 6);
  check(b._s + d._s, -11, 'setter replaced');
  check(b.s, -5, 'getter kept');

  Object.defineProperty(Derived.prototype, 's', { value: 'data', writable: true, configurable: true });
  set(d, 7);
  check(d.s + ':' + d._s, '7:-6', 'data in between');

  delete Base.prototype.s;
  set(b, 8);
  check(b.s + ':' + Object.keys(b).join(), '8:_s,s', 'setter deleted');

  const only = o => { 'use strict'; o.only = 2; };
  const quiet = o => { o.only = 2; };
  for (let i = 0; i < 20; i++) {
    quiet(b);
    throws(() => only(b), 'getter only');
    check(b.only, 1, 'getter only');
  }
}

// a setter that shows up after a site cached that the key gets added or updated
{
  function P() { this.a = 1; }
  const add = o => { o.late = 1; };
  for (let i = 0; i < 30; i++) { const o = new P(); add(o); check(o.late, 1, 'added'); }
  const mine = new P();
  let calls = 0;
  Object.defineProperty(P.prototype, 'late', { set(v) { calls++; }, configurable: true });
  for (let i = 0; i < 30; i++) { const o = new P(); add(o); check(Object.keys(o).join(), 'a', 'not added'); }
  add(mine);
  check(calls, 31, 'late setter');

  const far = o => { o.far = 1; };
  for (let i = 0; i < 10; i++) { const o = i & 1 ? new P() : {}; far(o); check(o.far, 1, 'added'); }
  Object.defineProperty(Object.prototype, 'far', { set(v) { calls++; }, configurable: true });
  for (let i = 0; i < 5; i++) for (const o of [ new P(), {}, [], () => 1, new Map(), class extends P {} ]) far(o);
  check(calls, 61, 'setter on Object.prototype');
  delete Object.prototype.far;
  far(mine);
  check(mine.far, 1, 'setter on Object.prototype gone');
}

// a setter that changes its object, its prototype and itself
{
  class A {
    set v(x) {
      this['n' + x] = x;
      if (x === 12) Object.defineProperty(A.prototype, 'v', { set(y) { this.other = y; }, configurable: true });
      if (x > 5) this.w = x;
    }
  }
  const o = new A();
  const set = v => { o.v = v; };
  for (let i = 0; i < 20; i++) set(i);
  check(Object.keys(o).length, 15, 'keys of a changing object');
  check(o.w + o.other, 31, 'setter changed by itself');

  // used in the constructor, on an object that has no keys yet
  class B { constructor(v) { this.v = v; } set v(x) { this._v = x; } get v() { return this._v * 2; } }
  for (let i = 0; i < 30; i++) check(new B(i).v, i * 2, 'setter in a constructor');
}

// objects that change while the value is computed
{
  const f = (o, g) => { o.v = g(o); return o; };
  for (let i = 0; i < 30; i++) {
    const kind = i % 5;
    const o = f({ v: 1, a: 2 }, o => {
      if (kind === 1) delete o.v;
      if (kind === 2) o.b = 3;
      if (kind === 3) Object.freeze(o);
      if (kind === 4) for (let j = 0; j < 70; j++) o['j' + j] = j;
      return 'new';
    });
    check(o.v, kind === 3 ? 1 : 'new', 'changed in between ' + kind);
    check(o.a, 2, 'changed in between ' + kind);
  }
}

// functions, arrays, null and primitives
{
  const sloppy = (o, v) => o.v = v;
  const strict = (o, v) => { 'use strict'; return o.v = v; };
  function F() {}
  class C {}
  const arr = [ 1, 2 ], re = /x/, map = new Map();
  for (let i = 0; i < 30; i++) {
    for (const o of [ F, C, arr, re, map, { v: 1 } ]) {
      check((i & 1 ? sloppy : strict)(o, i), i, 'value on ' + typeof o);
      check(o.v, i, 'write on ' + typeof o);
    }
    for (const o of [ 1, 'text', true ]) check(sloppy(o, i), i, 'primitive');
    throws(() => sloppy(null, 1), 'null');
    throws(() => strict(undefined, 1), 'undefined');
  }
  const len = (o, n) => { o.length = n; };
  const some = [ 1, 2, 3 ], like = { length: 5 };
  for (let i = 0; i < 20; i++) { len(like, i); len(some, i % 3); }
  check(some.length + like.length, 20, 'length');
  F.prototype = { p: 1 };
  check(new F().p, 1, 'prototype of a function');
}

// objects with more keys than a shape takes, and with deleted ones
{
  const set = (o, v) => { o.v = v; o.z = v; };
  const big = {}, holes = { v: 1, x: 1, z: 1 };
  for (let i = 0; i < 100; i++) big['k' + i] = i;
  delete holes.x;
  for (let i = 0; i < 30; i++) { set(big, i); set(holes, i); set({ v: 0 }, i); }
  check(big.v + big.z + holes.v + holes.z, 116, 'dictionaries');
  check(Object.keys(big).length + Object.keys(holes).length, 104, 'keys of dictionaries');
}

// the prototype changes after a site cached what it does with its objects
{
  const set = (o, v) => { o.v = v; };
  const base = { a: 1 };
  const make = () => Object.create(base);
  for (let i = 0; i < 20; i++) set(make(), i);
  const o = make();
  let got;
  Object.setPrototypeOf(base, { set v(x) { got = x; } });
  set(o, 'up');
  check(got + ':' + Object.keys(o).length, 'up:0', 'setter through a new prototype');
  Object.setPrototypeOf(o, null);
  set(o, 'own');
  check(o.v, 'own', 'no prototype');
}

// writes deep in branches use the same caches
{
  const deep = (o, a, v) => {
    if (a > 0) { if (a > 1) { if (a > 2) { if (a > 3) { if (a > 4) { o.v = v; o.t = v; return o; } } } } }
    o.v = -v;
    o.t = -v;
    return o;
  };
  class T { constructor() { this.v = 0; } set t(x) { this._t = x; } }
  for (let i = 0; i < 60; i++) {
    const a = i % 7, want = a > 4 ? i : -i;
    const o = deep(new T(), a, i), p = deep({}, a, i);
    check(o.v + o._t, want * 2, 'deep');
    check(p.v + p.t, want * 2, 'deep, added');
  }
}

// young objects that only an old one holds, written through a cached site
{
  const keep = [];
  for (let i = 0; i < 50; i++) keep.push(i % 2 ? { v: null, n: i } : { n: i, v: null });
  const f = function () {};
  f.v = null;
  keep.push(f);
  const set = (o, v) => { o.v = v; };
  let junk;
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < keep.length; i++) set(keep[i], i % 3 ? { r: round, i } : 'r' + round + ':' + i);
    for (let i = 0; i < 20000; i++) junk = { a: i, b: [ i ] };
    for (let i = 0; i < keep.length; i++) {
      const v = keep[i].v;
      check(i % 3 ? v.r + ':' + v.i : v, i % 3 ? round + ':' + i : 'r' + round + ':' + i, 'kept alive');
    }
  }
  check(junk.a, 19999, 'junk');
}
