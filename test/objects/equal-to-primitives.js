// == asks objects with the hint "default"
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const hints = [];
const ask = { [Symbol.toPrimitive](hint) { hints.push(hint); return hint === 'default' ? 1 : 2; } };
const eq = (a, b) => a == b, ne = (a, b) => a != b;
is(eq(ask, 1), true, 'object and number');
is(eq(1, ask), true, 'number and object');
is(ne(ask, 2), true, 'object and another number');
is(eq(ask, '1'), true, 'object and text');
is(eq(true, ask), true, 'boolean and object');
is(eq(ask, null), false, 'object and null');
is(eq(ask, undefined), false, 'object and undefined');
is(eq(ask, ask), true, 'the same object');
is(ask == 1, true, 'in place');
is(hints.join(), 'default,default,default,default,default,default', 'hints');
hints.length = 0;
is(ask < 2, false, '<'); is(+ask, 2, '+'); is(ask + 1, 2, 'sum'); is(`${ask}`, '2', 'text'); is(ask * 1, 2, '*');
is(hints.join(), 'number,number,default,string,number', 'other hints');

// dates are text by default, also with another way to be one
const d = new Date(86400000);
is(eq(d, String(d)), true, 'date and text');
is(eq(d, 86400000), false, 'date and number');
is(eq(String(d), d), true, 'text and date');
const odd = new Date(5);
Object.defineProperty(odd, Symbol.toPrimitive, { value: hint => (hints.push(hint), 7) });
hints.length = 0;
is(eq(odd, 7), true, 'date with its own way');
is(hints.join(), 'default', 'hint of a date');

// the order of what is called
const calls = [];
const both = { valueOf() { calls.push('valueOf'); return {}; }, toString() { calls.push('toString'); return '3'; } };
is(eq(both, 3), true, 'text of an object');
is(calls.join(), 'valueOf,toString', 'order');
class Money { constructor(x) { this.x = x; } valueOf() { return this.x; } }
is(eq(new Money(5), 5), true, 'class'); is(new Money(5) == 5, true, 'class in place'); is(new Money(5) == 6, false, 'class in place');
for (const bad of [ { [Symbol.toPrimitive]: 1 }, { [Symbol.toPrimitive]: () => ({}) }, { valueOf: null, toString: null } ]) {
  let e;
  try { eq(bad, 1); } catch (x) { e = x; }
  is(e?.constructor, TypeError, 'no primitive');
}
console.log('ok');
