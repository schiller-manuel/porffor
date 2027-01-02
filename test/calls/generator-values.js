// what goes into generators and comes out of them
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = `${e.constructor.name}: ${e.stack}`; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const show = x => Object.is(x, -0) ? '-0' : Array.isArray(x) ? `[${x.map(show)}]` : typeof x === 'string' ? `"${x}"` : typeof x === 'object' && x ? `{${Object.keys(x).map(k => k + ':' + show(x[k]))}}` : String(x);
const all = g => { const r = []; for (const x of g) r.push(show(x)); return r.join(' '); };
const steps = (g, ...sent) => [ g.next(), ...sent.map(x => g.next(x)) ].map(({ value, done }) => show(value) + (done ? '.' : '')).join(' ');

function* count(k) { for (let i = 0; i < k; i++) yield i; return 'end'; }
function* echo(first) { let got = yield first; while (got !== undefined) got = yield got; return first; }
function* mixed() { yield n; yield n + 0.5; yield -0 * n; yield 'text' + n; yield null; yield; yield n > 1; yield 10n; yield [ n ]; yield { n }; }
function* numbers() { yield n * -0; yield n / 3; yield 2 ** 31 * n; yield NaN; }

test('kinds', '1 1.5 -0 "text1" null undefined false 10 [1] {n:1}', () => all(mixed()));
test('numbers', '-0 0.3333333333333333 2147483648 NaN', () => all(numbers()));
test('results', '0 1 "end". undefined. undefined.', () => steps(count(n + 1), 0, 0, 0, 0));
test('sent', '5 6 "a" -0 null 5. undefined.', () => steps(echo(5), n + 5, 'a', -0 * n, null, undefined, 1));
test('sent before it began is lost', '1 2', () => { const g = echo(n); return [ g.next(7).value, g.next(2).value ].join(' '); });
test('sent through yield*', '1 "b" 3 "c" 1.', () => { function* outer() { return yield* echo(n); } return steps(outer(), 'b', 3, 'c', undefined); });
test('results of yield*', '1 11 0 1 "end" 7 8 undefined "x" "y".', () => {
  function* inner(k) { yield k; return k * 10; }
  function* outer() { const r = yield* inner(n); yield r + 1; yield yield* count(2); const u = yield* [ 7, 8 ]; yield u; yield* 'x'; return 'y'; }
  return steps(outer(), 0, 0, 0, 0, 0, 0, 0, 0, 0);
});
test('objects come out as they went in', 'true 4 {a:4}', () => { const o = { a: 3 }; function* g() { yield o; yield o; } const [ x, y ] = g(); x.a += n; return `${x === y && x === o} ${y.a} ${show(o)}`; });
test('objects sent in', '{a:2} 2', () => { const o = { a: 1 }; function* g() { const x = yield 0; x.a++; yield x; } const i = g(); i.next(); return show(i.next(o).value) + ' ' + o.a; });
test('returned early', '5. undefined. | undefined. 9. | 0 1', () => {
  const a = count(3), b = count(3), c = count(3), one = ({ value, done }) => show(value) + (done ? '.' : '');
  return [ one(a.return(5)), one(a.next()), '|', (b.next(), one(b.return())), one(b.return(9)), '|', c.next().value, c.next().value ].join(' ');
});
test('thrown into', 'in:1 RangeError undefined. | caught1 "after". | TypeError undefined.', () => {
  function* g(k) { if (k) try { yield 'in:' + n; } catch (e) { yield 'caught' + e; return 'after'; } else yield 'in:' + n; }
  const fails = f => { try { return f(); } catch (e) { return e.constructor.name; } };
  const a = g(0), b = g(1), c = g(1);
  return [ a.next().value, fails(() => a.throw(new RangeError())), steps(a), '|', (b.next(), b.throw(n).value), steps(b), '|', fails(() => c.throw(new TypeError())), steps(c) ].join(' ');
});
test('the object itself', 'object [object Generator] true true false 0 1 0', () => {
  const g = count(3), h = count(3);
  return [ typeof g, String(g), g[Symbol.iterator]() === g, g instanceof count, g === h, g.next().value, g.next().value, h.next().value ].join(' ');
});
test('properties', 'x 3 0,1,2 kept', () => { count.prototype.extra = () => 'x'; const g = count(3); g.own = 3; g.more = 'kept'; return [ g.extra(), g.own, [ ...g ], g.more ].join(' '); });
test('kept in objects and lists', '0 0 1 1 | 0,1 2,3', () => {
  const o = { a: count(9), b: count(9) }, l = [ o.a, o.b, o.a, o.b ];
  let r = l.map(g => g.next().value).join(' ');
  const g = count(4 * n), take = k => { const r = []; while (k--) r.push(g.next().value); return r; };
  return r + ' | ' + take(2) + ' ' + take(2);
});
test('one of several', '0 1 "end". | 1 "x" 1.', () => { const f = k => steps(k ? count(2) : echo(n), 'x', undefined); return f(n) + ' | ' + f(0); });
test('through unknown code', '0,1,2 3 2:1 1,2,3', () => [ Array.from(count(3)), new Set(count(3)).size, Object.fromEntries([ [ 2, n ] ].values())[2] && '2:' + n, Reflect.apply(Array.from, Array, [ count(3), x => x + n ]) ].join(' '));
test('running already', 'TypeError', () => { let g; const f = function* () { g.next(); yield 1; }; g = f(); try { g.next(); } catch (e) { return e.constructor.name; } });
test('this and arguments', '3 2 1,x 2', () => { const o = { v: 3, *g() { yield this.v; yield arguments.length; yield [ ...arguments ].join(); yield (() => arguments.length)(); } }; return [ ...o.g(n, 'x') ].join(' '); });
test('defaults are bound at the call', 'bound | 1', () => { let log = ''; function* g(a = (log += 'bound', n)) { log += 'ran'; yield a; } const i = g(); const r = log; return r + ' | ' + i.next().value; });
test('defaults that throw', 'early3 1', () => { const fails = () => { if (n) throw { text: 'early', code: n + 2 }; return 1; }; function* g(a = fails()) { yield a; } let r; try { g(); } catch (e) { r = e.text + e.code; } return r + ' ' + g(1).next().value; });
test('another next', '7 8 0,1,2', () => { const g = count(3), h = count(3); let k = 7; g.next = () => ({ value: k++, done: false }); return [ g.next().value, g.next().value, [ ...h ] ].join(' '); });
process.exitCode = failed ? 1 : 0;
