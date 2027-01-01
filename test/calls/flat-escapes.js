// objects that must stay objects: something sees more of them than single properties
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const id = x => x;

// used as a value
const passed = { a: 1, b: 2 };
id(passed).a = 5;
passed.b++;
same('passed', [ passed.a, passed.b, Object.keys(passed) ], [ 5, 3, [ 'a', 'b' ] ]);
const kept = { a: 1 }, list = [ kept ];
list[0].a = 2;
same('kept', kept.a, 2);
const alias = { a: 1 }, second = alias;
second.a++;
same('second name', [ alias.a, second === alias ], [ 2, true ]);
let exchanged = { a: 1 };
const before = () => exchanged.a;
exchanged = { a: 2 };
same('another object', [ exchanged.a, before() ], [ 2, 2 ]);
const given = { a: 1, f() { return this; } };
given.f().a = 3;
same('given by a method', given.a, 3);
const chain = { n: 0, add(x) { this.n += x; return this; } };
same('chain', chain.add(1).add(2).n, 3);
const captured = { n: 1, f() { const me = this; return () => me.n++; } };
captured.f()();
same('in a closure', captured.n, 2);
const caller = { n: 1, f(g) { return g.call(this); } };
same('handed on as this', caller.f(function () { return this.n; }), 1);

// methods without the object, or with another one
const loose = { n: 1, f() { return this?.n; } };
const f = loose.f;
same('taken out', [ f.call({ n: 2 }), loose.f(), loose.f.call({ n: 3 }), [ 1 ].map(loose.f, { n: 4 }) ], [ 2, 1, 3, [ 4 ] ]);
function shared() { return this.n; }
const first = { n: 'first', f: shared }, other = { n: 'other', f: shared };
same('one function for two', [ first.f(), other.f() ], [ 'first', 'other' ]);
const unknown = { n: 1 };
unknown.f = id(function () { return this.n; });
same('from somewhere', unknown.f(), 1);
const maker = { made: 0, F: function () { this.made = 1; } };
same('made and called', [ new maker.F().made, maker.made, (maker.F(), maker.made) ], [ 1, 0, 1 ]);

// any property, listing, deleting
const table = { a: 1, b: 2, c: 3 };
let sum = 0;
for (const key of [ 'a', 'b', 'c', 'd' ]) sum += table[key] ?? 10;
for (const key in table) sum += table[key];
same('by name', [ sum, 'a' in table, JSON.stringify(table), { ...table, d: 4 } ], [ 22, true, '{"a":1,"b":2,"c":3}', { a: 1, b: 2, c: 3, d: 4 } ]);
const deleted = { a: 1, b: 2 };
delete deleted.a;
same('deleted', [ deleted.a === undefined, 'a' in deleted, deleted.b ], [ true, false, 2 ]);
const optional = { a: { b: 1 } };
same('optional', [ optional?.a.b, optional.a?.b, optional.c?.b === undefined ], [ 1, 1, true ]);
const { a: taken, ...rest } = passed;
same('taken apart', [ taken, rest ], [ 5, { b: 3 } ]);
const outer = { inner: { n: 1 }, copy: null };
outer.copy = outer.inner;
outer.copy.n++;
same('inner object', [ outer.inner.n, outer.copy === outer.inner ], [ 2, true ]);
outer.inner = { n: 9 };
same('inner object replaced', [ outer.inner.n, outer.copy.n ], [ 9, 2 ]);

// more than properties
let log = '';
const accessors = { v: 1, get a() { log += 'get '; return this.v; }, set a(x) { log += 'set '; this.v = x; } };
accessors.a = accessors.a + 1;
same('accessors', [ accessors.v, log ], [ 2, 'get set ' ]);
const frozen = Object.freeze({ a: 1 });
same('frozen', [ (() => { 'use strict'; try { frozen.a = 2; } catch (e) { return e instanceof TypeError; } })(), frozen.a, frozen.b === undefined ], [ true, 1, true ]);
const base = { n: 'base', f() { return this.n; } }, derived = { __proto__: base, n: 'derived' };
same('prototypes', [ derived.f(), base.f() ], [ 'derived', 'base' ]);
const above = { up() { return super.toString === Object.prototype.toString; } };
same('super', above.up(), true);
const spread = { ...{ a: 1 }, b: 2 };
same('spread', spread.a + spread.b, 3);
const symbols = { [Symbol.iterator]: function* () { yield 1; } };
same('symbols', [ ...symbols ], [ 1 ]);
const twice = { a: 1, a: 2 };
same('twice', twice.a, 2);
const text = { toString() { return 'text'; }, n: 1 };
same('as text', [ `${text}`, text.n, `${text.toString()}` ], [ 'text', 1, 'text' ]);
const own = { a: 1 };
same('of all objects', [ own.hasOwnProperty('a'), own.toString(), typeof own.valueOf(), own.b === undefined ], [ true, '[object Object]', 'object', true ]);

// declared again, written before it is made
var again = { a: 1 };
var again = { b: 2 };
same('twice declared', [ again.a === undefined, again.b ], [ true, 2 ]);
{ function late() { return typeof late.a; } }
late.a = 1;
same('a function in a block', late(), 'number');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
