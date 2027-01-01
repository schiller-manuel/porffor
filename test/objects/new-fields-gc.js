// creating an object can start a collection while nothing else refers to the values of its first fields.
// large objects with one small value start most collections themselves
const makers = [ i => ({ i }), i => ({ i, x: 1 }) ];
const make = i => makers[i & 1](i);

class Passed {
  constructor(v, i) {
    this.a = v;
    this.b = i; this.c = i; this.d = i; this.e = i; this.f = i; this.g = i; this.h = i; this.j = i;
    this.k = i; this.l = i; this.m = i; this.n = i; this.o = i; this.p = i; this.q = i; this.r = i;
  }
}
class Made {
  constructor(i) {
    this.a = make(i);
    this.b = i; this.c = i; this.d = i; this.e = i; this.f = i; this.g = i; this.h = i; this.j = i;
    this.k = i; this.l = i; this.m = i; this.n = i; this.o = i; this.p = i; this.q = i; this.r = i;
  }
}
class Sub extends Passed {
  constructor(i) {
    super(make(i), i);
    this.z = 1;
  }
}
function Plain(v, i) {
  this.a = v;
  this.b = i; this.c = i; this.d = i; this.e = i; this.f = i; this.g = i; this.h = i; this.j = i;
  this.k = i; this.l = i; this.m = i; this.n = i; this.o = i; this.p = i; this.q = i; this.r = i;
}

const LIVE = 40000;
const check = (create, what) => {
  const live = [];
  for (let i = 0; i < LIVE * 12; i++) {
    live[i % LIVE] = create(i);
    if (i % LIVE === LIVE - 1) for (const x of live) if (x.a.i !== x.b) throw new Error(`${what}: ${x.a.i} instead of ${x.b}`);
  }
};
check(i => new Passed(make(i), i), 'class');
check(i => new Made(i), 'value made by the constructor');
check(i => new Sub(i), 'subclass');
check(i => new Plain(make(i), i), 'function');

// the function is gone while its last object is created, only that object keeps the prototype alive
const makeFunction = i => {
  const F = function (v) { this.v = v; this.i = i; };
  F.prototype = { of: i, sum() { return this.v + this.i; } };
  return F;
};
const last = F => { new F(1); return new F(2); };
const kept = [];
for (let i = 0; i < 60000; i++) {
  kept[i % 500] = last(makeFunction(i));
  const o = kept[(i * 7) % (i < 500 ? i + 1 : 500)];
  if (o.sum() !== o.i + 2 || Object.getPrototypeOf(o).of !== o.i) throw new Error(`prototype of ${o.i}: ${Object.getPrototypeOf(o).of}`);
}
