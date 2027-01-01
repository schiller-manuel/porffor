// reads through a site's cache have to see every change to the object and its prototypes
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
// enough reads through one site to fill its cache, returns the last
const warm = (read, o) => {
  let v;
  for (let i = 0; i < 20; i++) v = read(o);
  return v;
};

// inherited method replaced, added in between, deleted
{
  class A { m() { return 'A.m'; } }
  class B extends A {}
  class C extends B {}
  const get = o => o.m;
  const call = o => o.m();
  const c = new C();
  check(warm(call, c), 'A.m', 'deep method');
  A.prototype.m = function () { return 'A.m2'; };
  check(call(c), 'A.m2', 'holder replaced');
  B.prototype.m = function () { return 'B.m'; };
  check(call(c), 'B.m', 'shadowed in between');
  warm(call, c);
  C.prototype.m = function () { return 'C.m'; };
  check(call(c), 'C.m', 'shadowed at first');
  warm(call, c);
  delete C.prototype.m;
  check(call(c), 'B.m', 'deleted at first');
  warm(call, c);
  delete B.prototype.m;
  check(call(c), 'A.m2', 'deleted in between');
  warm(call, c);
  delete A.prototype.m;
  check(get(c), undefined, 'deleted at holder');
  warm(get, c);
  Object.prototype.m = 5;
  check(get(c), 5, 'absent, then on Object.prototype');
  warm(get, c);
  delete Object.prototype.m;
  check(get(c), undefined, 'absent again');
}

// data replaced by an accessor and back
{
  function P() {}
  P.prototype.v = 1;
  const get = o => o.v;
  const p = new P();
  check(warm(get, p), 1, 'proto data');
  let n = 0;
  Object.defineProperty(P.prototype, 'v', { get() { return ++n + (this === p ? 100 : 0); }, configurable: true });
  check(get(p), 101, 'now a getter');
  check(warm(get, p), 121, 'getter runs each time');
  check(get(new P()), 22, 'getter this');
  Object.defineProperty(P.prototype, 'v', { get() { return 'second'; }, configurable: true });
  check(get(p), 'second', 'getter replaced');
  warm(get, p);
  Object.defineProperty(P.prototype, 'v', { get: undefined, configurable: true });
  check(get(p), undefined, 'no getter');
  warm(get, p);
  Object.defineProperty(P.prototype, 'v', { value: 'data', writable: true, configurable: true });
  check(get(p), 'data', 'data again');
}

// own getters, on a shape and shared by objects of it
{
  const make = x => ({ x, get twice() { return this.x * 2; } });
  const get = o => o.twice;
  const a = make(4), b = make(5);
  check(warm(get, a), 8, 'own getter');
  check(get(b), 10, 'own getter, other object');
  Object.defineProperty(b, 'twice', { value: 'own data' });
  check(get(b), 'own data', 'own getter to data');
  check(get(a), 8, 'first keeps its getter');
}

// setPrototypeOf on the receiver, the first prototype and later ones
{
  const base1 = { v: 'one' }, base2 = { v: 'two' };
  const mid = Object.create(base1);
  mid.constructor = 1;
  const make = () => { const o = Object.create(mid); o.z = 1; return o; };
  const get = o => o.v;
  make(); make();
  const o = make();
  check(warm(get, o), 'one', 'via mid');
  Object.setPrototypeOf(mid, base2);
  check(get(o), 'two', 'mid moved');
  warm(get, o);
  Object.setPrototypeOf(o, base1);
  check(get(o), 'one', 'receiver moved');
  check(get(make()), 'two', 'others stay');
  Object.setPrototypeOf(mid, null);
  check(get(make()), undefined, 'chain cut');
  mid.v = 'mid';
  check(get(make()), 'mid', 'added to mid');
}

// dictionary receivers and holders
{
  function D() { this.a = 1; this.b = 2; }
  D.prototype.m = 'm';
  const get = o => o.m;
  const d = new D(), e = new D();
  warm(get, d);
  delete d.a;
  check(warm(get, d), 'm', 'dictionary receiver');
  d.m = 'own';
  check(warm(get, d), 'own', 'dictionary own');
  delete D.prototype.constructor;
  check(warm(get, e), 'm', 'dictionary holder');
  D.prototype.m = 'changed';
  check(get(e), 'changed', 'dictionary holder written');
  warm(get, e);
  for (let i = 0; i < 40; i++) D.prototype['k' + i] = i;
  check(get(e), 'changed', 'dictionary holder grown');
  D.prototype.m = 'again';
  check(get(e), 'again', 'dictionary holder grown and written');
  warm(get, e);
  for (let i = 0; i < 40; i++) delete D.prototype['k' + i];
  for (let i = 0; i < 40; i++) D.prototype['j' + i] = i;
  D.prototype.m = 'compacted';
  check(get(e), 'compacted', 'dictionary holder compacted');
}

// own keys of dictionaries, at sites and of functions
{
  const get = o => o.v;
  const make = v => {
    const o = { a: 1, b: 2, v, w: 'w' };
    delete o.a;
    return o;
  };
  const d = make('v'), e = make('e');
  check(warm(get, d), 'v', 'dictionary');
  check(get(e), 'e', 'another dictionary');
  d.v = 'written';
  check(get(d), 'written', 'dictionary written');
  check(get(e), 'e', 'the other dictionary');
  delete d.v;
  check(get(d), undefined, 'dictionary key deleted');
  Object.setPrototypeOf(d, { v: 'inherited' });
  check(get(d), 'inherited', 'dictionary key deleted, then inherited');
  d.x = 1;
  d.v = 'back';
  check(warm(get, d), 'back', 'dictionary key added again');
  let got = 0;
  Object.defineProperty(d, 'v', { configurable: true, get() { return ++got; } });
  for (let i = 1; i < 6; i++) check(get(d), i, 'dictionary accessor');
  Object.defineProperty(d, 'v', { value: 'data' });
  check(warm(get, d), 'data', 'dictionary data again');

  let long = '';
  e.v = '';
  for (let i = 0; i < 300; i++) {
    e.v += 'ab' + i;
    long += 'ab' + i;
    if (i % 7 === 0) check(get(e), long, 'dictionary string that grows');
  }
  for (let i = 0; i < 40; i++) e['k' + i] = i;
  check(get(e), long, 'dictionary grown');
  for (let i = 0; i < 40; i++) delete e['k' + i];
  delete e.b;
  e.b = 3;
  check(warm(get, e), long, 'dictionary compacted');

  const frozen = Object.freeze({ u: 1, v: 'frozen' });
  check(warm(get, frozen), 'frozen', 'frozen');
  class K { static u = 1; static v = 'static'; }
  check(warm(get, K), 'static', 'class');
  K.v = 'new';
  check(get(K), 'new', 'class written');
  delete K.v;
  check(get(K), undefined, 'class key deleted');
  class L extends K {}
  K.v = 'parent';
  check(warm(get, L), 'parent', 'class inherits');
  L.v = 'own';
  check(warm(get, L), 'own', 'class own');
}

// a prototype with more than 64 methods and one that outgrows its values
{
  function Big() {}
  for (let i = 0; i < 100; i++) Big.prototype['f' + i] = i;
  const get = o => o.f77;
  const b = new Big();
  check(warm(get, b), 77, 'big prototype');
  Big.prototype.f77 = 'x';
  check(get(b), 'x', 'big prototype written');

  function Grow() {}
  Grow.prototype.v = 'v';
  const getv = o => o.v;
  const g = new Grow();
  check(warm(getv, g), 'v', 'before growing');
  for (let i = 0; i < 30; i++) {
    Grow.prototype['g' + i] = i;
    check(getv(g), 'v' + (i ? i - 1 : ''), 'while growing');
    Grow.prototype.v = 'v' + i;
    check(getv(g), 'v' + i, 'grown and written');
  }
}

// strings built up in a prototype's property
{
  function S() {}
  S.prototype.s = 'a';
  const get = o => o.s;
  const s = new S();
  warm(get, s);
  for (let i = 0; i < 50; i++) {
    S.prototype.s += 'bcdefghijklmnopqrstuvwxyz';
    check(get(s).length, 1 + (i + 1) * 25, 'appended');
  }
  function R() {}
  R.prototype.s = '';
  for (let i = 0; i < 50; i++) R.prototype.s += 'some longer text to make a rope';
  const r = new R();
  check(warm(get, r).length, 50 * 31, 'rope before caching');
  R.prototype.s += '!';
  check(get(r).length, 50 * 31 + 1, 'rope appended');
  check(get(r).endsWith('rope!'), true, 'rope content');
}

// missing keys
{
  function M(i) { this['p' + i] = i; }
  const get = o => o.missing;
  const list = [];
  for (let i = 0; i < 12; i++) list.push(new M(i));
  const all = () => { let s = ''; for (const o of list) s += String(get(o)) + ','; return s; };
  for (let i = 0; i < 5; i++) all();
  check(all(), 'undefined,'.repeat(12), 'missing');
  M.prototype.missing = 1;
  check(all(), '1,'.repeat(12), 'found later');
  for (let i = 0; i < 5; i++) all();
  list[3].missing = 2;
  check(all(), '1,1,1,2,1,1,1,1,1,1,1,1,', 'own later');
  delete M.prototype.missing;
  check(all(), 'undefined,undefined,undefined,2,' + 'undefined,'.repeat(8), 'missing again');
}

// more classes than a site has entries, own and inherited, twice around
{
  const list = [];
  for (let i = 0; i < 40; i++) {
    const K = class { constructor() { this['q' + i] = i; this.own = i; } name() { return i; } get got() { return i * 2; } };
    list.push(new K());
  }
  const sum = () => { let s = 0; for (const o of list) s += o.name() + o.own + o.got; return s; };
  for (let i = 0; i < 5; i++) check(sum(), 780 * 4, 'megamorphic');
  Object.getPrototypeOf(list[7]).name = () => 1000;
  check(sum(), 780 * 4 - 7 + 1000, 'megamorphic, one changed');
  for (let i = 0; i < 5; i++) check(sum(), 780 * 4 - 7 + 1000, 'megamorphic, warm again');
}

// functions and objects at one site
{
  function F() {}
  F.stat = 'F';
  function G() {}
  const get = o => o.stat;
  const hidden = o => o.extra;
  const o = { stat: 'o' }, plain = {};
  for (let i = 0; i < 20; i++) {
    check(get(F), 'F', 'static');
    check(get(o), 'o', 'object');
    check(get(G), undefined, 'no static');
    check(get(plain), undefined, 'plain');
  }
  Function.prototype.extra = 'fn';
  for (let i = 0; i < 20; i++) {
    check(hidden(G), 'fn', 'from Function.prototype');
    check(hidden(plain), undefined, 'not from there');
  }
  Object.prototype.extra = 'ob';
  check(hidden(G), 'fn', 'Function.prototype first');
  check(hidden(plain), 'ob', 'from Object.prototype');
  delete Function.prototype.extra;
  check(hidden(G), 'ob', 'function to Object.prototype');
  delete Object.prototype.extra;
  check(hidden(G), undefined, 'nowhere');
  const bare = {};
  bare.length = 'own length';
  bare.name = 'own name';
  const len = x => x.length;
  for (let i = 0; i < 20; i++) {
    check(len(F), 0, 'length of a function');
    check(len(bare), 'own length', 'length of an object');
  }
}

// static inheritance
{
  class A { static s() { return 'As' + (this.t ?? ''); } }
  class B extends A {}
  B.t = 'B';
  const call = o => o.s();
  check(warm(call, B), 'AsB', 'inherited static');
  A.s = () => 'new';
  check(call(B), 'new', 'inherited static replaced');
}

// temporary classes: their prototypes' memory is reused
{
  let bad = 0;
  const call = o => o.who();
  const miss = o => o.nothing;
  for (let i = 0; i < 3000; i++) {
    function T() { this.a = i; }
    T.prototype.who = function () { return i; };
    if (i % 3 === 0) T.prototype.nothing = i;
    const t = new T();
    for (let n = 0; n < 3; n++) if (call(t) !== i || miss(t) !== (i % 3 === 0 ? i : undefined)) bad++;
    if (i % 50 === 0) { const junk = []; for (let j = 0; j < 20000; j++) junk.push({ j, k: [ j ] }); }
  }
  check(bad, 0, 'temporary classes');
}

// Object.create without a constructor on the prototype
{
  let bad = 0;
  const get = o => o.v;
  for (let i = 0; i < 5000; i++) {
    const proto = { v: i };
    const a = Object.create(proto), b = Object.create(proto);
    if (get(a) !== i || get(b) !== i) bad++;
    proto.v = -i;
    if (get(b) !== -i) bad++;
    proto.w = 1;
    b.v = 'own';
    if (get(b) !== 'own' || get(a) !== -i) bad++;
  }
  check(bad, 0, 'Object.create');
}

// null, undefined and primitives
{
  const get = o => o.prop;
  warm(get, { prop: 1 });
  for (const v of [ null, undefined ]) {
    let threw = false;
    try { get(v); } catch (e) { threw = e instanceof TypeError; }
    check(threw, true, 'throws');
  }
  Number.prototype.prop = 'num';
  String.prototype.prop = 'str';
  check(warm(get, 1), 'num', 'number');
  check(warm(get, 'x'), 'str', 'string');
  delete Number.prototype.prop;
  delete String.prototype.prop;
  check(warm(get, [ 1 ]), undefined, 'array');
}

// a getter that changes what its own site cached
{
  function Q() {}
  let n = 0;
  Object.defineProperty(Q.prototype, 'once', { configurable: true, get() {
    n++;
    Object.defineProperty(Q.prototype, 'once', { value: 'computed', configurable: true });
    return 'first';
  } });
  const get = o => o.once;
  const q = new Q();
  check(get(q), 'first', 'lazy');
  check(warm(get, q), 'computed', 'lazy, computed');
  check(n, 1, 'lazy ran once');

  // the common lazy own property
  function L() {}
  Object.defineProperty(L.prototype, 'big', { get() { const v = 'v'; Object.defineProperty(this, 'big', { value: v }); return v; } });
  const getBig = o => o.big;
  for (let i = 0; i < 20; i++) { const l = new L(); check(getBig(l) + getBig(l), 'vv', 'lazy own'); }
}

// proxies and other objects as prototypes
{
  const get = o => o.dyn;
  let n = 0;
  const o = Object.create(new Proxy({}, { get: () => ++n }));
  check(warm(get, o), 20, 'proxy prototype');
  const f = Object.create(function () {});
  f.a = 1;
  check(warm(get, f), undefined, 'function prototype');
  const arr = Object.create([ 1, 2 ]);
  const len = o => o.length;
  check(warm(len, arr), 2, 'array prototype');
}

// objects without a prototype, that get the key or a prototype later
{
  const get = o => o.v;
  const has = o => 'v' in o;
  const make = () => { const o = Object.create(null); o.a = 1; return o; };
  const o = make(), other = make();
  check(warm(get, o), undefined, 'no prototype');
  check(warm(has, o), false, 'no prototype, in');
  Object.prototype.v = 3;
  check(get(o), undefined, 'only on Object.prototype');
  check(has(o), false, 'only on Object.prototype, in');
  check(get({ a: 1 }), 3, 'same keys with a prototype');
  delete Object.prototype.v;
  other.v = 2;
  check(get(other), 2, 'added');
  check(get(o), undefined, 'not added to the others');
  Object.setPrototypeOf(o, { v: 4 });
  check(get(o), 4, 'got a prototype');
  check(has(o), true, 'got a prototype, in');
  Object.setPrototypeOf(o, null);
  check(get(o), undefined, 'lost it again');
  check(has(o), false, 'lost it again, in');
}

// frozen, sealed and non-writable prototypes
{
  function Z() {}
  Z.prototype.v = 1;
  const get = o => o.v;
  const z = new Z();
  warm(get, z);
  Object.freeze(Z.prototype);
  check(warm(get, z), 1, 'frozen');
  Z.prototype.v = 2;
  check(get(z), 1, 'frozen stays');
}

// a prototype whose memory another one with other keys gets
{
  let bad = 0;
  const get = o => o.m;
  for (let i = 0; i < 3000; i++) {
    const proto = i % 2 ? { a: 'a', m: 'm' + i, constructor: 1 } : { m: 'm' + i, a: 'a', constructor: 1 };
    const o = Object.create(proto);
    for (let n = 0; n < 4; n++) if (get(o) !== 'm' + i) bad++;
    const garbage = [];
    for (let n = 0; n < 200; n++) garbage.push({ n, list: [ n ] });
  }
  check(bad, 0, 'reused memory');
}
