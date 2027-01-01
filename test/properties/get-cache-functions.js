// cached reads of functions' own properties, and the read of o.x += y and o.x++
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const warm = read => {
  let v;
  for (let i = 0; i < 20; i++) v = read();
  return v;
};

// data on a function replaced, deleted, turned into an accessor
{
  function F() {}
  const get = () => F.extra;
  check(warm(get), undefined, 'absent');
  F.extra = 1;
  check(warm(get), 1, 'added');
  F.extra = 'two';
  check(warm(get), 'two', 'replaced');
  Object.defineProperty(F, 'extra', { configurable: true, get() { return this === F ? 'getter' : 'wrong this'; } });
  check(warm(get), 'getter', 'accessor');
  delete F.extra;
  check(warm(get), undefined, 'deleted');
  Function.prototype.extra = 'inherited';
  check(warm(get), 'inherited', 'on Function.prototype');
  F.extra = 'own';
  check(warm(get), 'own', 'own again');
  delete F.extra;
  delete Function.prototype.extra;
  check(warm(get), undefined, 'gone');
}

// Object.prototype is behind Function.prototype
{
  function F() {}
  const get = () => F.deep;
  warm(get);
  Object.prototype.deep = 1;
  check(warm(get), 1, 'on Object.prototype');
  Function.prototype.deep = 2;
  check(warm(get), 2, 'on Function.prototype first');
  delete Function.prototype.deep;
  check(warm(get), 1, 'on Object.prototype again');
  delete Object.prototype.deep;
  check(warm(get), undefined, 'on neither');
}

// functions and objects with the same own keys have different prototypes
{
  function F() {}
  function G() {}
  const o = Object.create({ odd: 'object' });
  G.odd = 'function';
  const get = x => x.odd;
  for (let i = 0; i < 20; i++) {
    check(get(F), undefined, 'function');
    check(get(o), 'object', 'object');
    check(get(G), 'function', 'function with it');
  }
}

// a function's prototype replaced
{
  function F() {}
  const get = () => F.via;
  warm(get);
  Object.setPrototypeOf(F, { via: 'object' });
  check(warm(get), 'object', 'object as prototype');
  Object.setPrototypeOf(F, function () {});
  check(warm(get), undefined, 'function as prototype');
  Object.setPrototypeOf(F, null);
  check(warm(get), undefined, 'no prototype');
}

// name, length and prototype
{
  function F(a, b) {}
  const name = () => F.name, length = () => F.length, proto = () => F.prototype;
  check(warm(name), 'F', 'name');
  check(warm(length), 2, 'length');
  check(warm(proto), Object.getPrototypeOf(new F()), 'prototype');
  Object.defineProperty(F, 'name', { value: 'renamed' });
  check(warm(name), 'renamed', 'renamed');
  F.name = 'ignored';
  check(warm(name), 'renamed', 'name is not writable');
  F.prototype = { constructor: 5 };
  check(warm(proto).constructor, 5, 'new prototype');
  check(new F().constructor, 5, 'new prototype in new');
}

// statics of classes, inherited and through this
{
  class A { static n = 1; static get twice() { return this.n * 2; } static who() { return this.n; } }
  class B extends A {}
  const n = () => B.n, twice = () => B.twice, who = () => B.who();
  check(warm(n), 1, 'inherited static');
  check(warm(twice), 2, 'inherited static getter');
  check(warm(who), 1, 'inherited static method');
  A.n = 5;
  check(warm(n), 5, 'static replaced');
  B.n = 7;
  check(warm(n), 7, 'own static');
  check(warm(twice), 14, 'getter with own static');
  check(warm(who), 7, 'method with own static');
  check(A.twice, 10, 'other class');
  delete B.n;
  check(warm(n), 5, 'own static deleted');
}

// count and add on functions
{
  function F() {}
  F.count = 0;
  for (let i = 0; i < 100; i++) { F.count++; F.count += 2; --F.count; F.count *= 1; }
  check(F.count, 200, 'count on a function');
  for (let i = 0; i < 3; i++) F.none += 1;
  check(F.none !== F.none, true, 'NaN');
  F.text = '';
  for (let i = 0; i < 3; i++) F.text += i;
  check(F.text, '012', 'text on a function');
}

// count and add on objects
{
  const add = (o, by) => { o.v += by; return o.v; };
  const inc = o => o.v++;
  const o = { v: 1 };
  for (let i = 0; i < 20; i++) add(o, 2);
  check(o.v, 41, 'number');
  o.v = 'a';
  check(add(o, 1), 'a1', 'text');
  o.v = 1n;
  check(add(o, 2n), 3n, 'bigint');
  o.v = '5';
  check(inc(o), 5, 'increment converts');
  check(o.v, 6, 'incremented');

  // on the prototype: read there, written to the object
  const proto = { v: 10 };
  for (let i = 0; i < 20; i++) {
    const c = Object.create(proto);
    check(inc(c), 10, 'inherited');
    check(c.v, 11, 'own after');
    check(add(c, 1), 12, 'own read');
  }
  check(proto.v, 10, 'prototype untouched');

  // accessors run once each
  let gets = 0, sets = 0, held = 1;
  const a = { get v() { gets++; return held; }, set v(x) { sets++; held = x; } };
  for (let i = 0; i < 20; i++) inc(a);
  check(gets + ' ' + sets + ' ' + held, '20 20 21', 'accessors');

  // dictionaries
  const d = { v: 1, w: 1 };
  delete d.w;
  for (let i = 0; i < 20; i++) add(d, 1);
  check(d.v, 21, 'dictionary');

  const f = Object.freeze({ v: 1 });
  let threw = 0;
  for (let i = 0; i < 20; i++) try { (function () { 'use strict'; f.v += 1; })(); } catch { threw++; }
  check(f.v + ' ' + threw, '1 20', 'frozen');

  // primitives and null
  const s = () => { let x = 'str'; x.v += 1; return x.v; };
  check(warm(s), undefined, 'string');
  for (const bad of [ null, undefined ]) {
    let error;
    try { add(bad, 1); } catch (e) { error = e; }
    check(error instanceof TypeError, true, 'add on ' + bad);
    error = undefined;
    try { inc(bad); } catch (e) { error = e; }
    check(error instanceof TypeError, true, 'increment on ' + bad);
  }

  // the read comes before the right side, which can change the object
  const r = { v: 1 };
  const change = () => { r.v = 100; return 1; };
  for (let i = 0; i < 20; i++) { r.v = 1; r.v += change(); check(r.v, 2, 'read first'); }
}

// arrays, and functions held in variables of unknown type
{
  const arr = [ 1, 2 ];
  arr.sum = 0;
  for (let i = 0; i < 20; i++) arr.sum += arr[i & 1];
  check(arr.sum, 30, 'array');
  const things = [ () => 1, function () {}, class {} ];
  for (let i = 0; i < 30; i++) things[i % 3].hits = (things[i % 3].hits ?? 0) + 1;
  check(things.map(x => x.hits).join(), '10,10,10', 'functions');
}

// prototype, read where functions and all else come along
{
  const get = x => x.prototype;
  // with the keys of a function, so in the same layout
  const like = f => {
    const o = {};
    for (const k of [ 'length', 'name', 'prototype' ]) {
      const d = Object.getOwnPropertyDescriptor(f, k);
      if (d) Object.defineProperty(o, k, k === 'prototype' ? { ...d, value: 'like' } : d);
    }
    return o;
  };
  function F() {}
  function G() {}
  function Fresh() {}
  class C { static s = 1; }
  class D extends C {}
  const p = { p: 1 }, arrow = () => 0;
  G.prototype = p;
  const inherits = Object.create({ prototype: 'inherited' });
  const nearer = Object.create(like(F), { prototype: { value: 'nearer', writable: true } });
  const getter = { get prototype() { return this === getter ? 'getter' : 'wrong this'; } };
  const all = [
    [ F, Object.getPrototypeOf(new F()), 'function' ], [ G, p, 'function with another' ],
    [ C, Object.getPrototypeOf(new C()), 'class' ], [ D, Object.getPrototypeOf(new D()), 'derived class' ],
    [ arrow, undefined, 'arrow function' ], [ F.bind(null), undefined, 'bound function' ],
    [ like(F), 'like', 'object like a function' ], [ like(arrow), undefined, 'object like an arrow function' ],
    [ { prototype: 'own', a: 1 }, 'own', 'object' ], [ {}, undefined, 'object without' ], [ inherits, 'inherited', 'inherited' ],
    [ nearer, 'nearer', 'own before inherited' ], [ getter, 'getter', 'getter' ],
    [ [], undefined, 'array' ], [ 'text', undefined, 'string' ], [ 5, undefined, 'number' ], [ Symbol(), undefined, 'symbol' ]
  ];
  const pairs = () => {
    for (const [ a, wantA, whatA ] of all) for (const [ b, wantB, whatB ] of all) {
      check(get(a), wantA, 'prototype of ' + whatA);
      check(get(b), wantB, 'prototype of ' + whatB + ' after ' + whatA);
    }
  };
  pairs();
  check(get(Fresh).constructor, Fresh, 'first read of a function');
  check(get(Fresh), Object.getPrototypeOf(new Fresh()), 'prototype in new');
  for (const none of [ null, undefined ]) {
    let threw = false;
    try { get(none); } catch (e) { threw = e instanceof TypeError; }
    check(threw, true, 'prototype of ' + none);
  }

  G.prototype = all[1][1] = { p: 2 };
  pairs();

  // functions and objects without one inherit it from different places
  Function.prototype.prototype = 'of functions';
  Object.prototype.prototype = 'of all';
  for (const a of all) if (a[1] === undefined) a[1] = typeof a[0] === 'function' ? 'of functions' : 'of all';
  pairs();
  delete Function.prototype.prototype;
  for (const a of all) if (a[1] === 'of functions') a[1] = 'of all';
  pairs();
  delete Object.prototype.prototype;
  for (const a of all) if (a[1] === 'of all') a[1] = undefined;
  pairs();

  // constructors that come as values
  const make = X => new X();
  for (let i = 0; i < 20; i++) {
    check(make(F) instanceof F, true, 'new of a function');
    check(make(C) instanceof C, true, 'new of a class');
    check(make(D) instanceof C, true, 'new of a derived class');
    check(make(G).p, 2, 'new of a function with another prototype');
  }
  G.prototype = 5;
  check(Object.getPrototypeOf(make(G)), Object.prototype, 'new without an object as prototype');
}
