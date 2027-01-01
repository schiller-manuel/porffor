// yield* first only gets lists, later others: nothing else here has to do with what goes over them
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
function* some(k) { const a = yield k; const b = yield a; return b; }
function* each(x) { const r = yield* x; return r; }
const all = g => { let s = ''; for (const x of g) s += x + ' '; return s; };
is(all(each([ n, 2 ])), '1 2 ', 'a list');
is(all(each('ab' + n)), 'a b 1 ', 'a text');
const held = [ [ n ], some(5) ];
const g = each(held[n]);
is([ g.next(1), g.next(2), g.next(3), g.next(4) ].map(r => r.value + ' ' + r.done).join(), '5 false,2 false,3 true,undefined true', 'a generator gets what is sent and gives its result');
const h = each(held[n - 1]);
is([ h.next(1), h.next(2) ].map(r => r.value + ' ' + r.done).join(), '1 false,undefined true', 'a list after it');

// what it goes over is only known once it is taken from a list of all kinds
class Group { constructor(...of) { this.of = of; } *each() { for (const x of this.of) yield* x; } }
is(all(new Group([ n, 2 ], 'cd', some('e')).each()), '1 2 c d e undefined ', 'all kinds');
class Plain { constructor(...of) { this.of = of; } *each() { for (const x of this.of) yield* x; } }
is(all(new Plain([ n, 2 ], [ 3 ]).each()), '1 2 3 ', 'lists of lists');
const k = new Plain([ n, 2 ], [ 3 ]).each();
k.next();
let what = '';
try { k.throw(new RangeError('mine')); } catch (e) { what = e.constructor.name; }
is(what, 'TypeError', 'nothing to throw it to');
is(k.next().done, true, 'over after it');
