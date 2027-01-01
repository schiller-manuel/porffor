// functions reading let, const and class before and after their declaration has run
let failed = 0;
const test = (name, want, fn) => {
  const out = [];
  const log = f => { try { const v = f(); out.push(typeof v === 'function' ? 'function' : String(v)); } catch (e) { out.push(e instanceof ReferenceError ? 'early' : e.name); } };
  try { fn(log); } catch (e) { out.push('! ' + e.name); }
  if (out.join() !== want) { failed++; console.log(`${name}: got ${out.join()}, want ${want}`); }
};

test('made right after', '1,2,2', log => { let c = 0; const f = () => ++c; log(f); log(f); log(() => c); });
test('made before, called after', '5', log => { const f = () => c; let c = 5; log(f); });
test('made and called before', 'early,early,5', log => { const f = () => c; log(f); log(() => c); let c = 5; log(f); });
test('declared, called before', 'early,early,7', log => { log(f); log(() => f()); const c = 7; function f() { return c; } log(f); });
test('declared, called by one called before', 'early,7', log => { log(g); const c = 7; log(g); function g() { return f(); } function f() { return c; } });
test('typeof before', 'early,number', log => { const f = () => typeof c; log(f); const c = 1; log(f); });
test('assigned before', 'early,3,1', log => { const f = () => c = 3; log(f); let c = 1; const g = () => c; log(f); c = 1; log(g); });
test('no value', 'undefined,1', log => { let c; const f = () => c; log(f); c = 1; log(f); });

test('function calling itself', '120,function', log => { const f = n => n < 2 ? 1 : n * f(n - 1); log(() => f(5)); log(() => f); });
test('named otherwise', '6', log => { const f = function g(n) { return n < 2 ? 1 : n * f(n - 1); }; log(() => f(3)); });
test('methods', '3,3,4', log => {
  const o = { n: 3, get() { return o.n; }, arrow: () => o.n, get next() { return o.n + 1; } };
  log(() => o.get()); log(o.arrow); log(() => o.next);
});
test('in a list', '2,2', log => { const a = [ () => a.length, [ () => a.length ] ]; log(a[0]); log(a[1][0]); });
test('one of two', '1,2', log => { for (const x of [ true, false ]) { const f = x ? n => n ? f(0) : 1 : n => n ? f(0) : 2; log(() => f(1)); } });

test('called in the initial value', 'early,early,4', log => {
  const call = f => { log(f); return 4; };
  const a = call(() => a), b = { m: () => b, n: call(() => b) };
  log(() => a);
});
test('called in the initial value of a list', 'early,early,1', log => { const call = f => { log(f); return f; }; const a = [ call(() => a.length), call(() => a[0]) ].slice(1); log(() => a.length); });
test('kept, then called in the initial value', 'early,2', log => { const keep = []; const a = (keep.push(() => a), log(keep[0]), 2); log(keep[0]); });
test('called by a computed name', 'early,function', log => { const o = { m() { return o; }, [log(() => o)]: 1 }; log(() => o.m); });
test('called where it is made', '! ReferenceError', log => { const a = (() => a)(); log(() => a); });
test('used by its own value', '! ReferenceError', log => { let a = a; log(() => a); });

test('class', 'function,early,function', log => { class A { m() { return A; } } log(() => new A().m()); log(() => B); class B {} log(() => B); });
test('class used by its static parts', 'function,early,function', log => { const f = () => A; class A { static x = log(() => A); static { log(f); } } log(f); });
test('class made in its own value', 'early,function', log => { const A = class { static x = log(() => A); m() { return A; } }; log(() => new A().m()); });

test('in cases', '1,early,5,5', log => {
  const pick = n => { switch (n) { case 0: let w = 1; log(() => w); break; case 1: log(() => w); w: for (;;) break w; break; default: w = 5; log(() => w); } };
  pick(0); pick(1);
  const other = n => { switch (n) { case 0: let w; case 1: w = 5; log(() => w); return () => w; } };
  log(other(0));
});
test('in cases, never declared', 'early,! ReferenceError', log => { switch (1) { case 0: let w = 1; case 1: log(() => w); w = 2; } });

test('parameters', '1,early,3', log => {
  const f = (a = () => b, b = 1) => a(), g = (a = (() => b)(), b = 1) => a, h = (a, b = () => a) => b();
  log(() => f()); log(() => g()); log(() => h(3));
});
test('patterns', '2,early,9,2', log => {
  const { a, b = () => a } = { a: 2 }; log(b);
  const make = () => { const { c = (() => d)(), d = 2 } = {}; return c; }; log(make);
  const { e = () => g, g = 9 } = {}; log(e);
  const [ h, i = () => h ] = [ 2 ]; log(i);
});

test('each round has its own', '0,1,2,early,early,early', log => {
  const keep = [];
  for (let i = 0, f = () => i; i < 3; i++) { keep.push(() => i); if (i === 9) log(f); }
  keep.forEach(log);
  for (const x of [ 1, 2, 3 ]) { log(() => y); const y = x; }
});
test('loop heads', 'early,1,2', log => {
  log(() => { for (const x of [ () => x, x ]) return x; });
  for (const x of [ 1, 2 ]) { const f = () => x; log(f); }
});
test('from the round before', '0,early,1,early', log => {
  let last = null;
  for (let i = 0; i < 2; i++) { if (last) last = null; const early = () => v; if (i > 0) log(early); const v = i; log(() => v); if (i > 0) break; }
  { const f = () => z; log(f); { const z = 1; } const z = 2; }
});
test('in try', 'early,3', log => { try { const f = () => c; log(f); const c = 3; log(f); throw 1; } catch {} });

const later = () => top;
test('top level, before', 'early', log => log(later));
let top = 8;
test('top level, after', '8', log => log(later));

const suspended = [];
function* values() { const f = () => v; suspended.push(f); yield 1; const v = 2; yield v; }
const it = values();
it.next();
test('generator, before', 'early', log => log(suspended[0]));
it.next();
test('generator, after', '2', log => log(suspended[0]));

if (failed) throw new Error(`${failed} failed`);
