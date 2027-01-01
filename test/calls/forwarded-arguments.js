// this.f.apply(this, arguments) calls the method at once
const expect = (got, want) => {
  if (got !== want) throw new Error(`${got} instead of ${want}`);
};
const forward = () => function () { this.setup.apply(this, arguments); };
const make = proto => {
  const f = forward();
  f.prototype = proto;
  return f;
};
const None = make({ setup() { this.got = 'none'; } });
const One = make({ setup(a) { this.got = 'one' + a; } });
const Three = make({ setup(a, b, c) { this.got = [ a, b, c ].join(); } });
const Six = make({ setup(a, b, c, d, e, f) { this.got = [ a, b, c, d, e, f ].join(); } });
const Rest = make({ setup(a, ...rest) { this.got = a + ':' + rest.join() + rest.length; } });
const All = make({ setup() { this.got = arguments.length + ':' + [].join.call(arguments); } });
const Both = make({ setup(a, b) { this.got = [ arguments.length, a, b ].join(); } });
const Eight = make({ setup: a => { last = a; } });
let last;
for (let i = 0; i < 40; i++) {
  expect(new None(1).got, 'none');
  expect(new One(i).got, 'one' + i);
  expect(new One().got, 'oneundefined');
  expect(new Three(1, 2).got, '1,2,');
  expect(new Three(1, 2, i, 4).got, '1,2,' + i);
  expect(new Six(1, 2, 3, 4, i, 6, 7).got, `1,2,3,4,${i},6`);
  expect(new Six(1, 2, 3).got, '1,2,3,,,');
  expect(new Rest(1, 2, 3).got, '1:2,32');
  expect(new Rest(1).got, '1:0');
  expect(new Rest(1, 2, 3, 4, 5, i).got, `1:2,3,4,5,${i}5`);
  expect(new All(1, 2, 3, 4, 5, i).got, `6:1,2,3,4,5,${i}`);
  expect(new All().got, '0:');
  expect(new Both(i, 2, 3).got, `3,${i},2`);
  new Eight(i);
  expect(last, i);
}

// what the call gives, and rest parameters
class Base {
  sum(a, b) { return this.start + a + b; }
  twice(...args) { return this.sum.apply(this, args); }
  again() { return this.sum.apply(this, arguments); }
  count() { return arguments.length === 0 ? 0 : 1 + this.count.apply(this, [].slice.call(arguments, 1)); }
  // arguments change in place
  changed(a, b) { a = 10; return this.sum.apply(this, arguments); }
  used() { const n = arguments.length, x = arguments[0]; return this.sum.apply(this, arguments) + n + x; }
  self(a, b) { const self = this; return self.sum.apply(self, arguments); }
  written(a, b) { let self = this; const other = () => { self = null; }; if (a < 0) other(); return self.sum.apply(self, arguments); }
  either(a, b) { return a > 1 ? this.sum.apply(this, arguments) : this.sum.apply(this, arguments) + 100; }
  loop(a) { let n = 0; for (let i = 0; i < 3; i++) n += this.sum.apply(this, arguments); return n; }
}
class Derived extends Base { start = 1; }
class Other extends Base { start = 2; sum(a) { return this.start * a; } }
const d = new Derived(), o = new Other();
for (let i = 0; i < 40; i++) {
  expect(d.twice(1, i), i + 2);
  expect(d.again(1, i), i + 2);
  expect(o.twice(3, i), 6);
  expect(o.again(3, i), 6);
  expect(d.count(1, 2, 3, 4, 5, 6), 6);
  expect(d.changed(1, 2), 4);
  expect(d.used(1, 2), 7);
  expect(d.self(1, 2), 4);
  expect(o.self(5, 2), 10);
  expect(d.written(1, 2), 4);
  expect(d.either(1, 2), 104);
  expect(d.either(2, 2), 5);
  expect(d.loop(1, 2), 12);
}

// methods that change, and what is no method
const named = make({ setup(a) { this.got = 'first' + a; } });
const start = named.prototype.setup;
for (let i = 0; i < 20; i++) expect(new named(i).got, 'first' + i);
named.prototype.setup = function (a) { this.got = 'second' + a; };
for (let i = 0; i < 20; i++) expect(new named(i).got, 'second' + i);
named.prototype.setup = start;
expect(new named(1).got, 'first1');
const own = new Derived();
own.sum = (a, b) => a * b;
expect(own.again(3, 4), 12);
expect(d.again(3, 4), 8);
expect(own.again(3, 5), 15);
let reads = 0;
Object.defineProperty(Other.prototype, 'sum', { get() { reads++; return (a, b) => a - b; }, configurable: true });
expect(o.again(5, 3), 2);
expect(o.again(5, 4), 1);
expect(reads, 2);
const error = f => {
  try { f(); } catch (e) { return e.constructor.name; }
  return 'none';
};
const { again } = Base.prototype;
for (let i = 0; i < 10; i++) {
  expect(error(() => again.call({}, 1)), 'TypeError');
  expect(error(() => again.call({ sum: 5 }, 1)), 'TypeError');
  expect(error(() => again.call({ sum: null }, 1)), 'TypeError');
  expect(error(() => again.call(undefined, 1)), 'TypeError');
  expect(again.call({ sum: Math.max }, 1, 3, 2, 9, 4, 5), 9);
}
expect(again.call(Object.assign(() => 1, { sum: (a, b) => a + b }), 1, 2), 3);
const array = [ 1 ];
array.sum = function (a) { return this.length + a; };
expect(again.call(array, 4), 5);
Number.prototype.sum = function (a) { return this + a; };
expect(again.call(4, 5), 9);

// functions that need more than their arguments
const closures = [ 1, 2 ].map(n => make({ setup(a) { this.got = a * n; } }));
for (let i = 0; i < 20; i++) {
  expect(new closures[0](i).got, i);
  expect(new closures[1](i).got, i * 2);
}
class Lazy { *sum(a) { yield a; } go() { return this.sum.apply(this, arguments); } async later(a) { return a; } wait() { return this.later.apply(this, arguments); } }
expect([ ...new Lazy().go(5) ][0], 5);
if (!(new Lazy().wait(5) instanceof Promise)) throw new Error('no promise');
