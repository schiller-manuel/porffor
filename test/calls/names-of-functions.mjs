// names of functions under computed keys
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length === 2, pick = (a, b) => late ? a : b, sym = Symbol('desc'), none = Symbol();
const show = (...x) => say(x.map(y => typeof y === 'function' ? JSON.stringify(y.name) : JSON.stringify(y)).join(' '));
{ const o = { ['a' + 'b']: () => {}, [sym]: () => {}, [none]() {}, get ['g' + 1]() { return 1; }, async ['as']() {}, ['cls']: class {}, ['own']: function mine() {}, ['stat']: class { static name = 'static'; } };
  show(o.ab, o[sym], o[none], Object.getOwnPropertyDescriptor(o, 'g1').get, o.as, o.cls, o.own, o.stat.name); }
{ class A { static ['x' + 'y']() {} ['m' + 1]() {} get ['g' + 2]() { return 1; } set ['g' + 2](v) {} static [sym] = () => {}; ['field'] = () => {}; }
  const d = Object.getOwnPropertyDescriptor(A.prototype, 'g2');
  show(A.xy, A.prototype.m1, d.get, d.set, A[sym], new A().field); }
const make = k => ({ [k]: () => k, [k + '2']() { return k; }, get [k + '3']() { return k; } });
for (const k of [ 'one', 'two', pick('three', 'x') ]) { const o = make(k); show(o[k], o[k + '2'], Object.getOwnPropertyDescriptor(o, k + '3').get, o[k](), o[k + '3']); }
const cls = k => class { [k]() {} static [k + 's']() {} static [Symbol.iterator]() {} };
for (const k of [ 'one', pick('two', 'x') ]) { const C = cls(k); show(C, C.prototype[k], C[k + 's'], C[Symbol.iterator]); }
{ const once = pick('later', 'x'), o = { [once]: () => 1, [pick(sym, 'x')]: () => 2, [pick(5, 'x')]: () => 3 };
  show(o.later, o[sym], o[5], Object.keys(o), Object.values(o).map(f => f.name), Object.getOwnPropertyDescriptor(o.later, 'name'), Object.getOwnPropertyNames(o.later)); }
{ const f = make('bound')['bound'], b = f.bind(null); show(b, f, b()); f.name === 'bound' && show(1);
  try { f.name = 'q'; } catch (e) { show(e instanceof TypeError); } show(f); delete f.name; show(f); }
{ const only = { [pick('hidden', 'x')]: () => 'result' }; show(only.hidden()); }
// the same code makes functions with different names
{
  const f = () => {}; Object.defineProperty(f, 'name', { value: 'x' });
  say(f.name, JSON.stringify(Object.getOwnPropertyDescriptor(f, 'name')), Object.getOwnPropertyNames(f).join());
  const make = k => ({ [k]: () => k, get [k + 'g']() { return k; } });
  const a = make('one'), b = make('two');
  say(a.one.name, b.two.name, a.one(), b.two(), Object.getOwnPropertyDescriptor(b, 'twog').get.name);
  const cls = k => class { [k]() { return k; } static [k + 's']() {} };
  const C = cls('p'), D = cls('q');
  say(C.prototype.p.name, D.prototype.q.name, C.ps.name, D.qs.name, C.name === '', new D().q());
  class S { static ['name' + ''] = 1; static ['x' + 1] = class { static name = 'inner'; }; }
  say(S.name, S.x1.name);
}
// names that classes give themselves
{
  const o = { [pick('stat', 'x')]: class { static name = 'static'; } };
  say(o.stat.name);
  const p = { ['stat']: class { static name = 'static'; }, x: pick(1, 2) };
  say(p.stat.name);
  const q = { stat: class { static name = 'static'; }, x: pick(1, 2) };
  say(q.stat.name);
  const t = { [pick('stat', 'x')]: class { static seen = this.name; static other = 1; } };
  say(t.stat.name, t.stat.seen);
}
{
  class K { static name = 'static'; static x = process.argv.length; }
  say(K.name);
  class M { static x = process.argv.length; }
  M.name2 = 'q';
  say(M.name2, M.name);
  class P { static x = process.argv.length; static name = x => x; }
  say(P.name(6));
  class Q { static x = process.argv.length; static name() { return 7; } }
  say(Q.name());
  class R { static a = this.name; static name = 'first'; static { say(this.name); } static x = process.argv.length; }
  say(R.name, R.a, R[pick('name', 'x')], R[pick('x', 'y')]);
  class S { static a = this.length; static length = 'first'; static x = process.argv.length; constructor(a, b) {} }
  say(S.length, S.a, S[pick('length', 'x')]);
  class T { static x = process.argv.length; static name = 'gone'; }
  say(T.name, delete T.name, T.name, 'name' in T, Object.hasOwn(T, 'name'));
  class U { static x = process.argv.length; static get name() { return 'got' + this.x; } }
  say(U.name, U[pick('name', 'x')]);
  class V extends K { static y = process.argv.length; }
  say(V.name, V.x, V.y);
  class W { static x = process.argv.length; static name = 5; static { this.name++; } }
  say(W.name + 1);
  const made = [ 1, 2 ].map(n => class { static name = 'made' + n; static x = process.argv.length; });
  say(made.map(x => x.name), made[0].name, made.map(x => Object.getOwnPropertyDescriptor(x, 'name').value));
}
{
  class M { static name() { return 'a method'; } static length() { return 'len'; } }
  say(typeof M.name, M.name(), M.length());
  class N { static name = 'n'; static length = 'l'; }
  say(N.name, N.length);
}
{
  class M { }
  M[pick('x', 'y')] = 5;
  Object.defineProperty(M, pick('name', 'x'), { value: () => 'a method' });
  say(typeof M.name, M.name());
}
// they are read-only until they are defined
{
  let got = [];
  try { class N {} N.name = 'late'; got.push(N.name); } catch (e) { got.push(e.name); }
  try { function f(a, b) {} f.length = 7; got.push(f.length); } catch (e) { got.push(e.name); }
  function g(a, b) {}
  Object.defineProperty(g, 'name', { value: 'mine' });
  got.push(g.name, g.length);
  class H { static name = 'h'; }
  H.name = 'i';
  got.push(H.name);
  say(got.join());
}
{
  const attempts = [
    () => { class N { static x = process.argv.length; static { this.name = 'late'; } } return N.name; },
    () => { class N { static x = process.argv.length; } N.name = 'late'; return N.name; },
    () => { class N { static x = process.argv.length; } N.length = 'late'; return N.length; },
    () => { function f(a) { return process.argv.length; } f.name = 'other'; return f.name; },
    () => { const f = a => process.argv.length; f.length = 8; return f.length; },
    () => { const f = { m(a) { return process.argv.length; } }; f.m.name = 8; return f.m.name; }
  ];
  for (const f of attempts) { try { say(f()); } catch (e) { say(e.name); } }
}
{
  const held = []; globalThis.keep = x => held.push(x);
  const attempts = [
    () => { class N { static x = process.argv.length; } keep(N); N.name = 'late'; return N.name; },
    () => { class N { static x = process.argv.length; } keep(N); N.length = 'late'; return N.length; },
    () => { function f(a) { return process.argv.length; } keep(f); f.name = 'other'; return f.name; },
    () => { function f(a) { return process.argv.length; } keep(f); f.other = 'other'; return f.name; },
  ];
  for (const f of attempts) { try { say(f()); } catch (e) { say(e.name); } }
}

const want = [
  '"ab" "[desc]" "" "get g1" "as" "cls" "mine" "static"',
  '"xy" "m1" "get g2" "set g2" "[desc]" "field"',
  '"one" "one2" "get one3" "one" "one"',
  '"two" "two2" "get two3" "two" "two"',
  '"three" "three2" "get three3" "three" "three"',
  '"" "one" "ones" "[Symbol.iterator]"',
  '"" "two" "twos" "[Symbol.iterator]"',
  '"later" "[desc]" "5" ["5","later"] ["5","later"] {"value":"later","writable":false,"enumerable":false,"configurable":true} ["length","name"]',
  '"bound bound" "bound" "bound"',
  '1',
  'true',
  '"bound"',
  '""',
  '"result"',
  'x {"value":"x","writable":false,"enumerable":false,"configurable":true} length,name',
  'one two one two get twog',
  'p q ps qs true q',
  '1 inner',
  'static',
  'static',
  'static',
  'stat stat',
  'static',
  'q M',
  '6',
  '7',
  'first',
  'first R first 2',
  'first 2 first',
  'gone true  true false',
  'got2 got2',
  'V 2 2',
  '7',
  '["made1","made2"] made1 ["made1","made2"]',
  'function a method len',
  'n l',
  'function a method',
  'TypeError,TypeError,mine,2,i',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'f'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
