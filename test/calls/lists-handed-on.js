// what a call spreads or gives to apply is handed over where it is, which nobody may notice
const box = {};
const u = (f, k = 'f' + Object.keys(box).length) => { box[k] = f; return box[k]; };
const show = (...a) => console.log(a.map(x => Array.isArray(x) ? `[${Array.from(x, String).join()}]` : String(x)).join(' '));
const all = u(function () { return `${arguments.length}:${Array.prototype.join.call(arguments, '|')}`; });
const three = u((a, b, c) => `${a},${b},${c}`);
const six = u((a, b, c, d, e, f) => `${a},${b},${c},${d},${e},${f}`);
const rest = u((a, ...r) => `${a};${r.length}:${r.join('|')}`);
const list = n => u(Array.from({ length: n }, (_, i) => i * 2));
const counts = [ 0, 1, 2, 3, 4, 5, 6, 31, 32, 33, 70 ];

// through several functions
const byApply = u(function () { return all.apply(this, arguments); });
const bySpread = u((...a) => byApply(...a));
const byRest = u(function (first, ...a) { return bySpread(first, ...a) + '/' + rest.apply(null, a); });
const byCall = u(function (...a) { return all.call(this, ...a) + '/' + all.call(...a); });
for (const n of counts) show(byRest(...list(n)), byCall(...list(n)));
for (const n of counts) show(three(...list(n)), six(...list(n)), six.apply(null, list(n)), Reflect.apply(rest, null, list(n)));

// others before or after the list
const before = u((...a) => [ all('x', ...a), all('x', 'y', ...a), six(1, 2, 3, ...a), rest('x', ...a) ]);
const after = u((...a) => [ all(...a, 'x'), all(...a, ...a), all('x', ...a, 'y', ...a) ]);
for (const n of counts) show(before(...list(n)), after(...list(n)));
const mixed = u(l => [ all('x', ...l), all(...l, 'x'), all(...l, ...l), three(...l, 1), three(0, ...l) ]);
for (const n of [ 0, 1, 3, 40 ]) show(mixed(list(n)));

// the one called changes what it got
const spoil = u(function (a) { arguments[0] = 'changed'; arguments.length = 1; return arguments[0]; });
const spoilRest = u((...a) => { a[0] = 'changed'; a.push('more'); return a.length; });
const kept = u(function (...a) { const r = [ spoil(...a), spoilRest(...a), spoil.apply(this, a), spoilRest.apply(null, a), spoilRest('x', ...a) ]; return r.join() + ' ' + a.join(); });
const keptArguments = u(function () { const r = [ spoil(...arguments), spoilRest.apply(this, arguments) ]; return r.join() + ' ' + arguments.length + arguments[0]; });
show(kept(1, 2, 3), keptArguments(1, 2, 3), kept(1, 2, 3, 4, 5, 6), keptArguments(1, 2, 3, 4, 5, 6));
for (const n of [ 2, 6, 40 ]) {
  const l = list(n);
  show(spoil(...l), spoilRest(...l), spoil.apply(null, l), spoilRest.apply(null, l), Reflect.apply(spoilRest, null, l), l.length, l[0]);
}

// the one called changes the array of the program
for (const n of [ 1, 3, 5, 40 ]) {
  const l = list(n);
  const clears = u(function (a, b) { l.length = 0; l.push('new'); return [ a, b, arguments.length, arguments[n - 1] ].join(); });
  const clearsRest = u((...a) => { l.fill('filled'); l.push(1); return a.join(); });
  show(clears(...l), l);
  l.length = 0; l.push(1, 2, 3);
  show(clears.apply(null, l), l, clearsRest(...l), l);
  l.length = 0; l.push(1, 2, 3, 4, 5, 6);
  show(clearsRest.apply(null, l), Reflect.apply(clearsRest, null, l));
}

// a number made of an object changes the array
const turns = u([ 1, { valueOf() { turns.length = 2; turns[0] = 99; return 5; } }, 7, 3 ]);
show(Math.max(...turns), turns.length);
turns.push(8, { valueOf() { turns.length = 0; return 1; } }, 11);
show(Math.min(...turns), turns.length);
show(Math.max(...u([ 1, '20', 3 ])), Math.max(...u([])), Math.max(...u([ 1, , 3 ])), Math.min(...u([ 5, null ])), String.fromCharCode(...u([ 65, '66', 67.9 ])));
const plus = u((...a) => Math.max(...a) + Math.min(...a));
show(plus(1, 2, 3), plus('4', { valueOf: () => 9 }), plus());

// holes and lengths without elements
const gaps = u([ , 1, , ]), long = u([]), cut = u([ 1, 2, 3 ]);
long.length = 7;
cut.length = 1;
show(all(...gaps), all.apply(null, gaps), all(...gaps, ...gaps), rest('x', ...gaps));
show(all(...long), all.apply(null, long), three(...long), six.apply(null, long), six(...cut), three.apply(null, cut));

// lists that are no plain arrays
const getter = u([ 1, 2, 3 ]);
Object.defineProperty(getter, 1, { get() { getter.length = 2; return 'got'; } });
show(all.apply(null, getter), all(...getter), all.apply(null, { length: 2, 1: 'b' }), all.apply(null, null), all.apply(null, undefined), all.apply(null));
class Listed extends Array {}
const listed = u(Listed.from({ length: 2 }, (_, i) => i + 1));
show(all(...listed), all.apply(null, listed), all(0, ...listed), Math.max(...listed));
show(all(...u('abc')), all(...u(new Set([ 1, 2 ]))), all(...u(new Uint8Array([ 3, 4 ]))), all.apply(null, u(new Uint8Array([ 3, 4 ]))));
for (const bad of [ 1, null, undefined, {} ]) {
  let r = '';
  try { all(...bad); } catch (e) { r += e.name; }
  try { all(1, ...bad); } catch (e) { r += ' ' + e.name; }
  try { r += ' ' + all.apply(null, bad); } catch (e) { r += ' ' + e.name; }
  show(r);
}

// an apply of its own, or none
const own = u(function () { return 'not this one'; });
own.apply = function (self, args) { return 'own ' + args.length + typeof args[0]; };
class Static { static apply(self, args) { return 'static ' + args.length; } }
const applies = u(function (f) { return f.apply(this, arguments); });
show(applies(own, 1), applies(Static, 1, 2), applies({ apply: (self, args) => 'object ' + args.length }), applies(all).slice(0, 2));
for (const bad of [ {}, 1, 'text', null ]) try { show(applies(bad)); } catch (e) { show(e.name); }
const noFunction = u(function (f) { return f(...arguments); });
for (const bad of [ {}, 1 ]) try { show(noFunction(bad)); } catch (e) { show(e.name); }

// what runs later has its own
const gen = u(function* (...a) { yield a.length; yield* a; }), genArguments = u(function* () { yield arguments.length; yield arguments[1]; });
const later = list(6), runs = gen(...later), runs2 = genArguments.apply(null, later), runs3 = u((...a) => gen('x', ...a))(...later);
later.fill('late');
show([ ...runs ], [ ...runs2 ], [ ...runs3 ]);
const bound = u(all.bind(null, 'b')), proxy = u(new Proxy(all, { apply(f, self, args) { args[0] = 'trapped'; args.push('end'); return f(...args); } }));
const through = u((...a) => [ bound(...a), proxy(...a), a.join(), bound('x', ...a) ]);
show(through(1, 2), through(1, 2, 3, 4, 5), proxy(...later), later);
const made = u((...a) => () => a.join());
const makes = [ made(...list(3)), made(...list(8)), made.apply(null, list(5)) ];
show(makes.map(f => f()));
(async () => {
  const waits = u(async function (...a) { await null; return a.join() + arguments.length; }), l = list(6);
  const p = waits(...l), q = waits('x', ...l), r = waits.apply(null, l);
  l.length = 0;
  show(await p, await q, await r);
})();

// with new
class Point { constructor(...a) { this.a = a; } }
class Further extends Point { constructor() { super(...arguments); this.n = arguments.length; } }
class Front extends Point { constructor(...a) { super('front', ...a); } }
function Old() { this.a = Array.from(arguments); }
for (const C of [ Point, Further, Front, Old, Point.bind(null, 'b') ].map(x => u(x))) for (const n of [ 0, 2, 5, 40 ]) {
  const l = list(n), o = new C(...l), p = u((...a) => new C(...a))(...l), q = u((...a) => new C('x', ...a))(...l);
  l.fill(0);
  show(o.a, p.a, q.a.length, q.a[0], o.n);
}
const Base = u(Point);
class Unknown extends Base { constructor(l) { super(...l); l.length = 0; } }
class UnknownLead extends Base { constructor(...a) { super(1, ...a); } }
show(new Unknown(list(3)).a, new Unknown(list(6)).a, new UnknownLead(2, 3).a, new UnknownLead(2, 3, 4, 5, 6).a);
const changing = list(3);
let first = true;
const Trap = u(new Proxy(Point, { get(t, k, r) { if (first) changing.length = 0; first = false; return Reflect.get(t, k, r); } }));
show(new Trap(...changing).a, changing.length);

// this
const self = u(function () { 'use strict'; return [ this === undefined, arguments.length ].join(); });
const object = { self, go() { return this.self(...arguments); }, list(...a) { return this.self.apply(this, a) + this.self.apply(undefined, a); } };
show(object.go(1, 2), object.list(1), self(...list(2)), self.apply(undefined, list(6)));

// others hold on to it while much is made
const churn = () => { let s = ''; for (let i = 0; i < 2000; i++) s = [ i, { i } ].length + s.slice(0, 5); return s.length; };
const holds = u(function (a, b) { churn(); return [ a.v, b.v, arguments[arguments.length - 1].v ].join(); });
const gives = u((...a) => holds(...a.map(x => ({ v: x })), ...[ { v: 'last' } ]));
show(gives(1, 2), gives(1, 2, 3, 4, 5), gives(...list(40)));
