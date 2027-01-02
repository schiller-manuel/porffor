// method calls whose result is only tested: each value has to count like Boolean(value)
let failed = 0;
const eq = (a, b, what) => { if (!Object.is(a, b)) { failed++; console.log(`${what}: ${String(a)}, not ${String(b)}`); } };

const values = [ false, true, 0, -0, NaN, 1, -1, 0.5, 2 ** 32, 5e-324, Infinity, -Infinity, '', 'a', '\u20ac', '0', 0n, 1n, -1n, 2n ** 64n, null, undefined,
  {}, [], () => 0, Symbol('s'), new Boolean(false), new Number(0), new String(''), /x/, new Date(NaN), Object.create(null) ];

// small enough to run in place, the values pass through as they are. several names, as one with many calls is not put in place
class Holder {
  constructor(v) { this.v = v; }
  get() { return this.v; }
  read() { return this.v; }
  peek() { return this.v; }
  value() { return this.v; }
  last() { return this.v; }
  not() { return !this.v; }
  after(a) { return a ? this.v : this.v; }
  either(a, b) { return a === b ? this.v : b; }
}
class Other {
  constructor(v) { this.pad = 0; this.w = v; }
  get() { return this.w; }
  read() { return this.w; }
  peek() { return this.w; }
  value() { return this.w; }
  last() { return this.w; }
  not() { return !this.w; }
  after(a) { return this.w; }
}

const tests = {
  if: x => { if (x.read()) return true; return false; },
  ifNot: x => { if (!x.read()) return false; return true; },
  notNot: x => !!x.read(),
  not: x => !!!x.read() === false,
  own: x => { if (x.not()) return false; else return true; },
  ternary: x => x.peek() ? true : false,
  and: x => { if (x.peek() && x.peek()) return true; return false; },
  andValue: x => { if (x.after(1) && 1) return true; return false; },
  or: x => { if (x.value() || x.value()) return true; return false; },
  mixed: x => { if (!(x.value() || !x.after(2)) && true) return false; return x.value() ? true : false; },
  while: x => { let n = 0; while (x.last()) if (++n === 3) break; return n === 3; },
  doWhile: x => { let n = 0; do n++; while (x.last() && n < 3); return n === 3; },
  for: x => { let n = 0; for (; x.last(); n++) if (n === 2) return true; return n !== 0; },
  boolean: x => Boolean(x.peek()),
  // arguments that run after the method was looked up
  args: x => { if (x.after(x.read())) return true; return false; },
  spread: x => { if (x.after(...[ 1, 2 ])) return true; return false; },
  optional: x => { if (x?.last()) return true; return false; },
  optionalCall: x => { if (x.value?.()) return true; return false; },
  computed: x => { const k = 'get'; if (x[k]()) return true; return false; },
  call: x => { if (x.get.call(x)) return true; return false; },
  prototype: x => { if (Holder.prototype.get.call(x instanceof Holder ? x : new Holder(x.w))) return true; return false; }
};
for (let round = 0; round < 3; round++) for (const v of values) for (const name in tests) {
  eq(tests[name](new Holder(v)), Boolean(v), `${name} ${typeof v}`);
  eq(tests[name](new Other(v)), Boolean(v), `${name} ${typeof v} of another class`);
}

// results that are always numbers, and calls that end without a value
class Sum {
  constructor(a, b) { this.a = a; this.b = b; }
  sum() { return this.a - this.b; }
  nothing() { this.a++; }
  half(n) { return n / 2; }
}
const sums = [ [ 1, 1, false ], [ 2, 1, true ], [ Infinity, Infinity, false ], [ -0, 0, false ], [ 0.1, 0.2, true ], [ NaN, 1, false ] ];
for (const [ a, b, want ] of sums) {
  const s = new Sum(a, b);
  let got = false;
  if (s.sum()) got = true;
  eq(got, want, `sum of ${a} and ${b}`);
  got = false;
  if (s.half(a - b)) got = true;
  eq(got, want, `half of ${a} and ${b}`);
}
{
  const s = new Sum(1, 2);
  let n = 0;
  if (s.nothing()) n = 1;
  if (!s.nothing()) n += 2;
  eq(n, 2, 'a method without a result');
  eq(s.a, 3, 'its effect');
}

// a class that calls its own method's name on the next one in line
class Link {
  constructor(next) { this.next = next; }
  ready() { return this.next.ready(); }
}
class End {
  constructor(v) { this.v = v; }
  ready() { return this.v; }
}
for (const v of values) {
  let n = 0;
  if (new Link(new Link(new End(v))).ready()) n++;
  if (new Link(new End(v)).ready()) n++;
  if (!new End(v).ready()) n += 3;
  eq(n, v ? 2 : 3, `handed on ${typeof v}`);
}

// other functions than the known ones: own properties, replaced methods, receivers without a class
const check = x => x.get() ? 1 : 0;
eq(check({ get: () => '' }), 0, 'own function, empty string');
eq(check({ get: () => 'x' }), 1, 'own function, text');
eq(check({ get: Boolean.bind(null, 5) }), 1, 'bound');
eq(check({ get: Number }), 0, 'a builtin');
eq(check(new Map([ [ undefined, 5 ] ])), 1, 'Map.prototype.get');
eq(check(new Map([ [ undefined, 0 ] ])), 0, 'Map.prototype.get of 0');
for (const x of [ {}, 5, 'a', null, undefined, { get: 1 } ]) {
  let error = null;
  try { check(x); } catch (e) { error = e; }
  eq(error instanceof TypeError, true, `no method of ${String(x)}`);
}
{
  const h = new Holder(0), before = Holder.prototype.get;
  eq(check(h), 0, 'before');
  Holder.prototype.get = function () { return !this.v; };
  eq(check(h), 1, 'replaced');
  Holder.prototype.get = before;
  eq(check(h), 0, 'put back');
}

// throwing in the test, and tests in generators and async functions
class Thrower {
  get() { throw new RangeError('no'); }
}
let caught = 0;
for (let i = 0; i < 3; i++) try { if (new Thrower().get()) caught = 100; } catch (e) { if (e instanceof RangeError) caught++; }
eq(caught, 3, 'thrown');

function* each(list) {
  for (const x of list) if (x.get()) yield x.get(); else if (!x.after(yield 'none')) yield 'empty';
}
eq([ ...each([ new Holder(1), new Holder(0), new Other('b') ]) ].join(), '1,none,empty,b', 'generator');

const later = async x => {
  if (x.after(await 1)) return 'yes';
  if (!x.get() && !(await x.get())) return 'no';
};
Promise.all([ later(new Holder(1)), later(new Other(0)) ]).then(r => {
  eq(r.join(), 'yes,no', 'async');
  if (failed) throw new Error(`${failed} failed`);
});
