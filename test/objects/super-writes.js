// super.name = value: a setter above gets it, else this has it itself, and what is in between isn't asked
const said = [], say = (...x) => said.push(x.map(String).join(' ')), later = x => process.argv.length > 99 ? null : x;
const tried = f => { try { return f(); } catch (e) { return e.name; } };

class Cell {
  #value = 0;
  get value() { return this.#value; }
  set value(x) { say('set', x); this.#value = x; }
  get fixed() { return 'fixed'; }
}
class Middle extends Cell {}
class Double extends Middle {
  get value() { return super.value * 2; }
  set value(x) { super.value = x + 1; }
  more(n) { super.value += n; super.value++; return super.value; }
  late(n) { const f = () => { super.value = n; }; f(); return this.value; }
  key(n) { super['value'] = n; return this.value; }
  fix() { super.fixed = 1; return 'no error'; }
  gives(n) { return (super.value = n) + 1; }
}
{
  const d = new Double();
  d.value = later(4);
  say(d.value, d.more(5), d.late(7), d.key(9), d.gives(2.5), tried(() => d.fix()), Object.keys(d).join());
}

// nothing above: this gets it
class Plain { constructor(n) { this.n = n; } }
class Own extends Plain {
  put(x) { super.n = x; super.more = x * 2; return this.n + this.more; }
  text(x) { super.name = 'n' + x; return this.name; }
  zero(x) { super.n = x * -0; return 1 / this.n; }
}
{
  const o = new Own(1);
  say(o.put(later(3)), o.text(5), Object.keys(o).join(), Object.hasOwn(o, 'more'), 'more' in Own.prototype, o.zero(1));
  say(tried(() => Object.freeze(new Own(1)).put(2)), tried(() => Object.freeze(new Own(1)).text(2)));
}
// but not through the setter in between
class Between extends Plain {
  set n(x) { say('between', x); }
  get n() { return 'got'; }
  put(x) { super.n = x; return this.n; }
}
{
  const b = new Between(later(1));
  say(b.n, Object.keys(b).length);
  say(tried(() => b.put(2)), Object.keys(b).join());
}
// an accessor of its own is in the way
class Guarded extends Plain { put(x) { super.extra = x; return this.extra; } }
{
  const g = new Guarded(1);
  Object.defineProperty(g, 'extra', { get() { return 'own'; }, set(x) { say('own', x); } });
  say(tried(() => g.put(later(2))), g.extra);
}

// static ones
class Count { static total = 1; static get twice() { return this.total * 2; } static set twice(x) { this.total = x / 2; } }
class Counted extends Count {
  static add(n) { super.total = this.total + n; return this.total; }
  static set twice(x) { super.twice = x + 2; }
  static get twice() { return super.twice; }
}
say(Counted.add(later(4)), Count.total, Object.hasOwn(Counted, 'total'));
Counted.twice = 8;
say(Counted.twice, Counted.total, Count.total);

// literals
const base = { set level(x) { this.kept = x; }, get level() { return this.kept; } };
const made = { __proto__: base, up(x) { super.level = x; super.other ??= x + 1; return this.level + this.other; } };
say(made.up(later(6)), Object.keys(made).join(), Object.keys(base).join());

// one of two setters, or none
class Loud extends Cell { set value(x) { say('loud', x); super.value = x; } get value() { return super.value; } }
for (const C of [ Double, Loud ]) { const x = new C(); x.value = later(1); say(x.value); }
const sub = P => class extends P { put(x) { super.value = x; return this.value; } };
for (const P of [ Cell, Plain, Loud ]) { const x = new (sub(P))(); say(x.put(later(3)), Object.keys(x).join()); }

// another prototype, or none at all
class Moved extends Plain { put(x) { super.value = x; return 'put'; } get(x) { return super.value; } }
{
  const m = new Moved(1);
  Object.setPrototypeOf(Moved.prototype, later(Cell.prototype));
  say(tried(() => m.put(1)), Object.keys(m).join());
  Object.setPrototypeOf(Moved.prototype, null);
  for (const k of [ 'put', 'get' ]) say(k, tried(() => m[k](2)));
}
// this isn't always an object
{
  const { more } = Double.prototype, put = Own.prototype.put;
  say(tried(() => more.call(undefined, 1)), tried(() => put.call(5, 1)), put.call({ n: later(1) }, 2));
}

// what the language made
class List extends Array { put(x) { super[0] = x; super.extra = x + 1; super['1'] = x + 2; return this.join() + ' ' + this.extra + ' ' + this.length; } len(n) { super.length = n; return this.length; } }
say(tried(() => new List().put(later(1))), tried(() => new List(3).len(later(1))));
class Held extends Map { put(x) { super.extra = x; super.size = 5; return this.extra; } }
class Failed extends Error { put(x) { super.message = 'm' + x; super.name = 'N'; return this.message + this.name + Object.keys(this).join(); } }
say(tried(() => new Held().put(later(1))), tried(() => new Failed('e').put(later(1))));
class First { static s(x) { super.name = x; return this.name; } static p(x) { super.prototype = x; return 'no error'; } static q(x) { super.other = x; return this.other; } }
class Second extends First { static s(x) { super.name = x; return this.name; } static p(x) { super.prototype = x; return 'no error'; } static q(x) { super.other = x; return this.other; } }
for (const C of [ First, Second ]) for (const k of [ 's', 'p', 'q' ]) say(k, tried(() => C[k](later('a'))));

// read-only above, or a value
class Still {}
Object.freeze(Still.prototype);
class OnStill extends Still { put(x) { super.constructor = x; return 'no error'; } }
class Shares {}
Shares.prototype.shared = 1;
Object.defineProperty(Shares.prototype, 'fixed', { value: 1, writable: false });
class OnShares extends Shares { put(x) { super.shared = x; return this.shared + Shares.prototype.shared; } fix(x) { super.fixed = x; return this.fixed; } }
say(tried(() => new OnStill().put(later(1))), new OnShares().put(later(5)), tried(() => new OnShares().fix(later(5))));

// every way to write
class Sets { set u(x) { this.v = x; return 9; } get u() { return this.v ?? 10; } }
class Writes extends Sets {
  constructor(x) { super(); super.u = x; super.first = x; }
  into(x) { [ super.u, super.w ] = [ x, x + 1 ]; ({ a: super.z } = { a: x * 3 }); for (super.last of [ 1, 2, x ]); return [ this.v, this.w, this.z, this.last, Object.keys(this) ].join(); }
  ops(x) { super.u += x; super.u **= 2; super.u--; const r = super.u++; super.n ||= 4; super.n &&= 5; super.o ??= 'o'; return [ r, this.u, this.n, this.o, super.n, super.o ].join(); }
  *steps(x) { super.u = yield x; return this.v; }
}
{
  const w = new Writes(later(3)), it = w.steps(1);
  say(w.v, w.first, w.ops(4), w.into(5), it.next().value, it.next(later(7)).value);
}
const mix = B => class extends B { set v(x) { super.v = x + 1; } get v() { return super.v; } };
class Holds { kept = 0; get v() { return this.kept; } set v(x) { this.kept = x; } }
{ const z = new (mix(mix(Holds)))(); z.v = later(1); say(z.v, z.kept); }

// of classes made while the program runs: what is above them is only known there
const puts = n => {
  class Takes { set into(x) { this.got = x + n; } }
  class Puts extends Takes { put(x) { super.into = x; return this.got; } }
  return new Puts();
};
const further = n => {
  class Takes { set from(x) { this.has = x + n; } }
  class Middle extends Takes {}
  class Further extends Middle { put(x) { const f = () => { super.from = x * 2; }; f(); return this.has; } }
  return new Further();
};
const tells = n => {
  class Told { static set of(x) { this.is = x + n; } }
  class Tells extends Told { static put(x) { super.of = x; return this.is; } }
  return Tells;
};
say(puts(1).put(later(3)), puts(later(2)).put(3));
say(further(1).put(later(3)), further(later(2)).put(3));
say(tells(1).put(later(3)), tells(later(2)).put(3));

const want = [
  'set 5',
  'set 10',
  'set 11',
  'set 7',
  'set 9',
  'set 2.5',
  '10 11 14 18 3.5 TypeError ',
  '9 n5 n,more,name true false -Infinity',
  'TypeError TypeError',
  'between 1',
  'got 0',
  '2 n',
  'TypeError own',
  '5 1 true',
  '10 5 1',
  '13 up,kept,other level',
  'set 2',
  '4',
  'loud 1',
  'set 1',
  '1',
  'set 3',
  '3 ',
  '3 n,value',
  'loud 3',
  'set 3',
  '3 ',
  'set 1',
  'TypeError n',
  'put TypeError',
  'get TypeError',
  'TypeError TypeError 6',
  '1,3 2 2 1',
  'TypeError m1Nname',
  's TypeError',
  'p TypeError',
  'q a',
  's TypeError',
  'p TypeError',
  'q a',
  'TypeError 6 TypeError',
  '3 3 48,49,4,o,, 5,6,15,5,v,first,n,o,w,z,last 1 7',
  '3 3',
  '4 5',
  '7 8',
  '4 5'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
