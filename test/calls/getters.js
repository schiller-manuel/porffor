// a read or write that ends in a getter or setter is a call of it, whatever kind of function it is and whatever it does
'use strict';
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`);
};
const thrown = f => {
  try { f(); } catch (e) { return e; }
  return 'nothing';
};
// more often than a site takes to know the shape, and the accessor
const fails = (f, what) => {
  for (let i = 0; i < 12; i++) check(thrown(f) instanceof TypeError, true, what);
};
const often = (f, want, what) => {
  for (let i = 0; i < 12; i++) check(f(i), typeof want === 'function' ? want(i) : want, `${what} (${i})`);
};

const read = o => o.acc;
const write = (o, v) => o.acc = v;
const readAgain = o => o.acc + o.acc;
const callIt = (o, x) => o.acc(x);
const callMaybe = (o, x) => o.acc?.(x);
const add = o => { o.acc += 'x'; return o.log; };
const count = o => o.acc++;

// every kind of function
const outside = 'outside';
const kinds = {
  'a function': function () { return this.id + outside; },
  'one with an environment': (kept => function () { return this.id + kept; })('kept'),
  'an arrow': () => outside,
  'one that counts its arguments': function () { return arguments.length + this.id; },
  'one with defaults': function (a = 'none', ...more) { return a + more.length + this.id; },
  'a bound one': function (a) { return this.id + a; }.bind({ id: 'bound' }, 1),
  'a method': { m() { return this.id + 'm'; } }.m,
  'new.target': function () { return new.target === undefined && this.id; },
  'a built-in one': Object.prototype.valueOf
};
const wants = o => [ 'O' + outside, 'Okept', outside, '0O', 'none0O', 'bound1', 'Om', 'O', o ];
Object.keys(kinds).forEach((kind, i) => {
  const own = Object.defineProperty({ id: 'O' }, 'acc', { get: kinds[kind], configurable: true });
  often(() => read(own), wants(own)[i], kind);
  class Kept { id = 'O'; }
  Object.defineProperty(Kept.prototype, 'acc', { get: kinds[kind], configurable: true });
  const made = new Kept();
  often(() => read(made), wants(made)[i], kind + ', inherited');
});
{
  const o = Object.defineProperties({ id: 1 }, { acc: { get: async function () { return this.id; } }, all: { get: function* () { yield this.id; } } });
  often(() => read(o) instanceof Promise, true, 'async');
  often(() => [ ...o.all ][0], 1, 'generator');
  const bad = Object.defineProperty({}, 'acc', { get: class A {}, set: class B {} });
  fails(() => read(bad), 'a class as getter');
  fails(() => write(bad, 1), 'a class as setter');
}

// the assignment is the value that was assigned, the setter gets nothing else
{
  const own = { set acc(v) { this.log = v; return 'ignored'; }, get acc() { return this.log; }, log: null };
  class Setter {
    log = null;
    set acc(v) { this.log = v; return 'ignored'; }
    get acc() { return this.log; }
  }
  const counted = Object.defineProperty({ log: null }, 'acc', { get() { return this.log; }, set() { this.log = arguments.length + arguments[0]; } });
  for (const o of [ own, new Setter(), Object.create(new Setter()) ]) {
    often(i => write(o, i), i => i, 'written');
    often(i => { write(o, 'v' + i); return read(o) + readAgain(o); }, i => `v${i}`.repeat(3), 'read back');
    write(o, '');
    often(() => add(o), i => 'x'.repeat(i + 1), 'added to');
    write(o, 5);
    often(() => count(o), i => i + 5, 'counted');
    for (const value of [ undefined, null, true, -0, NaN, 1.5, 'text', o ]) {
      check(write(o, value), value, 'any value');
      check(read(o), value, 'any value');
    }
  }
  often(i => { write(counted, i); return read(counted); }, i => 1 + i, 'arguments of a setter');
}

// one that isn't there
{
  class Half {
    get acc() { return 'half'; }
    set only(v) { this.v = v; }
  }
  const h = new Half(), o = { get acc() { return 1; } };
  fails(() => write(h, 1), 'no setter');
  fails(() => write(o, 1), 'no own setter');
  often(() => h.only, undefined, 'no getter');
  often(i => { h.only = i; return h.v; }, i => i, 'no getter, set');
  check(Object.keys(o).join() + Object.keys(h).join(), 'accv', 'nothing was added');
}

// what they throw gets through, and leaves the site as it was
{
  let angry = false;
  class Angry {
    get acc() { if (angry) throw new RangeError('get'); return 'calm'; }
    set acc(v) { if (angry) throw new RangeError('set'); this.v = v; }
  }
  const o = new Angry();
  for (let i = 0; i < 30; i++) {
    angry = i % 3 === 2;
    const got = thrown(() => { check(read(o), 'calm', 'calm'); write(o, i); });
    if (angry) check(got.constructor, RangeError, 'angry'); else check(got, 'nothing', 'calm');
    if (angry) check(thrown(() => write(o, i)).constructor, RangeError, 'angry');
    check(o.v, angry ? i - 1 : i, 'only written when calm');
  }
}

// they change the object that is read
{
  class Grows {
    n = 0;
    get acc() { this['k' + this.n++] = 1; return this.n; }
    set acc(v) { delete this['k' + v]; }
  }
  const o = new Grows();
  often(() => read(o), i => i + 1, 'a new shape each time');
  often(i => { write(o, i); return Object.keys(o).length; }, i => 12 - i, 'deletes');
  often(() => read(o), i => i + 13, 'a dictionary');
}
{
  // replaces itself, with its value or another one
  class Lazy {
    get acc() {
      const value = {};
      Object.defineProperty(this, 'acc', { value, writable: true, configurable: true });
      return value;
    }
  }
  for (let i = 0; i < 12; i++) {
    const o = new Lazy(), first = read(o);
    check(read(o), first, 'lazy');
    write(o, i);
    check(read(o), i, 'lazy, written');
    delete o.acc;
    check(read(o) === first, false, 'lazy again');
  }
  const next = n => ({ configurable: true, get() { Object.defineProperty(shared, 'acc', next(n + 1)); return n; } });
  const shared = Object.defineProperty({}, 'acc', next(0)), child = Object.create(shared);
  often(() => read(shared), i => i, 'a new getter each time');
  often(() => read(child), i => i + 12, 'a new one on the prototype each time');
}

// calls of what a getter gives
{
  const maker = {
    id: 'maker',
    get acc() { return function (x) { return this.id + x; }; }
  };
  class Maker {
    id = 'made';
    #kept = x => this.id + x;
    get acc() { return this.#kept; }
  }
  const made = new Maker(), below = Object.create(maker);
  for (let i = 0; i < 40; i++) {
    const [ o, want ] = [ [ maker, 'maker' ], [ made, 'made' ], [ below, 'maker' ] ][i % 3];
    check(callIt(o, i), want + i, 'called');
    check(callMaybe(o, i), want + i, 'called if there');
  }
  const none = { get acc() { return null; } }, number = { get acc() { return 1; } };
  often(() => callMaybe(none, 1), undefined, 'null is not called');
  fails(() => callIt(none, 1), 'null');
  fails(() => callMaybe(number, 1), 'a number');
}

// more shapes than a site knows, some with the property as data
{
  const objects = Array.from({ length: 24 }, (_, i) => {
    const o = { ['a' + i]: i };
    if (i % 4 === 0) o.acc = 'data' + i;
      else if (i % 4 === 1) Object.defineProperty(o, 'acc', { get() { return 'own' + i; }, set(v) { this.log = v; } });
      else if (i % 4 === 2) return Object.assign(Object.create({ get acc() { return 'inherited' + i; }, set acc(v) { this.log = v; } }), o);
      else return Object.assign(Object.create({ acc: 'kept' + i }), o);
    return o;
  });
  const names = [ 'data', 'own', 'inherited', 'kept' ];
  for (let round = 0; round < 4; round++) objects.forEach((o, i) => check(read(o), names[i % 4] + i, 'many shapes'));
  for (let round = 0; round < 4; round++) objects.forEach((o, i) => {
    write(o, round);
    check(i % 4 === 1 || i % 4 === 2 ? o.log : o.acc, round, 'many shapes, written');
  });
  objects.forEach((o, i) => check(read(o), i % 4 === 1 || i % 4 === 2 ? names[i % 4] + i : 3, 'many shapes, after that'));
}

// static ones, of functions and of what inherits from them
{
  class Base {
    static n = 1;
    static get acc() { return this.n; }
    static set acc(v) { this.n = v; }
  }
  class Derived extends Base { static n = 10; }
  const f = Object.defineProperty(() => {}, 'acc', { get() { return this === f; } });
  often(i => { write(Base, i); write(Derived, -i); return read(Base) - read(Derived); }, i => i * 2, 'static');
  often(() => read(f), true, 'of a function');
}

// numbers, strings and others have getters as well
{
  const define = (Type, get) => Object.defineProperty(Type.prototype, 'acc', { get, set(v) { log = typeof this + v; }, configurable: true });
  let log = null;
  const values = [ [ 5, Number ], [ 'text', String ], [ true, Boolean ], [ 5n, BigInt ], [ Symbol.iterator, Symbol ], [ [ 1 ], Array ], [ /x/, RegExp ] ];
  for (const [ , Type ] of values) define(Type, function () { return typeof this; });
  for (let i = 0; i < 40; i++) {
    const [ value ] = values[i % values.length];
    check(read(value), typeof value, 'of a primitive');
    if (typeof value !== 'string' && typeof value !== 'object') continue;
    write(value, i);
    check(log, typeof value + i, 'set on ' + typeof value);
  }
  for (const [ , Type ] of values) delete Type.prototype.acc;
  check(read(5), undefined, 'gone');
}
