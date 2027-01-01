const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };

// null and undefined end the chain, also after the site has cached a shape
{
  const read = o => o?.a;
  const deep = o => o?.a.b.c;
  const inner = o => o.a?.b?.c;
  for (let i = 0; i < 3; i++) {
    check(read({ a: 1 }), 1, 'own');
    check(read(null), undefined, 'null');
    check(read(undefined), undefined, 'undefined');
    check(read({}), undefined, 'absent');
    check(read({ b: 1, a: i }), i, 'own of a second shape');
    check(deep({ a: { b: { c: i } } }), i, 'long chain');
    check(deep(null), undefined, 'long chain of null');
    check(inner({ a: { b: { c: i } } }), i, 'checked chain');
    check(inner({ a: { b: null } }), undefined, 'null inside the chain');
    check(inner({}), undefined, 'absent inside the chain');
  }

  let threw = false;
  try { deep({}); } catch (e) { threw = e instanceof TypeError; }
  check(threw, true, 'only the marked link is checked');

  let runs = 0;
  const key = () => (runs++, 'a');
  check(null?.[key()], undefined, 'null with a computed key');
  check(runs, 0, 'the rest of a chain that ended does not run');
}

// other receivers
{
  const read = o => o?.length;
  const at = o => o?.x;
  const big = o => o?.Infinity;
  const proto = o => o?.__proto__;
  function F() {}
  F.x = 5;
  class A { static x = 6; }
  class B extends A {}
  const tagged = Object.assign([1, 2], { x: 7 });
  for (let i = 0; i < 3; i++) {
    check(read([1, 2, 3]), 3, 'length of an array');
    check(read('four'), 4, 'length of a string');
    check(read({ length: 9 }), 9, 'length of an object');
    check(read(null), undefined, 'length of null');
    check(at(5), undefined, 'number');
    check(at('s'), undefined, 'string');
    check(at(F), 5, 'function');
    check(at(A), 6, 'class');
    check(at(B), 6, 'inherited static');
    check(at(tagged), 7, 'array with a key');
    check(at([1]), undefined, 'array without it');
    check(big(new Float64Array(2)), undefined, 'Infinity of a typed array');
    check(big({ Infinity: 1 }), 1, 'Infinity of an object');
    check(proto({}), Object.prototype, '__proto__');
    check(proto(null), undefined, '__proto__ of null');
  }
}

// inherited data and methods, getters see the receiver
{
  class P {
    #n;
    constructor(n) { this.#n = n; }
    get n() { return this.#n; }
    twice() { return this.n * 2; }
  }
  P.prototype.shared = 'p';
  const n = o => o?.n, twice = o => o?.twice(), maybe = o => o?.twice?.(), shared = o => o?.shared;
  for (let i = 0; i < 3; i++) {
    check(n(new P(i)), i, 'getter');
    check(n(null), undefined, 'getter of null');
    check(twice(new P(i)), i * 2, 'method');
    check(twice(undefined), undefined, 'method of undefined');
    check(maybe({}), undefined, 'absent method');
    check(maybe(new P(i)), i * 2, 'method that may be absent');
    check(shared(new P(i)), 'p', 'inherited data');
  }
  P.prototype.shared = 'q';
  P.prototype.twice = function () { return -this.n; };
  check(shared(new P(1)), 'q', 'changed inherited data');
  check(twice(new P(4)), -4, 'changed method');
  delete P.prototype.shared;
  check(shared(new P(1)), undefined, 'deleted inherited data');
}
