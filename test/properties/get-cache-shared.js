// one cache for all reads of a key in a function: own data, prototypes, absent keys and calls must not mix
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

// many shapes, the key is on the object, its prototype or nowhere
{
  function Base() {}
  Base.prototype.v = 'base';
  const get = o => o.v;
  const all = [];
  for (let i = 0; i < 400; i++) {
    const kind = i % 4;
    const o = kind === 1 ? new Base() : {};
    o['k' + i] = i;
    if (kind === 2) o.w = 1;
    if (kind === 0 || kind === 2) o.v = i;
    all.push([ o, kind === 1 ? 'base' : kind === 3 ? undefined : i ]);
  }
  let seed = 1;
  for (let i = 0; i < 40000; i++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const [ o, want ] = all[Math.floor(seed / 65536) % all.length];
    check(get(o), want, 'many shapes');
  }
}

// a key that is read, called and written in one function
{
  function P(own) { if (own) this.f = function () { return 'own' + this.n; }; this.n = 0; }
  P.prototype.f = function () { return 'proto' + this.n; };
  const use = o => {
    const f = o.f;
    o.n += 1;
    const n = o.n;
    if (o.f !== f) return 'changed';
    return o.f() + f.call(o) + o.f.call(o) + o.f.apply(o, []) + o.f.bind(o)() + n + o.f?.();
  };
  const a = new P(false), b = new P(true);
  for (let i = 1; i < 30; i++) {
    check(use(a), `proto${i}`.repeat(5) + i + `proto${i}`, 'on the prototype');
    check(use(b), `own${i}`.repeat(5) + i + `own${i}`, 'own');
  }
  P.prototype.f = () => 'new';
  check(use(a), 'newnewnewnewnew30new', 'method replaced');
  check(use(b), 'own30'.repeat(5) + '30own30', 'own method stays');
}

// keys that only differ in the parentheses of a call
{
  const use = o => {
    o['()m'] += 1;
    return o.m(o['()m']) + o['m()'];
  };
  const o = { '()m': 0, m: n => 'called' + n, 'm()': '!' };
  for (let i = 1; i < 30; i++) check(use(o), 'called' + i + '!', 'parentheses in a key');
}

// reads deep in branches use the same cache as the others
{
  const deep = (o, a) => {
    if (a > 0) { if (a > 1) { if (a > 2) { if (a > 3) { if (a > 4) return o.v + ':' + o.m(); } } } }
    return o.v + '.' + o.m();
  };
  class A { constructor() { this.v = 1; } m() { return 'A'; } }
  class B { m() { return 'B'; } }
  B.prototype.v = 2;
  class C { get v() { return 3; } get m() { return () => 'C'; } }
  for (let i = 0; i < 40; i++) {
    const a = i % 7;
    check(deep(new A(), a), a > 4 ? '1:A' : '1.A', 'own');
    check(deep(new B(), a), a > 4 ? '2:B' : '2.B', 'inherited');
    check(deep(new C(), a), a > 4 ? '3:C' : '3.C', 'getters');
  }
  for (const v of [ null, undefined ]) for (const a of [ 0, 5 ]) {
    let threw = false;
    try { deep(v, a); } catch (e) { threw = e instanceof TypeError; }
    check(threw, true, 'throws');
  }
}

// own read-only data and getters, on shapes with the key as normal data before
{
  const get = o => o.x;
  const plain = { x: 'data' };
  const fixed = Object.defineProperty({}, 'x', { value: 'fixed', enumerable: true });
  const getter = { get x() { return 'got'; } };
  for (let i = 0; i < 20; i++) {
    check(get(plain), 'data', 'data');
    check(get(fixed), 'fixed', 'read-only');
    check(get(getter), 'got', 'getter');
    fixed.x = 'written';
  }
}

// functions at the same sites as objects, while Function.prototype and Object.prototype change
{
  const get = o => o.tag;
  function F() {}
  function G() {}
  G.tag = 'G';
  const o = { tag: 'o' }, plain = {};
  for (let i = 0; i < 100; i++) {
    const fn = i % 3 ? i : undefined, ob = i % 2 ? 'ob' + i : undefined;
    if (fn !== undefined) Function.prototype.tag = fn; else delete Function.prototype.tag;
    if (ob !== undefined) Object.prototype.tag = ob; else delete Object.prototype.tag;
    for (let n = 0; n < 3; n++) {
      check(get(F), fn ?? ob, 'function');
      check(get(G), 'G', 'function with its own');
      check(get(plain), ob, 'object');
      check(get(o), 'o', 'object with its own');
    }
  }
}
