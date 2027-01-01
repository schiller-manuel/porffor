// functions held by const, let and var, called from where they are declared, from inner functions and before they are there
let failed = 0;
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
const early = 'ReferenceError';

// before the declaration
test('same function', early, () => { f(); const f = () => 1; });
test('inner function', early, () => { const g = () => f(); g(); const f = () => 1; });
test('inner function, capture', early, () => { let k = 1; const g = () => f(); g(); const f = () => k; });
test('declared function', early, () => { function g() { return f(); } g(); const f = () => 1; });
test('declared function behind it', early, () => { g(); const f = () => 1; function g() { return f(); } });
test('declared functions behind it', early, () => { g(); const f = () => 1; function h() { return f(); } function g() { return h(); } });
test('declared function in a closure', early, () => { const start = () => g(); start(); const f = () => 1; function g() { return f(); } });
test('declared function behind it, called later', '1', () => { const f = () => 1; return g(); function g() { return f(); } });
test('declared functions that call each other', '12', () => { const f = x => x + 1; return g(3); function h(n) { return f(n) + g(n - 1); } function g(n) { return n < 0 ? 2 : h(n); } });
test('declared function in a block', early, () => { { g(); const f = () => 1; function g() { return f(); } } });
test('declared function in a block, called later', '1', () => { { const f = () => 1; const x = g(); function g() { return f(); } return x; } });
test('let', early, () => { const g = () => f(); g(); let f = () => 1; });
test('new', early, () => { const g = () => new F(); g(); const F = function () { this.x = 1; }; });
test('own name', early, () => { const g = () => f(); g(); const f = function me() { return typeof me; }; });
test('value kept', early, () => { const g = () => f(); g(); const f = () => 1; return [ f ]; });
test('var', 'TypeError', () => { const g = () => f(); g(); var f = () => 1; });
test('var, same function', 'TypeError', () => { f(); var f = () => 1; });
test('var, declared function', 'TypeError', () => { g(); var f = () => 1; function g() { f(); } });
test('var in a branch', 'TypeError', () => { const g = () => f(); if (failed > 100) { var f = () => 1; } g(); });
test('var in a branch without a block', 'TypeError', () => { const g = () => f(); if (failed > 100) var f = () => 1; g(); });
test('var after it', '1', () => { var f = () => 1; const g = () => f(); return g(); });
test('field', early, () => { class A { x = f(); } new A(); const f = () => 1; });
test('field, made later', '1', () => { class A { x = f(); } const f = () => 1; return new A().x; });
test('static field', early, () => { class A { static x = f(); } const f = () => 1; });
test('caught', '1', () => { const g = () => f(); let x; try { x = g(); } catch { x = 0; } const f = () => 1; return x || g(); });

// variables with more than one function
test('var twice', '1,2,2', () => { var f = () => 1; const a = f(), g = () => f(); var f = () => 2; return [ a, f(), g() ]; });
test('var twice, closure between', '1,2', () => { var f = () => 1; const g = () => f(), a = g(); var f = () => 2; return [ a, g() ]; });
test('var of a param', '5,1', () => { const h = function (f) { const a = f(); var f = () => 1; return [ a, f() ]; }; return h(() => 5); });
test('var of a declared function', '1,1', () => { const a = f(); var f = () => 1; return [ a - 1, f() ]; function f() { return 2; } });
test('written', '1,2', () => { let f = () => 1; const g = () => f(), a = g(); f = () => 2; return [ a, g() ]; });
test('written by a pattern', '1,2', () => { let f = () => 1; const g = () => f(), a = g(); [ f ] = [ () => 2 ]; return [ a, g() ]; });
test('written by a loop', '1,3', () => { let f = () => 1; const g = () => f(), a = g(); for (f of [ () => 2, () => 3 ]); return [ a, g() ]; });
test('written with ||=', '1', () => { let f = () => 1; const g = () => f(); f ||= () => 2; return g(); });
test('const written', 'TypeError,1', () => { const f = () => 1, g = () => { f = 2; }; try { g(); } catch (e) { return [ e.constructor.name, f() ]; } });

// recursion
test('recursion', '120', () => { const f = n => n < 2 ? 1 : n * f(n - 1); return f(5); });
test('recursion with a capture', '14', () => { let sum = 0; const f = n => { sum += n; if (n > 0) f(n - 1); }; f(4); return sum + 4; });
test('each other', 'true,false', () => { const even = n => n === 0 ? true : odd(n - 1), odd = n => n === 0 ? false : even(n - 1); return [ even(10), even(7) ]; });
test('each other, with captures', '3,2', () => {
  let a = 0, b = 0;
  const f = n => { a++; if (n > 0) g(n - 1); };
  const g = n => { b++; if (n > 0) f(n - 1); };
  f(4);
  return [ a, b ];
});
test('each other, also values', '8', () => { const list = []; const f = n => { if (n > 0) g(n - 1); }; const g = n => { list.push(f, g); if (n > 0) f(n - 1); }; f(7); return list.filter((x, i) => x === (i % 2 ? g : f)).length; });
test('activations', '0,1,2,3', () => { const out = []; const outer = n => { const mine = () => n; const get = () => mine(); if (n > 0) outer(n - 1); out.push(get()); }; outer(3); return out; });
test('activations kept', '3,2,1,0', () => { const out = []; const outer = n => { const mine = () => n; out.push(() => mine()); if (n > 0) outer(n - 1); }; outer(3); return out.map(f => f()); });

// from deeper functions, with this and arguments of others between
test('three deep', '6', () => { let a = 1; const f = x => x + a; const g = () => { let b = 2; const h = () => { let c = 3; const i = () => f(b + c); return i(); }; return h(); }; return g(); });
test('a function between without captures', '1', () => { const f = () => 1; const g = () => () => () => f(); return g()()(); });
test('this of an arrow', '7', () => { const o = { v: 7, m() { const f = () => this.v; const g = function () { return f(); }; return g(); } }; return o.m(); });
test('arguments of the outer function', '2,b', () => { const h = function () { const f = () => arguments.length + ',' + arguments[1]; const g = () => f(); return g(); }; return h('a', 'b'); });
test('own arguments', '3,1,3', () => { const f = function (a) { return [ arguments.length, a, arguments[2] ]; }; const g = () => f(1, 2, 3); return g(); });
test('rest and defaults', '1,5,2,3,4', () => { const f = (a, b = a + 4, ...c) => [ a, b, c ]; const g = () => f(1, undefined, 2, 3, 4); return g(); });
test('spread', '1,2,', () => { const f = (a, b, c) => [ a, b, c ]; const g = x => f(...x); return g([ 1, 2 ]); });
test('missing arguments', ',', () => { const f = (a, b) => [ a, b ]; const g = () => f(); return g(); });
test('order of arguments', 'a,b,c', () => { const out = []; const f = () => out; const t = x => { out.push(x); return x; }; const g = () => f(t('a'), t('b'), t('c')); return g(); });
test('optional', '1', () => { const f = () => 1; const g = () => f?.(); return g(); });
test('call and apply', '3,3,3', () => { const f = function (a) { return this.v + a; }; const g = () => [ f.call({ v: 1 }, 2), f.apply({ v: 2 }, [ 1 ]), f.bind({ v: 0 })(3) ]; return g(); });
test('one value', 'true,2', () => { const f = () => 1; f.n = 0; const g = () => { f.n++; f(); return f; }; return [ g() === g(), f.n ]; });
test('names', 'f,me', () => { const f = () => 1, g = function me() {}; const h = () => { f(); g(); return [ f.name, g.name ]; }; return h(); });

// one that calls itself, next to variables other functions use: it has no place among those
test('calls itself, var', '3,9', () => { let far = 4; const make = () => { var f = n => n > 0 ? f(n - 1) + 1 : 0; let near = 5; return () => [ f(3), near + far ].join(); }; return make()(); });
test('calls itself, let and const', '3,2,9', () => { let far = 4; const make = () => { let f = n => n > 0 ? f(n - 1) + 1 : 0; const g = n => n > 0 ? g(n - 1) + 1 : 0; let near = 5; return () => [ f(3), g(2), near + far ].join(); }; return make()(); });
test('calls itself, var with captures', '7,4,9', () => { let far = 4; const make = () => { let near = 5; var f = n => n > 0 ? f(n - 1) + 1 : near; f(1); const get = () => near + far; return () => [ f(2), far, get() ].join(); }; return make()(); });
test('calls itself, var, called before', 'TypeError,2,9', () => { let far = 4; const make = () => { let first; try { first = call(); } catch (e) { first = e.constructor.name; } var f = n => n > 0 ? f(n - 1) + 1 : 0; function call() { return f(2); } let near = 5; return () => [ first, call(), near + far ].join(); }; return make()(); });
test('calls itself, var, many of them', '1999000,2000', () => {
  const make = seed => { var end = node => node.in ? end(node.in) : node; const list = [], kept = { seed }; return { add(x) { list.push(end(x)); return kept.seed; }, count: () => list.length }; };
  const all = [];
  for (let i = 0; i < 2000; i++) { const m = make(i); m.waste = []; for (let j = 0; j < 40; j++) m.waste.push({ j }); m.waste = null; all.push(m); }
  return [ all.reduce((sum, m) => sum + m.add({ in: { in: { name: 'x' } } }), 0), all.reduce((sum, m) => sum + m.count(), 0) ];
});

// constructors
test('constructor', '4,true,F', () => { const F = function (x) { this.x = x; }; F.prototype.twice = function () { return this.x * 2; }; const g = () => new F(2); return [ g().twice(), g() instanceof F, g().constructor.name ]; });
test('constructor with new.target', 'true,false', () => { const F = function () { return { made: new.target === F }; }; const g = () => [ new F().made, F().made ]; return g(); });
test('constructor that is only called', '3', () => { const F = function () { this.x = 3; }; const g = () => new F(); return g().x; });
test('arrow as a constructor', 'TypeError', () => { const f = () => 1; const g = () => new f(); return g(); });

// loops
test('loop', '0,1,2', () => { const out = []; for (let i = 0; i < 3; i++) { const f = () => i; const g = () => f(); out.push(g); } return out.map(x => x()); });
test('loop, of the last pass', '0,0,1', () => { const out = []; let last = null; for (let i = 0; i < 3; i++) { out.push(last ? last() : 0); const f = () => i; last = () => f(); } return out; });
test('loop, values', 'true,true', () => { const out = []; for (let i = 0; i < 2; i++) { const f = () => i; const g = () => f; f(); out.push(g() === f && g()() === i); } return out; });
test('loop, let', '0,10,1,11', () => { const out = []; for (let i = 0; i < 2; i++) { let f = () => i; const g = () => f(); out.push(g()); f = () => i + 10; out.push(g()); } return out; });
test('loop without captures', '1,1', () => { const out = []; for (let i = 0; i < 2; i++) { const f = () => 1; const g = () => f(); out.push(g); } return out.map(x => x()); });
test('loop, functions that call each other', '2,1,0', () => { const out = []; for (let i = 0; i < 3; i++) { const f = n => n > 0 ? g(n - 1) : i; const g = n => n > 0 ? f(n - 1) : 2 - i; if (i % 2) out.push(() => f(4)); else out.push(() => g(4)); } return out.map(x => x()); });
test('loop, declared functions', '1,2,3', () => { const out = []; for (let i = 0; i < 3; i++) { function f() { return 1; } const g = () => f() + h(); function h() { return i; } out.push(() => g()); } return out.map(x => x()); });
test('loop, each other and the iteration', '5,9', () => { const out = []; for (let i = 0; i < 2; i++) { let c = 0; const even = n => (c++, n === 0 || odd(n - 1)), odd = n => (c += i, n !== 0 && even(n - 1)); even(4); odd(3); out.push(c); } return out; });
test('loop, declared and held', '7,6,8,6', () => { const out = []; for (let i = 0; i < 2; i++) { function d(x) { return h(x) + i; } const h = x => x + 1; const e = x => d(x + 1); out.push(e, h); } return out.map(f => f(5)); });
test('loop in a loop', '3,13,4,14', () => { const out = []; for (let i = 0; i < 2; i++) { const a = x => x + i; for (let j = 0; j < 2; j++) { const b = () => a(j * 10); const c = x => x * 3; out.push(() => b() + c(1)); } } return out.map(f => f()); });
test('loop, in a class', '1,6,1,12,2,7,2,13', () => { const out = []; for (let i = 0; i < 2; i++) { const f = x => x + i, s = x => x + 1; class A { v = f(1); w = () => f(2) + s(3); static z = s(i); m() { return f(5) + s(6); } } const a = new A(); out.push(a.v, a.w(), A.z, a.m()); } return out; });
test('loop, generators', '0,5,1,5', () => { const out = []; for (let i = 0; i < 2; i++) { const f = function* () { yield i; yield 5; }; const g = () => [ ...f() ]; out.push(g); } return out.map(f => f()); });
test('for head', '1', () => { for (const f = () => 1, g = () => f(); ;) return g(); });
test('switch', '1', () => { switch (1) { case 0: case 1: const f = () => 1; const g = () => f(); return g(); } });
test('switch, not reached', 'true', () => { let k = 0; try { switch (1) { case 0: let f = () => k; case 1: const g = () => f(); return g(); } } catch (e) { return e instanceof Error; } });
test('finally', '1,2', () => { const out = []; try { const f = () => 1; const g = () => f(); out.push(g()); throw 0; } catch { const f = () => 2; const g = () => f(); out.push(g()); } finally { return out; } });

// other kinds
test('generator', '1,2,3', () => { let k = 1; const f = function* (n) { while (n-- > 0) yield k++; }; const g = () => [ ...f(3) ]; return g(); });
test('generator between', '1,2', () => { let k = 0; const f = () => ++k; const g = function* () { yield f(); yield f(); }; return [ ...g() ]; });
test('method', '5', () => { const f = x => x + 1; class A { m() { return f(4); } } return new A().m(); });
test('static block', '1', () => { const f = () => 1; class A { static x; static { const g = () => f(); this.x = g(); } } return A.x; });
test('static block with a declared function', early, () => { class A { static { g(); const f = () => 1; function g() { return f(); } } } });
test('names of outer variables', '1,2,1', () => { const f = () => 1; const g = () => { const f = () => 2; const h = () => f(); return h(); }; const h = () => f(); return [ f(), g(), h() ]; });
test('param of that name', '3', () => { const f = () => 1; const g = f => (() => f())(); return g(() => 3); });

const order = [];
(async () => {
  let k = 1;
  const f = async x => { order.push(x + k); await null; k++; return x; };
  const g = () => f(10);
  order.push(await g(), await f(20));
  test('async', '11,22,10,20', () => order);

  if (failed > 0) throw new Error(failed + ' failed');
})();

// of the program itself
test('program, closure', early, () => later(1));
const later = x => x + 2;
test('program, const', '3', () => later(1));
var old = function (x) { return x + 1; };
const callsOld = () => old(1);
test('program, var', '2', callsOld);
const isEven = n => n === 0 ? true : isOdd(n - 1);
const isOdd = n => n === 0 ? false : isEven(n - 1);
test('program, each other', 'true', () => isEven(8));
test('program, values', 'isEven,isOdd', () => [ isEven, isOdd ].map(f => f.name));
