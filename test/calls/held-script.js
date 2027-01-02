// functions held by variables where with, eval or the global object can reach them
let failed = 0;
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
test('with', '1,2', () => { const f = () => 1; const g = o => { with (o) return f(); }; return [ g({}), g({ f: () => 2 }) ]; });
test('with, declared function', '1,2', () => { function f() { return 1; } const g = o => { with (o) return f(); }; return [ g({}), g({ f: () => 2 }) ]; });
test('eval that writes a declared function', '1,2', () => { function f() { return 1; } const g = () => f(); const a = g(); eval('f = () => 2'); return [ a, g() ]; });
test('with around the declaration', '1,1', () => { const out = []; for (const o of [ {}, { f: () => 2 } ]) with (o) { const f = () => 1; const g = () => f(); out.push(g()); } return out; });
test('eval that calls', '1', () => { const f = () => 1; const g = () => eval('f()'); return g(); });
test('eval that writes', '1,2', () => { let f = () => 1; const g = () => f(); const a = g(); eval('f = () => 2'); return [ a, g() ]; });
test('eval that writes, var', '1,2', () => { var f = () => 1; const g = () => f(); const a = g(); eval('f = () => 2'); return [ a, g() ]; });
test('eval that declares again', '1,2', () => { var f = () => 1; const g = () => f(); const a = g(); eval('var f = () => 2'); return [ a, g() ]; });
test('eval that takes the value', 'function', () => { const f = () => 1; const g = () => f(); g(); return eval('typeof f'); });
test('eval with a held function', '3', () => { let k = 2; return eval('const f = x => x + k; const g = () => f(1); g()'); });
test('this', 'true,true', () => { const f = function () { return this === globalThis; }; const s = function () { 'use strict'; return this === undefined; }; const g = () => [ f(), s() ]; return g(); });
var a = function () { return 1; };
var callA = () => a();
test('global', '1', callA);
globalThis.a = function () { return 2; };
test('global replaced', '2', callA);
var b = function () { return 1; };
var callB = () => b();
test('global of this', '1', callB);
this.b = function () { return 2; };
test('global of this replaced', globalThis === this ? '2' : '1', callB);
if (failed > 0) throw new Error(failed + ' failed');
