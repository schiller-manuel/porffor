// delete: an object may go back to the layout it had before its last key, others with that layout stay as they are
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const throws = (f, type) => { try { f(); } catch (e) { return e instanceof type; } return false; };
const keys = o => Object.keys(o).join();
const strictly = (o, k) => { 'use strict'; return delete o[k]; };

{
  // the last key, then the one before, and again from the start
  const make = () => ({ a: 1, b: 2, c: 3 });
  const other = make(), readA = o => o.a, readB = o => o.b, readC = o => o.c;
  for (let i = 0; i < 5; i++) {
    const o = make();
    check(readA(o) + readB(o) + readC(o), 6, 'all');
    check(delete o.c, true, 'delete');
    check(keys(o), 'a,b', 'keys');
    check(readC(o), undefined, 'deleted');
    check('c' in o, false, 'deleted');
    check(readA(o) + readB(o), 3, 'kept');
    o.c = 4;
    check(readC(o), 4, 'again');
    check(delete o.c && delete o.b && delete o.a, true, 'delete');
    check(keys(o), '', 'keys');
    check(readA(o), undefined, 'deleted');
    o.b = 5;
    o.a = 6;
    check(keys(o), 'b,a', 'keys');
    check(readA(o) * 10 + readB(o), 65, 'again');
    check(readC(o), undefined, 'again');
    check(readA(other) + readB(other) + readC(other), 6, 'other');
    check(keys(other), 'a,b,c', 'other');
  }
}

{
  // objects that got more keys than they had room for
  const make = n => { const o = {}; for (let i = 0; i < n; i++) o['k' + i] = i; return o; };
  const first = o => o.k0, last = (o, n) => o['k' + n], add = (o, v) => { o.added = v; }, added = o => o.added;
  for (let round = 0; round < 3; round++) for (const n of [ 1, 3, 5, 9, 17, 40 ]) {
    const o = make(n), other = make(n);
    check(first(o), 0, 'first');
    add(o, 'x');
    check(added(o), 'x', 'added');
    check(delete o.added, true, 'delete');
    check(added(o), undefined, 'deleted');
    check(last(o, n - 1), n - 1, 'last');
    check(delete o['k' + (n - 1)], true, 'delete');
    check(last(o, n - 1), undefined, 'deleted');
    check(Object.keys(o).length, n - 1, 'keys');
    check(first(o), n === 1 ? undefined : 0, 'first');
    o['k' + (n - 1)] = 'again';
    add(o, 'y');
    check(last(o, n - 1) + added(o), 'againy', 'again');
    for (const k in o) if (k !== 'k0') delete o[k];
    o.k0 = 'k';
    o.k1 = 'l';
    check(first(o) + o.k1, 'kl', 'nearly empty');
    check(keys(o), 'k0,k1', 'nearly empty');
    check(keys(other), keys(make(n)), 'other');
    check(first(other) + last(other, n - 1), n - 1, 'other');
  }
}

{
  // another key than the last one
  const o = { a: 1, b: 2, c: 3 }, same = { a: 4, b: 5, c: 6 };
  check(delete o.b, true, 'delete');
  check(keys(o), 'a,c', 'keys');
  check(o.a + o.c, 4, 'kept');
  check(o.b, undefined, 'deleted');
  check(delete o.c, true, 'delete');
  check(keys(o), 'a', 'keys');
  o.d = 7;
  o.b = 8;
  check(JSON.stringify(o), '{"a":1,"d":7,"b":8}', 'again');
  check(JSON.stringify(same), '{"a":4,"b":5,"c":6}', 'same layout');
}

{
  // keys that aren't there or can't go
  const o = { a: 1 };
  Object.defineProperty(o, 'fixed', { value: 2, enumerable: true });
  for (let i = 0; i < 2; i++) {
    check(delete o.missing, true, 'missing');
    check(delete o.toString, true, 'inherited');
    check(strictly(o, 'missing'), true, 'missing');
    check(delete o.fixed, false, 'not configurable');
    check(throws(() => strictly(o, 'fixed'), TypeError), true, 'not configurable');
    check(o.fixed, 2, 'not configurable');
  }
  check(keys(o), 'a,fixed', 'keys');
  check(typeof o.toString, 'function', 'inherited');
  const frozen = Object.freeze({ x: 1 });
  check(delete frozen.x, false, 'frozen');
  check(delete frozen.y, true, 'frozen');
  check(throws(() => strictly(frozen, 'x'), TypeError), true, 'frozen');
  check(throws(() => delete null.x, TypeError), true, 'null');
  check(throws(() => delete undefined.x, TypeError), true, 'undefined');
  check(delete 'text'.length, false, 'string');
  // whose bits could look like null
  for (const v of [ 5, 0, 0.5, NaN, true, false, 0n, '', 'x' ]) {
    check(delete v.x, true, 'no object');
    check(strictly(v, 'x'), true, 'no object');
  }
}

{
  // the last key of an object that takes no more
  const o = Object.preventExtensions({ a: 1, b: 2 });
  check(delete o.b, true, 'delete');
  o.b = 3;
  check(o.b, undefined, 'takes no more');
  check(throws(() => { 'use strict'; o.b = 3; }, TypeError), true, 'takes no more');
  o.a = 4;
  check(o.a, 4, 'still writable');
}

{
  // accessors, and what they hid
  const base = { v: 'base' }, o = Object.create(base, { v: { get: () => 'own', configurable: true, enumerable: true } });
  const read = x => x.v;
  for (let i = 0; i < 2; i++) check(read(o), 'own', 'getter');
  check(delete o.v, true, 'delete');
  for (let i = 0; i < 2; i++) check(read(o), 'base', 'hidden before');
  check(delete base.v, true, 'delete');
  for (let i = 0; i < 2; i++) check(read(o), undefined, 'nothing left');
  o.v = 1;
  check(read(o), 1, 'again');
}

{
  // keys of prototypes that calls and reads already know
  class A { m() { return 'A'; } n() { return 'n'; } }
  class B extends A { m() { return 'B'; } }
  const b = new B(), call = x => x.m(), find = x => 'm' in x;
  for (let i = 0; i < 3; i++) check(call(b), 'B', 'method');
  delete B.prototype.m;
  for (let i = 0; i < 3; i++) check(call(b), 'A', 'method');
  B.prototype.m = () => 'new';
  for (let i = 0; i < 3; i++) check(call(b), 'new', 'method');
  delete B.prototype.m;
  delete A.prototype.m;
  check(find(b), false, 'method');
  check(throws(() => call(b), TypeError), true, 'method');
  check(b.n(), 'n', 'method');
}

{
  // instances with and without a field, created before and after
  class P { constructor(i) { this.x = i; this.y = i * 2; } }
  const list = [];
  for (let i = 0; i < 100; i++) {
    const p = new P(i);
    if (i % 3 === 0) delete p.y;
    if (i % 5 === 0) delete p.x;
    if (i % 15 === 0) p.z = i;
    list.push(p);
  }
  list.forEach((p, i) => {
    check(p.x, i % 5 === 0 ? undefined : i, 'x');
    check(p.y, i % 3 === 0 ? undefined : i * 2, 'y');
    check(p.z, i % 15 === 0 ? i : undefined, 'z');
    check(p instanceof P, true, 'instance');
    check(keys(p), i % 15 === 0 ? 'z' : i % 5 === 0 ? 'y' : i % 3 === 0 ? 'x' : 'x,y', 'keys');
  });
}

{
  // functions, classes, arrays and others that keep their properties elsewhere
  const f = function (a) {};
  f.x = 1;
  f.y = 2;
  check(delete f.y && delete f.x, true, 'function');
  check(f.x === undefined && f.y === undefined && f.length === 1, true, 'function');
  check(delete f.length && delete f.name, true, 'function');
  check(f.length, 0, 'function');
  check(f.name, '', 'function');
  check(delete f.prototype, false, 'function');
  class C { static s = 1; static t = 2; }
  check(delete C.s, true, 'class');
  check(C.s, undefined, 'class');
  check(C.t, 2, 'class');
  C.s = 3;
  check(C.s, 3, 'class');
  const a = [ 1, 2, 3 ];
  a.extra = 4;
  check(delete a[1] && delete a.extra && delete a[7], true, 'array');
  check(delete a.length, false, 'array');
  check(JSON.stringify(a) + (1 in a) + keys(a), '[1,null,3]false0,2', 'array');
  const m = new Map();
  m.extra = 1;
  check(delete m.extra, true, 'map');
  check(m.extra, undefined, 'map');
  const bytes = new Uint8Array(2);
  check(delete bytes[0], false, 'typed array');
  check(delete bytes[5], true, 'typed array');
  check(throws(() => strictly(bytes, 0), TypeError), true, 'typed array');
}

{
  // what a deleted key held is no longer kept alive, what others hold is
  const live = [];
  for (let i = 0; i < 2000; i++) live.push({ n: { i }, big: { i } });
  for (const o of live) delete o.big;
  let junk = 0;
  for (let i = 0; i < 300000; i++) junk += ({ i }).i & 1;
  live.forEach((o, i) => {
    if (o.n.i !== i || 'big' in o) check(i, 'the right value', 'kept alive');
    o.big = { i: -i };
  });
  for (let i = 0; i < 300000; i++) junk += ({ i }).i & 1;
  live.forEach((o, i) => { if (o.n.i !== i || o.big.i !== -i) check(i, 'the right value', 'kept alive'); });
  check(junk, 300000, 'junk');
}

{
  // a queue of keys in one object
  const o = {};
  let at = 0;
  for (let i = 0; i < 5000; i++) {
    o['job' + i] = i;
    if (i % 3 === 2) {
      check(o['job' + at], at, 'queue');
      check(delete o['job' + at], true, 'queue');
      check('job' + at in o, false, 'queue');
      at++;
    }
  }
  check(Object.keys(o).length, 5000 - at, 'queue');
  check(Object.keys(o)[0], 'job' + at, 'queue');
}
