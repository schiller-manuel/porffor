// instanceof through a cached F.prototype
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const warm = (is, o, F) => {
  let v;
  for (let i = 0; i < 20; i++) v = is(o, F);
  return v;
};
const is = (o, F) => o instanceof F;
const throws = (f, what) => {
  let error;
  try { f(); } catch (e) { error = e; }
  if (error?.constructor !== TypeError) throw new Error(what + ': no TypeError');
};

class A {}
class B extends A {}
class C extends B {}
function F() {}

check(warm(is, new C(), A), true, 'deep');
check(warm(is, new A(), C), false, 'other way');
check(warm(is, new F(), F), true, 'function');
check(warm(is, new F(), A), false, 'unrelated');
check(warm(is, {}, Object), true, 'literal and Object');
check(warm(is, new C(), Object), true, 'instance and Object');
check(warm(is, Object.create(null), Object), false, 'no prototype');
check(warm(is, Object.create(null), F), false, 'no prototype and function');
check(warm(is, Object.prototype, Object), false, 'Object.prototype itself');
check(warm(is, F.prototype, F), false, 'own prototype');

// one site, all kinds of left sides
for (let i = 0; i < 5; i++) {
  for (const x of [ 1, 'x', true, null, undefined, 1n, Symbol(), '', 0, NaN ]) check(is(x, F), false, 'primitive');
  for (const x of [ [], () => 1, /x/, new Map(), new Date(0), new String('x'), new Error('x') ]) {
    check(is(x, Object), true, 'is an Object');
    check(is(x, F), false, 'is no F');
  }
  check(is(F, Function), true, 'Function');
  check(is(C, B), false, 'class');
  check(is([], Array), true, 'Array');
}

// prototypes changed on both sides
{
  function G() {}
  const old = new G();
  check(warm(is, old, G), true, 'before');
  G.prototype = {};
  check(warm(is, old, G), false, 'replaced');
  check(warm(is, new G(), G), true, 'new after replaced');
  G.prototype = Object.getPrototypeOf(old);
  check(warm(is, old, G), true, 'restored');
  Object.setPrototypeOf(old, null);
  check(warm(is, old, G), false, 'cut');
  Object.setPrototypeOf(old, new C());
  check(warm(is, old, B), true, 'moved');
  G.prototype = [];
  check(warm(is, Object.create(G.prototype), G), true, 'array as prototype');
  G.prototype = F;
  check(warm(is, Object.create(F), G), true, 'function as prototype');
  check(warm(is, Object.create(F), Function), true, 'through a function');
}

// extra keys on the function, so prototype is elsewhere
{
  function G() {}
  for (let i = 0; i < 100; i++) G['k' + i] = i;
  const g = new G();
  check(warm(is, g, G), true, 'many keys');
  delete G.k50;
  check(warm(is, g, G), true, 'dictionary');
  const other = {};
  G.prototype = other;
  check(warm(is, g, G), false, 'dictionary, replaced');
  check(warm(is, Object.create(other), G), true, 'dictionary, other prototype');

  class K {}
  const k = new K();
  check(warm(is, k, K), true, 'class');
  for (let i = 0; i < 100; i++) K['k' + i] = i;
  check(warm(is, k, K), true, 'class with many keys');
  for (let i = 0; i < 99; i++) delete K['k' + i];
  check(warm(is, k, K), true, 'class with keys deleted');
  check(is(new A(), K), false, 'unrelated class');
}

// right sides that are no use
{
  const arrow = () => 1;
  for (const bad of [ arrow, 1, null, undefined, 'x', {}, [] ]) for (let i = 0; i < 5; i++) throws(() => is(new A(), bad), 'bad right side');
  for (let i = 0; i < 5; i++) check(is(1, arrow), false, 'primitive before prototype');
  function G() {}
  for (const bad of [ 1, null, undefined, 'x' ]) {
    G.prototype = bad;
    for (let i = 0; i < 5; i++) throws(() => is(new A(), G), 'prototype ' + String(bad));
    check(is(1, G), false, 'primitive with bad prototype');
  }
}

// a getter runs once per test
{
  let n = 0;
  const arrow = () => 1;
  Object.defineProperty(arrow, 'prototype', { get() { n++; return A.prototype; } });
  check(warm(is, new B(), arrow), true, 'getter');
  check(n, 20, 'getter count');
}

// the left side is evaluated first and kept
{
  let x = new A();
  const swap = () => { x = 1; return A; };
  for (let i = 0; i < 5; i++) { x = new A(); check(x instanceof swap(), true, 'order'); }
}
