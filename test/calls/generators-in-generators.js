// generators that go over others, or themselves, while they give something
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = `${e.constructor.name}: ${e.message}`; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const all = g => { const r = []; for (const x of g) r.push(x); return r.join(' '); };
const steps = (g, k, ...sent) => { const r = []; for (let i = 0; i < k; i++) { const { value, done } = g.next(sent[i]); r.push(done ? `(${value})` : value); if (done) break; } return r.join(' '); };

const tree = d => d ? { l: tree(d - 1), v: d + n - 1, r: tree(d - 1) } : null;
function* walk(o) { if (o) { yield* walk(o.l); yield o.v; yield* walk(o.r); } }
function* paths(o, path = '') { if (!o) return 1; const a = yield* paths(o.l, path + 'l'); yield path + o.v; const b = yield* paths(o.r, path + 'r'); return a + b; }
function* doubled(o, by = 1.5) { if (!o) return; for (const x of doubled(o.l, by)) yield x + 1; yield o.v * by; for (const x of doubled(o.r, by)) yield x - 1; }
function* perms(a, k = a.length) { if (k <= 1) yield a.join(''); else for (let i = 0; i < k; i++) { yield* perms(a, k - 1); const j = k % 2 ? 0 : i; [ a[j], a[k - 1] ] = [ a[k - 1], a[j] ]; } }
function* list(k) { if (k) { yield k; yield* list(k - 1); } }
function* count(k) { for (let i = 0; i < k; i++) yield i; return 'end' + k; }

test('itself twice', '1 2 1 3 1 2 1', () => { let s = ''; for (const x of walk(tree(3))) s += (s && ' ') + x; return s; });
test('left early', '1 2 1 3 | 4', () => { const r = []; for (const x of walk(tree(4))) { r.push(x); if (x === 3) break; } let t = 0; for (const x of walk(tree(3))) { if (x > 2) break; t += x; } return r.join(' ') + ' | ' + t; });
test('what it returns', 'll1 l2 lr1 3 rl1 r2 rr1 8', () => { function* f() { const k = yield* paths(tree(3)); yield k; } let s = ''; for (const x of f()) s += (s && ' ') + x; return s; });
test('in a loop', '3.5 4 1.5 4.5 1.5 2 -0.5', () => all(doubled(tree(3))));
test('with an array', 'abc bac cab acb bca cba', () => all(perms([ 'a', 'b', n > 1 ? 'x' : 'c' ])));
test('deep', '45150 300', () => { let t = 0, k = 0; for (const x of list(300)) { t += x; k++; } return t + ' ' + k; });
test('spread', '1,2,1 1,2,3 3', () => { const a = [ ...walk(tree(2)) ], b = [ ...new Set([ ...walk(tree(3)) ]) ]; return a + ' ' + b + ' ' + Math.max(...walk(tree(3))); });
test('each other', '(1(2 3)()4) 6', () => {
  let depth = 0;
  function* value(x) { if (Array.isArray(x)) yield* items(x); else yield String(x); }
  function* items(l) { depth++; yield '('; let first = true; for (const x of l) { if (!first && !Array.isArray(x) && l.length === 2) yield ' '; first = false; yield* value(x); } yield ')'; }
  let s = '';
  for (const x of value([ n, [ 2, 3 ], [], 4 ])) s += x;
  let t = 0;
  for (const x of value([ [ [ n ] ], [ 5 ] ])) if (+x) t += +x;
  return s + ' ' + t;
});
test('methods and own iterators', '1 2 3 4 5 6 7 | 28 | 7 6 5 4 3 2 1', () => {
  let k = 0;
  class Node { constructor(l, r) { this.l = l; this.v = 0; this.r = r; } *[Symbol.iterator]() { if (this.l) yield* this.l; yield this.v; if (this.r) yield* this.r; } *back() { if (this.r) yield* this.r.back(); yield this.v; if (this.l) yield* this.l.back(); } }
  const make = d => d ? new Node(make(d - 1), make(d - 1)) : null, t = make(n + 2), number = o => { if (o) { number(o.l); o.v = ++k; number(o.r); } };
  number(t);
  let s = 0;
  for (const x of t) s += x;
  return [ ...t ].join(' ') + ' | ' + s + ' | ' + all(t.back());
});
test('closures and text live on', 'a ab abc | 3 2 1', () => {
  const made = [];
  function* grow(s, k) { const mine = s + 'abc'[s.length]; made.push(() => k); yield mine; if (k > 1) yield* grow(mine, k - 1); made.push(() => mine); }
  const r = all(grow('', 2 + n));
  return r + ' | ' + made.slice(0, 3).map(f => f()).join(' ');
});
test('thrown inside', 'RangeError deep | 3 2 1 | done', () => {
  function* bad(k) { yield k; if (k === 1) throw new RangeError('deep'); yield* bad(k - 1); }
  const r = [];
  let e;
  try { for (const x of bad(2 + n)) r.push(x); } catch (x) { e = x; }
  function* safe() { try { yield* bad(n); } catch { yield 'done'; } }
  const s = [];
  for (const x of safe()) s.push(x);
  return `${e.constructor.name} ${e.message} | ${r.join(' ')} | ${s[1]}`;
});

// started here and there with next()
test('in one asked by hand', '1 2 1 3 | 1 2 1 (undefined)', () => { function* outer(d) { yield* walk(tree(d)); } return steps(outer(3), 4) + ' | ' + steps(outer(2), 9); });
test('several at once', '1 0 2 1 1 2 3 (end3)', () => { function* a() { yield* walk(tree(3)); } function* b() { return yield* count(3); } const x = a(), y = b(), r = []; for (let i = 0; i < 4; i++) { r.push(x.next().value); const z = y.next(); r.push(z.done ? `(${z.value})` : z.value); } return r.join(' '); });
test('loops with others around', '0:0 0:1 1:0 1:1 2:0 2:1 1 2 1 (3)', () => {
  function* outer(k) { let t = 0; for (const x of count(k)) { t++; for (const y of count(2)) yield x + ':' + y; } yield* walk(tree(2)); return t; }
  return steps(outer(2 + n), 20);
});
test('try around it', 'made 1 caught x closed 4 | made 1 2 1 closed | made 1 closed 9', () => {
  const log = [];
  function* outer(d) { try { log.push('made'); yield* walk(tree(d)); } catch (e) { log.push('caught ' + e); } finally { log.push('closed'); } return 4; }
  const a = outer(2);
  log.push(a.next().value);
  const t = a.throw('x').value;
  log.push(t, '|');
  for (const x of outer(2)) log.push(x);
  const b = outer(2);
  log.push('|');
  const first = b.next().value;
  log.push(first);
  const last = b.return(8 + n).value;
  log.push(last);
  return log.join(' ');
});
test('what next is given', 'a got 1 got 2 (3)', () => { function* inner() { const x = yield 'a'; const y = yield 'got ' + x; yield 'got ' + y; return 3; } function* outer() { return yield* inner(); } return steps(outer(), 5, 0, 1, 2); });
test('begun before', '0 1 2 1 | 5 0 1 (end2) | 7 1 1', () => {
  function* a(d) { const w = walk(tree(d)); yield 0; yield* w; }
  function* b(k) { const c = count(k); yield 5; return yield* c; }
  function* c(d) { const w = walk(tree(d)); yield 7; for (const x of w) if (x === 1) yield x; }
  return all(a(2)) + ' | ' + steps(b(2), 9) + ' | ' + all(c(2));
});
test('one inside another of the same', '1:1 1:2 1:1 2:1 2:2 2:1 1:1 1:2 1:1', () => { function* f(d) { for (const x of walk(tree(d))) for (const y of walk(tree(d))) yield x + ':' + y; } return all(f(2)); });
test('through many', '1024 6144', () => {
  function* a(k) { yield k; }
  function* b(k) { for (const x of a(k)) yield x; for (const x of a(k)) yield x + 1; }
  function* c(k) { for (const x of b(k)) yield x; for (const x of b(k)) yield x + 1; }
  function* d(k) { for (const x of c(k)) yield x; for (const x of c(k)) yield x + 1; }
  function* e(k) { for (const x of d(k)) yield x; for (const x of d(k)) yield x + 1; }
  function* f(k) { for (const x of e(k)) yield x; for (const x of e(k)) yield x + 1; }
  function* g(k) { for (const x of f(k)) yield x; for (const x of f(k)) yield x + 1; }
  function* h(k) { for (const x of g(k)) yield x; for (const x of g(k)) yield x + 1; }
  function* i(k) { for (const x of h(k)) yield x; for (const x of h(k)) yield x + 1; }
  function* j(k) { for (const x of i(k)) yield x; for (const x of i(k)) yield x + 1; }
  function* l(k) { for (const x of j(k)) yield x; for (const x of j(k)) yield x + 1; }
  let t = 0, m = 0;
  for (const x of l(n)) { t += x; m++; }
  return m + ' ' + t;
});
test('kept while others are made', '4554 511', () => {
  function* nodes(o) { if (o) { const name = 'n' + o.v, l = [ o.v ]; yield* nodes(o.l); yield { name, l, by: 1 }; yield* nodes(o.r); if (name !== 'n' + l[0]) throw new Error(name); } }
  let t = 0, k = 0, junk = [];
  for (const { name, l, by } of nodes(tree(9))) { for (let i = 0; i < 50; i++) junk.push({ name, i, s: name + i }); if (junk.length > 5000) junk = []; k += by; t += +name.slice(1) + l[0] * 4; }
  return t - k + ' ' + k;
});

(async () => {
  const r = [];
  for (const x of walk(tree(2))) { await null; r.push(x); }
  async function* later(d) { for (const x of walk(tree(d))) { yield x; await null; } }
  for await (const x of later(2)) r.push(x);
  const begun = async d => { const w = walk(tree(d)); await null; let t = 0; for (const x of w) t += x; return t; };
  r.push(await begun(3));
  test('across await', '1 2 1 1 2 1 11', () => r.join(' '));
  process.exitCode = failed ? 1 : 0;
})();
