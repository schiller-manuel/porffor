// methods that a getter gives, bound the first time they are asked for or made anew every time
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const own = (inst, key, value, enumerable = true) => { Object.defineProperty(inst, key, { configurable: true, writable: true, enumerable, value }); return value; };
function defineBound(proto, key, fn) {
  Object.defineProperty(proto, key, { configurable: true, get() { return this == null ? fn : own(this, key, fn.bind(this)); }, set(value) { own(this, key, value); } });
}
function members(proto, table) {
  for (const key in table) {
    const desc = Object.getOwnPropertyDescriptor(table, key);
    if (desc.get) Object.defineProperty(proto, key, { ...desc, enumerable: false }); else defineBound(proto, key, desc.value);
  }
}
const table = { parse(x) { return x + this.k; }, twice(y) { return y * 2 * this.k; }, get label() { return 'thing ' + this.k; } };
class Thing { constructor(k) { this.k = k; } }
members(Thing.prototype, table);
const things = [ new Thing(1), new Thing(2), new Thing(3) ];
let sum = 0;
for (let i = 0; i < 1000; i++) { const t = things[i % 3]; sum += t.parse(i) + t.twice(i); }
say(sum, things[1].label, Object.keys(things[0]).join(), things[0].parse === things[0].parse);
things[2].twice = function (y) { return `own ${y} ${this.k}`; };
say(things[2].twice(5), things[1].twice(5), Object.keys(things[2]).join());

// what they give differs, and is not always a function
const late = process.argv.length > 1 ? 'b' : 'c';
const kinds = {
  arrow: { n: 1, get make() { return x => [ x, this.n ].join(); } },
  method: { n: 2, make(x) { return `method ${x} ${this.n}`; } },
  native: { n: 3, get make() { return String; } },
  borrowed: { n: 4, length: 2, 0: 'p', 1: 'q', get make() { return Array.prototype.join; } },
  nothing: { n: 5, get make() { return undefined; } },
  text: { n: 6, get make() { return 'no function'; } },
  throwing: { n: 7, get make() { throw new RangeError('not now'); } },
  unknown: { n: 8, get make() { return JSON.parse('{"a":[1]}')[late] ?? (x => x + this.n); } },
  setter: { n: 9, set make(v) { this.n = v; } }
};
const call = (o, x) => { try { return String(o.make(x)); } catch (e) { return e.constructor.name + (e instanceof RangeError ? ' ' + e.message : ''); } };
for (const k of Object.keys(kinds)) say(k, call(kinds[k], 10));

// a getter put in the place of a method afterwards, and the other way round
const base = { go(x) { return 'first ' + x + this.id; } }, one = Object.create(base), two = Object.create(base);
one.id = 1; two.id = 2;
const go = o => o.go('-');
say(go(one), go(two));
let count = 0;
Object.defineProperty(base, 'go', { configurable: true, get() { count++; return function (x) { return 'second ' + x + this.id; }; } });
say(go(one), go(two), count);
Object.defineProperty(two, 'go', { value: x => 'third ' + x });
say(go(one), go(two), count);
Object.defineProperty(base, 'g' + (late === 'b' ? 'o' : 'a'), { configurable: true, value(x) { return 'fourth ' + x + this.id; } });
say(go(one), go(two), count);
Object.setPrototypeOf(one, { get go() { count += 10; return () => 'fifth ' + this.id; } });
say(go(one), go(two), count);

// classes: a getter in one, a method in another, an inherited one in the third
class A { get run() { return n => n + 1; } }
class B { run(n) { return n + 2; } }
class C extends A { constructor() { super(); this.z = 1; } }
class D extends B { get run() { const f = super.run; return n => f(n) * 10; } }
let total = 0;
const list = [ new A(), new B(), new C(), new D() ];
for (let i = 0; i < 400; i++) total += list[i & 3].run(i);
say(total, list.map(x => typeof x.run).join());
// the getter runs every time
const order = [], watched = { get act() { order.push('got'); return (...a) => { order.push('called'); return a.length; }; } };
say(watched.act(1, 2), order.join());
say([ 1, 2 ].map(k => watched.act(k)).join(), order.length);
// with optional calls and spreads
const maybe = [ kinds.nothing, kinds.arrow ].map(o => o.make?.(4)), args = [ 7, 8 ];
say(String(maybe[0]), maybe[1], watched.act(...args), kinds.arrow.make(...args));
// the getter's receiver is the object, that of what it gives as well
const self = { get who() { const outer = this; return function () { return this === outer; }; } }, heir = Object.create(self);
say(self.who(), heir.who(), (0, self.who)());

const want = [
  '2498833 thing 2 k,parse,twice true',
  'own 5 3 20 k,parse,twice',
  'arrow 10,1',
  'method method 10 2',
  'native 10',
  'borrowed p10q',
  'nothing TypeError',
  'text TypeError',
  'throwing RangeError not now',
  'unknown 18',
  'setter TypeError',
  'first -1 first -2',
  'second -1 second -2 2',
  'second -1 third - 3',
  'fourth -1 third - 3',
  'fifth 1 third - 13',
  '263100 function,function,function,function',
  '2 got,called',
  '1,1 6',
  'undefined 4,1 2 7,1',
  'true true false'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
