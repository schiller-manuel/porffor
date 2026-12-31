// generators made for the loop that goes over them
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = `${e.constructor.name}: ${e.stack}`; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const fails = f => { try { return f(); } catch (e) { return e.constructor.name + ' ' + e.message; } };

function* count(k) { for (let i = 0; i < k; i++) yield i; return 'end'; }
function* pairs(a, b) { for (const x of a) for (const y of b) yield { x, y }; }
function* several(k) { yield k; yield 'text' + k; yield k / 2; yield null; yield [ k ]; if (k > 1) return; yield -0 * k; }
function* nested(k) { const r = yield* count(k); yield r; yield* several(k); yield* pairs([ k ], 'ab'); }
function* endless() { let a = 0, b = 1; for (;;) { yield a; [ a, b ] = [ b, a + b ]; } }

test('a loop', '10 end', () => { let t = 0; for (const x of count(5 * n)) t += x; return t + ' ' + (t ? 'end' : ''); });
test('inside each other', '0,0 1,0 1,1 2,0 2,1 2,2', () => { const r = []; for (const x of count(n + 2)) for (const y of count(x + 1)) r.push([ x, y ]); return r.join(' '); });
test('left early', '0 1 1 2 3 5 8 13 | 0 2 4', () => {
  const r = [], s = [];
  for (const x of endless()) { if (x > 20 * n) break; r.push(x); }
  outer: for (const x of count(9)) for (const y of count(9)) { if (y > 0) continue outer; if (x > 5) break outer; if (x % 2 === 0) s.push(x + y); }
  return r.join(' ') + ' | ' + s.join(' ');
});
test('returned from', '3 none', () => { const f = k => { for (const x of count(5)) if (x === k) return x; return 'none'; }; return f(3 * n) + ' ' + f(9); });
test('thrown out of', 'RangeError 2 | TypeError inside | 0,1,2', () => {
  function* bad(k) { for (let i = 0; i < k; i++) yield i; throw new TypeError('inside'); }
  const r = [];
  return [ fails(() => { for (const x of count(5)) if (x > n) throw new RangeError(x); }), fails(() => { for (const x of bad(3)) r.push(x); }), r.join() ].join(' | ');
});
test('kinds', '1 text1 0.5 null 1 -0', () => { const r = []; for (const x of several(n)) r.push(Object.is(x, -0) ? '-0' : String(x)); return r.join(' '); });
test('nested', '0 1 end 2 text2 1 null 2 2a 2b', () => { const r = []; for (const x of nested(n + 1)) r.push(x && x.x ? x.x + x.y : String(x)); return r.join(' '); });
test('objects', '1a 1b 2a 2b | 6 1', () => { const r = []; for (const o of pairs([ n, 2 ], 'ab')) r.push(o); const s = r.map(o => o.x + o.y).join(' '); r[0].x += 5; return s + ' | ' + r[0].x + ' ' + r[1].x; });
test('spread', '0,1,2 3 0,1,x,0', () => [ [ ...count(3 * n) ], [ ...count(3) ].length, [ ...count(2), 'x', ...count(n) ] ].join(' '));
test('parameters are its own', '3 2 1 | 5', () => { function* down(k) { while (k) yield k--; } let k = 5; const r = []; for (const x of down(3 * n)) r.push(x); return r.join(' ') + ' | ' + k; });
test('variables live on', '1:a 3:ab 6:abc', () => { function* sums(l) { let t = 0, s = ''; for (let i = 0; i < l.length; i++) { t += l[i]; s += 'abc'[i]; yield t + ':' + s; } } const r = []; for (const x of sums([ n, 2, 3 ])) r.push(x); return r.join(' '); });
test('closures see the same variable', '0 1 2 | 3', () => { let calls = 0; function* g(k) { const next = () => ++calls; for (let i = 0; i < k; i++) { yield i; next(); } } const r = []; for (const x of g(3 * n)) r.push(x); return r.join(' ') + ' | ' + calls; });
test('closures made in it', '0,1,2 9', () => { function* g(k) { let t = 0; for (let i = 0; i < k; i++) { t += i; yield () => i; } yield () => t + 6; } const r = []; for (const f of g(3 * n)) r.push(f); return r.slice(0, 3).map(f => f()) + ' ' + r[3](); });
test('changed while it goes', '1 2 3 10 20 30', () => { const l = [ n, 2, 3 ]; function* g() { for (const x of l) yield x; } const r = []; for (const x of g()) { r.push(x); if (x < 4) l.push(x * 10); } return r.join(' '); });
test('over keys, maps and text', 'a b | k1 1 k2 2 | h é', () => {
  function* keys(o) { for (const k in o) yield k; }
  function* entries(m) { for (const [ k, v ] of m) { yield k; yield v; } }
  function* chars(s) { for (const c of s) yield c; }
  const a = [], b = [], c = [];
  for (const x of keys({ a: 1, b: n })) a.push(x);
  for (const x of entries(new Map([ [ 'k1', n ], [ 'k2', 2 ] ]))) b.push(x);
  for (const x of chars('hé' + (n > 1 ? 'x' : ''))) c.push(x);
  return [ a, b, c ].map(x => x.join(' ')).join(' | ');
});
test('with finally', 'made 0 closed | made 0 1 closed', () => { const log = []; function* g(k) { log.push('made'); try { for (let i = 0; i < k; i++) { log.push(i); yield i; } } finally { log.push('closed'); } } for (const x of g(3)) break; log.push('|'); for (const x of g(n + 1)); return log.join(' '); });
test('stops others it goes over', 'closed 1 | closed 2', () => { let closed = 0; const own = { [Symbol.iterator]: () => ({ next: () => ({ value: n, done: false }), return: () => { closed++; return {}; } }) }; function* g() { for (const x of own) yield x; } for (const x of g()) break; const r = 'closed ' + closed; for (const x of g()) { if (x) break; } return r + ' | closed ' + closed; });
test('itself inside', '1 2 3 4 5 6 7', () => { const t = d => d ? { l: t(d - 1), v: 0, r: t(d - 1) } : null; let k = 0; const number = o => { if (o) { number(o.l); o.v = ++k; number(o.r); } return o; }; function* walk(o) { if (o) { yield* walk(o.l); yield o.v; yield* walk(o.r); } } const r = []; for (const x of walk(number(t(n + 2)))) r.push(x); return r.join(' '); });
test('in a function that calls itself', '0 0,1 0,1,2', () => { const f = k => { const r = []; if (k) r.push(f(k - 1)); const mine = []; for (const x of count(k + 1)) { if (x === 1 && k > 1) f(k - 1); mine.push(x); } r.push(mine.join()); return r.join(' '); }; return f(n + 1); });
test('methods', '6 3,4,5 12', () => { class L { constructor(l) { this.l = l; } *each(add = 0) { for (const x of this.l) yield x + add; } *twice() { yield* this.each(); yield* this.each(); } sum(g) { let t = 0; for (const x of g) t += x; return t; } } const l = new L([ n, 2, 3 ]); return [ l.sum(l.each()), [ ...l.each(2) ], l.sum(l.twice()) ].join(' '); });
test('one of several', '0,1 | a1 b', () => { function* other(k) { yield 'a' + k; yield 'b'; } const f = k => { const r = []; for (const x of (k ? count : other)(k ? 2 : n)) r.push(x); return r; }; return f(1) + ' | ' + f(0).join(' '); });
test('made before', '1 2 | 3 4 | ', () => { const g = count(5); g.next(); const f = () => g, r = []; for (const x of f()) { r.push(x); if (x === 2) break; } const h = count(5), t = []; for (let i = 0; i < 3; i++) h.next(); for (const x of h) t.push(x); return r.join(' ') + ' | ' + t.join(' ') + ' | ' + [ ...g ].join(' '); });
test('nothing in it', '0 undefined', () => { function* none() { } let k = 0; for (const x of none()) k++; const f = function* () { return yield* none(); }; return k + ' ' + f().next().value; });
test('defaults and patterns', '3 1 7 | 1 2 3', () => { function* g({ a, b = 7 }, [ c ] = [ 3 ], ...more) { yield c; yield a; yield b; yield* more; } const r = []; for (const x of g({ a: n })) r.push(x); const s = []; for (const x of g({ a: 2, b: 3 }, [ n ])) s.push(x); return r.join(' ') + ' | ' + s.join(' '); });
test('defaults fail at the call', 'TypeError', () => { function* g({ a }) { yield a; } try { for (const x of g(n > 5 ? {} : null)); } catch (e) { return e.constructor.name; } });
test('in a coroutine', '0 1 2 | a0 a1', () => { function* outer(k) { for (const x of count(k)) { yield x; } } const g = outer(3 * n), r = [ g.next().value, g.next().value, g.next().value ]; function* mapped() { for (const x of count(2)) yield 'a' + x; } return r.join(' ') + ' | ' + [ mapped() ].flatMap(x => [ ...x ]).join(' '); });
test('begun before others', '1 3 | 1 0,1 | 0 0 1 1', () => {
  function* sum(k) { const x = count(k); yield 1; let t = 0; for (const y of x) t += y; yield t; }
  function* list(k) { const x = count(k); yield 1; yield [ ...x ]; }
  function* sums(k) { for (let i = 1; i <= k; i++) { const x = count(i); yield i - 1; let t = 0; for (const y of x) t += y; yield t; } }
  let s = '';
  for (const x of sum(n + 2)) s += x + ' ';
  s += '| ';
  for (const x of list(n + 1)) s += x + ' ';
  s += '|';
  for (const x of sums(n + 1)) s += ' ' + x;
  return s;
});
test('Array.from', '0,1,2 |  | 0 1 0 0,1,2,end,3 | TypeError inside 2 | 3 0,1,2 | 0 | 6 0,1', () => {
  function* bad(k) { for (let i = 0; i < k; i++) { left = k - i; yield i; } throw new TypeError('inside'); }
  function* inner(k) { for (const x of Array.from(count(k))) yield x; yield* Array.from(count(1)); yield Array.from(nested(3 * n)).slice(0, -6); }
  let left = 9;
  const few = [], sizes = Array.from(count(n + 2)), at = k => Array.from(k > 1 ? count(k) : several(k));
  for (let i = 0; i < 3 * n; i++) few.push(...Array.from(count(i)).filter(x => x !== 1));
  return [ Array.from(count(3 * n)), Array.from(count(n - 1)), Array.from(inner(n + 1)).join(' '), fails(() => Array.from(bad(2))) + ' ' + (left + n), sizes.length + ' ' + sizes, few.slice(1), at(n).length + ' ' + at(n + 1) ].join(' | ');
});
test('Array.from and itself', 'abc acb bac bca cab cba', () => { const perms = l => l.length < 2 ? [ l ] : Array.from(each(l)); function* each(l) { for (const i of count(l.length)) for (const p of perms(l.filter((_, k) => k !== i))) yield [ l[i], ...p ]; } return perms([ 'a', 'b', 'c' ]).map(x => x.join('')).join(' '); });
test('text grows', '0 01 012 0123', () => { function* g() { let s = ''; for (let i = 0; i < 4 * n; i++) { s += i; yield s; } } const r = []; for (const x of g()) r.push(x); return r.join(' '); });
test('a big frame', '780 40', () => { function* g(k) { let [ a, b, c, d, e ] = [ 1.5, 2, 'x', null, { v: 1 } ], t = 0; for (let i = 0; i < k; i++) { t += i; yield t; e = { v: e.v + 1 }; a += b; c += 'y'; } yield c.length - 1 + (d ?? 0) + (a - a) + (e.v - k - 1); } let last = 0, k = 0, one = 0; for (const x of g(40 * n)) { one = last; last = x; k++; } return one + ' ' + last; });

(async () => {
  const r = [];
  for (const x of count(3 * n)) { await null; r.push(x); }
  async function* later(k) { for (const x of count(k)) { yield x; await null; r.push('-' + x); } }
  for await (const x of later(2)) r.push(x);
  for await (const x of count(2)) r.push(x);
  test('across await', '0 1 2 0 -0 1 -1 0 1', () => r.join(' '));
  const begun = async k => { const x = count(k); await null; let t = 0; for (const y of x) t += y; return t; };
  async function* sums(k) { const x = count(k); yield 1; let t = 0; for (const y of x) t += y; yield t; }
  const s = [ await begun(n + 2) ];
  for await (const x of sums(n + 3)) s.push(x);
  test('begun before await', '3 1 6', () => s.join(' '));
  process.exitCode = failed ? 1 : 0;
})();
